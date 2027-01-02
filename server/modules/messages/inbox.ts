import { and, asc, count, desc, eq, ilike, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { Router } from 'express';
import { z } from 'zod';
import { db, type Conn } from '../../db';
import { blocks, courseMembers, courses, posts, threadReads, threads, users } from '../../db/schema';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors';
import { idParam, moment, required, route } from '../../lib/route';
import { courseFor } from '../courses';
import { record } from '../platform';
import { like } from '../../lib/like';
import { RateLimit } from '../../lib/throttle';
import { refuseBlocked, type CurrentUser } from '../identity';

const person = alias(users, 'person');
const me = alias(courseMembers, 'me');

/** What this person may read. The query has to join `me`, which is their place in the course of the thread. */
function readable(user: CurrentUser): SQL | undefined {
  if (user.role === 'admin') return undefined;
  return or(
    and(isNull(threads.courseId), eq(threads.kind, 'news')),
    eq(me.role, 'teacher'),
    and(
      eq(me.role, 'student'),
      eq(courses.published, true),
      or(isNull(threads.personId), eq(threads.personId, user.id)),
      sql`not exists (select 1 from ${blocks} b where b.user_id = ${user.id} and b.kind = 'course' and b.course_id = ${threads.courseId} and b.lifted_at is null and (b.ends_at is null or b.ends_at > now()))`
    )
  );
}

// What was written before somebody joined is not new to them.
const unread = (user: CurrentUser) =>
  sql<boolean>`${threads.archivedAt} is null and ${threads.lastAt} > coalesce(${threadReads.readAt}, ${me.joinedAt}, (select created_at from ${users} u where u.id = ${user.id}))`;

const all = (conn: Conn, user: CurrentUser) =>
  conn
    .select({
      id: threads.id,
      kind: threads.kind,
      title: threads.title,
      courseId: threads.courseId,
      course: courses.title,
      icon: courses.icon,
      color: courses.color,
      personId: threads.personId,
      person: person.name,
      open: threads.open,
      archivedAt: threads.archivedAt,
      createdBy: threads.createdBy,
      lastAt: threads.lastAt,
      author: sql<string | null>`(select name from ${users} u where u.id = ${threads.createdBy})`,
      lastAuthor: sql<
        string | null
      >`(select u.name from ${posts} p join ${users} u on u.id = p.author_id where p.thread_id = ${threads.id} order by p.id desc limit 1)`,
      // The picture of whoever wrote last, or of the person who needs help.
      picture: sql<
        string | null
      >`case ${threads.kind} when 'help' then ${person.picture} else (select u.picture from ${posts} p join ${users} u on u.id = p.author_id where p.thread_id = ${threads.id} order by p.id desc limit 1) end`,
      excerpt: sql<string>`coalesce((select left(p.body, 200) from ${posts} p where p.thread_id = ${threads.id} and p.deleted_at is null order by p.id desc limit 1), '')`,
      answers:
        sql<number>`(select count(*) - 1 from ${posts} p where p.thread_id = ${threads.id} and p.deleted_at is null)`.mapWith(
          Number
        ),
      unread: unread(user),
      leads: sql<boolean>`${user.role === 'admin'} or coalesce(${me.role} = 'teacher', false)`
    })
    .from(threads)
    .leftJoin(courses, eq(courses.id, threads.courseId))
    .leftJoin(person, eq(person.id, threads.personId))
    .leftJoin(me, and(eq(me.courseId, threads.courseId), eq(me.userId, user.id), isNull(me.leftAt)))
    .leftJoin(threadReads, and(eq(threadReads.threadId, threads.id), eq(threadReads.userId, user.id)));

const listQuery = z.object({
  courseId: z.coerce.number().int().optional(),
  show: z.enum(['open', 'archived']).default('open'),
  before: moment.optional()
});

async function listThreads(user: CurrentUser, { courseId, show, before }: z.infer<typeof listQuery>) {
  if (courseId) await courseFor(user, courseId, 'view');
  const size = 50;
  const rows = await all(db, user)
    .where(
      and(
        readable(user),
        // Courses write a lot. An admin sees it on the page of a course, and the inbox keeps to what needs an admin.
        courseId ? eq(threads.courseId, courseId) : user.role === 'admin' ? isNull(threads.courseId) : undefined,
        show === 'open' ? isNull(threads.archivedAt) : sql`${threads.archivedAt} is not null`,
        before ? lt(threads.lastAt, before) : undefined
      )
    )
    .orderBy(desc(threads.lastAt), desc(threads.id))
    .limit(size + 1);
  return { items: rows.slice(0, size), more: rows.length > size };
}
export type Inbox = Awaited<ReturnType<typeof listThreads>>;

/** Questions in the courses of a teacher to which no teacher has written since. The oldest is first. */
export const openQuestions = (user: CurrentUser) =>
  db
    .select({
      id: threads.id,
      title: threads.title,
      course: courses.title,
      person: sql<string | null>`(select name from ${users} u where u.id = ${threads.createdBy})`,
      lastAt: threads.lastAt
    })
    .from(threads)
    .innerJoin(courses, eq(courses.id, threads.courseId))
    .innerJoin(
      me,
      and(eq(me.courseId, threads.courseId), eq(me.userId, user.id), eq(me.role, 'teacher'), isNull(me.leftAt))
    )
    .where(
      and(
        eq(threads.kind, 'question'),
        eq(threads.open, true),
        isNull(threads.archivedAt),
        sql`not exists (select 1 from ${posts} p join ${courseMembers} m on m.user_id = p.author_id and m.course_id = ${threads.courseId} where p.thread_id = ${threads.id} and p.deleted_at is null and m.role = 'teacher' and p.created_at >= (select max(q.created_at) from ${posts} q where q.thread_id = ${threads.id} and q.author_id = ${threads.createdBy}))`
      )
    )
    .orderBy(threads.lastAt);

/** The newest threads for the first page of somebody, and how many of all are new. */
export async function latestThreads(user: CurrentUser, limit: number) {
  const { items } = await listThreads(user, { show: 'open' });
  return {
    unread: items.filter(item => item.unread).length,
    items: items.slice(0, limit).map(({ id, title, course, lastAuthor, excerpt, lastAt, unread }) => ({
      id,
      title,
      course,
      lastAuthor,
      excerpt,
      lastAt,
      unread
    }))
  };
}

/** For the search. Words in any message of a thread count. */
export const findThreads = (user: CurrentUser, q: string, limit: number) =>
  db
    .select({ id: threads.id, title: threads.title, course: courses.title, lastAt: threads.lastAt })
    .from(threads)
    .leftJoin(courses, eq(courses.id, threads.courseId))
    .leftJoin(me, and(eq(me.courseId, threads.courseId), eq(me.userId, user.id), isNull(me.leftAt)))
    .where(
      and(
        readable(user),
        or(
          ilike(threads.title, like(q)),
          sql`exists (select 1 from ${posts} p where p.thread_id = ${threads.id} and p.deleted_at is null and p.body ilike ${like(q)})`
        )
      )
    )
    .orderBy(desc(threads.lastAt))
    .limit(limit);

async function threadFor(user: CurrentUser, id: number) {
  const [thread] = await all(db, user).where(and(eq(threads.id, id), readable(user)));
  if (!thread) throw notFound('This message');
  return thread;
}

async function getThread(user: CurrentUser, id: number) {
  const thread = await threadFor(user, id);
  const list = await db
    .select({
      id: posts.id,
      body: posts.body,
      createdAt: posts.createdAt,
      editedAt: posts.editedAt,
      deletedAt: posts.deletedAt,
      authorId: posts.authorId,
      author: users.name,
      picture: users.picture,
      title: users.title,
      leads: sql<boolean>`coalesce(${users.role} = 'admin' or exists (select 1 from ${courseMembers} m where m.course_id = ${threads.courseId} and m.user_id = ${users.id} and m.role = 'teacher'), false)`
    })
    .from(posts)
    .innerJoin(threads, eq(threads.id, posts.threadId))
    .leftJoin(users, eq(users.id, posts.authorId))
    .where(eq(posts.threadId, id))
    .orderBy(asc(posts.id));
  return { ...thread, posts: list.map(post => (post.deletedAt ? { ...post, body: '' } : post)) };
}
export type Thread = Awaited<ReturnType<typeof getThread>>;

const markRead = (conn: Conn, threadId: number, userId: number) =>
  conn
    .insert(threadReads)
    .values({ threadId, userId })
    .onConflictDoUpdate({ target: [threadReads.threadId, threadReads.userId], set: { readAt: new Date() } });

const body = required(20_000, 'Write something first.');
const newThread = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('news'),
    courseId: z.number().int().nullable(),
    title: required(160),
    body,
    open: z.boolean().default(false)
  }),
  z.object({
    kind: z.literal('question'),
    courseId: z.number().int(),
    title: required(160),
    body,
    /** A student writes only to the teachers, or a teacher writes only to this student. */
    private: z.boolean().default(false),
    personId: z.number().int().nullable().default(null)
  })
]);

/** Enough for a talk, and too little to flood a course. Teachers write to many people in a row, so they have none. */
const perStudent = new RateLimit(12, 1 / 20);
const mayWrite = (user: CurrentUser) => {
  if (user.role === 'student') perStudent.take(`${user.id}`, 'You have written a lot in a short time.');
};

async function startThread(user: CurrentUser, input: z.infer<typeof newThread>) {
  const course =
    input.courseId === null ? null : await courseFor(user, input.courseId, input.kind === 'news' ? 'teach' : 'view');
  if (!course && user.role !== 'admin') throw forbidden('Only an admin writes to the whole school.');
  let personId: number | null = null;
  if (input.kind === 'question' && course) {
    await refuseBlocked(db, user.id, 'messages', course.id);
    if (!course.teaches) personId = input.private ? user.id : null;
    else if (input.personId !== null) {
      const [member] = await db
        .select({ id: courseMembers.userId })
        .from(courseMembers)
        .where(
          and(
            eq(courseMembers.courseId, course.id),
            eq(courseMembers.userId, input.personId),
            eq(courseMembers.role, 'student'),
            isNull(courseMembers.leftAt)
          )
        );
      if (!member)
        throw badRequest('This person is not a student of the course.', {
          personId: 'Choose a student of this course.'
        });
      personId = input.personId;
    }
  }
  mayWrite(user);
  const id = await db.transaction(async tx => {
    const [thread] = await tx
      .insert(threads)
      .values({
        kind: input.kind,
        courseId: input.courseId,
        title: input.title,
        personId,
        open: input.kind === 'news' ? input.open : true,
        createdBy: user.id
      })
      .returning({ id: threads.id });
    await tx.insert(posts).values({ threadId: thread!.id, authorId: user.id, body: input.body });
    await markRead(tx, thread!.id, user.id);
    if (!course)
      await record(tx, user.id, 'wrote to the whole school', 'message', thread!.id, undefined, { title: input.title });
    return thread!.id;
  });
  return getThread(user, id);
}

async function answer(user: CurrentUser, id: number, text: string) {
  const thread = await threadFor(user, id);
  if (thread.archivedAt) throw conflict('This is in the archive. Take it out first.');
  if (!thread.open && !thread.leads) throw forbidden('This is closed for answers.');
  await refuseBlocked(db, user.id, 'messages', thread.courseId);
  mayWrite(user);
  await db.transaction(async tx => {
    await tx.insert(posts).values({ threadId: id, authorId: user.id, body: text });
    await tx.update(threads).set({ lastAt: new Date() }).where(eq(threads.id, id));
    await markRead(tx, id, user.id);
  });
  return getThread(user, id);
}

async function postFor(user: CurrentUser, id: number) {
  const [post] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, id), isNull(posts.deletedAt)));
  if (!post) throw notFound('This message');
  return { post, thread: await threadFor(user, post.threadId) };
}

export const inboxRoutes = Router()
  .get(
    '/inbox',
    route({ query: listQuery }, ({ query, user }) => listThreads(user, query))
  )
  .get(
    '/inbox/unread',
    route({}, async ({ user }) => {
      const [row] = await db
        .select({ count: count() })
        .from(threads)
        .leftJoin(courses, eq(courses.id, threads.courseId))
        .leftJoin(me, and(eq(me.courseId, threads.courseId), eq(me.userId, user.id), isNull(me.leftAt)))
        .leftJoin(threadReads, and(eq(threadReads.threadId, threads.id), eq(threadReads.userId, user.id)))
        .where(and(readable(user), user.role === 'admin' ? isNull(threads.courseId) : undefined, unread(user)));
      return { count: row!.count };
    })
  )
  .post(
    '/inbox/read',
    route({}, async ({ user }) => {
      const rows = await all(db, user).where(
        and(readable(user), user.role === 'admin' ? isNull(threads.courseId) : undefined, unread(user))
      );
      if (rows.length) {
        await db
          .insert(threadReads)
          .values(rows.map(row => ({ threadId: row.id, userId: user.id })))
          .onConflictDoUpdate({ target: [threadReads.threadId, threadReads.userId], set: { readAt: new Date() } });
      }
    })
  )
  .post(
    '/threads',
    route({ body: newThread, status: 201 }, ({ body: input, user }) => startThread(user, input))
  )
  .get(
    '/threads/:id',
    route({ params: idParam }, ({ params, user }) => getThread(user, params.id))
  )
  .post(
    '/threads/:id/read',
    route({ params: idParam }, async ({ params, user }) => {
      await threadFor(user, params.id);
      await markRead(db, params.id, user.id);
    })
  )
  .patch(
    '/threads/:id',
    route(
      { params: idParam, body: z.object({ title: required(160), open: z.boolean(), archived: z.boolean() }).partial() },
      async ({ params, body: patch, user }) => {
        const thread = await threadFor(user, params.id);
        if (!thread.leads) throw forbidden('Only a teacher can change this.');
        const { archived, ...rest } = patch;
        await db
          .update(threads)
          .set({ ...rest, archivedAt: archived === undefined ? thread.archivedAt : archived ? new Date() : null })
          .where(eq(threads.id, params.id));
        return getThread(user, params.id);
      }
    )
  )
  .delete(
    '/threads/:id',
    route({ params: idParam }, async ({ params, user }) => {
      const thread = await threadFor(user, params.id);
      if (!thread.leads) throw forbidden('Only a teacher can delete this.');
      await db.transaction(async tx => {
        await tx.delete(threads).where(eq(threads.id, params.id));
        await record(
          tx,
          user.id,
          'deleted a message',
          'message',
          params.id,
          { title: thread.title, courseId: thread.courseId },
          undefined
        );
      });
    })
  )
  .post(
    '/threads/:id/posts',
    route({ params: idParam, body: z.object({ body }), status: 201 }, ({ params, body: input, user }) =>
      answer(user, params.id, input.body)
    )
  )
  .patch(
    '/posts/:id',
    route({ params: idParam, body: z.object({ body }) }, async ({ params, body: input, user }) => {
      const { post, thread } = await postFor(user, params.id);
      if (post.authorId !== user.id) throw forbidden('You can change only what you wrote.');
      await refuseBlocked(db, user.id, 'messages', thread.courseId);
      await db.update(posts).set({ body: input.body, editedAt: new Date() }).where(eq(posts.id, post.id));
      return getThread(user, thread.id);
    })
  )
  .delete(
    '/posts/:id',
    route({ params: idParam }, async ({ params, user }) => {
      const { post, thread } = await postFor(user, params.id);
      if (post.authorId !== user.id && !thread.leads) throw forbidden('You can delete only what you wrote.');
      await db.transaction(async tx => {
        await tx.update(posts).set({ deletedAt: new Date() }).where(eq(posts.id, post.id));
        if (post.authorId !== user.id)
          await record(
            tx,
            user.id,
            'deleted a message of somebody else',
            'message',
            thread.id,
            { body: post.body },
            undefined
          );
      });
      return getThread(user, thread.id);
    })
  );
