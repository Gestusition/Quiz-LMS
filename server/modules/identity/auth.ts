import { and, desc, eq, gt, isNull, ne, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import { sessions, signInCodes, users } from '../../db/schema';
import { AppError, conflict } from '../../lib/errors';
import { FailureLimiter } from '../../lib/limiter';
import { Throttle } from '../../lib/throttle';
import { checkPassword, hashSecret, verifySecret } from '../../lib/password';
import { route, required, text } from '../../lib/route';
import { cleanCode, newCode } from '../../lib/tokens';
import { record, getSettings } from '../platform';
import { number } from './people';
import { endSession, forgetDevices, knownDevice, rememberDevice, shutOut, startSession } from './session';
import { askForHelp } from './help';

/**
 * Wrong tries slow down whoever makes them. A browser where the person has signed in before has a count of its own, so
 * a classmate who types in somebody else's number keeps nobody out of an exam. Everything else shares the other three.
 * The count for an address is high, because a whole school can have one.
 */
const perDevice = new Throttle(10, 20_000);
const perPair = new Throttle(10, 20_000);
const perAccount = new Throttle(60, 10_000);
const perAddress = new Throttle(300, 500);
/** Codes are long and random, so they stay a way in while somebody guesses a password. */
const perCode = new Throttle(100, 1_000);
const perCodeAddress = new Throttle(300, 200);
const perHelp = new FailureLimiter(20, 15 * 60_000);

/** Accounts that somebody has tried often in the last day, for the overview of the admins. */
const guessed = new Map<number, number>();
export const guessedAccounts = () => {
  for (const [id, at] of guessed) if (Date.now() - at > 86_400_000) guessed.delete(id);
  return [...guessed.keys()];
};

/** Typed in once by the person who installs Quiz LMS. Printed when the server starts without any account. */
export const setupKey = newCode(12);
export const needsSetup = async () => (await db.select({ id: users.id }).from(users).limit(1)).length === 0;

const login = z.object({ login: required(200, 'Enter your number or email.') });
const findByLogin = async (value: string) => {
  const key = value.toLowerCase();
  const [user] = await db.select().from(users)
    .where(or(eq(sql`lower(${users.number})`, key), eq(sql`lower(${users.email})`, key))).limit(1);
  return user;
};

/** Runs the check between the limits: a wrong answer counts against each of them, a right one clears the narrow ones. */
async function limited<T>(limits: [limit: Throttle, key: string, clears: boolean][], run: () => Promise<T | null>, wrong: string, onLimit?: () => void): Promise<T> {
  for (const [limit, key] of limits) limit.check(key);
  const result = await run();
  if (!result) {
    if (limits.map(([limit, key]) => limit.fail(key)).some(Boolean)) onLimit?.();
    throw new AppError(401, 'wrong', wrong);
  }
  for (const [limit, key, clears] of limits) if (clears) limit.clear(key);
  return result;
}

export const authRoutes = Router()
  .get('/session', route({ access: 'public' }, async ({ user }) => {
    const { schoolName, timeZone } = await getSettings();
    return { user: user ?? null, schoolName, timeZone, needsSetup: !user && (await needsSetup()) };
  }))

  .post('/auth/sign-in', route({ access: 'public', body: login.extend({ password: z.string().min(1).max(200) }) }, async ({ body, req, res }) => {
    const [found, address, key] = [await findByLogin(body.login), req.ip ?? '', body.login.toLowerCase()];
    const device = found && await knownDevice(req, found.id);
    const user = await limited(device ? [[perDevice, `${device} ${found.id}`, true]] : [[perAddress, address, false], [perAccount, found ? `${found.id}` : key, false], [perPair, `${address} ${found?.id ?? key}`, true]],
      async () => (await verifySecret(body.password, found?.passwordHash)) ? found! : null, 'The number or the password is wrong.', () => { if (found) guessed.set(found.id, Date.now()); });
    const refusal = await shutOut(user);
    if (refusal) throw refusal;
    await startSession(db, req, res, user.id);
    await rememberDevice(db, req, res, user.id);
  }))

  .post('/auth/code', route({ access: 'public', body: login.extend({ code: z.string().min(1).max(40) }) }, async ({ body, req, res }) => {
    const found = await findByLogin(body.login);
    const user = await limited([[perCodeAddress, req.ip ?? '', false], [perCode, found ? `${found.id}` : body.login.toLowerCase(), true]], async () => {
      const [code] = found ? await db.select().from(signInCodes)
        .where(and(eq(signInCodes.userId, found.id), isNull(signInCodes.usedAt), gt(signInCodes.expiresAt, new Date())))
        .orderBy(desc(signInCodes.id)).limit(1) : [];
      if (!(await verifySecret(cleanCode(body.code), code?.codeHash))) return null;
      // Only one of two requests with the same code can set this.
      const used = await db.update(signInCodes).set({ usedAt: new Date() })
        .where(and(eq(signInCodes.id, code!.id), isNull(signInCodes.usedAt))).returning();
      return used.length ? found! : null;
    }, 'This code is wrong or no longer valid.');
    const refusal = await shutOut(user);
    if (refusal) throw refusal;
    await startSession(db, req, res, user.id, true);
    await rememberDevice(db, req, res, user.id);
  }))

  .post('/auth/password', route({ access: 'public', body: z.object({ current: z.string().max(200).optional(), password: z.string().max(500) }) },
    async ({ body, user, req }) => {
      if (!user) throw new AppError(401, 'signed_out', 'Please sign in.');
      const [account] = await db.select().from(users).where(eq(users.id, user.id));
      // Somebody who came in with a code has no password to give.
      if (!user.needsPassword) {
        await limited([[perDevice, `own ${user.id}`, true]], async () => (await verifySecret(body.current ?? '', account!.passwordHash)) || null,
          'Your current password is wrong.');
      }
      checkPassword(body.password, account!);
      const passwordHash = await hashSecret(body.password);
      await db.transaction(async tx => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
        await tx.update(sessions).set({ needsPassword: false }).where(eq(sessions.id, user.sessionId));
        await tx.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.id, user.sessionId)));
        await forgetDevices(tx, user.id, req);
        await record(tx, user.id, 'chose a new password', 'person', user.id);
      });
    }))

  /** Always gives the same answer, so that nobody can find out which accounts exist. */
  .post('/auth/help', route({ access: 'public', body: login.extend({ note: text(500).default('') }) }, async ({ body, req }) => {
    const address = `help ${req.ip ?? ''}`;
    perHelp.check(address);
    perHelp.fail(address);
    const person = await findByLogin(body.login);
    if (person?.active) await askForHelp(person, body.note);
  }))

  .post('/auth/sign-out', route({ access: 'public' }, ({ req, res }) => endSession(req, res)))

  .post('/auth/setup', route({
    access: 'public',
    body: z.object({ key: z.string().max(40), name: required(120), number, password: z.string().max(500) })
  }, async ({ body, req, res }) => {
    await limited([[perPair, `setup ${req.ip ?? ''}`, true]], async () => cleanCode(body.key) === setupKey || null, 'The setup key is wrong. The server prints it when it starts.');
    const person = { name: body.name, number: body.number, email: null };
    checkPassword(body.password, person);
    const passwordHash = await hashSecret(body.password);
    await db.transaction(async tx => {
      await tx.execute(sql`lock table ${users} in exclusive mode`);
      if ((await tx.select({ id: users.id }).from(users).limit(1)).length) throw conflict('Quiz LMS is already set up.');
      const [admin] = await tx.insert(users).values({ ...person, role: 'admin', passwordHash }).returning();
      await startSession(tx, req, res, admin!.id);
    });
  }));
