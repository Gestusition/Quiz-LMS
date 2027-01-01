import { record } from '../platform';
import { and, asc, count, desc, eq, inArray, isNull, lt, max, sql } from 'drizzle-orm';
import { Router, type Request } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { isEmptyAnswer, withoutKey, type OpenContent } from '../../../shared/content';
import { answerValue } from '../../../shared/questions';
import { db, type Tx } from '../../db';
import {
  attemptItems,
  attempts,
  courseMembers,
  extraTime,
  questions,
  quizQuestions,
  quizzes,
  users,
  work
} from '../../db/schema';
import { AppError, conflict, forbidden, notFound } from '../../lib/errors';
import { grade, forPoints, penaltyFor, round, shuffled } from '../../lib/grading';
import { idParam, route } from '../../lib/route';
import { refuseBlocked, reviewFor, type CurrentUser } from '../identity';
import { changesIn } from './changes';
import { workFor } from './work-access';

/** An answer that was typed in time may still be on its way for this long. */
const GRACE_MS = 10_000;

/** When the time of an attempt is over: after the minutes of the quiz or when it closes, whichever comes first. */
const endOf = (startedAt: Date, quiz: { minutes: number | null }, closesAt: Date | null, extra: number) => {
  const ends = [
    quiz.minutes === null ? null : startedAt.getTime() + (quiz.minutes + extra) * 60_000,
    closesAt === null ? null : closesAt.getTime() + extra * 60_000
  ].filter(time => time !== null);
  return ends.length ? new Date(Math.min(...ends)) : null;
};

const extraFor = async (tx: Tx, workId: number, userId: number) => {
  const [row] = await tx
    .select({ always: users.extraMinutes, here: extraTime.minutes })
    .from(users)
    .leftJoin(extraTime, and(eq(extraTime.userId, users.id), eq(extraTime.workId, workId)))
    .where(eq(users.id, userId));
  return (row?.always ?? 0) + (row?.here ?? 0);
};

/** Call this after the closing time, the minutes or the extra time of a quiz changed. */
export async function moveEnds(tx: Tx, workId: number) {
  const [quiz] = await tx
    .select({ minutes: quizzes.minutes, closesAt: work.closesAt })
    .from(quizzes)
    .innerJoin(work, eq(work.id, quizzes.workId))
    .where(eq(quizzes.workId, workId));
  if (!quiz) return;
  for (const attempt of await tx
    .select()
    .from(attempts)
    .where(and(eq(attempts.workId, workId), isNull(attempts.submittedAt)))
    .for('update')) {
    const endsAt = endOf(attempt.startedAt, quiz, quiz.closesAt, await extraFor(tx, workId, attempt.userId));
    await tx.update(attempts).set({ endsAt }).where(eq(attempts.id, attempt.id));
  }
}

/** Adds up the points. The score stays empty while an answer waits for a teacher. */
export async function addUp(tx: Tx, attemptId: number) {
  const items = await tx
    .select({ given: attemptItems.given })
    .from(attemptItems)
    .where(eq(attemptItems.attemptId, attemptId));
  const [attempt] = await tx.select({ heldFor: attempts.heldFor }).from(attempts).where(eq(attempts.id, attemptId));
  const waiting = attempt!.heldFor !== null || items.some(item => item.given === null);
  const score = waiting ? null : Math.max(0, round(items.reduce((sum, item) => sum + item.given!, 0)));
  await tx.update(attempts).set({ score }).where(eq(attempts.id, attemptId));
}

/** Hands an attempt in. What was saved is what counts, and doing it twice changes nothing. */
async function finish(tx: Tx, attemptId: number) {
  const [attempt] = await tx.select().from(attempts).where(eq(attempts.id, attemptId)).for('update');
  if (!attempt || attempt.submittedAt) return;
  for (const item of await tx.select().from(attemptItems).where(eq(attemptItems.attemptId, attemptId))) {
    const given = grade(item.content, item.answer ?? null, item.points, item.penalty, item.byHand);
    await tx
      .update(attemptItems)
      .set({ given })
      .where(and(eq(attemptItems.attemptId, attemptId), eq(attemptItems.position, item.position)));
  }
  const now = new Date();
  const [item] = await tx
    .select({ courseId: work.courseId, title: work.title })
    .from(work)
    .where(eq(work.id, attempt.workId));
  const late = attempt.endsAt !== null && attempt.endsAt < now;
  await record(
    tx,
    attempt.userId,
    `${late ? 'ran out of time in' : 'handed in'} ${item!.title}`,
    'student',
    attempt.workId
  );
  const heldFor = await reviewFor(tx, attempt.userId, item!.courseId, attempt.workId);
  await tx
    .update(attempts)
    .set({ heldFor, submittedAt: late ? attempt.endsAt : now })
    .where(eq(attempts.id, attemptId));
  await addUp(tx, attemptId);
}

/** Hands in every attempt whose time is over. Runs every few seconds and before anybody looks at results. */
export async function closeExpired(workId?: number) {
  const over = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(
      and(
        isNull(attempts.submittedAt),
        lt(attempts.endsAt, new Date(Date.now() - GRACE_MS)),
        workId === undefined ? undefined : eq(attempts.workId, workId)
      )
    );
  for (const { id } of over) await db.transaction(tx => finish(tx, id));
  return over.length;
}

const sebHash = (address: string, key: string) =>
  createHash('sha256')
    .update(address + key)
    .digest('hex');
/**
 * Safe Exam Browser signs addresses with the key of its settings. On Windows that is the address of each request. On
 * Mac and iPad it is the address of the page, which the page sends along, and it has to be a page of this server.
 */
function checkSeb(req: Request, key: string | null) {
  if (!key) return;
  const host = req.get('host');
  if (req.get('x-safeexambrowser-configkeyhash') === sebHash(`${req.protocol}://${host}${req.originalUrl}`, key))
    return;
  const page = req.get('x-seb-page') ?? '';
  if (URL.canParse(page) && new URL(page).host === host && req.get('x-seb-hash') === sebHash(page, key)) return;
  throw new AppError(
    403,
    'seb',
    'This quiz opens in Safe Exam Browser only, with the settings that your teacher gave you.'
  );
}

export const resultsVisible = (quiz: { results: string; releasedAt: Date | null }, closesAt: Date | null) => {
  if (quiz.results === 'by_hand') return quiz.releasedAt !== null;
  return quiz.results === 'at_once' || closesAt === null || closesAt <= new Date();
};

async function start(user: CurrentUser, workId: number, req: Request) {
  const { item, course, quiz } = await workFor(user, workId, 'view');
  if (!quiz) throw notFound('This quiz');
  checkSeb(req, quiz.sebKey);
  // A teacher who tries a quiz does so on a page of its own, which saves nothing.
  if (course.teaches) throw forbidden('Only students can take this quiz.');
  await closeExpired(workId);
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(${workId}, ${user.id})`);
    const old = await tx
      .select({ id: attempts.id, submittedAt: attempts.submittedAt })
      .from(attempts)
      .where(and(eq(attempts.workId, workId), eq(attempts.userId, user.id)));
    const open = old.find(attempt => !attempt.submittedAt);
    if (open) return { id: open.id };
    await refuseBlocked(tx, user.id, 'quizzes', item.courseId, item.id);

    const now = new Date();
    const extra = await extraFor(tx, workId, user.id);
    if (item.opensAt && item.opensAt > now) throw conflict('This quiz is not open yet.');
    const startedAt = now;
    const endsAt = endOf(startedAt, quiz, item.closesAt, extra);
    if (item.closesAt && item.closesAt.getTime() + extra * 60_000 <= now.getTime())
      throw conflict('This quiz is closed.');
    if (quiz.tries !== null && old.length >= quiz.tries)
      throw conflict(quiz.tries === 1 ? 'You have taken this quiz.' : 'You have no tries left.');

    const list = await tx
      .select({ question: questions, points: quizQuestions.points })
      .from(quizQuestions)
      .innerJoin(questions, eq(questions.id, quizQuestions.questionId))
      .where(eq(quizQuestions.workId, workId))
      .orderBy(asc(quizQuestions.position));
    if (!list.length) throw conflict('This quiz has no questions yet.');
    const [attempt] = await tx
      .insert(attempts)
      .values({
        workId,
        userId: user.id,
        number: old.length + 1,
        startedAt,
        endsAt,
        maxScore: round(list.reduce((sum, row) => sum + row.points, 0))
      })
      .returning();
    await tx.insert(attemptItems).values(
      (quiz.mixQuestions ? shuffled(list) : list).map(({ question, points }, index) => {
        const content = forPoints(question.content, question.points, points);
        const mixed =
          quiz.mixOptions && (content.kind === 'choice' || content.kind === 'choices')
            ? { ...content, options: shuffled(content.options) }
            : content;
        return {
          attemptId: attempt!.id,
          position: index + 1,
          questionId: question.id,
          points,
          penalty: penaltyFor(content, question.penalty, quiz.penalty),
          byHand: question.byHand,
          prompt: question.prompt,
          figure: question.figure,
          content: mixed,
          shownOrder: content.kind === 'order' ? mixedUp(content.items.map(step => step.id)) : null,
          hint: question.hint,
          explanation: question.explanation
        };
      })
    );
    await record(tx, user.id, `started ${item.title}`, 'student', workId);
    return { id: attempt!.id };
  });
}

/** Never the right order, which would give the answer away. */
const mixedUp = (ids: string[]) => {
  const mixed = shuffled(ids);
  return mixed.every((id, index) => id === ids[index]) ? [...mixed.slice(1), mixed[0]!] : mixed;
};

type Item = typeof attemptItems.$inferSelect;

/** What a student sees of a question: without the key, and steps in the mixed order. */
export const openContent = (item: Pick<Item, 'content' | 'shownOrder'>): OpenContent => {
  const open = withoutKey(item.content);
  if (open.kind !== 'order' || !item.shownOrder) return open;
  return { kind: 'order', items: item.shownOrder.map(id => open.items.find(step => step.id === id)!) };
};

const keyOf = ({ content }: Item) => {
  if (content.kind === 'essay') return null;
  if (content.kind !== 'choice' && content.kind !== 'choices') return content;
  // The notes say what the teacher thinks about wrong answers. They are not for students.
  return { ...content, options: content.options.map(({ id, text }) => ({ id, text, note: '' })) };
};

const mine = async (user: CurrentUser, attemptId: number) => {
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
  if (!attempt) throw notFound('This attempt');
  const found = await workFor(user, attempt.workId, 'view');
  if (attempt.userId !== user.id && !found.course.teaches) throw notFound('This attempt');
  return { attempt, ...found, quiz: found.quiz! };
};

async function getAttempt(user: CurrentUser, attemptId: number, req: Request) {
  let { attempt, item, course, quiz } = await mine(user, attemptId);
  if (!course.teaches) checkSeb(req, quiz.sebKey);
  if (!attempt.submittedAt && attempt.endsAt && attempt.endsAt.getTime() + GRACE_MS < Date.now()) {
    await db.transaction(tx => finish(tx, attempt.id));
    ({ attempt } = await mine(user, attemptId));
  }
  const teaches = course.teaches && attempt.userId !== user.id;
  const visible =
    attempt.submittedAt !== null && (teaches || (attempt.heldFor === null && resultsVisible(quiz, item.closesAt)));
  const [change] = visible
    ? (await changesIn([item.courseId], attempt.userId)).filter(row => row.workId === item.id)
    : [];
  const withKey = visible && (teaches || quiz.showKey);
  const [person] = teaches
    ? await db
        .select({ id: users.id, name: users.name, number: users.number })
        .from(users)
        .where(eq(users.id, attempt.userId))
    : [];
  const rows = await db
    .select()
    .from(attemptItems)
    .where(eq(attemptItems.attemptId, attemptId))
    .orderBy(asc(attemptItems.position));
  return {
    id: attempt.id,
    number: attempt.number,
    startedAt: attempt.startedAt,
    endsAt: attempt.endsAt,
    submittedAt: attempt.submittedAt,
    now: new Date(),
    work: { id: item.id, title: item.title, courseId: item.courseId, weekId: item.weekId, closesAt: item.closesAt },
    course: { id: course.id, title: course.title, icon: course.icon, color: course.color },
    person: person ?? null,
    visible,
    releasedLater:
      attempt.submittedAt !== null && !visible
        ? { results: quiz.results, closesAt: item.closesAt, checking: attempt.heldFor !== null }
        : null,
    heldFor: teaches ? attempt.heldFor : null,
    change: change ? { points: change.points, of: item.points, note: change.note } : null,
    score: visible ? attempt.score : null,
    maxScore: attempt.maxScore,
    // While the attempt runs or the results wait, a student gets the questions and the own answers and nothing that helps.
    items:
      attempt.submittedAt && !visible
        ? []
        : rows.map(row => ({
            position: row.position,
            questionId: row.questionId,
            points: row.points,
            prompt: row.prompt,
            figure: row.figure,
            content: openContent(row),
            hint: row.hint,
            answer: row.answer,
            flagged: row.flagged,
            savedAt: row.savedAt,
            result: visible
              ? {
                  given: row.given,
                  comment: row.comment,
                  gradedAt: row.gradedAt,
                  rubric:
                    row.content.kind === 'essay'
                      ? row.content.rubric.map(line => ({ ...line, met: row.rubric?.includes(line.id) ?? false }))
                      : []
                }
              : null,
            key: withKey ? keyOf(row) : null,
            explanation: withKey ? row.explanation : null
          }))
  };
}
export type Attempt = Awaited<ReturnType<typeof getAttempt>>;

const positionParam = idParam.extend({ position: z.coerce.number().int().positive() });
const saveBody = z.object({ answer: answerValue.optional(), flagged: z.boolean().optional() });

/** Locks the attempt so that it cannot be handed in halfway through a save. */
const openAttempt = async (tx: Tx, user: CurrentUser, id: number, lock: 'share' | 'update') => {
  const [attempt] = await tx
    .select()
    .from(attempts)
    .where(and(eq(attempts.id, id), eq(attempts.userId, user.id)))
    .for(lock);
  if (!attempt) throw notFound('This attempt');
  if (attempt.submittedAt) throw new AppError(409, 'handed_in', 'This quiz has been handed in.');
  if (attempt.endsAt && attempt.endsAt.getTime() + GRACE_MS < Date.now())
    throw new AppError(409, 'time_over', 'The time is over. What you saved has been handed in.');
  return attempt;
};

async function save(
  user: CurrentUser,
  { id, position }: z.infer<typeof positionParam>,
  body: z.infer<typeof saveBody>
) {
  return db.transaction(async tx => {
    const attempt = await openAttempt(tx, user, id, 'share');
    const now = new Date();
    const [row] = await tx
      .update(attemptItems)
      .set({
        ...(body.answer !== undefined && { answer: isEmptyAnswer(body.answer) ? null : body.answer, savedAt: now }),
        ...(body.flagged !== undefined && { flagged: body.flagged }),
        position
      })
      .where(and(eq(attemptItems.attemptId, id), eq(attemptItems.position, position)))
      .returning({ savedAt: attemptItems.savedAt });
    if (!row) throw notFound('This question');
    return { savedAt: row.savedAt, endsAt: attempt.endsAt, now };
  });
}

const touch = (id: number, userId: number) =>
  db
    .update(attempts)
    .set({ lastSeenAt: new Date() })
    .where(and(eq(attempts.id, id), eq(attempts.userId, userId)));

export const attemptRoutes = Router()
  .post(
    '/work/:id/attempts',
    route({ rate: [20, 6], access: 'student', params: idParam, status: 201 }, ({ params, user, req }) =>
      start(user, params.id, req)
    )
  )
  .get(
    '/attempts/:id',
    route({ params: idParam }, ({ params, user, req }) => getAttempt(user, params.id, req))
  )
  .put(
    '/attempts/:id/items/:position',
    route({ access: 'student', params: positionParam, body: saveBody }, async ({ params, body, user }) => {
      const saved = await save(user, params, body);
      await touch(params.id, user.id);
      return saved;
    })
  )
  /** Sent every few seconds, so that the teacher sees who lost the connection and the student sees added time. */
  .post(
    '/attempts/:id/ping',
    route({ access: 'student', params: idParam }, async ({ params, user }) => {
      const [attempt] = await touch(params.id, user.id).returning({
        endsAt: attempts.endsAt,
        submittedAt: attempts.submittedAt
      });
      if (!attempt) throw notFound('This attempt');
      return { ...attempt, now: new Date() };
    })
  )
  .post(
    '/attempts/:id/hand-in',
    route({ access: 'student', params: idParam }, async ({ params, user }) => {
      await db.transaction(async tx => {
        const [attempt] = await tx
          .select()
          .from(attempts)
          .where(and(eq(attempts.id, params.id), eq(attempts.userId, user.id)))
          .for('update');
        if (!attempt) throw notFound('This attempt');
        await finish(tx, attempt.id);
      });
    })
  );

/** The attempts of one person in several quizzes, newest first. */
export const attemptsOf = (userId: number, workIds: number[]) =>
  workIds.length
    ? db
        .select({
          id: attempts.id,
          workId: attempts.workId,
          number: attempts.number,
          startedAt: attempts.startedAt,
          endsAt: attempts.endsAt,
          submittedAt: attempts.submittedAt,
          score: attempts.score,
          maxScore: attempts.maxScore,
          held: sql<boolean>`${attempts.heldFor} is not null`,
          answered:
            sql<number>`(select count(*) from ${attemptItems} i where i.attempt_id = ${attempts}.id and i.answer is not null)`.mapWith(
              Number
            )
        })
        .from(attempts)
        .where(and(eq(attempts.userId, userId), inArray(attempts.workId, workIds)))
        .orderBy(desc(attempts.number))
    : Promise.resolve([]);

const CONNECTION_LOST_MS = 60_000;

/** The teacher's view while a quiz runs. It shows how far everybody is, and no answers. */
export async function live(workId: number) {
  await closeExpired(workId);
  const last = db
    .select({ userId: attempts.userId, newest: max(attempts.number).as('newest') })
    .from(attempts)
    .where(eq(attempts.workId, workId))
    .groupBy(attempts.userId)
    .as('last');
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      picture: users.picture,
      number: users.number,
      attemptId: attempts.id,
      startedAt: attempts.startedAt,
      endsAt: attempts.endsAt,
      submittedAt: attempts.submittedAt,
      lastSeenAt: attempts.lastSeenAt,
      answered:
        sql<number>`(select count(*) from ${attemptItems} i where i.attempt_id = ${attempts}.id and i.answer is not null)`.mapWith(
          Number
        )
    })
    .from(work)
    .innerJoin(
      courseMembers,
      and(eq(courseMembers.courseId, work.courseId), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt))
    )
    .innerJoin(users, eq(users.id, courseMembers.userId))
    .leftJoin(last, eq(last.userId, users.id))
    .leftJoin(
      attempts,
      and(eq(attempts.workId, work.id), eq(attempts.userId, users.id), eq(attempts.number, last.newest))
    )
    .where(eq(work.id, workId))
    .orderBy(asc(users.name));
  const [total] = await db.select({ count: count() }).from(quizQuestions).where(eq(quizQuestions.workId, workId));
  const now = Date.now();
  return {
    now: new Date(now),
    questions: total!.count,
    people: rows.map(row => ({
      ...row,
      state: !row.attemptId
        ? ('not_started' as const)
        : row.submittedAt
          ? ('handed_in' as const)
          : now - row.lastSeenAt!.getTime() > CONNECTION_LOST_MS
            ? ('lost' as const)
            : ('writing' as const)
    }))
  };
}
export type Live = Awaited<ReturnType<typeof live>>;

export const hasAttempts = async (tx: Tx, workId: number) =>
  (await tx.select({ id: attempts.id }).from(attempts).where(eq(attempts.workId, workId)).limit(1)).length > 0;
