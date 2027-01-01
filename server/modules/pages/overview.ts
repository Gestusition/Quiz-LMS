import { and, asc, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import {
  attempts,
  attemptItems,
  classes,
  courseMembers,
  courses,
  gradeGroups,
  presence,
  quizQuestions,
  sessionsHeld,
  settings,
  signInCodes,
  submissions,
  terms,
  threads,
  users,
  work
} from '../../db/schema';
import { route } from '../../lib/route';
import { guessedAccounts } from '../identity';
import { recentTroubles } from '../../lib/alerts';
import { backupTrouble, getSettings } from '../platform';

/** Something in the data that will surprise somebody. The checks read the data as it is now, so a repaired one is gone by itself. */
export interface Finding {
  key: string;
  level: 'wrong' | 'look';
  title: string;
  detail: string;
  to: string;
}
const IGNORED = 'ignoredFindings';

const plural = (number: number, one: string, more = `${one}s`) => `${number} ${number === 1 ? one : more}`;

async function findings(): Promise<Finding[]> {
  const members = (role: 'student' | 'teacher') =>
    sql`(select count(*) from ${courseMembers} m where m.course_id = ${courses}.id and m.role = ${role} and m.left_at is null)`.mapWith(
      Number
    );
  const [term] = await db.select().from(terms).where(eq(terms.current, true));
  const [now, drafts, empty, weights, people, old, [{ admins } = { admins: 0 }], backup, guessed] = await Promise.all([
    db
      .select({
        id: courses.id,
        title: courses.title,
        published: courses.published,
        capacity: courses.capacity,
        students: members('student'),
        teachers: members('teacher')
      })
      .from(courses)
      .innerJoin(terms, eq(terms.id, courses.termId))
      .where(eq(terms.current, true))
      .orderBy(asc(courses.title)),
    db
      .select({ id: work.id, title: work.title, course: courses.title })
      .from(work)
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(
        and(
          isNull(work.publishedAt),
          sql`${work.opensAt} between now() - interval '7 days' and now() + interval '2 days'`
        )
      )
      .orderBy(asc(work.opensAt)),
    db
      .select({ id: work.id, title: work.title, course: courses.title })
      .from(work)
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(
        and(
          eq(work.kind, 'quiz'),
          sql`${work.publishedAt} is not null`,
          sql`not exists (select 1 from ${quizQuestions} q where q.work_id = ${work}.id)`
        )
      ),
    db
      .select({ id: courses.id, title: courses.title, total: sql<number>`sum(${gradeGroups.weight})`.mapWith(Number) })
      .from(gradeGroups)
      .innerJoin(courses, eq(courses.id, gradeGroups.courseId))
      .groupBy(courses.id)
      .having(sql`sum(${gradeGroups.weight}) <> 100`),
    db
      .select({
        homeless: sql<number>`count(*) filter (where ${users.role} = 'student' and ${users.classId} is null)`.mapWith(
          Number
        ),
        noway:
          sql<number>`count(*) filter (where ${users.passwordHash} is null and not exists (select 1 from ${signInCodes} c where c.user_id = ${users}.id and c.used_at is null and c.expires_at > now()))`.mapWith(
            Number
          )
      })
      .from(users)
      .where(eq(users.active, true)),
    db
      .select({ id: work.id, title: work.title, course: courses.title, waiting: count() })
      .from(attemptItems)
      .innerJoin(attempts, eq(attempts.id, attemptItems.attemptId))
      .innerJoin(work, eq(work.id, attempts.workId))
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(and(isNull(attemptItems.given), sql`${attempts.submittedAt} < now() - interval '14 days'`))
      .groupBy(work.id, courses.title),
    db
      .select({ admins: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.active, true))),
    backupTrouble(),
    guessedAccounts().length
      ? db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, guessedAccounts()))
      : []
  ]);
  const list: (Finding | false | null | undefined)[] = [
    !term && {
      key: 'term:none',
      level: 'wrong',
      title: 'No term is running',
      detail: 'Courses do not show up in the menu until one is.',
      to: '/school'
    },
    term &&
      term.endsOn < new Date().toISOString().slice(0, 10) && {
        key: `term:over:${term.id}`,
        level: 'look',
        title: `${term.name} is over`,
        detail: 'Start the next term, so that the new courses show up.',
        to: '/school'
      },
    ...now.flatMap(course => [
      course.teachers === 0 && {
        key: `course:teacher:${course.id}`,
        level: 'wrong' as const,
        title: `${course.title} has no teacher`,
        detail: course.students
          ? `${plural(course.students, 'student')} ${course.students === 1 ? 'is' : 'are'} in it.`
          : 'Nobody can fill it.',
        to: `/courses/${course.id}?tab=people`
      },
      course.published &&
        course.teachers > 0 &&
        course.students === 0 && {
          key: `course:students:${course.id}`,
          level: 'look' as const,
          title: `${course.title} has no students`,
          detail: 'It is visible, but nobody is in it.',
          to: `/courses/${course.id}?tab=people`
        },
      !course.published &&
        course.students > 0 && {
          key: `course:hidden:${course.id}`,
          level: 'look' as const,
          title: `${course.title} is hidden`,
          detail: `${plural(course.students, 'student')} cannot see it yet.`,
          to: `/courses/${course.id}?tab=settings`
        },
      course.capacity !== null &&
        course.students > course.capacity && {
          key: `course:full:${course.id}`,
          level: 'look' as const,
          title: `${course.title} is over its limit`,
          detail: `${course.students} students in ${plural(course.capacity, 'place')}.`,
          to: `/courses/${course.id}?tab=people`
        }
    ]),
    ...empty.map(row => ({
      key: `quiz:empty:${row.id}`,
      level: 'wrong' as const,
      title: `${row.title} has no questions`,
      detail: `Students of ${row.course} can see it.`,
      to: `/work/${row.id}`
    })),
    ...drafts.map(row => ({
      key: `work:draft:${row.id}`,
      level: 'look' as const,
      title: `${row.title} is still a draft`,
      detail: `It should open around now in ${row.course}.`,
      to: `/work/${row.id}`
    })),
    ...weights.map(row => ({
      key: `weights:${row.id}`,
      level: 'wrong' as const,
      title: `The weights of ${row.title} make ${row.total}%`,
      detail: 'The average counts them as they are.',
      to: `/courses/${row.id}?tab=grades`
    })),
    ...old.map(row => ({
      key: `grade:old:${row.id}`,
      level: 'look' as const,
      title: `${row.title} waits for grades`,
      detail: `${plural(row.waiting, 'answer')} in ${row.course}, for more than two weeks.`,
      to: `/work/${row.id}/results`
    })),
    backup && { key: `backup:${backup.title}`, level: 'wrong', ...backup, to: '/settings' },
    ...recentTroubles()
      .filter(row => row.key !== 'backup')
      .map(row => ({
        key: `trouble:${row.key}:${row.last.toISOString().slice(0, 10)}`,
        level: 'wrong' as const,
        title: row.text,
        detail: row.count > 1 ? `It happened ${row.count} times since yesterday.` : 'It happened once since yesterday.',
        to: '/settings'
      })),
    ...guessed.map(person => ({
      key: `guessed:${person.id}`,
      level: 'look' as const,
      title: `Somebody tries passwords for ${person.name}`,
      detail: 'More than ten were wrong today. A sign-in code always works, in case the person is kept waiting.',
      to: `/people/${person.id}`
    })),
    people[0]!.noway > 0 && {
      key: 'people:noway',
      level: 'look',
      title: `${plural(people[0]!.noway, 'person', 'people')} cannot sign in`,
      detail: 'They have neither a password nor a code.',
      to: '/people?state=noway'
    },
    people[0]!.homeless > 0 && {
      key: 'people:class',
      level: 'look',
      title: `${plural(people[0]!.homeless, 'student')} without a class`,
      detail: 'A class can be added to a course in one step.',
      to: '/people?role=student'
    },
    admins === 1 && {
      key: 'admins:one',
      level: 'look',
      title: 'There is only one admin',
      detail: 'If that person loses the password, nobody can help.',
      to: '/people?role=admin'
    }
  ];
  return list
    .filter((row): row is Finding => Boolean(row))
    .sort((a, b) => Number(b.level === 'wrong') - Number(a.level === 'wrong'));
}

const ignored = async () =>
  ((await db.select().from(settings).where(eq(settings.key, IGNORED)))[0]?.value as string[] | undefined) ?? [];

async function getOverview() {
  const { timeZone } = await getSettings();
  const perDay = async (table: typeof attempts | typeof submissions) => {
    const day = sql<string>`to_char(${table.submittedAt} at time zone ${timeZone}, 'YYYY-MM-DD')`;
    return db
      .select({ day: day.as('day'), count: count() })
      .from(table)
      .where(sql`${table.submittedAt} > now() - interval '29 days'`)
      .groupBy(sql`1`);
  };
  const [roles, [term], running, quizzes, sheets, help, hints, hidden, marks] = await Promise.all([
    db
      .select({
        role: users.role,
        total: count(),
        week: sql<number>`count(*) filter (where ${users.lastSeenAt} > now() - interval '7 days')`.mapWith(Number),
        never: sql<number>`count(*) filter (where ${users.lastSeenAt} is null)`.mapWith(Number)
      })
      .from(users)
      .where(eq(users.active, true))
      .groupBy(users.role),
    db
      .select({
        id: terms.id,
        name: terms.name,
        startsOn: terms.startsOn,
        endsOn: terms.endsOn,
        courses: count(courses.id)
      })
      .from(terms)
      .leftJoin(courses, eq(courses.termId, terms.id))
      .where(eq(terms.current, true))
      .groupBy(terms.id),
    db
      .select({
        id: work.id,
        title: work.title,
        course: courses.title,
        icon: courses.icon,
        color: courses.color,
        closesAt: work.closesAt,
        writing: count(attempts.id)
      })
      .from(attempts)
      .innerJoin(work, eq(work.id, attempts.workId))
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(isNull(attempts.submittedAt))
      .groupBy(work.id, courses.id)
      .orderBy(asc(work.closesAt)),
    perDay(attempts),
    perDay(submissions),
    db
      .select({
        id: threads.id,
        personId: threads.personId,
        name: users.name,
        picture: users.picture,
        number: users.number,
        role: users.role,
        year: classes.year,
        section: classes.section,
        lastAt: threads.lastAt
      })
      .from(threads)
      .innerJoin(users, eq(users.id, threads.personId))
      .leftJoin(classes, eq(classes.id, users.classId))
      .where(and(eq(threads.kind, 'help'), isNull(threads.archivedAt)))
      .orderBy(desc(threads.lastAt))
      .limit(20),
    findings(),
    ignored(),
    db
      .select({ status: presence.status, count: count() })
      .from(presence)
      .innerJoin(sessionsHeld, eq(sessionsHeld.id, presence.sessionId))
      .innerJoin(courses, eq(courses.id, sessionsHeld.courseId))
      .innerJoin(terms, eq(terms.id, courses.termId))
      .where(eq(terms.current, true))
      .groupBy(presence.status)
  ]);
  const last = Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date()));
  const days = Array.from({ length: 28 }, (_, index) => {
    const day = new Date(last - (27 - index) * 86_400_000).toISOString().slice(0, 10);
    return {
      day,
      quizzes: quizzes.find(row => row.day === day)?.count ?? 0,
      sheets: sheets.find(row => row.day === day)?.count ?? 0
    };
  });
  return {
    people: roles,
    term: term ?? null,
    running,
    days,
    help,
    /** Marks of the running term. */ attendance: marks,
    findings: hints.filter(row => !hidden.includes(row.key)),
    ignored: hints.filter(row => hidden.includes(row.key))
  };
}
export type Overview = Awaited<ReturnType<typeof getOverview>>;

export const overviewRoutes = Router()
  .get('/overview', route({ access: 'admin' }, getOverview))
  .post(
    '/overview/ignore',
    route(
      { access: 'admin', body: z.object({ key: z.string().min(1).max(100), ignore: z.boolean() }) },
      async ({ body }) => {
        const rest = (await ignored()).filter(key => key !== body.key);
        const value = body.ignore ? [...rest, body.key].slice(-500) : rest;
        await db
          .insert(settings)
          .values({ key: IGNORED, value })
          .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
      }
    )
  );
