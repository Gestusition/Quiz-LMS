import { boolean, date, index, integer, pgEnum, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { id, at, created } from './columns';
import { courses } from './courses';
import { users } from './people';

export const presenceEnum = pgEnum('presence_status', ['present', 'late', 'excused', 'absent']);

export const sessionsHeld = pgTable(
  'sessions_held',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    heldOn: date().notNull(),
    topic: text().notNull().default(''),
    /** Students who type this code in time mark themselves as present. */
    code: text(),
    codeUntil: at(),
    createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
    createdAt: created()
  },
  t => [index('sessions_held_course').on(t.courseId, t.heldOn)]
);

export const presence = pgTable(
  'presence',
  {
    sessionId: integer()
      .notNull()
      .references(() => sessionsHeld.id, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: presenceEnum().notNull(),
    /** Why, for the teacher and the student. */
    note: text().notNull().default(''),
    /** True when the student typed the code. */
    bySelf: boolean().notNull().default(false),
    markedAt: created()
  },
  t => [primaryKey({ columns: [t.sessionId, t.userId] }), index('presence_user').on(t.userId)]
);
