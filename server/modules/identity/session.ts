import { and, eq, gt, isNull, lt, or, sql } from 'drizzle-orm';
import type { Request, RequestHandler, Response } from 'express';
import { config } from '../../config';
import { db, type Conn } from '../../db';
import { blocks, sessions, users } from '../../db/schema';
import { AppError } from '../../lib/errors';
import { hashToken, newToken } from '../../lib/tokens';
import { getSettings } from '../platform';

export const COOKIE = 'quiz_session';
const DAYS = 14;

const publicUser = {
  id: users.id, role: users.role, name: users.name, picture: users.picture, number: users.number, email: users.email,
  departmentId: users.departmentId, classId: users.classId, extraMinutes: users.extraMinutes
};

async function findSession(token: string) {
  const [row] = await db
    .select({ ...publicUser, active: users.active, sessionId: sessions.id, needsPassword: sessions.needsPassword, seen: sessions.lastSeenAt })
    .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return row;
}

export type CurrentUser = Omit<NonNullable<Awaited<ReturnType<typeof findSession>>>, 'active' | 'seen'>;

declare global {
  namespace Express {
    interface Request { user?: CurrentUser }
  }
}

const cookieOf = (req: Request) =>
  req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

const cookieOptions = { httpOnly: true, secure: config.secureCookies, sameSite: 'lax', path: '/' } as const;

export const activeBlock = (userId: number, kind: 'account' | 'course', courseId?: number) => and(
  eq(blocks.userId, userId), eq(blocks.kind, kind), isNull(blocks.liftedAt),
  or(isNull(blocks.endsAt), gt(blocks.endsAt, new Date())),
  courseId === undefined ? undefined : eq(blocks.courseId, courseId)
);

const blockFor = async (conn: Conn, userId: number, kind: 'quizzes' | 'worksheets' | 'messages' | 'review', courseId: number | null, workId: number | null) => (await conn.select({ reason: blocks.reason }).from(blocks).where(and(
  eq(blocks.userId, userId), eq(blocks.kind, kind), isNull(blocks.liftedAt), or(isNull(blocks.endsAt), gt(blocks.endsAt, new Date())),
  courseId === null ? isNull(blocks.courseId) : or(isNull(blocks.courseId), eq(blocks.courseId, courseId)),
  workId === null ? isNull(blocks.workId) : or(isNull(blocks.workId), eq(blocks.workId, workId))
)).limit(1))[0];

/** Why a teacher has to look at what this person hands in, or null. */
export const reviewFor = async (conn: Conn, userId: number, courseId: number, workId: number) => (await blockFor(conn, userId, 'review', courseId, workId))?.reason ?? null;

/** Stops somebody who is blocked from one kind of work, in this course or everywhere. */
export async function refuseBlocked(conn: Conn, userId: number, kind: 'quizzes' | 'worksheets' | 'messages', courseId: number | null, workId: number | null = null) {
  const block = await blockFor(conn, userId, kind, courseId, workId);
  const what = { quizzes: 'start quizzes', worksheets: 'hand in worksheets', messages: 'write messages' }[kind];
  if (block) throw new AppError(403, 'blocked', `You cannot ${what} right now: ${block.reason}`);
}

/** Explains why somebody may not come in right now, or returns null. */
export async function shutOut(user: { id: number; role: string; active: boolean }) {
  if (!user.active) return new AppError(403, 'inactive', 'This account is closed. Ask your administrator.');
  if (user.role === 'admin') return null;
  const [block] = await db.select({ reason: blocks.reason }).from(blocks).where(activeBlock(user.id, 'account')).limit(1);
  if (block) return new AppError(403, 'blocked', `This account is blocked: ${block.reason}`);
  const { maintenance } = await getSettings();
  return maintenance.on ? new AppError(503, 'maintenance', maintenance.message || 'Quiz LMS is closed for maintenance.') : null;
}

export const loadUser: RequestHandler = async (req, res, next) => {
  const token = cookieOf(req);
  if (!token) return next();
  const row = await findSession(token);
  if (!row) {
    res.clearCookie(COOKIE, cookieOptions);
    return next();
  }
  const { active, seen, ...user } = row;
  const refusal = await shutOut({ ...user, active });
  // Signing out always works. Everything else waits until the reason is gone.
  if (refusal && req.path !== '/auth/sign-out') throw refusal;
  req.user = user;
  if (Date.now() - seen.getTime() > 60_000) {
    const now = new Date();
    await Promise.all([
      db.update(sessions).set({ lastSeenAt: now }).where(eq(sessions.id, user.sessionId)),
      db.update(users).set({ lastSeenAt: now, updatedAt: sql`${users.updatedAt}` }).where(eq(users.id, user.id))
    ]);
  }
  next();
};

export async function startSession(conn: Conn, req: Request, res: Response, userId: number, needsPassword = false) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await conn.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())));
  await conn.insert(sessions).values({
    userId, needsPassword, expiresAt, tokenHash: hashToken(token), device: (req.headers['user-agent'] ?? '').slice(0, 300)
  });
  await conn.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, userId));
  res.cookie(COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

export async function endSession(req: Request, res: Response) {
  const token = cookieOf(req);
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  res.clearCookie(COOKIE, cookieOptions);
}
