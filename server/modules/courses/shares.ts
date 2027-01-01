import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import { activity, courses, questions, quizQuestions, shares, users, work } from '../../db/schema';
import { badRequest, notFound } from '../../lib/errors';
import { idParam, required, route, text } from '../../lib/route';
import { courseFor, teaches } from './access';
import { record } from '../platform';
import type { CurrentUser } from '../identity';

/**
 * A teacher can let a teacher of other courses into a question bank, one topic, one question or one quiz.
 * Reading means looking and copying. Nobody gets to students, answers or grades this way.
 */
export type Reach = 'own' | 'edit' | 'read';

const given = (user: CurrentUser, courseId: number) =>
  user.role === 'teacher'
    ? db
        .select()
        .from(shares)
        .where(and(eq(shares.userId, user.id), eq(shares.courseId, courseId)))
    : Promise.resolve([]);
const best = (rows: { canEdit: boolean }[]): Reach | null =>
  rows.length ? (rows.some(row => row.canEdit) ? 'edit' : 'read') : null;
const isBank = (row: typeof shares.$inferSelect) =>
  row.topic === null && row.questionId === null && row.workId === null;

export async function questionReach(
  user: CurrentUser,
  question: { id: number | null; courseId: number; topic: string }
): Promise<Reach | null> {
  if (await teaches(user, question.courseId)) return 'own';
  const rows = await given(user, question.courseId);
  const direct = best(
    rows.filter(
      row => isBank(row) || row.topic === question.topic || (question.id !== null && row.questionId === question.id)
    )
  );
  const quizzes = rows.flatMap(row => row.workId ?? []);
  if (direct || question.id === null || !quizzes.length) return direct;
  // Who was given a quiz can read its questions.
  const [used] = await db
    .select({ id: quizQuestions.workId })
    .from(quizQuestions)
    .where(and(eq(quizQuestions.questionId, question.id), inArray(quizQuestions.workId, quizzes)))
    .limit(1);
  return used ? 'read' : null;
}
export async function workReach(user: CurrentUser, item: { id: number; courseId: number }): Promise<Reach | null> {
  if (await teaches(user, item.courseId)) return 'own';
  return best((await given(user, item.courseId)).filter(row => row.workId === item.id));
}

const what = {
  id: shares.id,
  courseId: shares.courseId,
  topic: shares.topic,
  questionId: shares.questionId,
  workId: shares.workId,
  canEdit: shares.canEdit,
  createdAt: shares.createdAt,
  question: questions.prompt,
  work: work.title
};

/** What the course gave to others, and how that came about. */
async function sharesIn(courseId: number) {
  const [rows, history] = await Promise.all([
    db
      .select({
        ...what,
        userId: users.id,
        name: users.name,
        picture: users.picture,
        number: users.number,
        email: users.email
      })
      .from(shares)
      .innerJoin(users, eq(users.id, shares.userId))
      .leftJoin(questions, eq(questions.id, shares.questionId))
      .leftJoin(work, eq(work.id, shares.workId))
      .where(eq(shares.courseId, courseId))
      .orderBy(asc(users.name), asc(shares.id)),
    db
      .select({
        id: activity.id,
        action: activity.action,
        before: activity.before,
        after: activity.after,
        at: activity.createdAt,
        actor: users.name
      })
      .from(activity)
      .leftJoin(users, eq(users.id, activity.actorId))
      .where(and(eq(activity.target, 'share'), eq(activity.targetId, courseId)))
      .orderBy(desc(activity.id))
      .limit(50)
  ]);
  return { items: rows, history };
}
export type Shares = Awaited<ReturnType<typeof sharesIn>>;

const sharedWithMe = (user: CurrentUser) =>
  db
    .select({
      ...what,
      course: courses.title,
      icon: courses.icon,
      color: courses.color,
      by: sql<string | null>`(select name from users u where u.id = ${shares.createdBy})`
    })
    .from(shares)
    .innerJoin(courses, eq(courses.id, shares.courseId))
    .leftJoin(questions, eq(questions.id, shares.questionId))
    .leftJoin(work, eq(work.id, shares.workId))
    .where(eq(shares.userId, user.id))
    .orderBy(asc(courses.title), asc(shares.id));
export type SharedWithMe = Awaited<ReturnType<typeof sharedWithMe>>;

const shareBody = z.object({
  /** The number or the email of the other teacher. */
  who: required(200),
  topic: text(60).nullable().default(null),
  questionId: z.number().int().nullable().default(null),
  workId: z.number().int().nullable().default(null),
  canEdit: z.boolean().default(false)
});
const label = (body: { topic: string | null; questionId: number | null; workId: number | null }) =>
  body.workId !== null
    ? { quiz: body.workId }
    : body.questionId !== null
      ? { question: body.questionId }
      : body.topic !== null
        ? { topic: body.topic }
        : { bank: true };

export const shareRoutes = Router()
  .get(
    '/courses/:id/shares',
    route({ access: ['teacher', 'admin'], params: idParam }, async ({ params, user }) => {
      await courseFor(user, params.id, 'teach');
      return sharesIn(params.id);
    })
  )
  /** Giving the same thing again changes between reading and editing. */
  .post(
    '/courses/:id/shares',
    route(
      { access: ['teacher', 'admin'], params: idParam, body: shareBody, status: 201 },
      async ({ params, body: { who, ...body }, user }) => {
        await courseFor(user, params.id, 'teach');
        if ([body.topic, body.questionId, body.workId].filter(value => value !== null).length > 1)
          throw badRequest('Share one thing at a time.');
        const [person] = await db
          .select()
          .from(users)
          .where(
            and(
              eq(users.role, 'teacher'),
              users.active,
              or(sql`lower(${users.email}) = lower(${who})`, sql`lower(${users.number}) = lower(${who})`)
            )
          );
        if (!person)
          throw badRequest('No teacher has this number or email.', { who: 'No teacher has this number or email.' });
        if (await teaches(person, params.id))
          throw badRequest(`${person.name} teaches this course already.`, {
            who: `${person.name} teaches this course already.`
          });
        if (body.questionId !== null) {
          const [question] = await db
            .select({ id: questions.id })
            .from(questions)
            .where(
              and(eq(questions.id, body.questionId), eq(questions.courseId, params.id), isNull(questions.archivedAt))
            );
          if (!question) throw notFound('This question');
        }
        if (body.workId !== null) {
          const [quiz] = await db
            .select({ id: work.id })
            .from(work)
            .where(and(eq(work.id, body.workId), eq(work.courseId, params.id), eq(work.kind, 'quiz')));
          if (!quiz) throw notFound('This quiz');
        }
        const same = and(
          eq(shares.courseId, params.id),
          eq(shares.userId, person.id),
          body.topic === null ? isNull(shares.topic) : eq(shares.topic, body.topic),
          body.questionId === null ? isNull(shares.questionId) : eq(shares.questionId, body.questionId),
          body.workId === null ? isNull(shares.workId) : eq(shares.workId, body.workId)
        );
        await db.transaction(async tx => {
          await tx.execute(sql`select pg_advisory_xact_lock(${params.id}, ${person.id})`);
          const [old] = await tx.select().from(shares).where(same);
          if (old?.canEdit === body.canEdit) return;
          if (old) await tx.update(shares).set({ canEdit: body.canEdit }).where(eq(shares.id, old.id));
          else await tx.insert(shares).values({ ...body, courseId: params.id, userId: person.id, createdBy: user.id });
          const detail = { ...label(body), with: person.name };
          await record(
            tx,
            user.id,
            old ? 'changed what is shared' : 'shared with a teacher',
            'share',
            params.id,
            undefined,
            { ...detail, canEdit: body.canEdit }
          );
        });
        return sharesIn(params.id);
      }
    )
  )
  /** A teacher of the course takes it back, or the other one does not want it any more. */
  .delete(
    '/shares/:id',
    route({ access: ['teacher', 'admin'], params: idParam }, async ({ params, user }) => {
      const [row] = await db
        .select({ share: shares, name: users.name })
        .from(shares)
        .innerJoin(users, eq(users.id, shares.userId))
        .where(eq(shares.id, params.id));
      if (!row || (row.share.userId !== user.id && !(await teaches(user, row.share.courseId))))
        throw notFound('This share');
      await db.transaction(async tx => {
        await tx.delete(shares).where(eq(shares.id, params.id));
        await record(tx, user.id, 'took back a share', 'share', row.share.courseId, {
          ...label(row.share),
          with: row.name,
          canEdit: row.share.canEdit
        });
      });
    })
  )
  .get(
    '/my/shares',
    route({ access: 'teacher' }, ({ user }) => sharedWithMe(user))
  );
