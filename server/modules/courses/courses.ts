import { ART_NAMES, TONE_NAMES } from '../../../shared/art';
import { and, asc, count, desc, eq, gt, ilike, inArray, isNotNull, isNull, lte, notExists, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db, type Conn, type Tx } from '../../db';
import {
  attempts,
  courseMembers,
  courses,
  departments,
  files,
  gradeChanges,
  materials,
  materialsDone,
  meetings,
  submissions,
  terms,
  users,
  weeks,
  work
} from '../../db/schema';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { day, idParam, moment, required, route, text } from '../../lib/route';
import { courseFor } from './access';
import { record, keepFile, removeStored, upload, pictureKey, letterSteps } from '../platform';
import { like } from '../../lib/like';
import type { CurrentUser } from '../identity';

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, 'Give a time such as 13:30.');
const meetingBody = z
  .object({
    kind: z.enum(['lecture', 'lab']).default('lecture'),
    weekday: z.number().int().min(1).max(7),
    startsAt: clock,
    endsAt: clock,
    room: text(60).default('')
  })
  .refine(meeting => meeting.endsAt > meeting.startsAt, { path: ['endsAt'], error: 'The end comes after the start.' });

const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
const look = {
  icon: z.string().regex(/^[a-z0-9-]{1,40}$/),
  color: z.enum(['teal', 'orange', 'violet', 'green', 'blue', 'pink', 'amber', 'slate']),
  art: z.enum(ART_NAMES),
  tone: z.enum(TONE_NAMES)
};
export const courseCode = required(20)
  .toUpperCase()
  .regex(/^[\p{L}\d][\p{L}\d ._-]*$/u, 'Use letters, numbers, dots, hyphens or underscores.');
const courseBody = z.object({
  code: courseCode,
  title: required(120),
  termId: z.number().int(),
  departmentId: z.number().int().nullable().default(null),
  icon: look.icon.default('book-open'),
  color: look.color.default('teal'),
  // Without a wish, every new course looks different.
  art: look.art.default(() => any(ART_NAMES)),
  tone: look.tone.default(() => any(TONE_NAMES)),
  description: text(5000).default(''),
  officeHours: text(120).default(''),
  credits: z.number().int().min(0).max(60).default(3),
  capacity: z.number().int().min(1).max(5000).nullable().default(null),
  meetings: z.array(meetingBody).max(14).default([])
});
const coursePatch = z
  .object({
    code: courseCode,
    title: required(120),
    departmentId: z.number().int().nullable(),
    ...look,
    description: text(5000),
    officeHours: text(120),
    cover: pictureKey.nullable(),
    credits: z.number().int().min(0).max(60),
    capacity: z.number().int().min(1).max(5000).nullable(),
    letters: letterSteps.nullable(),
    published: z.boolean(),
    meetings: z.array(meetingBody).max(14)
  })
  .partial();

const weekBody = z
  .object({
    title: required(120),
    summary: text(240).default(''),
    body: text(20_000).default(''),
    startsOn: day,
    endsOn: day,
    opensAt: moment.nullable().default(null)
  })
  .refine(week => week.endsOn >= week.startsOn, { path: ['endsOn'], error: 'The end comes after the start.' });
const weekPatch = z
  .object({
    title: required(120),
    summary: text(240),
    body: text(20_000),
    startsOn: day,
    endsOn: day,
    opensAt: moment.nullable()
  })
  .partial();

const linkBody = z.object({
  title: required(160),
  detail: text(80).default(''),
  url: z.url({ protocol: /^https?$/, error: 'Give a link that starts with https.' }).max(2000)
});

async function listCourses(user: CurrentUser, query: { q: string; termId?: number }) {
  return db
    .select({
      id: courses.id,
      code: courses.code,
      title: courses.title,
      icon: courses.icon,
      color: courses.color,
      art: courses.art,
      tone: courses.tone,
      cover: courses.cover,
      teachers: sql<string>`coalesce((select string_agg(u.name, ', ' order by u.name) from ${courseMembers} m join ${users} u on u.id = m.user_id where m.course_id = ${courses}.id and m.role = 'teacher' and m.left_at is null), '')`,
      weeks: sql<number>`(select count(*) from ${weeks} w where w.course_id = ${courses}.id)`.mapWith(Number),
      /** The last week that has begun. */
      week: sql<number>`(select count(*) from ${weeks} w where w.course_id = ${courses}.id and w.starts_on <= current_date)`.mapWith(
        Number
      ),
      published: courses.published,
      termId: courses.termId,
      term: terms.name,
      current: terms.current,
      startsOn: terms.startsOn,
      endsOn: terms.endsOn,
      department: departments.name,
      role: courseMembers.role,
      starred: sql<boolean>`coalesce(${courseMembers.starred}, false)`,
      students:
        sql<number>`(select count(*) from ${courseMembers} m where m.course_id = ${courses}.id and m.role = 'student' and m.left_at is null)`.mapWith(
          Number
        )
    })
    .from(courses)
    .innerJoin(terms, eq(terms.id, courses.termId))
    .leftJoin(departments, eq(departments.id, courses.departmentId))
    .leftJoin(
      courseMembers,
      and(eq(courseMembers.courseId, courses.id), eq(courseMembers.userId, user.id), isNull(courseMembers.leftAt))
    )
    .where(
      and(
        user.role === 'admin'
          ? undefined
          : or(eq(courseMembers.role, 'teacher'), and(eq(courseMembers.role, 'student'), courses.published)),
        query.termId ? eq(courses.termId, query.termId) : undefined,
        query.q ? or(ilike(courses.title, like(query.q)), ilike(courses.code, like(query.q))) : undefined
      )
    )
    .orderBy(desc(terms.startsOn), asc(courses.title))
    .limit(500);
}
export type CourseList = Awaited<ReturnType<typeof listCourses>>;

export async function getCourse(user: CurrentUser, id: number) {
  const course = await courseFor(user, id, 'view');
  const [term, teachers, times, weekRows, [students]] = await Promise.all([
    db.select().from(terms).where(eq(terms.id, course.termId)),
    db
      .select({
        id: users.id,
        name: sql<string>`trim(${users.title} || ' ' || ${users.name})`,
        picture: users.picture,
        email: users.email
      })
      .from(courseMembers)
      .innerJoin(users, eq(users.id, courseMembers.userId))
      .where(and(eq(courseMembers.courseId, id), eq(courseMembers.role, 'teacher'), isNull(courseMembers.leftAt)))
      .orderBy(asc(users.name)),
    db.select().from(meetings).where(eq(meetings.courseId, id)).orderBy(asc(meetings.weekday), asc(meetings.startsAt)),
    db
      .select({
        id: weeks.id,
        number: weeks.number,
        title: weeks.title,
        summary: weeks.summary,
        startsOn: weeks.startsOn,
        endsOn: weeks.endsOn,
        opensAt: weeks.opensAt,
        materials: count(materials.id),
        done: count(materialsDone.materialId)
      })
      .from(weeks)
      .leftJoin(materials, and(eq(materials.weekId, weeks.id), course.teaches ? undefined : shownNow()))
      .leftJoin(materialsDone, and(eq(materialsDone.materialId, materials.id), eq(materialsDone.userId, user.id)))
      .where(eq(weeks.courseId, id))
      .groupBy(weeks.id)
      .orderBy(asc(weeks.number)),
    db
      .select({ count: count() })
      .from(courseMembers)
      .where(and(eq(courseMembers.courseId, id), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt)))
  ]);
  return {
    ...course,
    term: term[0]!,
    teachers,
    meetings: times,
    students: students!.count,
    weeks: weekRows.map(week => ({
      ...week,
      open: isOpen(week),
      summary: course.teaches || isOpen(week) ? week.summary : ''
    }))
  };
}
export type Course = Awaited<ReturnType<typeof getCourse>>;

/** Students see a material between its two times, if it has some. */
export const shownNow = () =>
  and(
    or(isNull(materials.opensAt), lte(materials.opensAt, sql`now()`)),
    or(isNull(materials.closesAt), gt(materials.closesAt, sql`now()`))
  );
const isOpen = (week: { opensAt: Date | null }) => week.opensAt !== null && week.opensAt <= new Date();

async function weekFor(user: CurrentUser, id: number, need: 'view' | 'teach') {
  const [week] = await db.select().from(weeks).where(eq(weeks.id, id));
  if (!week) throw notFound('This week');
  const course = await courseFor(user, week.courseId, need);
  if (!course.teaches && !isOpen(week)) throw notFound('This week');
  return { week, course };
}

export async function getWeek(user: CurrentUser, id: number) {
  const { week, course } = await weekFor(user, id, 'view');
  const items = await db
    .select({
      id: materials.id,
      kind: materials.kind,
      title: materials.title,
      detail: materials.detail,
      url: materials.url,
      fileId: materials.fileId,
      opensAt: materials.opensAt,
      closesAt: materials.closesAt,
      mime: files.mime,
      bytes: files.bytes,
      doneAt: materialsDone.doneAt
    })
    .from(materials)
    .leftJoin(files, eq(files.id, materials.fileId))
    .leftJoin(materialsDone, and(eq(materialsDone.materialId, materials.id), eq(materialsDone.userId, user.id)))
    .where(and(eq(materials.weekId, id), course.teaches ? undefined : shownNow()))
    .orderBy(asc(materials.position), asc(materials.id));
  return { ...week, open: isOpen(week), teaches: course.teaches, materials: items };
}
export type Week = Awaited<ReturnType<typeof getWeek>>;

const setMeetings = async (tx: Tx, courseId: number, list: z.infer<typeof meetingBody>[]) => {
  await tx.delete(meetings).where(eq(meetings.courseId, courseId));
  if (list.length) await tx.insert(meetings).values(list.map(meeting => ({ ...meeting, courseId })));
};

/** Adds people, or brings back those who left. Returns how many were new. */
export async function enrol(conn: Conn, courseId: number, userIds: number[], role: 'student' | 'teacher') {
  const ids = [...new Set(userIds)];
  if (!ids.length) return 0;
  const found = await conn
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.id, ids), eq(users.role, role)));
  if (found.length !== ids.length) throw badRequest(`Only ${role}s can be added here.`);
  if (role === 'student') {
    // The lock keeps two people who add students at the same time from going over the limit together.
    const [course] = await conn
      .select({ capacity: courses.capacity })
      .from(courses)
      .where(eq(courses.id, courseId))
      .for('update');
    if (course?.capacity) {
      const now = await conn
        .select({ id: courseMembers.userId })
        .from(courseMembers)
        .where(
          and(eq(courseMembers.courseId, courseId), eq(courseMembers.role, 'student'), isNull(courseMembers.leftAt))
        );
      const total = new Set([...now.map(row => row.id), ...ids]).size;
      if (total > course.capacity)
        throw conflict(`This course takes ${course.capacity} students, and with these it would have ${total}.`);
    }
  }
  const added = await conn
    .insert(courseMembers)
    .values(ids.map(userId => ({ courseId, userId, role })))
    .onConflictDoUpdate({
      target: [courseMembers.courseId, courseMembers.userId],
      set: { leftAt: null, role },
      setWhere: sql`${courseMembers.leftAt} is not null`
    })
    .returning();
  return added.length;
}

const shiftDay = (value: string, days: number) =>
  new Date(Date.parse(`${value}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Copies a course into another term: weeks as drafts with moved dates, and their materials. People and work stay behind. */
async function copyCourse(user: CurrentUser, id: number, termId: number) {
  const source = await courseFor(user, id, 'teach');
  const moved = (time: Date | null, days: number) => time && new Date(time.getTime() + days * 86_400_000);
  return db.transaction(async tx => {
    const [from] = await tx.select().from(terms).where(eq(terms.id, source.termId));
    const [to] = await tx.select().from(terms).where(eq(terms.id, termId));
    if (!to) throw notFound('This term');
    if (to.id === from!.id) throw badRequest('Choose another term.', { termId: 'Choose another term.' });
    // Whole weeks only, so that a Monday stays a Monday.
    const days = Math.round((Date.parse(to.startsOn) - Date.parse(from!.startsOn)) / 604_800_000) * 7;
    const [copy] = await tx
      .insert(courses)
      .values({
        code: source.code,
        title: source.title,
        termId,
        departmentId: source.departmentId,
        icon: source.icon,
        color: source.color,
        art: source.art,
        tone: source.tone,
        description: source.description,
        officeHours: source.officeHours,
        credits: source.credits,
        capacity: source.capacity,
        letters: source.letters
      })
      .returning();
    const times = await tx.select().from(meetings).where(eq(meetings.courseId, id));
    await setMeetings(
      tx,
      copy!.id,
      times.map(({ kind, weekday, startsAt, endsAt, room }) => ({ kind, weekday, startsAt, endsAt, room }))
    );
    if (user.role === 'teacher') await enrol(tx, copy!.id, [user.id], 'teacher');
    for (const week of await tx.select().from(weeks).where(eq(weeks.courseId, id)).orderBy(asc(weeks.number))) {
      const [next] = await tx
        .insert(weeks)
        .values({
          courseId: copy!.id,
          number: week.number,
          title: week.title,
          summary: week.summary,
          body: week.body,
          startsOn: shiftDay(week.startsOn, days),
          endsOn: shiftDay(week.endsOn, days)
        })
        .returning();
      const items = await tx.select().from(materials).where(eq(materials.weekId, week.id));
      if (items.length) {
        await tx.insert(materials).values(
          items.map(({ kind, title, detail, url, fileId, position, opensAt, closesAt }) => ({
            weekId: next!.id,
            kind,
            title,
            detail,
            url,
            fileId,
            position,
            opensAt: moved(opensAt, days),
            closesAt: moved(closesAt, days)
          }))
        );
      }
    }
    await record(tx, user.id, 'copied a course', 'course', copy!.id, undefined, {
      from: id,
      code: copy!.code,
      term: to.name
    });
    return { id: copy!.id };
  });
}

const addMaterial = async (
  tx: Tx,
  weekId: number,
  values: Omit<typeof materials.$inferInsert, 'weekId' | 'position'>
) => {
  const [last] = await tx
    .select({ position: sql<number>`coalesce(max(${materials.position}), 0)`.mapWith(Number) })
    .from(materials)
    .where(eq(materials.weekId, weekId));
  await tx.insert(materials).values({ ...values, weekId, position: last!.position + 1 });
};

const teachesMaterial = async (user: CurrentUser, id: number, need: 'view' | 'teach' = 'teach') => {
  const [material] = await db.select().from(materials).where(eq(materials.id, id));
  if (!material) throw notFound('This material');
  const { course } = await weekFor(user, material.weekId, need);
  const now = new Date();
  if (
    !course.teaches &&
    ((material.opensAt && material.opensAt > now) || (material.closesAt && material.closesAt <= now))
  )
    throw notFound('This material');
  return material;
};

const describe = ({ id: _id, createdAt: _c, updatedAt: _u, termId: _t, ...values }: typeof courses.$inferSelect) =>
  values;

export const courseRoutes = Router()
  .get(
    '/courses',
    route(
      { query: z.object({ q: text(100).default(''), termId: z.coerce.number().int().optional() }) },
      ({ user, query }) => listCourses(user, query)
    )
  )
  .post(
    '/courses',
    route(
      { access: ['teacher', 'admin'], body: courseBody, status: 201 },
      async ({ body: { meetings: times, ...body }, user }) =>
        db.transaction(async tx => {
          const [course] = await tx.insert(courses).values(body).returning();
          await setMeetings(tx, course!.id, times);
          if (user.role === 'teacher') await enrol(tx, course!.id, [user.id], 'teacher');
          await record(tx, user.id, 'added a course', 'course', course!.id, undefined, describe(course!));
          return { id: course!.id };
        })
    )
  )
  .get(
    '/courses/:id',
    route({ params: idParam }, ({ params, user }) => getCourse(user, params.id))
  )
  .patch(
    '/courses/:id',
    route({ params: idParam, body: coursePatch }, async ({ params, body: { meetings: times, ...body }, user }) => {
      await courseFor(user, params.id, 'teach');
      await db.transaction(async tx => {
        const [before] = await tx.select().from(courses).where(eq(courses.id, params.id)).for('update');
        const [after] = Object.keys(body).length
          ? await tx.update(courses).set(body).where(eq(courses.id, params.id)).returning()
          : [before];
        if (times) await setMeetings(tx, params.id, times);
        await record(tx, user.id, 'changed a course', 'course', params.id, describe(before!), describe(after!));
      });
      return getCourse(user, params.id);
    })
  )
  /** Only a course that nobody has worked in. Grades of students must not vanish with a click. */
  .delete(
    '/courses/:id',
    route({ access: ['teacher', 'admin'], params: idParam }, async ({ params, user }) => {
      await courseFor(user, params.id, 'teach');
      const paths = await db.transaction(async tx => {
        const [course] = await tx.select().from(courses).where(eq(courses.id, params.id)).for('update');
        const list = tx.select({ id: work.id }).from(work).where(eq(work.courseId, params.id));
        const [tried] = await tx
          .select({ id: attempts.id })
          .from(attempts)
          .where(inArray(attempts.workId, list))
          .limit(1);
        const [handed] = await tx
          .select({ id: submissions.id })
          .from(submissions)
          .where(inArray(submissions.workId, list))
          .limit(1);
        const [given] = await tx
          .select({ id: gradeChanges.id })
          .from(gradeChanges)
          .where(eq(gradeChanges.courseId, params.id))
          .limit(1);
        if (tried || handed || given)
          throw conflict('Students have worked in this course. Hide it instead, so that their grades stay.');
        const used = (
          await tx
            .select({ id: materials.fileId })
            .from(materials)
            .innerJoin(weeks, eq(weeks.id, materials.weekId))
            .where(and(eq(weeks.courseId, params.id), isNotNull(materials.fileId)))
        ).map(row => row.id!);
        await tx.delete(work).where(eq(work.courseId, params.id));
        await tx.delete(courses).where(eq(courses.id, params.id));
        await record(tx, user.id, 'deleted a course', 'course', params.id, describe(course!), undefined);
        // A copy of the course in another term may use the same files.
        return used.length
          ? (
              await tx
                .delete(files)
                .where(
                  and(
                    inArray(files.id, used),
                    notExists(tx.select({ id: materials.id }).from(materials).where(eq(materials.fileId, files.id)))
                  )
                )
                .returning()
            ).map(file => file.path)
          : [];
      });
      await Promise.all(paths.map(removeStored));
    })
  )
  .post(
    '/courses/:id/copy',
    route(
      {
        rate: [10, 1],
        access: ['teacher', 'admin'],
        params: idParam,
        body: z.object({ termId: z.number().int() }),
        status: 201
      },
      ({ params, body, user }) => copyCourse(user, params.id, body.termId)
    )
  )
  .put(
    '/courses/:id/star',
    route({ params: idParam, body: z.object({ starred: z.boolean() }) }, async ({ params, body, user }) => {
      await courseFor(user, params.id, 'view');
      await db
        .update(courseMembers)
        .set(body)
        .where(and(eq(courseMembers.courseId, params.id), eq(courseMembers.userId, user.id)));
    })
  )

  .get(
    '/courses/:id/people',
    route({ params: idParam }, async ({ params, user }) => {
      const course = await courseFor(user, params.id, 'view');
      const rows = await db
        .select({
          id: users.id,
          name: users.name,
          picture: users.picture,
          role: courseMembers.role,
          number: users.number,
          email: users.email,
          lastSeenAt: users.lastSeenAt
        })
        .from(courseMembers)
        .innerJoin(users, eq(users.id, courseMembers.userId))
        .where(and(eq(courseMembers.courseId, params.id), isNull(courseMembers.leftAt)))
        .orderBy(desc(courseMembers.role), asc(users.name));
      // Classmates see names. Numbers, emails and times are for teachers.
      return rows.map(row =>
        course.teaches || row.id === user.id
          ? row
          : { ...row, number: null, email: row.role === 'teacher' ? row.email : null, lastSeenAt: null }
      );
    })
  )
  .post(
    '/courses/:id/people',
    route(
      {
        params: idParam,
        body: z.object({
          userIds: z.array(z.number().int()).min(1).max(1000),
          role: z.enum(['student', 'teacher']).default('student')
        }),
        status: 201
      },
      async ({ params, body, user }) => {
        await courseFor(user, params.id, 'teach');
        return db.transaction(async tx => {
          const added = await enrol(tx, params.id, body.userIds, body.role);
          if (added)
            await record(tx, user.id, `added ${body.role}s to a course`, 'course', params.id, undefined, { added });
          return { added };
        });
      }
    )
  )
  .delete(
    '/courses/:id/people/:userId',
    route({ params: idParam.extend({ userId: z.coerce.number().int() }) }, async ({ params, user }) => {
      await courseFor(user, params.id, 'teach');
      await db.transaction(async tx => {
        const members = await tx
          .select()
          .from(courseMembers)
          .where(
            and(
              eq(courseMembers.courseId, params.id),
              isNull(courseMembers.leftAt),
              or(eq(courseMembers.userId, params.userId), eq(courseMembers.role, 'teacher'))
            )
          )
          .for('update');
        const member = members.find(row => row.userId === params.userId);
        if (!member) throw notFound('This person');
        if (
          member.role === 'teacher' &&
          user.role !== 'admin' &&
          members.filter(row => row.role === 'teacher').length < 2
        ) {
          throw badRequest('A course needs a teacher. Add somebody else first.');
        }
        await tx
          .update(courseMembers)
          .set({ leftAt: new Date() })
          .where(and(eq(courseMembers.courseId, params.id), eq(courseMembers.userId, params.userId)));
        await record(tx, user.id, `took a ${member.role} out of a course`, 'course', params.id, undefined, {
          userId: params.userId
        });
      });
    })
  )

  .post(
    '/courses/:id/weeks',
    route({ params: idParam, body: weekBody, status: 201 }, async ({ params, body, user }) => {
      await courseFor(user, params.id, 'teach');
      return db.transaction(async tx => {
        await tx.select({ id: courses.id }).from(courses).where(eq(courses.id, params.id)).for('update');
        const [last] = await tx
          .select({ number: sql<number>`coalesce(max(${weeks.number}), 0)`.mapWith(Number) })
          .from(weeks)
          .where(eq(weeks.courseId, params.id));
        const [week] = await tx
          .insert(weeks)
          .values({ ...body, courseId: params.id, number: last!.number + 1 })
          .returning();
        await record(tx, user.id, `added a week: ${week!.title}`, 'course', params.id);
        return { id: week!.id, number: week!.number };
      });
    })
  )
  .get(
    '/weeks/:id',
    route({ params: idParam }, ({ params, user }) => getWeek(user, params.id))
  )
  .patch(
    '/weeks/:id',
    route({ params: idParam, body: weekPatch }, async ({ params, body, user }) => {
      const { week } = await weekFor(user, params.id, 'teach');
      const next = { ...week, ...body };
      if (next.endsOn < next.startsOn)
        throw badRequest('The end comes after the start.', { endsOn: 'The end comes after the start.' });
      if (Object.keys(body).length) await db.update(weeks).set(body).where(eq(weeks.id, params.id));
      return getWeek(user, params.id);
    })
  )
  .delete(
    '/weeks/:id',
    route({ params: idParam }, async ({ params, user }) => {
      const { week } = await weekFor(user, params.id, 'teach');
      await db.transaction(async tx => {
        await tx.delete(weeks).where(eq(weeks.id, params.id));
        // The following weeks move up by one, the first of them first, because every number is unique in a course.
        const later = and(eq(weeks.courseId, week.courseId), sql`${weeks.number} > ${week.number}`);
        const ids = await tx.select({ id: weeks.id }).from(weeks).where(later).orderBy(asc(weeks.number));
        for (const row of ids)
          await tx
            .update(weeks)
            .set({ number: sql`${weeks.number} - 1` })
            .where(eq(weeks.id, row.id));
        await record(tx, user.id, 'deleted a week', 'course', week.courseId, {
          number: week.number,
          title: week.title
        });
      });
    })
  )

  .post(
    '/weeks/:id/links',
    route({ params: idParam, body: linkBody, status: 201 }, async ({ params, body, user }) => {
      await weekFor(user, params.id, 'teach');
      await db.transaction(tx => addMaterial(tx, params.id, { ...body, kind: 'link' }));
      return getWeek(user, params.id);
    })
  )
  .post(
    '/weeks/:id/files',
    ...upload(
      10,
      (user, id) => weekFor(user, id, 'teach'),
      route({ params: idParam, status: 201 }, async ({ params, user, req }) => {
        const received = (req.files as Express.Multer.File[]) ?? [];
        if (!received.length) throw badRequest('Choose a file.');
        await db.transaction(async tx => {
          for (const item of received) {
            const file = await keepFile(tx, item, user.id);
            await addMaterial(tx, params.id, {
              kind: 'file',
              title: file.name.replace(/\.[^.]+$/, ''),
              fileId: file.id
            });
          }
        });
        return getWeek(user, params.id);
      })
    )
  )
  .patch(
    '/materials/:id',
    route(
      {
        params: idParam,
        body: z
          .object({ title: required(160), detail: text(80), opensAt: moment.nullable(), closesAt: moment.nullable() })
          .partial()
      },
      async ({ params, body, user }) => {
        const material = await teachesMaterial(user, params.id);
        const times = { ...material, ...body };
        if (times.opensAt && times.closesAt && times.closesAt <= times.opensAt)
          throw badRequest('The end comes after the start.', { closesAt: 'The end comes after the start.' });
        if (Object.keys(body).length) await db.update(materials).set(body).where(eq(materials.id, params.id));
        return getWeek(user, material.weekId);
      }
    )
  )
  .put(
    '/weeks/:id/materials/order',
    route(
      { params: idParam, body: z.object({ ids: z.array(z.number().int()).max(200) }) },
      async ({ params, body, user }) => {
        await weekFor(user, params.id, 'teach');
        await db.transaction(async tx => {
          for (const [position, id] of body.ids.entries()) {
            await tx
              .update(materials)
              .set({ position })
              .where(and(eq(materials.id, id), eq(materials.weekId, params.id)));
          }
        });
      }
    )
  )
  .delete(
    '/materials/:id',
    route({ params: idParam }, async ({ params, user }) => {
      const material = await teachesMaterial(user, params.id);
      const unused = await db.transaction(async tx => {
        await tx.delete(materials).where(eq(materials.id, params.id));
        if (!material.fileId) return null;
        // A copied course shares its files with the first one.
        const [other] = await tx
          .select({ id: materials.id })
          .from(materials)
          .where(eq(materials.fileId, material.fileId))
          .limit(1);
        if (other) return null;
        const [file] = await tx.delete(files).where(eq(files.id, material.fileId)).returning();
        return file ?? null;
      });
      if (unused) await removeStored(unused.path);
    })
  )
  .put(
    '/materials/:id/done',
    route({ params: idParam, body: z.object({ done: z.boolean() }) }, async ({ params, body, user }) => {
      await teachesMaterial(user, params.id, 'view');
      const key = { materialId: params.id, userId: user.id };
      if (body.done) await db.insert(materialsDone).values(key).onConflictDoNothing();
      else
        await db
          .delete(materialsDone)
          .where(and(eq(materialsDone.materialId, key.materialId), eq(materialsDone.userId, key.userId)));
    })
  );
