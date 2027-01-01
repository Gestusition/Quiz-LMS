import { boolean, index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { id, json, created, updated } from './columns';
import { courses } from './courses';
import { users } from './people';

export const settings = pgTable('settings', {
  key: text().primaryKey(),
  value: json<unknown>().notNull(),
  updatedAt: updated()
});

export const activity = pgTable(
  'activity',
  {
    id: id(),
    actorId: integer().references(() => users.id, { onDelete: 'set null' }),
    action: text().notNull(),
    target: text().notNull(),
    targetId: integer(),
    before: json<unknown>(),
    after: json<unknown>(),
    createdAt: created()
  },
  t => [index('activity_time').on(t.createdAt), index('activity_target').on(t.target, t.targetId)]
);

/** A row that was not read in, as it stood in the table. */
export interface LeftRow {
  row: number;
  cells: Record<string, string>;
  problems: Record<string, string>;
}

/** Every table that was read in, with the rows that were left out until somebody has dealt with them. */
export const imports = pgTable(
  'imports',
  {
    id: id(),
    userId: integer().references(() => users.id, { onDelete: 'set null' }),
    courseId: integer().references(() => courses.id, { onDelete: 'cascade' }),
    kind: text().notNull(),
    fileName: text().notNull().default(''),
    added: integer().notNull(),
    changed: integer().notNull(),
    same: integer().notNull(),
    left: json<LeftRow[]>().notNull(),
    done: boolean().notNull().default(false),
    createdAt: created()
  },
  t => [index('imports_time').on(t.createdAt)]
);
