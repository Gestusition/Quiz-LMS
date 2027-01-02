import { and, asc, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import {
  attempts,
  attemptItems,
  blocks,
  classes,
  courseMembers,
  courses,
  gradeGroups,
  imports,
  quizQuestions,
  settings,
  signInCodes,
  terms,
  threads,
  users,
  work
} from '../../db/schema';
import { route } from '../../lib/route';
import { clashesAhead } from '../assessment';
import { guessedAccounts } from '../identity';
import { recentTroubles } from '../../lib/alerts';
import { backupTrouble, getSettings } from '../platform';
import { crowd, schoolDays } from './days';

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
  const [now, drafts, empty, weights, people, old, [{ admins } = { admins: 0 }], backup, guessed, left, shut, clashes] =
    await Promise.all([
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
        .select({
          id: courses.id,
          title: courses.title,
          total: sql<number>`sum(${gradeGroups.weight})`.mapWith(Number)
        })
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
        : [],
      db
        .select({ id: imports.id, fileName: imports.fileName, left: imports.left, createdAt: imports.createdAt })
        .from(imports)
        .where(and(eq(imports.done, false), sql`${imports.createdAt} > now() - interval '30 days'`))
        .orderBy(desc(imports.id))
        .limit(3),
      db
        .select({ id: blocks.id, userId: blocks.userId })
        .from(blocks)
        .where(
          and(
            eq(blocks.kind, 'account'),
            isNull(blocks.liftedAt),
            sql`(${blocks.endsAt} is null or ${blocks.endsAt} > now())`
          )
        )
        .orderBy(desc(blocks.id)),
      clashesAhead()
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
    ...clashes.map(({ one, other, students }) => ({
      key: `clash:${one.id}:${other.id}`,
      level: 'look' as const,
      title: `${one.title} and ${other.title} are at the same time`,
      detail: `${plural(students, 'student')} of ${one.course === other.course ? one.course : `${one.course} and ${other.course}`} cannot write both.`,
      to: `/work/${one.id}`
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
    ...left
      .filter(row => row.left.length)
      .map(row => ({
        key: `import:${row.id}`,
        level: 'look' as const,
        title: `${plural(row.left.length, 'row')} of ${row.fileName || 'a table'} ${row.left.length === 1 ? 'was' : 'were'} left out`,
        detail: 'They can be put right and read in again.',
        to: '/import'
      })),
    shut.length > 0 && {
      // Another person who is blocked brings it back, also after somebody has hidden it.
      key: `people:blocked:${shut[0]!.id}`,
      level: 'look',
      title: `${plural(new Set(shut.map(row => row.userId)).size, 'person', 'people')} cannot get in, because of a block`,
      detail: 'Look whether it is still needed.',
      to: '/people?state=blocked'
    },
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

const todayIn = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());

async function getOverview() {
  const { timeZone } = await getSettings();
  const today = todayIn(timeZone);
  const quiz = {
    id: work.id,
    title: work.title,
    course: courses.title,
    icon: courses.icon,
    color: courses.color,
    opensAt: work.opensAt,
    closesAt: work.closesAt
  };
  const [[term], running, [next], help, hints, hidden, tables] = await Promise.all([
    db
      .select({
        id: terms.id,
        name: terms.name,
        startsOn: terms.startsOn,
        endsOn: terms.endsOn
      })
      .from(terms)
      .where(eq(terms.current, true)),
    db
      .select(quiz)
      .from(work)
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(sql`exists (select 1 from ${attempts} a where a.work_id = ${work}.id and a.submitted_at is null)`)
      .orderBy(asc(work.closesAt)),
    db
      .select(quiz)
      .from(work)
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(and(eq(work.kind, 'quiz'), sql`${work.publishedAt} is not null`, sql`${work.opensAt} > now()`))
      .orderBy(asc(work.opensAt))
      .limit(1),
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
      .limit(50),
    findings(),
    ignored(),
    db
      .select({
        id: imports.id,
        fileName: imports.fileName,
        added: imports.added,
        changed: imports.changed,
        left: sql<number>`jsonb_array_length(${imports.left}::jsonb)`.mapWith(Number),
        createdAt: imports.createdAt
      })
      .from(imports)
      .orderBy(desc(imports.id))
      .limit(12)
  ]);
  // Nobody reads more than these at once. The others are only counted.
  const [quizzes, school] = await Promise.all([
    Promise.all(running.slice(0, 12).map(async row => ({ ...row, ...(await crowd(row.id)) }))),
    schoolDays(timeZone, today, term ?? null)
  ]);
  return {
    term: term ?? null,
    school,
    running: quizzes,
    runningAll: running.length,
    next: next ?? null,
    help,
    imports: tables,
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
