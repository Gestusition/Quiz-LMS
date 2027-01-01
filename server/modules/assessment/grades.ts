import { and, asc, eq, inArray, isNotNull, isNull, ne, or } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../../db';
import { attempts, courseMembers, courses, gradeGroups, submissions, terms, users, work, worksheets } from '../../db/schema';
import { round } from '../../lib/grading';
import { idParam, route } from '../../lib/route';
import { courseFor } from '../courses';
import { closeExpired } from './attempts';
import { getSettings } from '../platform';
import { afterLate, workOf, type WorkItem } from './work';

interface Counted { points: number; given: number | null; gradeGroupId: number | null }
interface Group { id: number; name: string; weight: number }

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
  const counted = groups.map(group => ({ weight: group.weight, share: share(items.filter(item => item.gradeGroupId === group.id)) }))
    .filter((group): group is { weight: number; share: number } => group.share !== null && group.weight > 0);
  const weight = counted.reduce((sum, group) => sum + group.weight, 0);
  return weight ? round(counted.reduce((sum, group) => sum + group.share * group.weight, 0) / weight * 100) : null;
}

export const letterFor = (percent: number | null, letters: { letter: string; from: number }[]) =>
  percent === null ? null : [...letters].sort((a, b) => b.from - a.from).find(step => percent >= step.from)?.letter ?? null;

const groupsOf = (courseIds: number[]) => db.select({ id: gradeGroups.id, courseId: gradeGroups.courseId, name: gradeGroups.name, weight: gradeGroups.weight })
  .from(gradeGroups).where(inArray(gradeGroups.courseId, courseIds)).orderBy(asc(gradeGroups.id));

/** The letters of the course, or those of the school. */
async function lettersOf(courseId: number) {
  const [course] = await db.select({ letters: courses.letters }).from(courses).where(eq(courses.id, courseId));
  return course?.letters ?? (await getSettings()).letters;
}

/** The gradebook of a teacher: every student with every graded piece of work. It shows results before students see them. */
async function gradebook(courseId: number) {
  await closeExpired();
  const [students, items, groups, letters] = await Promise.all([
    db.select({ id: users.id, name: users.name, number: users.number }).from(courseMembers).innerJoin(users, eq(users.id, courseMembers.userId))
      .where(and(eq(courseMembers.courseId, courseId), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt))).orderBy(asc(users.name)),
    db.select({ id: work.id, title: work.title, kind: work.kind, points: work.points, gradeGroupId: work.gradeGroupId, closesAt: work.closesAt, latePenalty: worksheets.latePenalty })
      .from(work).leftJoin(worksheets, eq(worksheets.workId, work.id))
      .where(and(eq(work.courseId, courseId), isNotNull(work.publishedAt), inArray(work.kind, ['quiz', 'worksheet']))).orderBy(asc(work.closesAt), asc(work.id)),
    groupsOf([courseId]), lettersOf(courseId)
  ]);
  const ids = items.map(item => item.id);
  const [tries, sheets] = ids.length ? await Promise.all([
    db.select().from(attempts).where(inArray(attempts.workId, ids)),
    db.select().from(submissions).where(and(inArray(submissions.workId, ids), or(isNotNull(submissions.submittedAt), ne(submissions.comment, ''))))
  ]) : [[], []];
  const now = new Date();
  return {
    groups: groups.map(({ courseId: _c, ...group }) => group), letters,
    work: items.map(({ latePenalty: _l, ...item }) => item),
    students: students.map(student => {
      const cells = items.map(item => {
        const over = item.closesAt !== null && item.closesAt <= now;
        if (item.kind === 'worksheet') {
          const sheet = sheets.find(row => row.workId === item.id && row.userId === student.id);
          return { given: sheet?.submittedAt ? afterLate(sheet, item.latePenalty) : null, missed: !sheet && over && item.latePenalty === null };
        }
        const own = tries.filter(row => row.workId === item.id && row.userId === student.id);
        const scores = own.filter(row => row.score !== null).map(row => row.score! / row.maxScore);
        return { given: scores.length ? round(Math.max(...scores) * item.points) : null, missed: !own.length && over };
      });
      const percent = gradeSoFar(items.map((item, index) => ({ ...item, given: cells[index]!.missed ? 0 : cells[index]!.given })), groups);
      return { ...student, cells, percent, letter: letterFor(percent, letters) };
    }),
    now
  };
}
export type Gradebook = Awaited<ReturnType<typeof gradebook>>;

const summarise = (items: WorkItem[], groups: Group[], letters: { letter: string; from: number }[]) => {
  const graded = items.filter(item => item.kind !== 'reading');
  // A quiz or worksheet that somebody missed counts as zero.
  const percent = gradeSoFar(graded.map(item => ({ ...item, given: item.state === 'missed' ? 0 : item.given })), groups);
  return { percent, letter: letterFor(percent, letters) };
};

export const gradeRoutes = Router()
  .get('/courses/:id/gradebook', route({ params: idParam }, async ({ params, user }) => {
    await courseFor(user, params.id, 'teach');
    return gradebook(params.id);
  }))
  .get('/courses/:id/grades', route({ access: 'student', params: idParam }, async ({ params, user }) => {
    await courseFor(user, params.id, 'view');
    const [items, groups, letters] = await Promise.all([workOf(user, [params.id]), groupsOf([params.id]), lettersOf(params.id)]);
    return { groups, letters, items: items.filter(item => item.kind !== 'reading'), ...summarise(items, groups, letters) };
  }))
  .get('/my/grades', route({ access: 'student' }, async ({ user }) => {
    const list = await db.select({ id: courses.id, code: courses.code, title: courses.title, icon: courses.icon, color: courses.color, credits: courses.credits, letters: courses.letters, term: terms.name, current: terms.current })
      .from(courseMembers).innerJoin(courses, eq(courses.id, courseMembers.courseId)).innerJoin(terms, eq(terms.id, courses.termId))
      .where(and(eq(courseMembers.userId, user.id), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt), courses.published)).orderBy(asc(terms.startsOn), asc(courses.title));
    const ids = list.map(course => course.id);
    if (!ids.length) return [];
    const [items, groups, { letters }] = await Promise.all([workOf(user, ids), groupsOf(ids), getSettings()]);
    return list.map(({ letters: own, ...course }) => ({
      ...course, ...summarise(items.filter(item => item.courseId === course.id), groups.filter(group => group.courseId === course.id), own ?? letters),
      graded: items.filter(item => item.courseId === course.id && item.state === 'graded').length
    }));
  }));
