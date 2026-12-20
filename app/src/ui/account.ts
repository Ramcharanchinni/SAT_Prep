// Talks to the server about accounts, and remembers on this device who is signed in.
// Everything here is used only when the server was started with login on.
import { importState } from '../core/storage';
import type { SyncIdentity } from '../core/sync';
import type { AppState } from '../core/types';
import { clearIdentity, errorText, loadIdentity, request, saveIdentity } from './sync';

export const ACCOUNT_KEY = 'sat-ascend:account';
const SERVER_KEY = 'sat-ascend:server';

export interface ServerInfo {
  /** A class server answered beside the app. */
  available: boolean;
  /** That server expects students to sign in. */
  login: boolean;
}

const readJson = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
const writeJson = (key: string, value: unknown): void => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: the app still works for this visit */ } };

/** What the last successful check said, so the app can start correctly when it is offline. Null on a first visit. */
export function rememberedServer(): ServerInfo | null {
  const v = readJson(SERVER_KEY) as Partial<ServerInfo> | null;
  return v && typeof v === 'object' && typeof v.login === 'boolean' ? { available: !!v.available, login: v.login } : null;
}

/** Asks the server what it is. Falls back to the remembered answer when it cannot be reached. */
export async function serverInfo(): Promise<ServerInfo> {
  try {
    const res = await request('health', {}, undefined, 2500);
    const body = (await res.json()) as { name?: string; login?: boolean };
    if (!res.ok || body.name !== 'sat-ascend-server') throw new Error('not a class server');
    const info = { available: true, login: body.login === true };
    writeJson(SERVER_KEY, info);
    return info;
  } catch {
    const known = rememberedServer();
    // Nothing answered. A device that has seen a login server before still asks for sign-in; a first visit does not.
    if (!known) writeJson(SERVER_KEY, { available: false, login: false });
    return { available: false, login: known?.login ?? false };
  }
}

export interface Account { username: string; }

export function loadAccount(): Account | null {
  const v = readJson(ACCOUNT_KEY) as Partial<Account> | null;
  return v && typeof v === 'object' && typeof v.username === 'string' && v.username ? { username: v.username } : null;
}
const saveAccount = (a: Account) => writeJson(ACCOUNT_KEY, a);
export function clearAccount(): void { try { localStorage.removeItem(ACCOUNT_KEY); } catch { /* nothing to clear */ } }

export interface SignedIn { identity: SyncIdentity; username: string; recoveryCode?: string; }
export type AuthResult = { ok: true; session: SignedIn } | { ok: false; error: string };

const OFFLINE = 'Could not reach the server. Check your connection and try again.';

async function auth(path: string, body: Record<string, string>): Promise<AuthResult> {
  try {
    const res = await request(`auth/${path}`, { method: 'POST', body: JSON.stringify(body) });
    if (!res.ok) return { ok: false, error: await errorText(res) };
    const b = (await res.json()) as { id?: string; token?: string; username?: string; recoveryCode?: string };
    if (!b.id || !b.token || !b.username) return { ok: false, error: 'The server sent an answer the app did not understand.' };
    return { ok: true, session: { identity: { id: b.id, token: b.token }, username: b.username, recoveryCode: b.recoveryCode } };
  } catch { return { ok: false, error: OFFLINE }; }
}

export const register = (username: string, password: string) => auth('register', { username, password });
export const signIn = (username: string, password: string) => auth('login', { username, password });
export const recover = (username: string, recoveryCode: string, newPassword: string) => auth('recover', { username, recoveryCode, newPassword });

/** Records on this device that a student is signed in. Their session is kept where the sharing identity is kept. */
export function rememberSignIn(session: SignedIn): void {
  saveIdentity(session.identity);
  saveAccount({ username: session.username });
}

/** The progress saved to the account. `empty` means the account has none yet. */
export async function accountProgress(identity: SyncIdentity): Promise<{ kind: 'found'; state: AppState } | { kind: 'empty' } | { kind: 'error'; error: string }> {
  try {
    const res = await request(`students/${identity.id}`, {}, identity.token);
    if (res.status === 404) return { kind: 'empty' };
    if (!res.ok) return { kind: 'error', error: await errorText(res) };
    const parsed = importState(JSON.stringify(((await res.json()) as { state: unknown }).state));
    return parsed.ok ? { kind: 'found', state: parsed.state } : { kind: 'error', error: parsed.error };
  } catch { return { kind: 'error', error: OFFLINE }; }
}

/** Ends this device's session on the server. Signing out on the device goes ahead even if this cannot be reached. */
export async function endSession(): Promise<void> {
  const me = loadIdentity();
  if (!me) return;
  try { await request('auth/logout', { method: 'POST' }, me.token); } catch { /* the session will lapse by itself */ }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const me = loadIdentity();
  if (!me) return { ok: false, error: 'Sign in again.' };
  try {
    const res = await request('auth/password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }, me.token);
    return res.ok ? { ok: true } : { ok: false, error: await errorText(res) };
  } catch { return { ok: false, error: OFFLINE }; }
}

/** Deletes the account and everything saved to it. Returns false when the server could not be reached. */
export async function deleteAccount(): Promise<boolean> {
  const me = loadIdentity();
  if (!me) return true;
  try { return (await request('auth/account', { method: 'DELETE' }, me.token)).ok; } catch { return false; }
}

/** Forgets the sign-in on this device. The saved progress is cleared by the caller, because it belongs to the student who left. */
export function forgetSignIn(): void {
  clearIdentity();
  clearAccount();
}
