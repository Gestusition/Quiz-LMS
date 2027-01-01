import { and, asc, count, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { questionContent } from '../../../shared/questions';
import { db } from '../../db';
import {
  attemptItems,
  attempts,
  courseMembers,
  courses,
  files,
  questions,
  quizzes,
  submissionFiles,
  submissions,
  users,
  work
} from '../../db/schema';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { forPoints, grade, round } from '../../lib/grading';
import { idParam, moment, route, text } from '../../lib/route';
import { record } from '../platform';
import { addUp, closeExpired } from './attempts';
import { inCourses, questionFor } from './questions';
import type { CurrentUser } from '../identity';
import { afterLate } from './work';
import { workFor } from './work-access';

/** Everything that waits for points, one row for each question or worksheet. */
async function waitingFor(user: CurrentUser) {
  await closeExpired();
  const info = {
    workId: work.id,
    title: work.title,
    courseId: courses.id,
    course: courses.title,
    icon: courses.icon,
    color: courses.color
  };
  const [held, answers, sheets] = await Promise.all([
    db
      .select({ ...info, attemptId: attempts.id, person: users.name })
      .from(attempts)
      .innerJoin(users, eq(users.id, attempts.userId))
      .innerJoin(work, eq(work.id, attempts.workId))
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(and(isNotNull(attempts.submittedAt), isNotNull(attempts.heldFor), inCourses(user)))
      .orderBy(asc(attempts.submittedAt)),
    db
      .select({ ...info, questionId: attemptItems.questionId, prompt: questions.prompt, waiting: count() })
      .from(attemptItems)
      .innerJoin(attempts, eq(attempts.id, attemptItems.attemptId))
      .innerJoin(work, eq(work.id, attempts.workId))
      .innerJoin(courses, eq(courses.id, work.courseId))
      .innerJoin(questions, eq(questions.id, attemptItems.questionId))
      .where(and(isNotNull(attempts.submittedAt), isNull(attemptItems.given), inCourses(user)))
      .groupBy(work.id, courses.id, attemptItems.questionId, questions.prompt)
      .orderBy(asc(work.closesAt), asc(attemptItems.questionId)),
    db
      .select({ ...info, waiting: count() })
      .from(submissions)
      .innerJoin(work, eq(work.id, submissions.workId))
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(and(isNotNull(submissions.submittedAt), isNull(submissions.gradedAt), inCourses(user)))
      .groupBy(work.id, courses.id)
      .orderBy(asc(work.closesAt))
  ]);
  return [
    ...held.map(row => ({ ...row, kind: 'check' as const, questionId: null, prompt: null, waiting: 1 })),
    ...answers.map(row => ({ ...row, kind: 'question' as const, attemptId: null, person: null })),
    ...sheets.map(row => ({
      ...row,
      kind: 'worksheet' as const,
      questionId: null,
      prompt: null,
      attemptId: null,
      person: null
    }))
  ];
}
export type Waiting = Awaited<ReturnType<typeof waitingFor>>;

/** All answers to one question of a quiz, so that a teacher grades the same question for everybody. */
async function answersTo(user: CurrentUser, workId: number, questionId: number) {
  const { item, course } = await workFor(user, workId, 'teach');
  await closeExpired(workId);
  const rows = await db
    .select({
      attemptId: attempts.id,
      penalty: attemptItems.penalty,
      position: attemptItems.position,
      userId: users.id,
      name: users.name,
      picture: users.picture,
      number: users.number,
      submittedAt: attempts.submittedAt,
      answer: attemptItems.answer,
      given: attemptItems.given,
      comment: attemptItems.comment,
      rubric: attemptItems.rubric,
      gradedAt: attemptItems.gradedAt,
      byHand: attemptItems.byHand,
      points: attemptItems.points,
      prompt: attemptItems.prompt,
      figure: attemptItems.figure,
      content: attemptItems.content
    })
    .from(attemptItems)
    .innerJoin(attempts, eq(attempts.id, attemptItems.attemptId))
    .innerJoin(users, eq(users.id, attempts.userId))
    .where(and(eq(attempts.workId, workId), eq(attemptItems.questionId, questionId), isNotNull(attempts.submittedAt)))
    .orderBy(sql`${attemptItems.given} is not null`, asc(users.name), asc(attempts.number));
  const first = rows[0];
  return {
    work: { id: item.id, title: item.title },
    course: { id: course.id, title: course.title, icon: course.icon, color: course.color },
    question: first
      ? { id: questionId, prompt: first.prompt, figure: first.figure, content: first.content, points: first.points }
      : null,
    answers: rows.map(({ prompt: _p, figure: _f, content, points: most, penalty, ...row }) => ({
      ...row,
      /** What the computer would give, where it could. */ suggested:
        content.kind === 'essay' ? null : Math.max(0, grade(content, row.answer ?? null, most, penalty) ?? 0)
    }))
  };
}
export type Answers = Awaited<ReturnType<typeof answersTo>>;

const points = z.number().min(0).max(100_000).multipleOf(0.01);

export async function results(user: CurrentUser, workId: number) {
  const { item, quiz } = await workFor(user, workId, 'teach');
  if (!quiz) throw notFound('This quiz');
  await closeExpired(workId);
  const [rows, items] = await Promise.all([
    db
      .select({
        attemptId: attempts.id,
        userId: users.id,
        name: users.name,
        picture: users.picture,
        number: users.number,
        attempt: attempts.number,
        score: attempts.score,
        maxScore: attempts.maxScore,
        held: sql<boolean>`${attempts.heldFor} is not null`,
        startedAt: attempts.startedAt,
        submittedAt: attempts.submittedAt
      })
      .from(attempts)
      .innerJoin(users, eq(users.id, attempts.userId))
      .where(and(eq(attempts.workId, workId), isNotNull(attempts.submittedAt)))
      .orderBy(asc(users.name), asc(attempts.number)),
    db
      .select({
        questionId: attemptItems.questionId,
        prompt: questions.prompt,
        answers: count(),
        empty: sql<number>`count(*) filter (where ${attemptItems.answer} is null)`.mapWith(Number),
        waiting: sql<number>`count(*) filter (where ${attemptItems.given} is null)`.mapWith(Number),
        right: sql<
          number | null
        >`round(100 * avg(greatest(${attemptItems.given}, 0) / ${attemptItems.points}))`.mapWith(Number)
      })
      .from(attemptItems)
      .innerJoin(attempts, eq(attempts.id, attemptItems.attemptId))
      .innerJoin(questions, eq(questions.id, attemptItems.questionId))
      .where(and(eq(attempts.workId, workId), isNotNull(attempts.submittedAt)))
      .groupBy(attemptItems.questionId, questions.prompt)
      .orderBy(asc(attemptItems.questionId))
  ]);
  return {
    work: { id: item.id, title: item.title, closesAt: item.closesAt, points: item.points },
    results: quiz.results,
    releasedAt: quiz.releasedAt,
    attempts: rows,
    questions: items
  };
}
export type Results = Awaited<ReturnType<typeof results>>;

async function sheetsOf(user: CurrentUser, workId: number) {
  const { item, worksheet, course } = await workFor(user, workId, 'teach');
  if (!worksheet) throw notFound('This worksheet');
  const [rows, list] = await Promise.all([
    db
      .select({
        userId: users.id,
        name: users.name,
        picture: users.picture,
        number: users.number,
        submission: submissions
      })
      .from(courseMembers)
      .innerJoin(users, eq(users.id, courseMembers.userId))
      .leftJoin(
        submissions,
        and(eq(submissions.userId, users.id), eq(submissions.workId, workId), isNotNull(submissions.submittedAt))
      )
      .where(
        and(eq(courseMembers.courseId, course.id), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt))
      )
      .orderBy(asc(users.name)),
    db
      .select({
        submissionId: submissionFiles.submissionId,
        id: files.id,
        name: files.name,
        mime: files.mime,
        bytes: files.bytes
      })
      .from(submissionFiles)
      .innerJoin(files, eq(files.id, submissionFiles.fileId))
      .innerJoin(submissions, eq(submissions.id, submissionFiles.submissionId))
      .where(and(eq(submissions.workId, workId), isNotNull(submissions.submittedAt)))
      .orderBy(asc(files.id))
  ]);
  return {
    work: {
      id: item.id,
      title: item.title,
      body: item.body,
      points: item.points,
      closesAt: item.closesAt,
      latePenalty: worksheet.latePenalty
    },
    course: { id: course.id, title: course.title, icon: course.icon, color: course.color },
    people: rows.map(({ submission, ...person }) => ({
      ...person,
      submission: submission && {
        ...submission,
        final: afterLate(submission, worksheet.latePenalty),
        files: list.filter(file => file.submissionId === submission.id)
      }
    }))
  };
}
export type Sheets = Awaited<ReturnType<typeof sheetsOf>>;

/** Grades finished attempts again after a teacher corrected the answer key of a question. */
async function regrade(user: CurrentUser, questionId: number) {
  const question = await questionFor(user, questionId);
  const shape = (content: typeof question.content) =>
    JSON.stringify([
      content.kind,
      'options' in content
        ? content.options.map(option => option.id).sort()
        : 'items' in content
          ? content.items.map(step => step.id).sort()
          : 'parts' in content
            ? content.parts.map(part => part.id)
            : 'blanks' in content
              ? Object.keys(content.blanks).sort()
              : null
    ]);
  return db.transaction(async tx => {
    const items = await tx
      .select({ item: attemptItems, submittedAt: attempts.submittedAt })
      .from(attemptItems)
      .innerJoin(attempts, eq(attempts.id, attemptItems.attemptId))
      .where(eq(attemptItems.questionId, questionId))
      .for('update');
    const touched = new Set<number>();
    let skipped = 0;
    for (const { item, submittedAt } of items) {
      if (shape(item.content) !== shape(question.content)) {
        skipped += 1;
        continue;
      }
      // Options keep the order in which this student saw them.
      const content =
        'options' in item.content && 'options' in question.content
          ? questionContent.parse({
              ...question.content,
              options: item.content.options.map(({ id }) =>
                (question.content as typeof item.content & { options: { id: string }[] }).options.find(
                  option => option.id === id
                )
              )
            })
          : forPoints(question.content, question.points, item.points);
      // When the question is no longer graded by hand, the computer does those that still wait.
      const byHand = item.byHand && question.byHand;
      // Points that a teacher gave by hand stay.
      const given =
        submittedAt && !item.gradedAt
          ? grade(content, item.answer ?? null, item.points, item.penalty, byHand)
          : item.given;
      await tx
        .update(attemptItems)
        .set({ content, given, byHand, explanation: question.explanation })
        .where(and(eq(attemptItems.attemptId, item.attemptId), eq(attemptItems.position, item.position)));
      if (submittedAt) touched.add(item.attemptId);
    }
    for (const id of touched) await addUp(tx, id);
    await record(tx, user.id, 'graded a question again', 'question', questionId, undefined, {
      attempts: touched.size,
      skipped
    });
    return { attempts: touched.size, skipped };
  });
}

export const gradingRoutes = Router()
  .get(
    '/to-grade',
    route({ access: ['teacher', 'admin'] }, ({ user }) => waitingFor(user))
  )
  .get(
    '/work/:id/answers',
    route({ params: idParam, query: z.object({ questionId: z.coerce.number().int() }) }, ({ params, query, user }) =>
      answersTo(user, params.id, query.questionId)
    )
  )
  .put(
    '/attempts/:id/items/:position/points',
    route(
      {
        params: idParam.extend({ position: z.coerce.number().int() }),
        body: z.object({
          given: points,
          comment: text(4000).default(''),
          rubric: z.array(z.string().max(12)).max(12).default([])
        })
      },
      async ({ params, body, user }) => {
        const [row] = await db
          .select({ attempt: attempts, item: attemptItems })
          .from(attemptItems)
          .innerJoin(attempts, eq(attempts.id, attemptItems.attemptId))
          .where(and(eq(attemptItems.attemptId, params.id), eq(attemptItems.position, params.position)));
        if (!row) throw notFound('This answer');
        await workFor(user, row.attempt.workId, 'teach');
        if (!row.attempt.submittedAt) throw conflict('The student is still writing.');
        if (body.given > row.item.points)
          throw badRequest(`This question gives at most ${row.item.points} points.`, {
            given: `At most ${row.item.points}`
          });
        await db.transaction(async tx => {
          await tx.select({ id: attempts.id }).from(attempts).where(eq(attempts.id, params.id)).for('update');
          await tx
            .update(attemptItems)
            .set({ ...body, gradedBy: user.id, gradedAt: new Date() })
            .where(and(eq(attemptItems.attemptId, params.id), eq(attemptItems.position, params.position)));
          await addUp(tx, params.id);
          await record(
            tx,
            user.id,
            'gave points',
            'attempt',
            params.id,
            { given: row.item.given, comment: row.item.comment },
            { given: body.given, comment: body.comment }
          );
        });
      }
    )
  )
  .get(
    '/work/:id/results',
    route({ params: idParam }, ({ params, user }) => results(user, params.id))
  )
  .post(
    '/work/:id/release',
    route({ params: idParam, body: z.object({ released: z.boolean() }) }, async ({ params, body, user }) => {
      const { quiz } = await workFor(user, params.id, 'teach');
      if (!quiz) throw notFound('This quiz');
      await db.transaction(async tx => {
        await tx
          .update(quizzes)
          .set({ results: 'by_hand', releasedAt: body.released ? new Date() : null })
          .where(eq(quizzes.workId, params.id));
        await record(tx, user.id, body.released ? 'gave out results' : 'took results back', 'work', params.id);
      });
    })
  )
  /** A teacher has looked at an attempt that was held. From now on its result counts. */
  .post(
    '/attempts/:id/approve',
    route({ params: idParam }, async ({ params, user }) => {
      const [attempt] = await db.select().from(attempts).where(eq(attempts.id, params.id));
      if (!attempt) throw notFound('This attempt');
      await workFor(user, attempt.workId, 'teach');
      await db.transaction(async tx => {
        const [row] = await tx
          .update(attempts)
          .set({ heldFor: null })
          .where(and(eq(attempts.id, params.id), isNotNull(attempts.heldFor)))
          .returning();
        if (!row) throw conflict('This attempt waits for nobody.');
        await addUp(tx, params.id);
        await record(tx, user.id, 'checked an attempt', 'attempt', params.id);
      });
    })
  )
  /** For somebody who handed in by accident or lost the connection for long. */
  .post(
    '/attempts/:id/reopen',
    route({ params: idParam, body: z.object({ endsAt: moment }) }, async ({ params, body, user }) => {
      const [attempt] = await db.select().from(attempts).where(eq(attempts.id, params.id));
      if (!attempt) throw notFound('This attempt');
      await workFor(user, attempt.workId, 'teach');
      if (body.endsAt <= new Date())
        throw badRequest('Choose an end in the future.', { endsAt: 'Choose an end in the future.' });
      await db.transaction(async tx => {
        const [row] = await tx
          .update(attempts)
          .set({ submittedAt: null, score: null, heldFor: null, endsAt: body.endsAt, lastSeenAt: new Date() })
          .where(and(eq(attempts.id, params.id), isNotNull(attempts.submittedAt)))
          .returning();
        if (!row) throw conflict('The student is still writing.');
        await tx
          .update(attemptItems)
          .set({ given: null, gradedAt: null, gradedBy: null, rubric: null, comment: '' })
          .where(eq(attemptItems.attemptId, params.id));
        await record(tx, user.id, 'opened an attempt again', 'attempt', params.id, undefined, { endsAt: body.endsAt });
      });
    })
  )
  .post(
    '/questions/:id/regrade',
    route({ rate: [20, 6], params: idParam }, ({ params, user }) => regrade(user, params.id))
  )

  .get(
    '/work/:id/submissions',
    route({ params: idParam }, ({ params, user }) => sheetsOf(user, params.id))
  )
  /** Gives a hand-in back to change it. The comment says what is missing, and the day it came in still counts. */
  .post(
    '/submissions/:id/return',
    route(
      { params: idParam, body: z.object({ comment: text(8000).pipe(z.string().min(1, 'Say what is to change.')) }) },
      async ({ params, body, user }) => {
        const [submission] = await db.select().from(submissions).where(eq(submissions.id, params.id));
        if (!submission) throw notFound('This hand-in');
        await workFor(user, submission.workId, 'teach');
        await db.transaction(async tx => {
          const [row] = await tx
            .update(submissions)
            .set({ ...body, submittedAt: null, given: null, gradedBy: null, gradedAt: null })
            .where(and(eq(submissions.id, params.id), isNotNull(submissions.submittedAt)))
            .returning();
          if (!row) throw conflict('The student has not handed this in.');
          await record(
            tx,
            user.id,
            'gave a hand-in back',
            'submission',
            params.id,
            { given: submission.given, comment: submission.comment },
            { given: null, comment: row.comment }
          );
        });
      }
    )
  )
  .put(
    '/submissions/:id/points',
    route(
      { params: idParam, body: z.object({ given: points, comment: text(8000).default('') }) },
      async ({ params, body, user }) => {
        const [submission] = await db.select().from(submissions).where(eq(submissions.id, params.id));
        if (!submission) throw notFound('This hand-in');
        const { item } = await workFor(user, submission.workId, 'teach');
        if (body.given > item.points)
          throw badRequest(`This worksheet gives at most ${item.points} points.`, { given: `At most ${item.points}` });
        await db.transaction(async tx => {
          const [row] = await tx
            .update(submissions)
            .set({ ...body, given: round(body.given), gradedBy: user.id, gradedAt: new Date() })
            .where(and(eq(submissions.id, params.id), isNotNull(submissions.submittedAt)))
            .returning();
          if (!row) throw conflict('The student has not handed this in.');
          await record(
            tx,
            user.id,
            'gave points',
            'submission',
            params.id,
            { given: submission.given, comment: submission.comment },
            { given: row.given, comment: row.comment }
          );
        });
      }
    )
  );
