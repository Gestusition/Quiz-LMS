import { and, asc, count, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { db } from '../../db';
import {
  attempts,
  courseMembers,
  courses,
  presence,
  sessionsHeld,
  submissions,
  terms,
  users,
  work
} from '../../db/schema';
import { live } from '../assessment';

/** What happened at the school on each day, for the drawing of the first page of an admin. */

const DAY = 86_400_000;
export const addDays = (value: string, days: number) =>
  new Date(Date.parse(`${value}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const number = (text: ReturnType<typeof sql>) => sql<number>`${text}`.mapWith(Number);
/** A chart gets no wider than this, also when somebody made a term of two years. */
const LONGEST = 200;
/** So many days before today are always there, to compare the last month with the one before. */
const BACK = 59;
const COURSES = 30;

interface Counted {
  day: string;
  workId: number;
  courseId: number;
  title: string;
  count: number;
}

export async function schoolDays(
  timeZone: string,
  today: string,
  term: { id: number; startsOn: string; endsOn: string } | null
) {
  const month = addDays(today, -29);
  const wanted = term && term.startsOn < month ? term.startsOn : month;
  const from = wanted < addDays(today, 1 - LONGEST) ? addDays(today, 1 - LONGEST) : wanted;
  const last = term && term.endsOn > today ? term.endsOn : today;
  const to = last > addDays(today, 60) ? addDays(today, 60) : last;
  const first = [from, addDays(today, -BACK)].sort()[0]!;
  const dayOf = (moment: ReturnType<typeof sql>) =>
    sql<string>`to_char(${moment} at time zone ${timeZone}, 'YYYY-MM-DD')`;
  const since = sql`${first}::date - 1`;

  const handedIn = (table: typeof attempts | typeof submissions) =>
    db
      .select({
        day: dayOf(sql`${table.submittedAt}`),
        workId: work.id,
        courseId: work.courseId,
        title: work.title,
        count: count()
      })
      .from(table)
      .innerJoin(work, eq(work.id, table.workId))
      .where(sql`${table.submittedAt} > ${since}`)
      .groupBy(sql`1`, work.id);
  // An answer without points waits, and so does a hand-in that nobody has looked at.
  const waits = (table: typeof attempts | typeof submissions) =>
    db
      .select({ day: dayOf(sql`${table.submittedAt}`), courseId: work.courseId, count: count() })
      .from(table)
      .innerJoin(work, eq(work.id, table.workId))
      .where(
        and(isNotNull(table.submittedAt), table === attempts ? isNull(attempts.score) : isNull(submissions.gradedAt))
      )
      .groupBy(sql`1`, work.courseId);

  const [quizzes, sheets, lectures, seen, [never], waiting, more, soon, list] = await Promise.all([
    handedIn(attempts),
    handedIn(submissions),
    db
      .select({
        day: sessionsHeld.heldOn,
        courseId: sessionsHeld.courseId,
        there: number(sql`count(*) filter (where ${presence.status} in ('present', 'late'))`),
        away: number(sql`count(*) filter (where ${presence.status} = 'absent')`)
      })
      .from(sessionsHeld)
      .innerJoin(presence, eq(presence.sessionId, sessionsHeld.id))
      .where(sql`${sessionsHeld.heldOn} between ${first} and ${today}`)
      .groupBy(sessionsHeld.heldOn, sessionsHeld.courseId),
    db
      .select({ day: dayOf(sql`${users.lastSeenAt}`), count: count() })
      .from(users)
      .where(and(eq(users.active, true), isNotNull(users.lastSeenAt)))
      .groupBy(sql`1`),
    db
      .select({ people: count(), never: number(sql`count(*) filter (where ${users.lastSeenAt} is null)`) })
      .from(users)
      .where(eq(users.active, true)),
    waits(attempts),
    waits(submissions),
    db
      .select({
        day: dayOf(sql`${work.closesAt}`),
        title: work.title,
        /** Who has not handed in yet. */ count: number(
          sql`(select count(*) from ${courseMembers} m where m.course_id = ${work.courseId} and m.role = 'student' and m.left_at is null
            and not exists (select 1 from ${attempts} a where a.work_id = ${work}.id and a.user_id = m.user_id and a.submitted_at is not null)
            and not exists (select 1 from ${submissions} s where s.work_id = ${work}.id and s.user_id = m.user_id and s.submitted_at is not null))`
        )
      })
      .from(work)
      .where(
        and(
          isNotNull(work.publishedAt),
          sql`${work.kind} <> 'reading'`,
          sql`${work.closesAt} > now()`,
          sql`${work.closesAt} < ${to}::date + 2`
        )
      ),
    db
      .select({
        id: courses.id,
        title: courses.title,
        icon: courses.icon,
        color: courses.color,
        students: number(
          sql`(select count(*) from ${courseMembers} m where m.course_id = ${courses}.id and m.role = 'student' and m.left_at is null)`
        ),
        teachers: sql<
          string | null
        >`(select string_agg(u.name, ', ' order by u.name) from ${courseMembers} m join ${users} u on u.id = m.user_id where m.course_id = ${courses}.id and m.role = 'teacher' and m.left_at is null)`
      })
      .from(courses)
      .innerJoin(terms, eq(terms.id, courses.termId))
      .where(eq(terms.current, true))
      .orderBy(asc(courses.title))
  ]);

  const handed: Counted[] = [...quizzes, ...sheets];
  const waitAll = [...waiting, ...more];
  const sum = (rows: { count: number }[]) => rows.reduce((total, row) => total + row.count, 0);
  const days = [];
  for (let day = first; day <= to; day = addDays(day, 1)) {
    const work = handed.filter(row => row.day === day);
    const held = lectures.filter(row => row.day === day);
    const next = soon.filter(row => row.day === day && day >= today);
    days.push({
      day,
      handed: sum(work),
      there: held.reduce((total, row) => total + row.there, 0),
      away: held.reduce((total, row) => total + row.away, 0),
      waiting: sum(waitAll.filter(row => row.day === day)),
      here: sum(seen.filter(row => row.day === day)),
      soon: sum(next),
      /** What the day is known for. */ most: [...(day > today ? next : work)]
        .sort((a, b) => b.count - a.count)
        .slice(0, 3)
        .map(({ title, count }) => ({ title, count }))
    });
  }

  const rows = list.map(course => {
    const mine = handed.filter(row => row.courseId === course.id && row.day >= month && row.day <= today);
    const held = lectures.filter(row => row.courseId === course.id && row.day >= month);
    return {
      ...course,
      /** Hand-ins in steps of three days. */ line: Array.from({ length: 10 }, (_, step) =>
        sum(mine.filter(row => row.day >= addDays(month, step * 3) && row.day <= addDays(month, step * 3 + 2)))
      ),
      there: held.reduce((total, row) => total + row.there, 0),
      away: held.reduce((total, row) => total + row.away, 0),
      waiting: sum(waitAll.filter(row => row.courseId === course.id))
    };
  });
  return {
    today,
    from,
    days,
    people: never!.people,
    never: never!.never,
    /** All of them, also those from before the first day. */
    waiting: sum(waitAll),
    waitingLong: sum(waitAll.filter(row => row.day < addDays(today, -7))),
    courses: rows
      .sort((a, b) => sum([...b.line].map(count => ({ count }))) - sum([...a.line].map(count => ({ count }))))
      .slice(0, COURSES),
    allCourses: rows.length
  };
}

/** How far everybody is in a quiz that runs, without names. */
export async function crowd(workId: number) {
  const { people } = await live(workId);
  const of = (state: (typeof people)[number]['state']) => people.filter(person => person.state === state).length;
  return { writing: of('writing'), lost: of('lost'), handedIn: of('handed_in'), notStarted: of('not_started') };
}
