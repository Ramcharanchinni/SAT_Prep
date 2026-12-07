// Talks to the optional class server. The app works fully without it.
import { QUESTIONS, SKILLS } from '../content';
import { importState } from '../core/storage';
import { buildSummary, isIdentity, parseSyncCode, uuidFromBytes, type SyncIdentity } from '../core/sync';
import type { AppState } from '../core/types';

const KEY = 'sat-ascend:sync';

export function loadIdentity(): SyncIdentity | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return isIdentity(v) ? { id: v.id, token: v.token } : null;
  } catch { return null; }
}

export function saveIdentity(i: SyncIdentity): void {
  try { localStorage.setItem(KEY, JSON.stringify(i)); } catch { /* storage blocked: sharing simply stays off */ }
}

export function clearIdentity(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}

/** A random id and secret made on this device. The server only ever stores a hash of the secret. */
export function ensureIdentity(): SyncIdentity {
  const existing = loadIdentity();
  if (existing) return existing;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const identity = { id: uuidFromBytes(crypto.getRandomValues(new Uint8Array(16))), token: Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') };
  saveIdentity(identity);
  return identity;
}

const url = (path: string) => new URL(`api/${path}`, document.baseURI).toString();

export async function request(path: string, init: RequestInit = {}, token?: string, timeoutMs = 8000): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    return await fetch(url(path), {
      ...init, signal: ctl.signal, cache: 'no-store', credentials: 'omit',
      headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } finally { clearTimeout(timer); }
}

export async function errorText(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? `The server answered with an error (${res.status}).`;
}

export async function serverAvailable(): Promise<boolean> {
  try {
    const res = await request('health', {}, undefined, 2500);
    const body = (await res.json()) as { name?: string };
    return res.ok && body.name === 'sat-ascend-server';
  } catch { return false; }
}

export async function pushState(state: AppState): Promise<void> {
  const me = ensureIdentity();
  const res = await request(`students/${me.id}`, { method: 'PUT', body: JSON.stringify({ state, summary: buildSummary(state, SKILLS, QUESTIONS) }) }, me.token);
  if (!res.ok) throw Object.assign(new Error(await errorText(res)), { status: res.status });
}

/** True when a failed upload was refused because the device is no longer signed in, not because the network failed. */
export const wasRefused = (e: unknown): boolean => {
  const status = (e as { status?: number } | null)?.status;
  return status === 401 || status === 403;
};

export async function pullState(code: string): Promise<{ ok: true; state: AppState; identity: SyncIdentity } | { ok: false; error: string }> {
  const identity = parseSyncCode(code);
  if (!identity) return { ok: false, error: 'That does not look like a sync code. Copy it again from Settings on your other device.' };
  try {
    const res = await request(`students/${identity.id}`, {}, identity.token);
    if (!res.ok) return { ok: false, error: res.status === 404 || res.status === 403 ? 'No progress was found for that code.' : await errorText(res) };
    const body = (await res.json()) as { state: unknown };
    const parsed = importState(JSON.stringify(body.state));
    return parsed.ok ? { ok: true, state: parsed.state, identity } : parsed;
  } catch { return { ok: false, error: 'Could not reach the class server. Check your connection and try again.' }; }
}

/** Removes this student's record from the server. Returns false when the server could not be reached. */
export async function removeRemote(): Promise<boolean> {
  const me = loadIdentity();
  if (!me) return true;
  try { return (await request(`students/${me.id}`, { method: 'DELETE' }, me.token)).ok; } catch { return false; }
}

/** Copies text to the clipboard. Returns false where the browser does not allow it (for example on a plain http:// page). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch { return false; }
}
