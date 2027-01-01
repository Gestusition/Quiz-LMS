import { and, desc, eq, gt, isNull, ne, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { sessions, signInCodes, users } from '../db/schema';
import { AppError, conflict } from '../lib/errors';
import { FailureLimiter } from '../lib/limiter';
import { checkPassword, hashSecret, verifySecret } from '../lib/password';
import { route, required, text } from '../lib/route';
import { cleanCode, newCode } from '../lib/tokens';
import { record } from './activity';
import { number } from './people';
import { endSession, shutOut, startSession } from './session';
import { askForHelp } from './inbox';
import { getSettings } from './settings';

const WINDOW = 15 * 60_000;
// A whole school can share one address, so the limit for an address is high. The low limit counts
// an account at one address, so that a stranger elsewhere cannot lock somebody out before an exam.
const perPair = new FailureLimiter(10, WINDOW);
const perAccount = new FailureLimiter(60, WINDOW);
const perAddress = new FailureLimiter(200, WINDOW);
const perHelp = new FailureLimiter(20, WINDOW);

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

/** Runs the check between the limits: a wrong answer counts, a right one clears the count. */
async function limited<T>(address: string, account: string, run: () => Promise<T | null>, wrong: string): Promise<T> {
  const key = account.toLowerCase();
  const pair = `${address} ${key}`;
  perAddress.check(address);
  perAccount.check(key);
  perPair.check(pair);
  const result = await run();
  if (!result) {
    perAddress.fail(address);
    perAccount.fail(key);
    perPair.fail(pair);
    throw new AppError(401, 'wrong', wrong);
  }
  perPair.clear(pair);
  return result;
}

export const authRoutes = Router()
  .get('/session', route({ access: 'public' }, async ({ user }) => {
    const { schoolName, timeZone } = await getSettings();
    return { user: user ?? null, schoolName, timeZone, needsSetup: !user && (await needsSetup()) };
  }))

  .post('/auth/sign-in', route({ access: 'public', body: login.extend({ password: z.string().min(1).max(200) }) }, async ({ body, req, res }) => {
    const user = await limited(req.ip ?? '', body.login, async () => {
      const found = await findByLogin(body.login);
      return (await verifySecret(body.password, found?.passwordHash)) ? found! : null;
    }, 'The number or the password is wrong.');
    const refusal = await shutOut(user);
    if (refusal) throw refusal;
    await startSession(db, req, res, user.id);
  }))

  .post('/auth/code', route({ access: 'public', body: login.extend({ code: z.string().min(1).max(40) }) }, async ({ body, req, res }) => {
    const user = await limited(req.ip ?? '', body.login, async () => {
      const found = await findByLogin(body.login);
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
  }))

  .post('/auth/password', route({ access: 'public', body: z.object({ current: z.string().max(200).optional(), password: z.string().max(500) }) },
    async ({ body, user, req }) => {
      if (!user) throw new AppError(401, 'signed_out', 'Please sign in.');
      const [account] = await db.select().from(users).where(eq(users.id, user.id));
      // Somebody who came in with a code has no password to give.
      if (!user.needsPassword) {
        await limited(req.ip ?? '', account!.number, async () => (await verifySecret(body.current ?? '', account!.passwordHash)) || null,
          'Your current password is wrong.');
      }
      checkPassword(body.password, account!);
      const passwordHash = await hashSecret(body.password);
      await db.transaction(async tx => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
        await tx.update(sessions).set({ needsPassword: false }).where(eq(sessions.id, user.sessionId));
        await tx.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.id, user.sessionId)));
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
    await limited(req.ip ?? '', 'setup', async () => cleanCode(body.key) === setupKey || null, 'The setup key is wrong. The server prints it when it starts.');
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
