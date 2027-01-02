import { and, asc, eq, gt, isNotNull, isNull, lt, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { between, ofOneDay, type Slot } from '../../../shared/clash';
import { db } from '../../db';
import { attempts, courseMembers, courses, quizzes, work } from '../../db/schema';
import { getSettings } from '../platform';

/** Quizzes for the same students at the same time, in whichever course they are. */

const DAY = 86_400_000;
const fields = {
  id: work.id,
  title: work.title,
  courseId: work.courseId,
  course: courses.title,
  opensAt: work.opensAt,
  closesAt: work.closesAt,
  publishedAt: work.publishedAt,
  minutes: quizzes.minutes
};
/** Without a time to open, a quiz opens when it is published, and a draft could be published right now. */
const slotOf = (row: {
  opensAt: Date | null;
  closesAt: Date | null;
  publishedAt: Date | null;
  minutes: number | null;
}): Slot => ({
  opensAt: row.opensAt ?? row.publishedAt ?? new Date(),
  closesAt: row.closesAt!,
  minutes: row.minutes
});

const [here, there] = [alias(courseMembers, 'here'), alias(courseMembers, 'there')];

/** Other quizzes of the same students that nobody can write next to this one, or that are on the same day. */
export async function clashesOf(id: number) {
  const [own] = await db
    .select(fields)
    .from(work)
    .innerJoin(quizzes, eq(quizzes.workId, work.id))
    .innerJoin(courses, eq(courses.id, work.courseId))
    .where(eq(work.id, id));
  if (!own?.closesAt) return [];
  const slot = slotOf(own);
  const near = await db
    .select({
      ...fields,
      // Who has handed in the other one already does not have to write it any more.
      students: sql<number>`count(distinct ${there.userId})`.mapWith(Number)
    })
    .from(work)
    .innerJoin(quizzes, eq(quizzes.workId, work.id))
    .innerJoin(courses, eq(courses.id, work.courseId))
    .innerJoin(there, and(eq(there.courseId, work.courseId), eq(there.role, 'student'), isNull(there.leftAt)))
    .innerJoin(
      here,
      and(eq(here.userId, there.userId), eq(here.courseId, own.courseId), eq(here.role, 'student'), isNull(here.leftAt))
    )
    .where(
      and(
        ne(work.id, id),
        isNotNull(work.publishedAt),
        gt(work.closesAt, new Date(Math.max(Date.now(), slot.opensAt.getTime() - DAY))),
        lt(sql`coalesce(${work.opensAt}, ${work.publishedAt})`, new Date(slot.closesAt.getTime() + DAY)),
        sql`not exists (select 1 from ${attempts} a where a.work_id = ${work}.id and a.user_id = ${there.userId} and a.submitted_at is not null)`
      )
    )
    .groupBy(work.id, quizzes.workId, courses.id)
    .orderBy(asc(work.opensAt), asc(work.id));
  const { timeZone } = await getSettings();
  const dayOf = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(date);
  return near.flatMap(({ publishedAt: _p, minutes: _m, courseId: _c, ...row }) => {
    const other = slotOf({ ...row, publishedAt: _p, minutes: _m });
    const sameDay = ofOneDay(slot) && ofOneDay(other) && dayOf(slot.opensAt) === dayOf(other.opensAt);
    const how = between(slot, other) ?? (sameDay ? ('day' as const) : null);
    return how ? [{ ...row, opensAt: other.opensAt, closesAt: other.closesAt, how }] : [];
  });
}
export type Clashes = Awaited<ReturnType<typeof clashesOf>>;

/** Every pair of quizzes in the next two weeks that some students cannot both write. */
export async function clashesAhead() {
  const rows = await db
    .select(fields)
    .from(work)
    .innerJoin(quizzes, eq(quizzes.workId, work.id))
    .innerJoin(courses, eq(courses.id, work.courseId))
    .where(
      and(
        isNotNull(work.publishedAt),
        gt(work.closesAt, new Date()),
        lt(sql`coalesce(${work.opensAt}, ${work.publishedAt})`, new Date(Date.now() + 14 * DAY))
      )
    )
    .orderBy(asc(work.closesAt), asc(work.id));
  const pairs = rows.flatMap((one, index) =>
    rows
      .slice(index + 1)
      .filter(other => between(slotOf(one), slotOf(other)) === 'clash')
      .map(other => ({ one, other }))
  );
  const found = await Promise.all(
    pairs.slice(0, 20).map(async ({ one, other }) => {
      const [row] = await db
        .select({ students: sql<number>`count(distinct ${there.userId})`.mapWith(Number) })
        .from(there)
        .innerJoin(here, and(eq(here.userId, there.userId), eq(here.courseId, one.courseId)))
        .where(
          and(
            eq(there.courseId, other.courseId),
            eq(there.role, 'student'),
            eq(here.role, 'student'),
            isNull(there.leftAt),
            isNull(here.leftAt)
          )
        );
      return { one, other, students: row!.students };
    })
  );
  return found.filter(pair => pair.students > 0);
}
