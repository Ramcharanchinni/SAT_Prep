import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppState } from '../core/types';
import { celebrations, type Celebration } from '../core/celebrate';
import { stateAfterSignIn } from '../core/account';
import { clearState, defaultState, loadState, saveState, STATE_KEY } from '../core/storage';
import { normalizeTheme, themeById } from '../core/themes';
import { SKILLS } from '../content';
import { ACCOUNT_KEY, accountProgress, endSession, forgetSignIn, loadAccount, rememberedServer, rememberSignIn, serverInfo, type Account, type ServerInfo, type SignedIn } from './account';
import { loadIdentity, pushState, wasRefused } from './sync';
import { checkForContent, type ContentStatus } from './contentUpdates';

const CONTENT_CHECK_MS = 6 * 60 * 60 * 1000; // while the app stays open, look for new questions every 6 hours

export type SyncStatus = { phase: 'off' | 'waiting' | 'saving' | 'saved' | 'error'; at?: string; error?: string };

export type Route =
  | { name: 'home' }
  | { name: 'courses' }
  | { name: 'subject'; domainId: string }
  | { name: 'course' }
  | { name: 'lesson'; skillId: string }
  | { name: 'vocab' }
  | { name: 'practice-hub' }
  | { name: 'session'; kind: 'practice' | 'review' | 'checkpoint' | 'diagnostic' | 'course'; skillId?: string; stage?: number; domainId?: string }
  | { name: 'tests' }
  | { name: 'mock'; section: 'rw' | 'math' }
  | { name: 'progress' }
  | { name: 'settings' };

// ---------- URL hash <-> route ----------
// Browsing screens get their own URL so the browser Back button and bookmarks work.
// Sessions and mock tests are deliberately left out: reloading or going "back" into
// one would silently restart it. They get a guard entry in the history instead, so that
// the browser's Back (a phone's back button or edge swipe) asks before leaving one.
const GUARD = { satAscendGuard: true };
const isFocus = (r: Route) => r.name === 'session' || r.name === 'mock';
let staleGuardChecked = false;
const PLAIN = ['home', 'courses', 'course', 'vocab', 'practice-hub', 'tests', 'progress', 'settings'] as const;

export function routeToHash(r: Route): string | null {
  if (r.name === 'lesson') return `#/lesson/${encodeURIComponent(r.skillId)}`;
  if (r.name === 'subject') return `#/courses/${encodeURIComponent(r.domainId)}`;
  if (r.name === 'session' || r.name === 'mock') return null;
  return `#/${r.name}`;
}

export function hashToRoute(hash: string): Route | null {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (!parts.length) return null;
  if (parts[0] === 'lesson' && parts[1] && parts.length === 2) return { name: 'lesson', skillId: decodeURIComponent(parts[1]) };
  if (parts[0] === 'courses' && parts[1] && parts.length === 2) return { name: 'subject', domainId: decodeURIComponent(parts[1]) };
  const plain = PLAIN.find((n) => n === parts[0]);
  return plain && parts.length === 1 ? { name: plain } : null;
}

interface Ctx {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  /** Swaps the whole state (import, delete). Never triggers celebrations. */
  replace: (s: AppState) => void;
  route: Route;
  /** Increments on every navigation; used as a stable React key for screens. */
  routeKey: number;
  go: (r: Route) => void;
  /**
   * While a session has work in progress, it registers what the browser's Back should do (ask before
   * leaving). Returns the function that removes it. With nothing registered, Back simply leaves.
   */
  onBack: (handler: () => void) => () => void;
  /** Minutes answered in this sitting (resets after a break). Drives the break guardrail. */
  sessionMinutes: number;
  addSessionSeconds: (s: number) => void;
  resetSession: () => void;
  /** Question packs loaded on top of the built-in bank. */
  content: ContentStatus;
  checkContent: () => void;
  /** Progress sharing with the class server (opt-in), or saving to the student's account. */
  sync: SyncStatus;
  /** What the server beside the app is. Null on a first visit, until it has answered. */
  server: ServerInfo | null;
  /** The student signed in on this device, when the server uses accounts. */
  account: Account | null;
  /** True when the student must sign in before going on: the server uses accounts and nobody is signed in. */
  needsSignIn: boolean;
  /** True when a student was signed in but their session has ended, for example after a password reset. */
  sessionEnded: boolean;
  /** Finishes a sign-in: remembers the session and loads the right progress onto the device. */
  completeSignIn: (session: SignedIn) => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Signs out on this device and clears the progress saved on it, which belongs to the student who left. */
  signOut: () => Promise<void>;
  /** The next win waiting to be shown (stage unlocked, skill mastered, goal reached, badge earned, new questions). */
  celebration: Celebration | undefined;
  dismissCelebration: () => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [route, setRoute] = useState<Route>(() => hashToRoute(window.location.hash) ?? { name: 'home' });
  const [routeKey, setRouteKey] = useState(0);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [queue, setQueue] = useState<Celebration[]>([]);
  const [sync, setSync] = useState<SyncStatus>({ phase: 'off' });
  const [content, setContent] = useState<ContentStatus>({ phase: 'idle', packs: [], fresh: 0 });
  const [server, setServer] = useState<ServerInfo | null>(() => rememberedServer());
  // Signed in means both halves are on the device: who the student is, and the session that proves it.
  const [account, setAccount] = useState<Account | null>(() => (loadIdentity() ? loadAccount() : null));
  const [sessionEnded, setSessionEnded] = useState(false);
  const prev = useRef<AppState>(state);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;
  const silent = useRef(false);
  const first = useRef(true);
  const routeRef = useRef<Route>(route);
  const adopted = useRef<AppState | null>(null);
  const guarded = useRef(false);
  const guardHash = useRef('');
  const backHandler = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (first.current) { first.current = false; prev.current = state; return; }
    // Progress taken over from another tab is already saved: writing it back would only start an echo.
    if (adopted.current === state) { adopted.current = null; prev.current = state; return; }
    saveState(state);
    const before = prev.current;
    prev.current = state;
    if (silent.current) { silent.current = false; return; }
    // No celebrations for the profile being created or for a state swap.
    if (!before.profile) return;
    const wins = celebrations(before, state, SKILLS);
    if (wins.length) setQueue((q) => [...q, ...wins.filter((w) => !q.some((x) => x.id === w.id))]);
  }, [state]);

  // New questions: check at start-up, every few hours, and when the device comes back online.
  const checkContent = useCallback(() => {
    setContent((c) => ({ ...c, phase: 'checking' }));
    checkForContent().then((status) => {
      setContent(status);
      if (status.fresh > 0) {
        setQueue((q) => [...q.filter((x) => x.id !== 'content'), { id: 'content', icon: 'book', title: `${status.fresh} new question${status.fresh === 1 ? '' : 's'} added`, detail: 'Fresh practice is ready in your course.' }]);
      }
    });
  }, []);
  useEffect(() => {
    checkContent();
    const timer = setInterval(checkContent, CONTENT_CHECK_MS);
    window.addEventListener('online', checkContent);
    return () => { clearInterval(timer); window.removeEventListener('online', checkContent); };
  }, [checkContent]);

  // Find out what kind of server is beside the app, if any. The remembered answer is used until this one arrives.
  useEffect(() => {
    let live = true;
    serverInfo().then((info) => { if (live) setServer(info); });
    return () => { live = false; };
  }, []);

  // Sharing is the student's choice; with an account, saving to it is what the account is for.
  // Either way: a short pause after the last change, then one upload of the whole state.
  const sharing = (!!account || !!state.settings.syncEnabled) && !!state.profile && !sessionEnded;
  useEffect(() => {
    if (!sharing) { setSync({ phase: 'off' }); return; }
    setSync((s) => ({ ...s, phase: 'waiting' }));
    let cancelled = false;
    const t = setTimeout(() => {
      setSync((s) => ({ ...s, phase: 'saving' }));
      pushState(state)
        .then(() => { if (!cancelled) setSync({ phase: 'saved', at: new Date().toISOString() }); })
        .catch((e: unknown) => {
          if (cancelled) return;
          // An account's upload that is refused means the session is over. Progress stays on the device until the student signs back in.
          if (account && wasRefused(e)) { setSessionEnded(true); return; }
          setSync({ phase: 'error', error: e instanceof Error && e.name !== 'AbortError' && e.name !== 'TypeError' ? e.message : 'Could not reach the class server. Your progress is safe on this device and will be sent later.' });
        });
    }, 1500);
    return () => { cancelled = true; clearTimeout(t); };
  }, [state, sharing, account]);

  // Accessibility setting: larger text everywhere (all sizes are in rem).
  useEffect(() => {
    document.documentElement.style.fontSize = state.settings.largeText ? '112.5%' : '';
  }, [state.settings.largeText]);

  useEffect(() => {
    const theme = themeById(normalizeTheme(state.settings.theme));
    document.documentElement.dataset.theme = theme.id;
    // Keep the browser's own chrome (address bar, installed-app title bar) in step with the theme.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.dark ? theme.preview.paper : theme.preview.highlight);
  }, [state.settings.theme]);

  // The same student in two tabs. Each tab holds the whole state and saves the whole state, so without
  // this the tab that saves last would wipe out what the other one did. A tab now takes over what
  // another tab saved, and its next answer builds on that.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea !== localStorage) return;
      // Signed in or out elsewhere, or everything deleted: start again from what is on the device now.
      if (e.key === null || e.key === ACCOUNT_KEY || (e.key === STATE_KEY && e.newValue === null)) { window.location.reload(); return; }
      if (e.key !== STATE_KEY) return;
      const next = loadState();
      adopted.current = next;
      silent.current = true;
      setQueue([]);
      setState(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Browser Back / Forward and hand-edited URLs.
  useEffect(() => {
    // A page reloaded in the middle of a session comes back on the page underneath, with the session's guard entry still on top.
    if (!staleGuardChecked) {
      staleGuardChecked = true;
      if ((window.history.state as { satAscendGuard?: boolean } | null)?.satAscendGuard) window.history.back();
    }
    const show = (r: Route) => { routeRef.current = r; setRoute(r); setRouteKey((k) => k + 1); };
    const onHash = () => {
      const r = hashToRoute(window.location.hash);
      if (!r || routeToHash(routeRef.current) === routeToHash(r)) return;
      guarded.current = false;
      show(r);
    };
    // Back during a session takes the guard entry off the history. The address does not change, so no hashchange follows.
    const onPop = () => {
      if (!guarded.current || window.location.hash !== guardHash.current) return;
      if (backHandler.current) {
        window.history.pushState(GUARD, '');
        backHandler.current();
        return;
      }
      // Nothing in progress to lose (a test's first page, or its results): leave, as Back asked.
      guarded.current = false;
      show(hashToRoute(window.location.hash) ?? { name: 'home' });
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('popstate', onPop); };
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);
  const replace = useCallback((s: AppState) => { silent.current = true; setQueue([]); setState(s); }, []);
  const go = useCallback((r: Route) => {
    routeRef.current = r;
    setRoute(r);
    setRouteKey((k) => k + 1);
    const hash = routeToHash(r);
    if (guarded.current && hash) {
      // Leaving a session: its guard entry comes off the history, so a later Back does not land on it.
      guarded.current = false;
      if (hash === window.location.hash) window.history.back();
      else window.history.replaceState(null, '', hash);
    } else {
      if (isFocus(r) && !guarded.current) {
        guarded.current = true;
        guardHash.current = window.location.hash;
        window.history.pushState(GUARD, '');
      }
      if (hash && window.location.hash !== hash) window.location.hash = hash;
    }
    window.scrollTo({ top: 0 });
  }, []);
  const onBack = useCallback((handler: () => void) => {
    backHandler.current = handler;
    return () => { if (backHandler.current === handler) backHandler.current = null; };
  }, []);
  const dismissCelebration = useCallback(() => setQueue((q) => q.slice(1)), []);

  const completeSignIn = useCallback(async (session: SignedIn) => {
    const progress = await accountProgress(session.identity);
    if (progress.kind === 'error') return { ok: false as const, error: progress.error };
    const before = loadAccount();
    rememberSignIn(session);
    const next = stateAfterSignIn({ local: stateRef.current, remote: progress.kind === 'found' ? progress.state : null, sameUser: before?.username === session.username, hadAccount: !!before });
    silent.current = true;
    setQueue([]);
    setState(next);
    saveState(next);
    setSessionEnded(false);
    setAccount({ username: session.username });
    return { ok: true as const };
  }, []);

  const signOut = useCallback(async () => {
    await endSession();
    forgetSignIn();
    clearState();
    silent.current = true;
    setQueue([]);
    setState(defaultState());
    setAccount(null);
    setSessionEnded(false);
    go({ name: 'home' });
  }, [go]);

  const needsSignIn = sessionEnded || (!!server?.login && !account);
  const value = useMemo<Ctx>(() => ({
    state, update, replace, route, routeKey, go, onBack,
    sessionMinutes: sessionSeconds / 60,
    addSessionSeconds: (s) => setSessionSeconds((x) => x + s),
    resetSession: () => setSessionSeconds(0),
    sync, content, checkContent,
    server, account, sessionEnded, completeSignIn, signOut,
    needsSignIn,
    // Wins and notices wait until the student is in the app; they are not shown over the sign-in screen.
    celebration: needsSignIn ? undefined : queue[0],
    dismissCelebration,
  }), [state, update, replace, route, routeKey, go, onBack, sessionSeconds, queue, dismissCelebration, sync, content, checkContent, server, account, sessionEnded, completeSignIn, signOut, needsSignIn]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside provider');
  return c;
}
