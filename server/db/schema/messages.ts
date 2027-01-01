import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgEnum, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { id, at, created } from './columns';
import { courses } from './courses';
import { users } from './people';

export const threadKindEnum = pgEnum('thread_kind', ['news', 'question', 'help']);

export const threads = pgTable(
  'threads',
  {
    id: id(),
    /** News come from teachers or the school, questions from anybody in a course, and help from people who cannot sign in. */
    kind: threadKindEnum().notNull(),
    /** News without a course are for the whole school. */
    courseId: integer().references(() => courses.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    /** Set when only this person and the teachers can read it. */
    personId: integer().references(() => users.id, { onDelete: 'cascade' }),
    open: boolean().notNull().default(true),
    archivedAt: at(),
    createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
    createdAt: created(),
    lastAt: created()
  },
  t => [
    index('threads_course').on(t.courseId, t.lastAt),
    index('threads_last').on(t.lastAt),
    index('threads_person').on(t.personId),
    check(
      'threads_place',
      sql`case ${t.kind} when 'question' then ${t.courseId} is not null when 'help' then ${t.courseId} is null and ${t.personId} is not null else true end`
    )
  ]
);

export const posts = pgTable(
  'posts',
  {
    id: id(),
    threadId: integer()
      .notNull()
      .references(() => threads.id, { onDelete: 'cascade' }),
    authorId: integer().references(() => users.id, { onDelete: 'set null' }),
    body: text().notNull(),
    createdAt: created(),
    editedAt: at(),
    deletedAt: at()
  },
  t => [index('posts_thread').on(t.threadId, t.id)]
);

export const threadReads = pgTable(
  'thread_reads',
  {
    threadId: integer()
      .notNull()
      .references(() => threads.id, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    readAt: created()
  },
  t => [primaryKey({ columns: [t.threadId, t.userId] })]
);
