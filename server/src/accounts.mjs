// Passwords, recovery codes and session tokens. Nothing here touches the database or the network.
//
// Students sign in with a username and a password, and nothing else is collected: no email, no
// phone number. That is deliberate, because students are minors. The cost is that a forgotten
// password cannot be reset by email, so every account also gets a recovery code at sign-up, and a
// teacher can issue a temporary password from the dashboard.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
// scrypt is deliberately slow and memory-hungry, which is what makes stolen hashes expensive to guess.
const COST = { N: 16384, r: 8, p: 1 };
const KEY_BYTES = 64;

/** Returns a string that holds the salt and the cost settings as well as the hash, so the settings can be raised later. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password.normalize('NFKC'), salt, KEY_BYTES, COST);
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$');
}

export async function verifyPassword(password, stored) {
  const parts = String(stored ?? '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, salt, hash] = parts;
  const want = Buffer.from(hash, 'base64');
  try {
    const got = await derive(String(password).normalize('NFKC'), Buffer.from(salt, 'base64'), want.length, { N: Number(N), r: Number(r), p: Number(p) });
    return got.length === want.length && timingSafeEqual(got, want);
  } catch { return false; }
}

/**
 * Checked when a username does not exist, so refusing an unknown username takes as long as
 * refusing a wrong password and the two cannot be told apart by timing.
 */
export const DECOY_HASH = await hashPassword(randomBytes(24).toString('hex'));

// Letters and digits that are hard to confuse when copied by hand: no I, L, O, U, 0 or 1.
const ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const pick = (n) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Twenty characters in four groups, about 98 bits: far too many to guess, short enough to write down. */
export const newRecoveryCode = () => [pick(5), pick(5), pick(5), pick(5)].join('-');
/** A recovery code as typed: any case, with or without the hyphens and spaces. */
export const normalizeRecoveryCode = (raw) => String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** A password a teacher can read out. The student should change it after signing in. */
export const newTemporaryPassword = () => [pick(4), pick(4), pick(4)].join('-').toLowerCase();
/** 256 random bits, in the same form as the device tokens the server already accepts. */
export const newSessionToken = () => randomBytes(32).toString('hex');

/** For secrets that are already long and random (session tokens, recovery codes), a plain hash is enough. */
export const fingerprint = (secret) => createHash('sha256').update(secret).digest('hex');
