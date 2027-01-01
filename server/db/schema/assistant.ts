import { sql } from 'drizzle-orm';
import { boolean, index, real, integer, pgEnum, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import type { ChatPart } from '../../../shared/chat';
import { id, json, created, updated } from './columns';
import { courses, weeks, materials } from './courses';
import { users } from './people';

export const modelServiceEnum = pgEnum('model_service', ['azure', 'compatible']);
export const sourceKindEnum = pgEnum('source_kind', ['week', 'file', 'text']);

/** What the assistant can read in a course: texts of weeks, files of weeks, and documents that only it gets. */
export const sources = pgTable(
  'sources',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    kind: sourceKindEnum().notNull(),
    weekId: integer().references(() => weeks.id, { onDelete: 'cascade' }),
    materialId: integer()
      .unique()
      .references(() => materials.id, { onDelete: 'cascade' }),
    /** Why nothing could be read, in words for the teacher. */
    problem: text(),
    createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
    indexedAt: created()
  },
  t => [
    index('sources_course').on(t.courseId),
    uniqueIndex('sources_week')
      .on(t.weekId)
      .where(sql`${t.kind} = 'week'`)
  ]
);

export const passages = pgTable(
  'passages',
  {
    id: id(),
    sourceId: integer()
      .notNull()
      .references(() => sources.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    /** Such as the page. */
    place: text().notNull().default(''),
    content: text().notNull(),
    embedding: real().array()
  },
  t => [
    index('passages_source').on(t.sourceId, t.position),
    index('passages_words').using('gin', sql`to_tsvector('simple', ${t.content})`)
  ]
);

/** Access to a language model. The row without a person is the one of the school. */
export const modelKeys = pgTable(
  'model_keys',
  {
    id: id(),
    userId: integer()
      .unique('model_keys_user')
      .references(() => users.id, { onDelete: 'cascade' }),
    service: modelServiceEnum().notNull(),
    endpoint: text().notNull(),
    model: text().notNull(),
    embeddingModel: text().notNull().default(''),
    apiVersion: text().notNull().default(''),
    /** Encrypted with a key that is not in the database. */
    secret: text().notNull(),
    hint: text().notNull(),
    updatedAt: updated()
  },
  t => [
    uniqueIndex('model_keys_school')
      .on(sql`(1)`)
      .where(sql`${t.userId} is null`)
  ]
);

export const chats = pgTable(
  'chats',
  {
    id: id(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseId: integer().references(() => courses.id, { onDelete: 'set null' }),
    title: text().notNull(),
    createdAt: created(),
    lastAt: created()
  },
  t => [index('chats_user').on(t.userId, t.lastAt)]
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: id(),
    chatId: integer()
      .notNull()
      .references(() => chats.id, { onDelete: 'cascade' }),
    fromUser: boolean().notNull(),
    parts: json<ChatPart[]>().notNull(),
    tokens: integer().notNull().default(0),
    createdAt: created()
  },
  t => [index('chat_messages_chat').on(t.chatId, t.id), index('chat_messages_time').on(t.createdAt)]
);
