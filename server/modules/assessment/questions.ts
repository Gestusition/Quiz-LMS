import { and, asc, count, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { questionBody } from '../../../shared/questions';
import { fold } from '../../../shared/text';
import { db } from '../../db';
import { attemptItems, attempts, courseMembers, questions, quizQuestions, shares, work } from '../../db/schema';
import { conflict, forbidden, notFound } from '../../lib/errors';
import { round } from '../../lib/grading';
import { idParam, route, text } from '../../lib/route';
import { courseFor, questionReach, type Reach } from '../courses';
import { like } from '../../lib/like';
import type { CurrentUser } from '../identity';

const listQuery = z.object({
  q: text(100).default(''),
  topic: text(60).optional(),
  state: z.enum(['used', 'unused', 'hard']).optional()
});
/** A question is hard when the class gets less than this share of its points. */
const HARD = 30;

/** How often a question was used, and which share of its points students got, in percent. */
const usage = db.$with('usage').as(
  db
    .select({
      questionId: attemptItems.questionId,
      answers: count().as('answers'),
      right: sql<number>`round(100 * avg(greatest(${attemptItems.given}, 0) / ${attemptItems.points}))`
        .mapWith(Number)
        .as('right_share')
    })
    .from(attemptItems)
    .innerJoin(attempts, eq(attempts.id, attemptItems.attemptId))
    .where(and(isNotNull(attempts.submittedAt), isNotNull(attemptItems.given)))
    .groupBy(attemptItems.questionId)
);
const quizCount = sql<number>`(select count(*) from ${quizQuestions} x where x.question_id = ${questions}.id)`.mapWith(
  Number
);

export const listQuestions = async (courseId: number, { q, topic, state }: z.infer<typeof listQuery>) => {
  const rows = await db
    .with(usage)
    .select({
      id: questions.id,
      topic: questions.topic,
      prompt: questions.prompt,
      kind: sql<string>`${questions.content}->>'kind'`,
      level: questions.level,
      points: questions.points,
      quizzes: quizCount,
      answers: sql<number>`coalesce(${usage.answers}, 0)`.mapWith(Number),
      right: usage.right,
      updatedAt: questions.updatedAt
    })
    .from(questions)
    .leftJoin(usage, eq(usage.questionId, questions.id))
    .where(
      and(
        eq(questions.courseId, courseId),
        isNull(questions.archivedAt),
        topic === undefined ? undefined : eq(questions.topic, topic),
        q ? or(ilike(questions.prompt, like(q)), ilike(questions.topic, like(q))) : undefined,
        state === 'used'
          ? sql`${quizCount} > 0`
          : state === 'unused'
            ? sql`${quizCount} = 0`
            : state === 'hard'
              ? sql`${usage.right} < ${HARD}`
              : undefined
      )
    )
    .orderBy(desc(questions.updatedAt), desc(questions.id))
    .limit(1000);
  const topics = await db
    .select({ topic: questions.topic, count: count() })
    .from(questions)
    .where(and(eq(questions.courseId, courseId), isNull(questions.archivedAt)))
    .groupBy(questions.topic)
    .orderBy(asc(questions.topic));
  return { items: rows, topics };
};
export type QuestionList = Awaited<ReturnType<typeof listQuestions>>;

/** The question, for teachers of its course and, where `need` allows it, for those with whom it is shared. */
export async function questionFor(user: CurrentUser, id: number, need: Reach = 'own') {
  const [question] = await db.select().from(questions).where(eq(questions.id, id));
  const reach = question && (await questionReach(user, question));
  if (!reach) throw notFound('This question');
  const order: Reach[] = ['read', 'edit', 'own'];
  if (order.indexOf(reach) < order.indexOf(need)) throw forbidden();
  return { ...question, reach };
}

async function getQuestion(user: CurrentUser, id: number) {
  const question = await questionFor(user, id, 'read');
  const [[stats], usedIn, picks] = await Promise.all([
    db.with(usage).select({ answers: usage.answers, right: usage.right }).from(usage).where(eq(usage.questionId, id)),
    db
      .select({ id: work.id, title: work.title, publishedAt: work.publishedAt })
      .from(quizQuestions)
      .innerJoin(work, eq(work.id, quizQuestions.workId))
      .where(eq(quizQuestions.questionId, id))
      .orderBy(desc(work.id)),
    // For questions with options: how many picked each of them.
    db
      .select({ option: sql<string>`pick`, count: count() })
      .from(
        sql`${attemptItems} i join ${attempts} a on a.id = i.attempt_id and a.submitted_at is not null
        cross join lateral jsonb_array_elements_text(case jsonb_typeof(i.answer) when 'array' then i.answer when 'string' then jsonb_build_array(i.answer) else '[]' end) pick`
      )
      .where(sql`i.question_id = ${id} and i.content->>'kind' in ('choice', 'choices')`)
      .groupBy(sql`pick`)
  ]);
  return {
    ...question,
    answers: Number(stats?.answers ?? 0),
    right: stats?.right ?? null,
    // The quizzes of a course are not for guests.
    usedIn: question.reach === 'own' ? usedIn : [],
    picks: Object.fromEntries(picks.map(row => [row.option, row.count]))
  };
}
export type Question = Awaited<ReturnType<typeof getQuestion>>;

export const questionRoutes = Router()
  .get(
    '/courses/:id/questions',
    route({ rate: [60, 60], params: idParam, query: listQuery }, async ({ params, query, user }) => {
      await courseFor(user, params.id, 'teach');
      return listQuestions(params.id, query);
    })
  )
  /** Renames a topic. With a name that is there already, the two become one. */
  .patch(
    '/courses/:id/topics',
    route({ params: idParam, body: z.object({ from: text(60), to: text(60) }) }, async ({ params, body, user }) => {
      await courseFor(user, params.id, 'teach');
      await db.transaction(async tx => {
        await tx
          .update(questions)
          .set({ topic: body.to, updatedAt: sql`${questions.updatedAt}` })
          .where(and(eq(questions.courseId, params.id), eq(questions.topic, body.from)));
        // Who may see the topic may see it under its new name. Two shares that meet become one, with the wider one left.
        const given = await tx
          .select()
          .from(shares)
          .where(and(eq(shares.courseId, params.id), inArray(shares.topic, [body.from, body.to])))
          .for('update');
        for (const share of body.from === body.to ? [] : given.filter(row => row.topic === body.from)) {
          const other = given.find(row => row.topic === body.to && row.userId === share.userId);
          if (!other) {
            await tx.update(shares).set({ topic: body.to }).where(eq(shares.id, share.id));
            continue;
          }
          await tx.delete(shares).where(eq(shares.id, share.id));
          if (share.canEdit) await tx.update(shares).set({ canEdit: true }).where(eq(shares.id, other.id));
        }
      });
      return listQuestions(params.id, { q: '' });
    })
  )
  /** Several at once, such as those of the assistant. What the bank has already stays single, and a draft can take them all. */
  .post(
    '/courses/:id/questions/many',
    route(
      {
        params: idParam,
        body: z.object({
          questions: z.array(questionBody).min(1).max(50),
          workId: z.number().int().nullable().default(null)
        }),
        status: 201
      },
      async ({ params, body, user }) => {
        await courseFor(user, params.id, 'teach');
        return db.transaction(async tx => {
          const known = new Map(
            (
              await tx
                .select({ id: questions.id, prompt: questions.prompt })
                .from(questions)
                .where(and(eq(questions.courseId, params.id), isNull(questions.archivedAt)))
            ).map(row => [fold(row.prompt), row.id])
          );
          const ids: number[] = [];
          let added = 0;
          for (const question of body.questions) {
            let id = known.get(fold(question.prompt));
            if (id === undefined) {
              [{ id }] = (await tx
                .insert(questions)
                .values({ ...question, courseId: params.id, createdBy: user.id })
                .returning({ id: questions.id })) as [{ id: number }];
              added += 1;
              known.set(fold(question.prompt), id);
            }
            ids.push(id);
          }
          if (body.workId !== null) {
            const [item] = await tx
              .select()
              .from(work)
              .where(and(eq(work.id, body.workId), eq(work.courseId, params.id), eq(work.kind, 'quiz')))
              .for('update');
            if (!item) throw notFound('This quiz');
            if (
              (await tx.select({ id: attempts.id }).from(attempts).where(eq(attempts.workId, item.id)).limit(1)).length
            )
              throw conflict('Students have started. The list of questions is fixed now.');
            const there = await tx
              .select({ id: quizQuestions.questionId, points: quizQuestions.points, position: quizQuestions.position })
              .from(quizQuestions)
              .where(eq(quizQuestions.workId, item.id));
            const fresh = [...new Set(ids)].filter(id => !there.some(row => row.id === id));
            const last = Math.max(0, ...there.map(row => row.position));
            const pointsOf = new Map(ids.map((id, index) => [id, body.questions[index]!.points]));
            if (fresh.length)
              await tx
                .insert(quizQuestions)
                .values(
                  fresh.map((questionId, index) => ({
                    workId: item.id,
                    questionId,
                    points: pointsOf.get(questionId)!,
                    position: last + index + 1
                  }))
                );
            await tx
              .update(work)
              .set({
                points: round(
                  [...there.map(row => row.points), ...fresh.map(id => pointsOf.get(id)!)].reduce(
                    (sum, points) => sum + points,
                    0
                  )
                )
              })
              .where(eq(work.id, item.id));
          }
          return { ids, added };
        });
      }
    )
  )
  .post(
    '/courses/:id/questions',
    route({ params: idParam, body: questionBody, status: 201 }, async ({ params, body, user }) => {
      const reach = await questionReach(user, { id: null, courseId: params.id, topic: body.topic });
      if (reach !== 'own' && reach !== 'edit') await courseFor(user, params.id, 'teach');
      const [row] = await db
        .insert(questions)
        .values({ ...body, courseId: params.id, createdBy: user.id })
        .returning();
      return getQuestion(user, row!.id);
    })
  )
  /** Copies of questions from other courses, which the own class can use and change. */
  .post(
    '/courses/:id/questions/copies',
    route(
      {
        access: ['teacher', 'admin'],
        params: idParam,
        body: z.object({ ids: z.array(z.number().int()).min(1).max(300) }),
        status: 201
      },
      async ({ params, body, user }) => {
        await courseFor(user, params.id, 'teach');
        const found = await Promise.all([...new Set(body.ids)].map(id => questionFor(user, id, 'read')));
        await db
          .insert(questions)
          .values(
            found.map(({ id: _id, createdAt: _c, updatedAt: _u, archivedAt: _a, reach: _r, ...source }) => ({
              ...source,
              courseId: params.id,
              createdBy: user.id
            }))
          );
        return { added: found.length };
      }
    )
  )
  /** The questions that one share opens. */
  .get(
    '/my/shares/:id/questions',
    route({ access: 'teacher', params: idParam }, async ({ params, user }) => {
      const [share] = await db
        .select()
        .from(shares)
        .where(and(eq(shares.id, params.id), eq(shares.userId, user.id)));
      if (!share) throw notFound('This share');
      const { items } = await listQuestions(share.courseId, { q: '', topic: share.topic ?? undefined });
      const inQuiz =
        share.workId === null
          ? null
          : new Set(
              (
                await db
                  .select({ id: quizQuestions.questionId })
                  .from(quizQuestions)
                  .where(eq(quizQuestions.workId, share.workId))
              ).map(row => row.id)
            );
      return items.filter(
        row => (share.questionId === null || row.id === share.questionId) && (!inQuiz || inQuiz.has(row.id))
      );
    })
  )
  .get(
    '/questions/:id',
    route({ params: idParam }, ({ params, user }) => getQuestion(user, params.id))
  )
  .put(
    '/questions/:id',
    route({ params: idParam, body: questionBody }, async ({ params, body, user }) => {
      const { reach, topic } = await questionFor(user, params.id, 'edit');
      // A guest keeps the topic, which may be what lets them in.
      await db
        .update(questions)
        .set(reach === 'own' ? body : { ...body, topic })
        .where(eq(questions.id, params.id));
      return getQuestion(user, params.id);
    })
  )
  .post(
    '/questions/:id/copy',
    route(
      { params: idParam, body: z.object({ courseId: z.number().int().optional() }), status: 201 },
      async ({ params, body, user }) => {
        const {
          id: _id,
          createdAt: _c,
          updatedAt: _u,
          archivedAt: _a,
          reach: _r,
          ...source
        } = await questionFor(user, params.id, 'read');
        const courseId = body.courseId ?? source.courseId;
        await courseFor(user, courseId, 'teach');
        const [row] = await db
          .insert(questions)
          .values({ ...source, courseId, createdBy: user.id })
          .returning();
        return getQuestion(user, row!.id);
      }
    )
  )
  .delete(
    '/questions/:id',
    route({ params: idParam }, async ({ params, user }) => {
      await questionFor(user, params.id);
      await db.transaction(async tx => {
        await tx.select({ id: questions.id }).from(questions).where(eq(questions.id, params.id)).for('update');
        const [quiz] = await tx
          .select({ id: quizQuestions.workId })
          .from(quizQuestions)
          .where(eq(quizQuestions.questionId, params.id))
          .limit(1);
        const [item] = await tx
          .select({ id: attemptItems.attemptId })
          .from(attemptItems)
          .where(eq(attemptItems.questionId, params.id))
          .limit(1);
        // Quizzes and old attempts keep a question that they used. It only leaves the bank.
        if (quiz || item) await tx.update(questions).set({ archivedAt: new Date() }).where(eq(questions.id, params.id));
        else await tx.delete(questions).where(eq(questions.id, params.id));
      });
    })
  );

export const coursesTaughtBy = (userId: number) =>
  db
    .select({ id: courseMembers.courseId })
    .from(courseMembers)
    .where(and(eq(courseMembers.userId, userId), eq(courseMembers.role, 'teacher'), isNull(courseMembers.leftAt)));
export const inCourses = (user: CurrentUser) =>
  user.role === 'admin' ? undefined : inArray(work.courseId, coursesTaughtBy(user.id));
