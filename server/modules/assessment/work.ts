import { and, asc, count, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db, type Tx } from '../../db';
import {
  attempts,
  courseMembers,
  courses,
  extraTime,
  files,
  gradeChanges,
  gradeGroups,
  questions,
  quizQuestions,
  quizzes,
  readingsDone,
  submissionFiles,
  submissions,
  users,
  weeks,
  work,
  worksheets
} from '../../db/schema';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors';
import { round } from '../../lib/grading';
import { idParam, moment, required, route, text } from '../../lib/route';
import { courseFor, workReach, type Reach } from '../courses';
import { record } from '../platform';
import { changesIn } from './changes';
import { clashesOf } from './clashes';
import { attemptsOf, closeExpired, hasAttempts, live, moveEnds, resultsVisible } from './attempts';
import type { CurrentUser } from '../identity';
import { workFor } from './work-access';
import { quizSettings, settingsFrom } from './templates';
import type { QuizSettings } from '../../../shared/quiz';

const score = z.number().min(0).max(100_000).multipleOf(0.01);
const common = {
  title: required(160),
  body: text(20_000),
  weekId: z.number().int().nullable(),
  gradeGroupId: z.number().int().nullable(),
  opensAt: moment.nullable(),
  closesAt: moment.nullable()
};
const quizFields = {
  ...quizSettings,
  sebKey: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[0-9a-f]{64}$/, 'The config key has 64 characters from 0 to 9 and a to f.')
    .nullable()
};
const worksheetFields = {
  latePenalty: score.nullable(),
  helpful: z.array(z.object({ title: required(160), materialId: z.number().int().nullable().default(null) })).max(20)
};
const createBody = z
  .object({ kind: z.enum(['quiz', 'worksheet', 'reading']), templateId: z.number().int(), ...common })
  .partial()
  .required({ kind: true, title: true });
const patchBody = z
  .object({
    ...common,
    points: score,
    quiz: z.object(quizFields).partial(),
    worksheet: z.object(worksheetFields).partial()
  })
  .partial();

/** A quiz of a course where the person teaches, or one that was shared with them. Guests see nothing about students. */
async function quizFor(
  user: CurrentUser,
  id: number,
  need: Reach
): Promise<Awaited<ReturnType<typeof workFor>> & { reach: Reach }> {
  const [item] = await db
    .select({ id: work.id, courseId: work.courseId })
    .from(work)
    .where(and(eq(work.id, id), eq(work.kind, 'quiz')));
  const reach = item && (await workReach(user, item));
  if (!reach || reach === 'own')
    return { ...(await workFor(user, id, need === 'read' ? 'view' : 'teach')), reach: 'own' };
  if (need === 'own' || (need === 'edit' && reach === 'read')) throw forbidden();
  const [row] = await db
    .select({ item: work, quiz: quizzes, course: courses })
    .from(work)
    .innerJoin(quizzes, eq(quizzes.workId, work.id))
    .innerJoin(courses, eq(courses.id, work.courseId))
    .where(eq(work.id, id));
  return { ...row!, worksheet: null, course: { ...row!.course, teaches: true, starred: false }, reach };
}

const inSameCourse = async (courseId: number, body: { weekId?: number | null; gradeGroupId?: number | null }) => {
  if (body.weekId) {
    const [week] = await db
      .select({ id: weeks.id })
      .from(weeks)
      .where(and(eq(weeks.id, body.weekId), eq(weeks.courseId, courseId)));
    if (!week) throw badRequest('This week belongs to another course.');
  }
  if (body.gradeGroupId) {
    const [group] = await db
      .select({ id: gradeGroups.id })
      .from(gradeGroups)
      .where(and(eq(gradeGroups.id, body.gradeGroupId), eq(gradeGroups.courseId, courseId)));
    if (!group) throw badRequest('This grade group belongs to another course.');
  }
};
const inOrder = (times: { opensAt?: Date | null; closesAt?: Date | null }) => {
  if (times.opensAt && times.closesAt && times.closesAt <= times.opensAt) {
    throw badRequest('The end comes after the start.', { closesAt: 'The end comes after the start.' });
  }
};

export async function createWork(
  tx: Tx,
  courseId: number,
  { templateId: _t, ...body }: z.infer<typeof createBody>,
  userId: number,
  settings: Partial<QuizSettings> = {}
) {
  const [item] = await tx
    .insert(work)
    .values({ ...body, courseId, createdBy: userId, points: body.kind === 'worksheet' ? 10 : 0 })
    .returning();
  await record(tx, userId, `made a ${body.kind}: ${item!.title}`, 'work', item!.id);
  if (body.kind === 'quiz') await tx.insert(quizzes).values({ ...settings, workId: item!.id });
  if (body.kind === 'worksheet') await tx.insert(worksheets).values({ workId: item!.id });
  return item!;
}

/** Where a piece of work stands for one student. */
export type WorkState = 'soon' | 'todo' | 'started' | 'handed_in' | 'graded' | 'done' | 'missed' | 'returned';

/** The work of some courses as one student sees it, each with its state and, when it is out, its points. */
export async function workOf(user: CurrentUser, courseIds: number[]) {
  if (!courseIds.length) return [];
  await closeExpired();
  const rows = await db
    .select({
      id: work.id,
      kind: work.kind,
      title: work.title,
      courseId: work.courseId,
      weekId: work.weekId,
      opensAt: work.opensAt,
      closesAt: work.closesAt,
      points: work.points,
      gradeGroupId: work.gradeGroupId,
      minutes: quizzes.minutes,
      tries: quizzes.tries,
      results: quizzes.results,
      releasedAt: quizzes.releasedAt,
      latePenalty: worksheets.latePenalty,
      submission: submissions,
      readAt: readingsDone.doneAt
    })
    .from(work)
    .leftJoin(quizzes, eq(quizzes.workId, work.id))
    .leftJoin(worksheets, eq(worksheets.workId, work.id))
    .leftJoin(submissions, and(eq(submissions.workId, work.id), eq(submissions.userId, user.id)))
    .leftJoin(readingsDone, and(eq(readingsDone.workId, work.id), eq(readingsDone.userId, user.id)))
    .where(and(inArray(work.courseId, courseIds), isNotNull(work.publishedAt)))
    .orderBy(sql`${work.closesAt} nulls last`, asc(work.id));
  const [tries, changes] = await Promise.all([
    attemptsOf(
      user.id,
      rows.filter(row => row.kind === 'quiz').map(row => row.id)
    ),
    changesIn(courseIds, user.id)
  ]);
  const now = new Date();
  return rows.map(({ submission, readAt, results, releasedAt, latePenalty, ...row }) => {
    const own = tries.filter(attempt => attempt.workId === row.id);
    const running = own.find(attempt => !attempt.submittedAt);
    const closed = row.closesAt !== null && row.closesAt <= now;
    const notYet = row.opensAt !== null && row.opensAt > now;
    let state: WorkState = notYet ? 'soon' : 'todo';
    let given: number | null = null;
    /** Since when the student can see the points. */
    let resultAt: Date | null = null;
    if (row.kind === 'quiz') {
      const visible = resultsVisible({ results: results!, releasedAt }, row.closesAt);
      const best = own
        .filter(attempt => attempt.score !== null)
        .sort((a, b) => b.score! / b.maxScore - a.score! / a.maxScore)[0];
      if (running) state = 'started';
      else if (own.length) state = visible && best ? 'graded' : 'handed_in';
      else if (closed) state = 'missed';
      if (visible && best) {
        given = round(best.score! * (row.points / best.maxScore));
        resultAt = results === 'by_hand' ? releasedAt : results === 'at_once' ? best.submittedAt : row.closesAt;
      }
    } else if (row.kind === 'worksheet') {
      if (submission?.gradedAt) {
        state = 'graded';
        given = afterLate(submission, latePenalty);
        resultAt = submission.gradedAt;
      } else if (submission?.submittedAt) state = 'handed_in';
      else if (submission?.comment) state = 'returned';
      else if (closed && latePenalty === null) state = 'missed';
      else if (submission) state = 'started';
    } else if (readAt) state = 'done';
    // What a teacher set by hand comes out together with the other results.
    const change = changes.find(change => change.workId === row.id);
    const out =
      row.kind === 'worksheet' ||
      (resultsVisible({ results: results!, releasedAt }, row.closesAt) &&
        !running &&
        !own.some(attempt => attempt.held));
    const note = change && out ? change.note : null;
    if (change && out) {
      state = 'graded';
      given = change.points;
      resultAt = change.changedAt;
    }
    return {
      ...row,
      state,
      given,
      resultAt,
      /** Not null when a teacher set the points by hand. */ changedNote: note,
      attemptId: running?.id ?? own[0]?.id ?? null,
      triesUsed: own.length,
      answered: running?.answered ?? null,
      canStart:
        row.kind === 'quiz' && !notYet && !closed && (Boolean(running) || row.tries === null || own.length < row.tries),
      late: state !== 'graded' && state !== 'handed_in' && closed
    };
  });
}
export type WorkItem = Awaited<ReturnType<typeof workOf>>[number];

/** Points after the days of delay are taken off. */
export const afterLate = (submission: { given: number | null; daysLate: number }, latePenalty: number | null) =>
  submission.given === null ? null : Math.max(0, round(submission.given - submission.daysLate * (latePenalty ?? 0)));

export async function teacherList(courseId: number) {
  await closeExpired();
  const students = db
    .select({ count: count() })
    .from(courseMembers)
    .where(and(eq(courseMembers.courseId, courseId), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt)));
  const [[total], rows] = await Promise.all([
    students,
    db
      .select({
        id: work.id,
        kind: work.kind,
        title: work.title,
        courseId: work.courseId,
        weekId: work.weekId,
        publishedAt: work.publishedAt,
        opensAt: work.opensAt,
        closesAt: work.closesAt,
        points: work.points,
        gradeGroupId: work.gradeGroupId,
        minutes: quizzes.minutes,
        questions: sql<number>`(select count(*) from ${quizQuestions} q where q.work_id = ${work}.id)`.mapWith(Number),
        running:
          sql<number>`(select count(*) from ${attempts} a where a.work_id = ${work}.id and a.submitted_at is null)`.mapWith(
            Number
          ),
        handedIn:
          sql<number>`(select count(distinct a.user_id) from ${attempts} a where a.work_id = ${work}.id and a.submitted_at is not null)
      + (select count(*) from ${submissions} s where s.work_id = ${work}.id and s.submitted_at is not null)`.mapWith(
            Number
          ),
        waiting:
          sql<number>`(select count(*) from ${attempts} a where a.work_id = ${work}.id and a.submitted_at is not null and a.score is null)
      + (select count(*) from ${submissions} s where s.work_id = ${work}.id and s.submitted_at is not null and s.graded_at is null)`.mapWith(
            Number
          )
      })
      .from(work)
      .leftJoin(quizzes, eq(quizzes.workId, work.id))
      .where(eq(work.courseId, courseId))
      .orderBy(sql`${work.closesAt} nulls last`, asc(work.id))
  ]);
  return { students: total!.count, items: rows };
}
export type TeacherWork = Awaited<ReturnType<typeof teacherList>>;

interface Listed {
  questionId: number;
  points: number;
  prompt: string;
  topic: string;
  kind: string;
  level: 'easy' | 'medium' | 'hard';
}
interface Extra {
  userId: number;
  name: string;
  minutes: number;
}

async function getWork(user: CurrentUser, id: number) {
  const { item, quiz, worksheet, course, reach } = await quizFor(user, id, 'read');
  const base = {
    ...item,
    reach,
    course: { id: course.id, title: course.title, icon: course.icon, color: course.color },
    teaches: course.teaches,
    worksheet
  };
  if (course.teaches) {
    const [list, extra, started]: [Listed[], Extra[], { id: number }[]] = await Promise.all([
      quiz
        ? db
            .select({
              questionId: quizQuestions.questionId,
              points: quizQuestions.points,
              prompt: questions.prompt,
              topic: questions.topic,
              kind: sql<string>`${questions.content}->>'kind'`,
              level: questions.level
            })
            .from(quizQuestions)
            .innerJoin(questions, eq(questions.id, quizQuestions.questionId))
            .where(eq(quizQuestions.workId, id))
            .orderBy(asc(quizQuestions.position))
        : [],
      quiz && reach === 'own'
        ? db
            .select({ userId: extraTime.userId, name: users.name, minutes: extraTime.minutes })
            .from(extraTime)
            .innerJoin(users, eq(users.id, extraTime.userId))
            .where(eq(extraTime.workId, id))
            .orderBy(asc(users.name))
        : [],
      db.select({ id: attempts.id }).from(attempts).where(eq(attempts.workId, id)).limit(1)
    ]);
    const full = quiz && { ...quiz, needsSeb: quiz.sebKey !== null, questionCount: list.length };
    return {
      ...base,
      quiz: full,
      questions: list,
      extraTime: extra,
      started: started.length > 0,
      mine: null,
      submission: null
    };
  }
  const [mine] = (await workOf(user, [item.courseId])).filter(row => row.id === id);
  const [[total], submission] = await Promise.all([
    db.select({ count: count() }).from(quizQuestions).where(eq(quizQuestions.workId, id)),
    worksheet ? getSubmission(user.id, id) : null
  ]);
  return {
    // Students learn that the quiz needs Safe Exam Browser, but not the key.
    ...base,
    quiz: quiz && { ...quiz, sebKey: null, needsSeb: quiz.sebKey !== null, questionCount: total!.count },
    questions: [] as Listed[],
    extraTime: [] as Extra[],
    started: false,
    mine: mine ?? null,
    submission
  };
}
export type Work = Awaited<ReturnType<typeof getWork>>;

/** The student's own hand-in with its files. The comment appears together with the points. */
export async function getSubmission(userId: number, workId: number) {
  const [row] = await db
    .select()
    .from(submissions)
    .where(and(eq(submissions.workId, workId), eq(submissions.userId, userId)));
  if (!row) return null;
  const list = await db
    .select({ id: files.id, name: files.name, mime: files.mime, bytes: files.bytes, createdAt: files.createdAt })
    .from(submissionFiles)
    .innerJoin(files, eq(files.id, submissionFiles.fileId))
    .where(eq(submissionFiles.submissionId, row.id))
    .orderBy(asc(files.id));
  return { ...row, files: list };
}

const forQuiz = async (user: CurrentUser, id: number) => {
  const found = await workFor(user, id, 'teach');
  if (!found.quiz) throw notFound('This quiz');
  return { ...found, quiz: found.quiz };
};

export const workRoutes = Router()
  .get(
    '/courses/:id/work',
    route({ params: idParam }, async ({ params, user }) => {
      const course = await courseFor(user, params.id, 'view');
      return course.teaches ? teacherList(params.id) : { students: 0, items: await workOf(user, [params.id]) };
    })
  )
  .post(
    '/courses/:id/work',
    route({ params: idParam, body: createBody, status: 201 }, async ({ params, body, user }) => {
      await courseFor(user, params.id, 'teach');
      await inSameCourse(params.id, body);
      inOrder(body);
      const settings =
        body.templateId === undefined || body.kind !== 'quiz'
          ? {}
          : await settingsFrom(user, params.id, body.templateId);
      const item = await db.transaction(tx => createWork(tx, params.id, body, user.id, settings));
      return getWork(user, item.id);
    })
  )
  .get(
    '/work/:id',
    route({ params: idParam }, ({ params, user }) => getWork(user, params.id))
  )
  .patch(
    '/work/:id',
    route({ params: idParam, body: patchBody }, async ({ params, body: { quiz, worksheet, ...body }, user }) => {
      const found = await quizFor(user, params.id, 'edit');
      await inSameCourse(found.item.courseId, body);
      inOrder({ ...found.item, ...body });
      if (body.points !== undefined && found.item.kind !== 'worksheet')
        throw badRequest('The points come from the questions.');
      await db.transaction(async tx => {
        if (Object.keys(body).length) await tx.update(work).set(body).where(eq(work.id, params.id));
        if (found.quiz && quiz && Object.keys(quiz).length)
          await tx.update(quizzes).set(quiz).where(eq(quizzes.workId, params.id));
        if (found.worksheet && worksheet && Object.keys(worksheet).length)
          await tx.update(worksheets).set(worksheet).where(eq(worksheets.workId, params.id));
        if (found.quiz) await moveEnds(tx, params.id);
        await record(
          tx,
          user.id,
          `changed a ${found.item.kind}`,
          'work',
          params.id,
          { ...found.item, ...found.quiz, ...found.worksheet },
          { ...body, ...quiz, ...worksheet }
        );
      });
      return getWork(user, params.id);
    })
  )
  .delete(
    '/work/:id',
    route({ params: idParam }, async ({ params, user }) => {
      const { item } = await workFor(user, params.id, 'teach');
      await db.transaction(async tx => {
        await tx.select({ id: work.id }).from(work).where(eq(work.id, params.id)).for('update');
        const [submission] = await tx
          .select({ id: submissions.id })
          .from(submissions)
          .where(eq(submissions.workId, params.id))
          .limit(1);
        const [change] = await tx
          .select({ id: gradeChanges.id })
          .from(gradeChanges)
          .where(eq(gradeChanges.workId, params.id))
          .limit(1);
        if (submission || change || (await hasAttempts(tx, params.id)))
          throw conflict('Students have worked on this. Hide it instead, so that their answers stay.');
        await tx.delete(work).where(eq(work.id, params.id));
        await record(tx, user.id, `deleted a ${item.kind}`, 'work', params.id, { title: item.title });
      });
    })
  )

  /** What else the students have to write then. It names other courses, but never a student. */
  .get(
    '/work/:id/clashes',
    route({ params: idParam }, async ({ params, user }) => {
      await workFor(user, params.id, 'teach');
      return clashesOf(params.id);
    })
  )
  .post(
    '/work/:id/publish',
    route({ params: idParam }, async ({ params, user }) => {
      const { item, quiz } = await workFor(user, params.id, 'teach');
      if (quiz) {
        const [list] = await db
          .select({ count: count() })
          .from(quizQuestions)
          .where(eq(quizQuestions.workId, params.id));
        if (!list!.count) throw badRequest('Add a question first.');
      }
      if (item.closesAt && item.closesAt <= new Date())
        throw badRequest('The end lies in the past.', { closesAt: 'The end lies in the past.' });
      await db.transaction(async tx => {
        await tx
          .update(work)
          .set({ publishedAt: new Date() })
          .where(and(eq(work.id, params.id), isNull(work.publishedAt)));
        await record(tx, user.id, `published a ${item.kind}`, 'work', params.id, undefined, { title: item.title });
      });
      return getWork(user, params.id);
    })
  )
  .post(
    '/work/:id/hide',
    route({ params: idParam }, async ({ params, user }) => {
      const { item } = await workFor(user, params.id, 'teach');
      await db.transaction(async tx => {
        const [running] = await tx
          .select({ id: attempts.id })
          .from(attempts)
          .where(and(eq(attempts.workId, params.id), isNull(attempts.submittedAt)))
          .limit(1);
        if (running) throw conflict('Students are writing right now.');
        await tx.update(work).set({ publishedAt: null }).where(eq(work.id, params.id));
        await record(tx, user.id, `hid a ${item.kind}`, 'work', params.id, undefined, { title: item.title });
      });
      return getWork(user, params.id);
    })
  )

  /** A new draft with the same questions and settings, here or in another course of the same teacher. */
  .post(
    '/work/:id/copy',
    route(
      {
        rate: [30, 10],
        params: idParam,
        body: z.object({ courseId: z.number().int().optional(), weekId: z.number().int().nullable().default(null) }),
        status: 201
      },
      async ({ params, body, user }) => {
        const { item, quiz, worksheet, course } = await quizFor(user, params.id, 'read');
        if (!course.teaches) throw forbidden();
        const courseId = body.courseId ?? item.courseId;
        await courseFor(user, courseId, 'teach');
        await inSameCourse(courseId, body);
        const same = courseId === item.courseId;
        const id = await db.transaction(async tx => {
          const { id: _id, createdAt: _c, updatedAt: _u, ...values } = item;
          const [copy] = await tx
            .insert(work)
            .values({
              ...values,
              courseId,
              weekId: body.weekId,
              gradeGroupId: same ? item.gradeGroupId : null,
              title: same ? `${item.title} (copy)`.slice(0, 160) : item.title,
              publishedAt: null,
              opensAt: null,
              closesAt: null,
              createdBy: user.id
            })
            .returning();
          if (worksheet)
            await tx
              .insert(worksheets)
              .values({ ...worksheet, workId: copy!.id, helpful: same ? worksheet.helpful : [] });
          if (quiz) {
            await tx.insert(quizzes).values({ ...quiz, workId: copy!.id, releasedAt: null });
            const list = await tx
              .select({ question: questions, points: quizQuestions.points, position: quizQuestions.position })
              .from(quizQuestions)
              .innerJoin(questions, eq(questions.id, quizQuestions.questionId))
              .where(eq(quizQuestions.workId, item.id))
              .orderBy(asc(quizQuestions.position));
            for (const { question, points, position } of list) {
              let questionId = question.id;
              if (!same) {
                const { id: _q, createdAt: _qc, updatedAt: _qu, archivedAt: _qa, ...own } = question;
                questionId = (
                  await tx
                    .insert(questions)
                    .values({ ...own, courseId, createdBy: user.id })
                    .returning()
                )[0]!.id;
              }
              await tx.insert(quizQuestions).values({ workId: copy!.id, questionId, points, position });
            }
          }
          await record(tx, user.id, `copied a ${item.kind}`, 'work', copy!.id, undefined, {
            from: item.id,
            title: item.title
          });
          return copy!.id;
        });
        return getWork(user, id);
      }
    )
  )

  .put(
    '/work/:id/questions',
    route(
      {
        params: idParam,
        body: z.object({ questions: z.array(z.object({ id: z.number().int(), points: score.positive() })).max(300) })
      },
      async ({ params, body, user }) => {
        const { item, quiz } = await quizFor(user, params.id, 'edit');
        if (!quiz) throw notFound('This quiz');
        const ids = body.questions.map(question => question.id);
        if (new Set(ids).size !== ids.length) throw badRequest('A question can be in a quiz only once.');
        await db.transaction(async tx => {
          await tx.select({ id: work.id }).from(work).where(eq(work.id, params.id)).for('update');
          // Everybody in a class gets the same questions.
          if (await hasAttempts(tx, params.id))
            throw conflict('Students have started. The list of questions is fixed now.');
          const found = ids.length
            ? await tx
                .select({ id: questions.id })
                .from(questions)
                .where(and(inArray(questions.id, ids), eq(questions.courseId, item.courseId)))
            : [];
          if (found.length !== ids.length) throw badRequest('A question belongs to another course.');
          await tx.delete(quizQuestions).where(eq(quizQuestions.workId, params.id));
          if (ids.length)
            await tx.insert(quizQuestions).values(
              body.questions.map(({ id, points }, index) => ({
                workId: params.id,
                questionId: id,
                points,
                position: index + 1
              }))
            );
          await tx
            .update(work)
            .set({ points: round(body.questions.reduce((sum, question) => sum + question.points, 0)) })
            .where(eq(work.id, params.id));
        });
        return getWork(user, params.id);
      }
    )
  )

  .post(
    '/work/:id/extra-time',
    route(
      {
        params: idParam,
        body: z.object({
          /** Null means the whole class. */ userIds: z.array(z.number().int()).min(1).max(1000).nullable(),
          minutes: z.number().int().min(1).max(600)
        })
      },
      async ({ params, body, user }) => {
        const { item } = await forQuiz(user, params.id);
        await db.transaction(async tx => {
          const members = await tx
            .select({ userId: courseMembers.userId })
            .from(courseMembers)
            .where(
              and(
                eq(courseMembers.courseId, item.courseId),
                eq(courseMembers.role, 'student'),
                isNull(courseMembers.leftAt),
                body.userIds ? inArray(courseMembers.userId, body.userIds) : undefined
              )
            );
          if (!members.length || (body.userIds && members.length !== new Set(body.userIds).size))
            throw badRequest('Somebody is not in this course.');
          await tx
            .insert(extraTime)
            .values(members.map(({ userId }) => ({ workId: params.id, userId, minutes: body.minutes })))
            .onConflictDoUpdate({
              target: [extraTime.workId, extraTime.userId],
              set: { minutes: sql`${extraTime.minutes} + excluded.minutes` }
            });
          await moveEnds(tx, params.id);
          await record(tx, user.id, 'gave more time', 'work', params.id, undefined, {
            minutes: body.minutes,
            people: body.userIds ? members.length : 'everybody'
          });
        });
        return getWork(user, params.id);
      }
    )
  )
  .get(
    '/work/:id/live',
    route({ params: idParam }, async ({ params, user }) => {
      await forQuiz(user, params.id);
      return live(params.id);
    })
  )

  .put(
    '/work/:id/read',
    route(
      { access: 'student', params: idParam, body: z.object({ done: z.boolean() }) },
      async ({ params, body, user }) => {
        const { item } = await workFor(user, params.id, 'view');
        if (item.kind !== 'reading') throw badRequest('This is not a reading.');
        if (body.done)
          await db.insert(readingsDone).values({ workId: params.id, userId: user.id }).onConflictDoNothing();
        else
          await db
            .delete(readingsDone)
            .where(and(eq(readingsDone.workId, params.id), eq(readingsDone.userId, user.id)));
      }
    )
  )

  .get(
    '/courses/:id/grade-groups',
    route({ params: idParam }, async ({ params, user }) => {
      await courseFor(user, params.id, 'view');
      return db
        .select({ id: gradeGroups.id, name: gradeGroups.name, weight: gradeGroups.weight })
        .from(gradeGroups)
        .where(eq(gradeGroups.courseId, params.id))
        .orderBy(desc(gradeGroups.weight), asc(gradeGroups.name));
    })
  )
  .put(
    '/courses/:id/grade-groups',
    route(
      {
        params: idParam,
        body: z.object({
          groups: z
            .array(
              z.object({
                id: z.number().int().optional(),
                name: required(60),
                weight: z.number().min(0).max(100).multipleOf(0.01)
              })
            )
            .max(20)
        })
      },
      async ({ params, body, user }) => {
        await courseFor(user, params.id, 'teach');
        const total = round(body.groups.reduce((sum, group) => sum + group.weight, 0));
        if (body.groups.length && total !== 100)
          throw badRequest(`The weights add up to ${total} percent. They need to make 100.`, {
            groups: `${total} of 100 percent`
          });
        return db.transaction(async tx => {
          const old = await tx.select().from(gradeGroups).where(eq(gradeGroups.courseId, params.id)).for('update');
          const keep = new Set(body.groups.map(group => group.id));
          const gone = old.filter(group => !keep.has(group.id)).map(group => group.id);
          if (gone.length) await tx.delete(gradeGroups).where(inArray(gradeGroups.id, gone));
          for (const { id, ...values } of body.groups) {
            if (id && !old.some(group => group.id === id)) throw notFound('This grade group');
            if (id) await tx.update(gradeGroups).set(values).where(eq(gradeGroups.id, id));
            else await tx.insert(gradeGroups).values({ ...values, courseId: params.id });
          }
          await record(tx, user.id, 'changed how grades are counted', 'course', params.id, undefined, {
            groups: body.groups.map(({ name, weight }) => ({ name, weight }))
          });
          return tx
            .select({ id: gradeGroups.id, name: gradeGroups.name, weight: gradeGroups.weight })
            .from(gradeGroups)
            .where(eq(gradeGroups.courseId, params.id))
            .orderBy(desc(gradeGroups.weight), asc(gradeGroups.name));
        });
      }
    )
  );
