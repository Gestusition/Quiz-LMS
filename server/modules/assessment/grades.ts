import { and, asc, eq, inArray, isNotNull, isNull, ne, or } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import {
  attempts,
  courseMembers,
  courses,
  gradeGroups,
  submissions,
  terms,
  users,
  work,
  worksheets
} from '../../db/schema';
import { round } from '../../lib/grading';
import { badRequest, notFound } from '../../lib/errors';
import { idParam, route, text } from '../../lib/route';
import { courseFor } from '../courses';
import { closeExpired } from './attempts';
import { changesIn, setGrade } from './changes';
import type { CurrentUser } from '../identity';
import { getSettings, record } from '../platform';
import { afterLate, workOf, type WorkItem } from './work';

interface Counted {
  points: number;
  given: number | null;
  gradeGroupId: number | null;
}
interface Group {
  id: number;
  name: string;
  weight: number;
}

/**
 * The grade so far in percent. Groups without points yet do not count, and the others share their weight.
 * Without any groups, every point counts the same.
 */
export function gradeSoFar(items: Counted[], groups: Group[]): number | null {
  const share = (list: Counted[]) => {
    const done = list.filter(item => item.given !== null && item.points > 0);
    const possible = done.reduce((sum, item) => sum + item.points, 0);
    return possible ? done.reduce((sum, item) => sum + item.given!, 0) / possible : null;
  };
  if (!groups.length) {
    const total = share(items);
    return total === null ? null : round(total * 100);
  }
  const counted = groups
    .map(group => ({ weight: group.weight, share: share(items.filter(item => item.gradeGroupId === group.id)) }))
    .filter((group): group is { weight: number; share: number } => group.share !== null && group.weight > 0);
  const weight = counted.reduce((sum, group) => sum + group.weight, 0);
  return weight ? round((counted.reduce((sum, group) => sum + group.share * group.weight, 0) / weight) * 100) : null;
}

export const letterFor = (percent: number | null, letters: { letter: string; from: number }[]) =>
  percent === null
    ? null
    : ([...letters].sort((a, b) => b.from - a.from).find(step => percent >= step.from)?.letter ?? null);

const groupsOf = (courseIds: number[]) =>
  db
    .select({ id: gradeGroups.id, courseId: gradeGroups.courseId, name: gradeGroups.name, weight: gradeGroups.weight })
    .from(gradeGroups)
    .where(inArray(gradeGroups.courseId, courseIds))
    .orderBy(asc(gradeGroups.id));

/** The letters of the course, or those of the school. */
async function lettersOf(courseId: number) {
  const [course] = await db.select({ letters: courses.letters }).from(courses).where(eq(courses.id, courseId));
  return course?.letters ?? (await getSettings()).letters;
}

/** The gradebook of a teacher: every student with every graded piece of work. It shows results before students see them. */
async function gradebook(courseId: number) {
  await closeExpired();
  const [changes, students, items, groups, letters] = await Promise.all([
    changesIn([courseId]),
    db
      .select({ id: users.id, name: users.name, number: users.number })
      .from(courseMembers)
      .innerJoin(users, eq(users.id, courseMembers.userId))
      .where(and(eq(courseMembers.courseId, courseId), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt)))
      .orderBy(asc(users.name)),
    db
      .select({
        id: work.id,
        title: work.title,
        kind: work.kind,
        points: work.points,
        gradeGroupId: work.gradeGroupId,
        closesAt: work.closesAt,
        latePenalty: worksheets.latePenalty
      })
      .from(work)
      .leftJoin(worksheets, eq(worksheets.workId, work.id))
      .where(and(eq(work.courseId, courseId), isNotNull(work.publishedAt), inArray(work.kind, ['quiz', 'worksheet'])))
      .orderBy(asc(work.closesAt), asc(work.id)),
    groupsOf([courseId]),
    lettersOf(courseId)
  ]);
  const ids = items.map(item => item.id);
  const [tries, sheets] = ids.length
    ? await Promise.all([
        db.select().from(attempts).where(inArray(attempts.workId, ids)),
        db
          .select()
          .from(submissions)
          .where(
            and(inArray(submissions.workId, ids), or(isNotNull(submissions.submittedAt), ne(submissions.comment, '')))
          )
      ])
    : [[], []];
  const now = new Date();
  return {
    groups: groups.map(({ courseId: _c, ...group }) => group),
    letters,
    work: items.map(({ latePenalty: _l, ...item }) => item),
    students: students.map(student => {
      const changeOf = (workId: number | null) =>
        changes.find(row => row.workId === workId && row.userId === student.id);
      const counted = items.map(item => {
        const over = item.closesAt !== null && item.closesAt <= now;
        if (item.kind === 'worksheet') {
          const sheet = sheets.find(row => row.workId === item.id && row.userId === student.id);
          return {
            given: sheet?.submittedAt ? afterLate(sheet, item.latePenalty) : null,
            missed: !sheet && over && item.latePenalty === null,
            attemptId: null
          };
        }
        const own = tries.filter(row => row.workId === item.id && row.userId === student.id);
        const share = (row: (typeof own)[number]) => (row.score === null ? -1 : row.score / row.maxScore);
        const best = own.filter(row => row.submittedAt).sort((a, b) => share(b) - share(a))[0];
        return {
          given: best && best.score !== null ? round(share(best) * item.points) : null,
          missed: !own.length && over,
          attemptId: best?.id ?? null
        };
      });
      /** `was` is what the answers add up to. A grade that was set by hand stands above it. */
      const cells = items.map((item, index) => {
        const [own, change] = [counted[index]!, changeOf(item.id)];
        return change
          ? { ...own, given: change.points, missed: false, was: own.missed ? 0 : own.given, note: change.note }
          : { ...own, was: null, note: null };
      });
      const sum = gradeSoFar(
        items.map((item, index) => ({ ...item, given: cells[index]!.missed ? 0 : cells[index]!.given })),
        groups
      );
      const final = changeOf(null);
      const percent = final?.points ?? sum;
      return {
        ...student,
        cells,
        percent,
        was: final ? sum : null,
        note: final?.note ?? null,
        letter: letterFor(percent, letters)
      };
    }),
    now
  };
}
export type Gradebook = Awaited<ReturnType<typeof gradebook>>;

/** Where everybody in a course stands so far, for the drawing on the first page of a teacher. */
export async function standings(courseId: number) {
  const { students } = await gradebook(courseId);
  return students.map(({ id, name, percent }) => ({ id, name, percent }));
}

const summarise = (
  items: WorkItem[],
  groups: Group[],
  letters: { letter: string; from: number }[],
  change?: { points: number; note: string }
) => {
  const graded = items.filter(item => item.kind !== 'reading');
  // A quiz or worksheet that somebody missed counts as zero.
  const percent =
    change?.points ??
    gradeSoFar(
      graded.map(item => ({ ...item, given: item.state === 'missed' ? 0 : item.given })),
      groups
    );
  return {
    percent,
    /** Not null when a teacher set the grade by hand. */ changedNote: change?.note ?? null,
    letter: letterFor(percent, letters)
  };
};

/** The courses of a student with their grades, and all the work in them. */
export async function gradesOf(user: CurrentUser, only?: number[]) {
  const list = await db
    .select({
      id: courses.id,
      code: courses.code,
      title: courses.title,
      icon: courses.icon,
      color: courses.color,
      credits: courses.credits,
      letters: courses.letters,
      term: terms.name,
      current: terms.current
    })
    .from(courseMembers)
    .innerJoin(courses, eq(courses.id, courseMembers.courseId))
    .innerJoin(terms, eq(terms.id, courses.termId))
    .where(
      and(
        eq(courseMembers.userId, user.id),
        eq(courseMembers.role, 'student'),
        isNull(courseMembers.leftAt),
        courses.published,
        only && inArray(courses.id, only)
      )
    )
    .orderBy(asc(terms.startsOn), asc(courses.title));
  const ids = list.map(course => course.id);
  if (!ids.length) return { courses: [], items: [] };
  const [items, groups, { letters }, changes] = await Promise.all([
    workOf(user, ids),
    groupsOf(ids),
    getSettings(),
    changesIn(ids, user.id)
  ]);
  const rows = list.map(({ letters: own, ...course }) => ({
    ...course,
    ...summarise(
      items.filter(item => item.courseId === course.id),
      groups.filter(group => group.courseId === course.id),
      own ?? letters,
      changes.find(row => row.workId === null && row.courseId === course.id)
    ),
    graded: items.filter(item => item.courseId === course.id && item.state === 'graded').length
  }));
  return { courses: rows, items };
}

export const gradeRoutes = Router()
  .get(
    '/courses/:id/gradebook',
    route({ params: idParam }, async ({ params, user }) => {
      await courseFor(user, params.id, 'teach');
      return gradebook(params.id);
    })
  )
  /** Sets a grade by hand: for one quiz or worksheet, or for the course in percent. Without points, the counted one is back. */
  .put(
    '/courses/:id/grades/:userId',
    route(
      {
        params: idParam.extend({ userId: z.coerce.number().int() }),
        body: z.object({
          workId: z.number().int().nullable(),
          points: z.number().min(0).max(100_000).multipleOf(0.01).nullable(),
          note: text(500).default('')
        })
      },
      async ({ params, body, user }) => {
        await courseFor(user, params.id, 'teach');
        const book = await gradebook(params.id);
        const student = book.students.find(row => row.id === params.userId);
        if (!student) throw notFound('This student');
        const at = body.workId === null ? -1 : book.work.findIndex(item => item.id === body.workId);
        const item = book.work[at];
        if (body.workId !== null && !item) throw notFound('This work');
        const most = item?.points ?? 100;
        if (body.points !== null && body.points > most)
          throw badRequest(`Give at most ${most}.`, { points: `At most ${most}` });
        const old = item
          ? { points: student.cells[at]!.given, note: student.cells[at]!.note }
          : { points: student.percent, note: student.note };
        const counted = item ? student.cells[at]!.was : student.was;
        await db.transaction(async tx => {
          await setGrade(
            tx,
            { courseId: params.id, workId: body.workId, userId: params.userId },
            body.points === null ? null : { points: body.points, note: body.note, changedBy: user.id }
          );
          const what = `the grade of ${student.name}${item ? ` in ${item.title}` : ''}`;
          if (body.points !== null)
            await record(
              tx,
              user.id,
              `set ${what}`,
              'course',
              params.id,
              { points: old.points, note: old.note ?? '' },
              { points: body.points, note: body.note }
            );
          else if (old.note !== null)
            await record(
              tx,
              user.id,
              `took back ${what}`,
              'course',
              params.id,
              { points: old.points },
              { points: counted }
            );
        });
      }
    )
  )
  .get(
    '/courses/:id/grades',
    route({ access: 'student', params: idParam }, async ({ params, user }) => {
      await courseFor(user, params.id, 'view');
      const [items, groups, letters, changes] = await Promise.all([
        workOf(user, [params.id]),
        groupsOf([params.id]),
        lettersOf(params.id),
        changesIn([params.id], user.id)
      ]);
      return {
        groups,
        letters,
        items: items.filter(item => item.kind !== 'reading'),
        ...summarise(
          items,
          groups,
          letters,
          changes.find(row => row.workId === null)
        )
      };
    })
  )
  .get(
    '/my/grades',
    route({ access: 'student' }, async ({ user }) => (await gradesOf(user)).courses)
  );
