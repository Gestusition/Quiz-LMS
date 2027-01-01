import { index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { id, json, created, updated } from './columns';
import { users } from './people';

export const settings = pgTable('settings', {
  key: text().primaryKey(),
  value: json<unknown>().notNull(),
  updatedAt: updated()
});

export const activity = pgTable('activity', {
  id: id(),
  actorId: integer().references(() => users.id, { onDelete: 'set null' }),
  action: text().notNull(),
  target: text().notNull(),
  targetId: integer(),
  before: json<unknown>(),
  after: json<unknown>(),
  createdAt: created()
}, t => [index('activity_time').on(t.createdAt), index('activity_target').on(t.target, t.targetId)]);
