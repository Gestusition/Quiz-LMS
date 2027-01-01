import { badRequest } from './errors';

// OWASP's recommendation for Argon2id: 19 MiB of memory and two passes.
const ARGON = { algorithm: 'argon2id', memoryCost: 19456, timeCost: 2 } as const;

export const hashSecret = (secret: string) => Bun.password.hash(secret, ARGON);

const nobody = hashSecret(crypto.randomUUID());
/** Takes the same time without a hash, so that nobody can find out which accounts exist. */
export const verifySecret = async (secret: string, hash: string | null | undefined) => {
  const matches = await Bun.password.verify(secret, hash || (await nobody));
  return Boolean(hash) && matches;
};

const COMMON = /^(.)\1+$|^(0?123456789?0?|password|qwerty|letmein|welcome|iloveyou|admin|student|teacher)[\d!.]*$/i;

export const checkPassword = (password: string, person: { name: string; number: string; email: string | null }) => {
  const refuse = (message: string) => badRequest(message, { password: message });
  if (password.length < 10) throw refuse('Use at least 10 characters.');
  if (password.length > 200) throw refuse('Use at most 200 characters.');
  if (COMMON.test(password)) throw refuse('This password is too easy to guess.');
  const own = [person.number, person.email?.split('@')[0], ...person.name.split(/\s+/)].filter((word): word is string =>
    Boolean(word && word.length > 3)
  );
  const rest = own.reduce((text, word) => text.replaceAll(word.toLowerCase(), ''), password.toLowerCase());
  if (rest.length < 6) throw refuse('Do not build the password from your name, number or email.');
};
