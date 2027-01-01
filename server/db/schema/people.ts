import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  type AnyPgColumn
} from 'drizzle-orm/pg-core';
import { id, at, created, updated, lower } from './columns';
import { work } from './assessment';
import { courses } from './courses';
import { departments, classes } from './school';

export const blockKindEnum = pgEnum('block_kind', ['account', 'course', 'quizzes', 'worksheets', 'messages', 'review']);
export const roleEnum = pgEnum('role', ['student', 'teacher', 'admin']);

export const users = pgTable(
  'users',
  {
    id: id(),
    role: roleEnum().notNull(),
    name: text().notNull(),
    /** Such as Prof. or Research assistant. */
    title: text().notNull().default(''),
    /** The key of a picture. */
    picture: text(),
    /** Student number or staff name. People sign in with this or with their email. */
    number: text().notNull(),
    email: text(),
    passwordHash: text(),
    departmentId: integer().references(() => departments.id),
    classId: integer().references(() => classes.id),
    /** Minutes added to every exam of this person. */
    extraMinutes: smallint().notNull().default(0),
    active: boolean().notNull().default(true),
    lastSeenAt: at(),
    createdAt: created(),
    updatedAt: updated()
  },
  t => [
    uniqueIndex('users_number').on(lower(t.number)),
    uniqueIndex('users_email').on(lower(t.email)),
    index('users_role').on(t.role, t.name),
    index('users_class').on(t.classId),
    index('users_department').on(t.departmentId),
    check('users_extra_minutes', sql`${t.extraMinutes} between 0 and 600`)
  ]
);

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    tokenHash: text().notNull().unique(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** True until the person has chosen a password. Nothing else is allowed before that. */
    needsPassword: boolean().notNull().default(false),
    device: text().notNull().default(''),
    createdAt: created(),
    lastSeenAt: created(),
    expiresAt: at().notNull()
  },
  t => [index('sessions_user').on(t.userId)]
);

/** Browsers where somebody has signed in before. Wrong tries of strangers do not slow these down. */
export const knownDevices = pgTable(
  'known_devices',
  {
    tokenHash: text().notNull(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    seenAt: created()
  },
  t => [primaryKey({ columns: [t.tokenHash, t.userId] }), index('known_devices_user').on(t.userId)]
);

export const signInCodes = pgTable(
  'sign_in_codes',
  {
    id: id(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    codeHash: text().notNull(),
    createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
    createdAt: created(),
    expiresAt: at().notNull(),
    usedAt: at()
  },
  t => [index('sign_in_codes_user').on(t.userId)]
);

/**
 * What somebody may not do right now. The kind `review` blocks nothing: a teacher looks at the quizzes of this person
 * before the results count and the student sees them.
 */
export const blocks = pgTable(
  'blocks',
  {
    id: id(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: blockKindEnum().notNull(),
    courseId: integer().references(() => courses.id, { onDelete: 'cascade' }),
    /** One quiz or worksheet alone. */
    workId: integer().references((): AnyPgColumn => work.id, { onDelete: 'cascade' }),
    reason: text().notNull(),
    createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
    createdAt: created(),
    endsAt: at(),
    liftedAt: at()
  },
  t => [
    index('blocks_user').on(t.userId),
    // Quizzes, worksheets and messages can be blocked in one course or, without a course, everywhere.
    check(
      'blocks_course',
      sql`case ${t.kind} when 'account' then ${t.courseId} is null when 'course' then ${t.courseId} is not null else true end`
    )
  ]
);
