import { createHash, randomBytes, randomInt } from 'node:crypto';

export const newToken = () => randomBytes(32).toString('base64url');
/** Fast is fine here: the token has 256 random bits, so nobody can try them all. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// Without 0, O, 1, I, L and U, which people mix up when they read a code aloud.
const LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const newCode = (length = 10) => Array.from({ length }, () => LETTERS[randomInt(LETTERS.length)]).join('');
export const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
