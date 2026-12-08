// Accounts, the parts with no network in them: what a username and password may be, and which
// copy of a student's progress to keep when they sign in. The server enforces the same rules
// (server/src/validate.mjs); they are repeated here so a student is told at once, without a round trip.
import { defaultState } from './storage';
import type { AppState } from './types';

export type Check = { ok: true; value: string } | { ok: false; error: string };

const USERNAME = /^[a-z0-9][a-z0-9._-]{2,19}$/;
const PHONE = /(\d[\s-]?){7,}/;

/** A username is how a student signs in. It cannot be an email address or a phone number. */
export function checkUsername(raw: string): Check {
  const v = raw.trim().toLowerCase();
  if (!v) return { ok: false, error: 'Choose a username.' };
  if (v.includes('@')) return { ok: false, error: 'For your privacy, do not use an email address. Make up a username instead.' };
  if (!USERNAME.test(v)) return { ok: false, error: 'Use 3 to 20 letters, digits, dots, hyphens or underscores, starting with a letter or digit.' };
  if (PHONE.test(v)) return { ok: false, error: 'For your privacy, do not use a phone number as your username.' };
  return { ok: true, value: v };
}

/** Length is what makes a password strong, so there are no rules about symbols or capitals. */
export function checkPassword(raw: string, username = ''): Check {
  if (raw.length < 8) return { ok: false, error: 'Use at least 8 characters. A short sentence works well.' };
  if (raw.length > 128) return { ok: false, error: 'A password can be at most 128 characters.' };
  if (username && raw.toLowerCase() === username.trim().toLowerCase()) return { ok: false, error: 'Do not use your username as your password.' };
  return { ok: true, value: raw };
}

export interface SignInContext {
  /** What is saved on this device right now. */
  local: AppState;
  /** The progress saved to the account on the server, if it has any. */
  remote: AppState | null;
  /** True when the account signing in is the one that was last signed in on this device. */
  sameUser: boolean;
  /** True when some account has been signed in on this device before. */
  hadAccount: boolean;
}

/**
 * Decides whose progress the device holds after a sign-in.
 *
 * - The same student signing back in (for example after their session ended) keeps what is on the
 *   device: it may hold work that never reached the server.
 * - Otherwise the account's saved progress wins.
 * - An account with nothing saved adopts the device's progress only if no other account has used
 *   this device, so one student can never inherit another's work.
 */
export function stateAfterSignIn({ local, remote, sameUser, hadAccount }: SignInContext): AppState {
  if (sameUser && local.profile) return local;
  if (remote) return remote;
  if (!hadAccount && local.profile) return local;
  // A clean start that keeps how the device is set up to look, which is not personal.
  const fresh = defaultState();
  return { ...fresh, settings: { ...fresh.settings, theme: local.settings.theme, largeText: local.settings.largeText } };
}
