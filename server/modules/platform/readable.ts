import { eq, inArray, sql, type SQL } from 'drizzle-orm';
import { db } from '../../db';
import { attempts, classes, courses, departments, gradeGroups, submissions, users, weeks, work } from '../../db/schema';

type Values = Record<string, unknown>;
interface Entry {
  target: string;
  targetId: number | null;
  before: unknown;
  after: unknown;
}
type Names = Map<number, string>;
type Find = (ids: number[]) => Promise<{ id: number; name: string }[]>;

const person: Find = ids => db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids));
const course: Find = ids =>
  db.select({ id: courses.id, name: courses.title }).from(courses).where(inArray(courses.id, ids));
const both = (): SQL<string> => sql`${users.name} || ', ' || ${work.title}`;

/** The log keeps numbers, because names change. This is what they stand for today. */
const FIELDS: Record<string, { as: string; find: Find }> = {
  courseId: { as: 'course', find: course },
  departmentId: {
    as: 'department',
    find: ids =>
      db.select({ id: departments.id, name: departments.name }).from(departments).where(inArray(departments.id, ids))
  },
  classId: {
    as: 'class',
    find: ids =>
      db
        .select({ id: classes.id, name: sql<string>`${classes.year} || ${classes.section}` })
        .from(classes)
        .where(inArray(classes.id, ids))
  },
  weekId: {
    as: 'week',
    find: ids => db.select({ id: weeks.id, name: weeks.title }).from(weeks).where(inArray(weeks.id, ids))
  },
  gradeGroupId: {
    as: 'counts towards',
    find: ids =>
      db.select({ id: gradeGroups.id, name: gradeGroups.name }).from(gradeGroups).where(inArray(gradeGroups.id, ids))
  }
};
/** Whom or what an entry is about. */
const TARGETS: Record<string, Find> = {
  person,
  course,
  share: course,
  import: course,
  work: ids => db.select({ id: work.id, name: work.title }).from(work).where(inArray(work.id, ids)),
  attempt: ids =>
    db
      .select({ id: attempts.id, name: both() })
      .from(attempts)
      .innerJoin(users, eq(users.id, attempts.userId))
      .innerJoin(work, eq(work.id, attempts.workId))
      .where(inArray(attempts.id, ids)),
  submission: ids =>
    db
      .select({ id: submissions.id, name: both() })
      .from(submissions)
      .innerJoin(users, eq(users.id, submissions.userId))
      .innerJoin(work, eq(work.id, submissions.workId))
      .where(inArray(submissions.id, ids))
};

const values = (side: unknown) => (side ?? {}) as Values;
const look = async (find: Find, ids: unknown[]): Promise<Names> => {
  const known = [...new Set(ids.filter(id => typeof id === 'number'))];
  return new Map(known.length ? (await find(known)).map(row => [row.id, row.name]) : []);
};
const lookAll = async (finds: [key: string, find: Find, ids: unknown[]][]) =>
  new Map(await Promise.all(finds.map(async ([key, find, ids]) => [key, await look(find, ids)] as const)));

/** Puts names in the place of numbers, for a whole page of the log at once. */
export async function readable<T extends Entry>(entries: T[]) {
  const sides = entries.flatMap(entry => [values(entry.before), values(entry.after)]);
  const [fields, targets, taken] = await Promise.all([
    lookAll(Object.entries(FIELDS).map(([key, { find }]) => [key, find, sides.map(side => side[key])])),
    lookAll(
      Object.entries(TARGETS).map(([target, find]) => [
        target,
        find,
        entries.filter(entry => entry.target === target).map(entry => entry.targetId)
      ])
    ),
    look(
      person,
      sides.map(side => side.userId)
    )
  ]);
  const named = (side: unknown, other: unknown) => {
    if (!side) return null;
    return Object.fromEntries(
      Object.entries(values(side)).map(([key, value]) => {
        // Who has this key could write the quiz outside of Safe Exam Browser, so the log only says that there is one.
        if (key === 'sebKey') return [key, value ? (values(other).sebKey ? 'another one' : 'set') : null];
        const field = FIELDS[key];
        if (!field) return [key, value];
        return [
          field.as,
          typeof value === 'number' ? (fields.get(key)!.get(value) ?? 'one that is gone') : (value ?? null)
        ];
      })
    ) as Values;
  };
  return entries.map(entry => {
    const about = [taken.get(values(entry.after).userId as number), targets.get(entry.target)?.get(entry.targetId!)];
    return {
      ...entry,
      before: named(entry.before, null),
      after: named(entry.after, entry.before),
      about: about.filter(Boolean).join(', ')
    };
  });
}
