import { and, asc, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import { courseMembers, presence, sessionsHeld, users } from '../../db/schema';
import { AppError, badRequest, notFound } from '../../lib/errors';
import { FailureLimiter } from '../../lib/limiter';
import { day, idParam, route, text } from '../../lib/route';
import { cleanCode, newCode } from '../../lib/tokens';
import { courseFor } from './access';
import { record } from '../platform';
import type { CurrentUser } from '../identity';

const status = z.enum(['present', 'late', 'excused', 'absent']);
const studentsOf = (courseId: number) =>
  db
    .select({ id: users.id, name: users.name, number: users.number })
    .from(courseMembers)
    .innerJoin(users, eq(users.id, courseMembers.userId))
    .where(and(eq(courseMembers.courseId, courseId), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt)))
    .orderBy(asc(users.name));

/** A late arrival counts as being there, and an excused lecture counts neither way. */
export const shareThere = (marks: (string | null)[]) => {
  const counted = marks.filter(mark => mark !== null && mark !== 'excused');
  return counted.length ? Math.round((100 * counted.filter(mark => mark !== 'absent').length) / counted.length) : null;
};

/** How many marks of each course say that a student was there, out of those that count. */
export const attendanceIn = (courseIds: number[]) =>
  courseIds.length
    ? db
        .select({
          courseId: sessionsHeld.courseId,
          there: sql<number>`count(*) filter (where ${presence.status} in ('present', 'late'))`.mapWith(Number),
          held: sql<number>`count(*) filter (where ${presence.status} <> 'excused')`.mapWith(Number)
        })
        .from(sessionsHeld)
        .innerJoin(presence, eq(presence.sessionId, sessionsHeld.id))
        .where(inArray(sessionsHeld.courseId, courseIds))
        .groupBy(sessionsHeld.courseId)
    : Promise.resolve([]);

/** In how many lectures of each course somebody was, out of those that count. */
export async function lecturesSeen(userId: number, courseIds: number[]) {
  if (!courseIds.length) return [];
  return db
    .select({
      courseId: sessionsHeld.courseId,
      there: sql<number>`count(*) filter (where ${presence.status} in ('present', 'late'))`.mapWith(Number),
      held: sql<number>`count(*) filter (where ${presence.status} <> 'excused')`.mapWith(Number)
    })
    .from(sessionsHeld)
    .innerJoin(presence, and(eq(presence.sessionId, sessionsHeld.id), eq(presence.userId, userId)))
    .where(inArray(sessionsHeld.courseId, courseIds))
    .groupBy(sessionsHeld.courseId);
}

async function overview(courseId: number) {
  const [students, held] = await Promise.all([
    studentsOf(courseId),
    db
      .select()
      .from(sessionsHeld)
      .where(eq(sessionsHeld.courseId, courseId))
      .orderBy(desc(sessionsHeld.heldOn), desc(sessionsHeld.id))
  ]);
  const marks = held.length
    ? await db
        .select()
        .from(presence)
        .where(
          inArray(
            presence.sessionId,
            held.map(row => row.id)
          )
        )
    : [];
  const now = new Date();
  return {
    sessions: held.map(({ code, codeUntil, ...row }) => ({
      ...row,
      code: codeUntil && codeUntil > now ? code : null,
      codeUntil: codeUntil && codeUntil > now ? codeUntil : null
    })),
    students: students.map(student => {
      const own = held.map(row => marks.find(mark => mark.sessionId === row.id && mark.userId === student.id));
      return {
        ...student,
        marks: own.map(mark => (mark ? { status: mark.status, note: mark.note, bySelf: mark.bySelf } : null)),
        percent: shareThere(own.map(mark => mark?.status ?? null))
      };
    })
  };
}
export type Attendance = Awaited<ReturnType<typeof overview>>;

async function held(user: CurrentUser, id: number) {
  const [row] = await db.select().from(sessionsHeld).where(eq(sessionsHeld.id, id));
  if (!row) throw notFound('This lecture');
  await courseFor(user, row.courseId, 'teach');
  return row;
}

// Four letters can be guessed, so nobody gets many tries.
const guesses = new FailureLimiter(8, 10 * 60_000);

export const attendanceRoutes = Router()
  .get(
    '/courses/:id/attendance',
    route({ params: idParam }, async ({ params, user }) => {
      await courseFor(user, params.id, 'teach');
      return overview(params.id);
    })
  )
  .post(
    '/courses/:id/attendance',
    route(
      { params: idParam, body: z.object({ heldOn: day, topic: text(160).default('') }), status: 201 },
      async ({ params, body, user }) => {
        await courseFor(user, params.id, 'teach');
        const [row] = await db
          .insert(sessionsHeld)
          .values({ ...body, courseId: params.id, createdBy: user.id })
          .returning();
        return { id: row!.id };
      }
    )
  )
  .delete(
    '/attendance/:id',
    route({ params: idParam }, async ({ params, user }) => {
      const row = await held(user, params.id);
      await db.transaction(async tx => {
        await tx.delete(sessionsHeld).where(eq(sessionsHeld.id, params.id));
        await record(tx, user.id, 'deleted an attendance list', 'course', row.courseId, {
          heldOn: row.heldOn,
          topic: row.topic
        });
      });
    })
  )
  .put(
    '/attendance/:id/marks',
    route(
      {
        params: idParam,
        body: z.object({
          marks: z
            .array(
              z.object({
                userId: z.number().int(),
                status: status.nullable(),
                /** Left out, the old note stays. */ note: text(200).optional()
              })
            )
            .min(1)
            .max(1000)
        })
      },
      async ({ params, body, user }) => {
        const row = await held(user, params.id);
        const members = new Set((await studentsOf(row.courseId)).map(student => student.id));
        if (body.marks.some(mark => !members.has(mark.userId))) throw badRequest('Somebody is not in this course.');
        await db.transaction(async tx => {
          const notes = new Map(
            (
              await tx
                .select({ userId: presence.userId, note: presence.note })
                .from(presence)
                .where(eq(presence.sessionId, params.id))
            ).map(mark => [mark.userId, mark.note])
          );
          const gone = body.marks.filter(mark => mark.status === null).map(mark => mark.userId);
          if (gone.length)
            await tx.delete(presence).where(and(eq(presence.sessionId, params.id), inArray(presence.userId, gone)));
          const set = body.marks.flatMap(({ userId, status: value, note }) =>
            value
              ? [{ sessionId: params.id, userId, status: value, note: note ?? notes.get(userId) ?? '', bySelf: false }]
              : []
          );
          if (set.length)
            await tx
              .insert(presence)
              .values(set)
              .onConflictDoUpdate({
                target: [presence.sessionId, presence.userId],
                set: { status: sql`excluded.status`, note: sql`excluded.note`, bySelf: false, markedAt: new Date() }
              });
          await record(tx, user.id, `took attendance on ${row.heldOn}`, 'course', row.courseId, undefined, {
            marked: body.marks.length
          });
        });
      }
    )
  )
  .post(
    '/attendance/:id/code',
    route(
      { params: idParam, body: z.object({ minutes: z.number().int().min(0).max(180) }) },
      async ({ params, body, user }) => {
        await held(user, params.id);
        const codeUntil = new Date(Date.now() + body.minutes * 60_000);
        const code = body.minutes ? newCode(4) : null;
        await db
          .update(sessionsHeld)
          .set({ code, codeUntil: code ? codeUntil : null })
          .where(eq(sessionsHeld.id, params.id));
        return { code, codeUntil: code ? codeUntil : null };
      }
    )
  )

  .get(
    '/courses/:id/my-attendance',
    route({ access: 'student', params: idParam }, async ({ params, user }) => {
      await courseFor(user, params.id, 'view');
      const rows = await db
        .select({
          id: sessionsHeld.id,
          heldOn: sessionsHeld.heldOn,
          topic: sessionsHeld.topic,
          status: presence.status,
          note: presence.note,
          codeUntil: sessionsHeld.codeUntil
        })
        .from(sessionsHeld)
        .leftJoin(presence, and(eq(presence.sessionId, sessionsHeld.id), eq(presence.userId, user.id)))
        .where(eq(sessionsHeld.courseId, params.id))
        .orderBy(desc(sessionsHeld.heldOn), desc(sessionsHeld.id));
      return {
        percent: shareThere(rows.map(row => row.status)),
        sessions: rows.map(({ codeUntil: _c, ...row }) => row),
        open: rows.some(row => row.codeUntil && row.codeUntil > new Date() && row.status !== 'present')
      };
    })
  )
  .post(
    '/courses/:id/check-in',
    route(
      { access: 'student', params: idParam, body: z.object({ code: z.string().max(20) }) },
      async ({ params, body, user }) => {
        await courseFor(user, params.id, 'view');
        const key = `${user.id}`;
        guesses.check(key);
        const [row] = await db
          .select()
          .from(sessionsHeld)
          .where(
            and(
              eq(sessionsHeld.courseId, params.id),
              eq(sessionsHeld.code, cleanCode(body.code)),
              gt(sessionsHeld.codeUntil, new Date())
            )
          );
        if (!row) {
          guesses.fail(key);
          throw new AppError(400, 'wrong', 'This code is wrong or no longer valid.', {
            code: 'This code is wrong or no longer valid.'
          });
        }
        // What a teacher has set by hand stays.
        await db
          .insert(presence)
          .values({ sessionId: row.id, userId: user.id, status: 'present', bySelf: true })
          .onConflictDoNothing();
      }
    )
  );
