import { and, asc, count, eq, gte, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import { attempts, courseMembers, courses, meetings, submissions, terms, weeks, work } from '../../db/schema';
import { badRequest } from '../../lib/errors';
import { day, route } from '../../lib/route';
import { closeExpired, gradesOf, live, inCourses, standings, workOf } from '../assessment';
import { attendanceIn, lecturesSeen } from '../courses';
import type { CurrentUser } from '../identity';
import { latestThreads, openQuestions } from '../messages';
import { getSettings } from '../platform';
import { addDays } from './days';

const DAY = 86_400_000;
/** Today's date in the time zone of the school. */
const todayIn = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());

/** Courses that the person takes or teaches in the terms that touch these days. */
const coursesBetween = (user: CurrentUser, from: string, to: string) =>
  db
    .select({
      id: courses.id,
      title: courses.title,
      icon: courses.icon,
      color: courses.color,
      art: courses.art,
      tone: courses.tone,
      role: courseMembers.role,
      startsOn: terms.startsOn,
      endsOn: terms.endsOn
    })
    .from(courseMembers)
    .innerJoin(courses, eq(courses.id, courseMembers.courseId))
    .innerJoin(terms, eq(terms.id, courses.termId))
    .where(
      and(
        eq(courseMembers.userId, user.id),
        isNull(courseMembers.leftAt),
        lte(terms.startsOn, to),
        gte(terms.endsOn, from),
        or(eq(courseMembers.role, 'teacher'), courses.published)
      )
    );

/** Where each course is in its weeks. */
const weeksOf = (courseIds: number[], today: string) =>
  courseIds.length
    ? db
        .select({
          courseId: weeks.courseId,
          all: count(),
          now: sql<number>`count(*) filter (where ${weeks.startsOn} <= ${today})`.mapWith(Number)
        })
        .from(weeks)
        .where(inArray(weeks.courseId, courseIds))
        .groupBy(weeks.courseId)
    : Promise.resolve([]);

/** Lectures on every day of a range. Times are local times of the school, as people read them on a timetable. */
async function lectures(user: CurrentUser, from: string, to: string) {
  const list = await coursesBetween(user, from, to);
  if (!list.length) return [];
  const ids = list.map(course => course.id);
  const [times, weekRows] = await Promise.all([
    db.select().from(meetings).where(inArray(meetings.courseId, ids)),
    db
      .select({
        id: weeks.id,
        courseId: weeks.courseId,
        number: weeks.number,
        title: weeks.title,
        startsOn: weeks.startsOn,
        endsOn: weeks.endsOn
      })
      .from(weeks)
      .where(and(inArray(weeks.courseId, ids), lte(weeks.startsOn, to), gte(weeks.endsOn, from)))
  ]);
  const result = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
    for (const time of times.filter(row => row.weekday === weekday)) {
      const course = list.find(row => row.id === time.courseId)!;
      if (date < course.startsOn || date > course.endsOn) continue;
      const week = weekRows.find(row => row.courseId === course.id && row.startsOn <= date && row.endsOn >= date);
      result.push({
        id: `${time.id}-${date}`,
        date,
        startsAt: time.startsAt.slice(0, 5),
        endsAt: time.endsAt.slice(0, 5),
        kind: time.kind,
        room: time.room,
        course: { id: course.id, title: course.title, icon: course.icon, color: course.color },
        week: week ? { id: week.id, number: week.number, title: week.title } : null
      });
    }
  }
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.startsAt.localeCompare(b.startsAt));
}

async function myWork(user: CurrentUser) {
  const { timeZone } = await getSettings();
  const today = todayIn(timeZone);
  const list = await coursesBetween(user, today, today);
  const attending = list.filter(course => course.role === 'student');
  const [items, meets] = await Promise.all([
    workOf(
      user,
      attending.map(course => course.id)
    ),
    lectures(user, today, today)
  ]);
  return {
    today,
    courses: attending.map(({ id, title, icon, color, art, tone }) => ({ id, title, icon, color, art, tone })),
    items,
    lectures: meets
  };
}
export type MyWork = Awaited<ReturnType<typeof myWork>>;

const AHEAD = 6;
/** The first page of a student: what comes next, the newest results, the courses and the newest messages. */
async function home(user: CurrentUser) {
  const { timeZone } = await getSettings();
  const today = todayIn(timeZone);
  const attending = (await coursesBetween(user, today, today)).filter(course => course.role === 'student');
  const ids = attending.map(course => course.id);
  const [grades, seen, steps, meets, messages] = await Promise.all([
    gradesOf(user, ids),
    lecturesSeen(user.id, ids),
    weeksOf(ids, today),
    lectures(user, today, addDays(today, AHEAD)),
    latestThreads(user, 12)
  ]);
  const items = grades.items;
  return {
    today,
    courses: attending.map(({ id, title, icon, color, art, tone }) => {
      const { percent = null, letter = null } = grades.courses.find(course => course.id === id) ?? {};
      const { there = 0, held = 0 } = seen.find(row => row.courseId === id) ?? {};
      const { now = 0, all = 0 } = steps.find(row => row.courseId === id) ?? {};
      return { id, title, icon, color, art, tone, percent, letter, there, held, week: now, weeks: all };
    }),
    open: items.filter(item => ['soon', 'todo', 'started', 'returned'].includes(item.state)),
    results: items
      .filter(item => item.state === 'graded' && item.given !== null && item.resultAt)
      .sort((a, b) => b.resultAt!.getTime() - a.resultAt!.getTime())
      .slice(0, 12),
    lectures: meets,
    messages
  };
}
export type StudentHome = Awaited<ReturnType<typeof home>>;

async function calendar(user: CurrentUser, from: string, to: string) {
  const list = await coursesBetween(user, from, to);
  const ids = list.map(course => course.id);
  const attending = list.filter(course => course.role === 'student').map(course => course.id);
  // One day more on each side, because a day starts at another moment in another time zone.
  const [start, end] = [new Date(Date.parse(from) - DAY), new Date(Date.parse(to) + 2 * DAY)];
  const [meets, items, states] = await Promise.all([
    lectures(user, from, to),
    ids.length
      ? db
          .select({
            id: work.id,
            kind: work.kind,
            title: work.title,
            courseId: work.courseId,
            opensAt: work.opensAt,
            closesAt: work.closesAt,
            published: isNotNull(work.publishedAt)
          })
          .from(work)
          .where(
            and(
              inArray(work.courseId, ids),
              gte(work.closesAt, start),
              lte(sql`coalesce(${work.opensAt}, ${work.closesAt})`, end),
              attending.length ? or(isNotNull(work.publishedAt), sql`${work.courseId} not in ${attending}`) : undefined
            )
          )
          .orderBy(asc(work.closesAt))
      : [],
    workOf(user, attending)
  ]);
  return {
    courses: list.map(({ id, title, icon, color }) => ({ id, title, icon, color })),
    lectures: meets,
    work: items.map(item => ({ ...item, state: states.find(row => row.id === item.id)?.state ?? null }))
  };
}
export type CalendarPage = Awaited<ReturnType<typeof calendar>>;

/** The first page of a teacher: quizzes that run, lectures of today and what comes next. What waits for grades has a route of its own. */
async function teacherToday(user: CurrentUser) {
  await closeExpired();
  const { timeZone } = await getSettings();
  const today = todayIn(timeZone);
  const now = new Date();
  const info = {
    id: work.id,
    kind: work.kind,
    title: work.title,
    courseId: work.courseId,
    course: courses.title,
    icon: courses.icon,
    color: courses.color,
    opensAt: work.opensAt,
    closesAt: work.closesAt,
    publishedAt: work.publishedAt
  };
  // What is open already comes up again when it ends.
  const comes = sql`case when ${work.opensAt} > now() then ${work.opensAt} else ${work.closesAt} end`;
  const [running, next, meets, questions] = await Promise.all([
    db
      .select(info)
      .from(work)
      .innerJoin(courses, eq(courses.id, work.courseId))
      .innerJoin(attempts, and(eq(attempts.workId, work.id), isNull(attempts.submittedAt)))
      .where(inCourses(user))
      .groupBy(work.id, courses.id),
    db
      .select({
        ...info,
        students:
          sql<number>`(select count(*) from ${courseMembers} m where m.course_id = ${work.courseId} and m.role = 'student' and m.left_at is null)`.mapWith(
            Number
          ),
        handedIn:
          sql<number>`(select count(distinct a.user_id) from ${attempts} a where a.work_id = ${work}.id and a.submitted_at is not null)
      + (select count(*) from ${submissions} s where s.work_id = ${work}.id and s.submitted_at is not null)`.mapWith(
            Number
          )
      })
      .from(work)
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(and(inCourses(user), gte(comes, now), lte(comes, new Date(now.getTime() + 14 * DAY))))
      .orderBy(comes)
      .limit(12),
    lectures(user, today, addDays(today, 7)),
    openQuestions(user)
  ]);
  const quizzes = await Promise.all(
    running.map(async quiz => {
      const { people, questions } = await live(quiz.id);
      return {
        ...quiz,
        questions,
        people: people.map(({ userId, name, state, answered, endsAt }) => ({
          id: userId,
          name,
          state,
          answered: answered ?? 0,
          endsAt
        }))
      };
    })
  );
  return {
    today,
    running: quizzes,
    lectures: meets,
    next,
    questions: { count: questions.length, items: questions.slice(0, 30) }
  };
}
export type TeacherToday = Awaited<ReturnType<typeof teacherToday>>;

/** The courses that somebody teaches right now, with where every student stands. */
async function teaching(user: CurrentUser) {
  const { timeZone } = await getSettings();
  const today = todayIn(timeZone);
  const taught = (await coursesBetween(user, today, today)).filter(course => course.role === 'teacher');
  const ids = taught.map(course => course.id);
  const [steps, marks, standing] = await Promise.all([
    weeksOf(ids, today),
    attendanceIn(ids),
    Promise.all(ids.map(standings))
  ]);
  return taught.map(({ id, title, icon, color, art, tone }, index) => {
    const { there = 0, held = 0 } = marks.find(row => row.courseId === id) ?? {};
    const { now = 0, all = 0 } = steps.find(row => row.courseId === id) ?? {};
    return { id, title, icon, color, art, tone, there, held, week: now, weeks: all, students: standing[index]! };
  });
}
export type Teaching = Awaited<ReturnType<typeof teaching>>;

export const myRoutes = Router()
  .get(
    '/my/home',
    route({ access: 'student' }, ({ user }) => home(user))
  )
  .get(
    '/my/work',
    route({ access: 'student' }, ({ user }) => myWork(user))
  )
  .get(
    '/my/today',
    route({ access: ['teacher', 'admin'] }, ({ user }) => teacherToday(user))
  )
  .get(
    '/my/teaching',
    route({ access: ['teacher', 'admin'] }, ({ user }) => teaching(user))
  )
  .get(
    '/my/calendar',
    route({ query: z.object({ from: day, to: day }) }, ({ user, query }) => {
      const days = (Date.parse(query.to) - Date.parse(query.from)) / DAY;
      if (days < 0 || days > 400) throw badRequest('Choose at most one year.');
      return calendar(user, query.from, query.to);
    })
  );
