import { sql } from 'drizzle-orm';
import {
  boolean, check, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, smallint, text, time, timestamp,
  uniqueIndex, type AnyPgColumn
} from 'drizzle-orm/pg-core';

const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const at = () => timestamp({ withTimezone: true, mode: 'date' });
const created = () => at().notNull().defaultNow();
const updated = () => at().notNull().defaultNow().$onUpdate(() => new Date());
const lower = (column: AnyPgColumn) => sql`lower(${column})`;

export const roleEnum = pgEnum('role', ['student', 'teacher', 'admin']);
export const memberRoleEnum = pgEnum('member_role', ['student', 'teacher']);
export const blockKindEnum = pgEnum('block_kind', ['account', 'course']);
export const meetingKindEnum = pgEnum('meeting_kind', ['lecture', 'lab']);
export const materialKindEnum = pgEnum('material_kind', ['file', 'link']);
export const artEnum = pgEnum('course_art', ['roots', 'surface', 'tree', 'tables']);

/* School */

export const faculties = pgTable('faculties', {
  id: id(),
  name: text().notNull()
}, t => [uniqueIndex('faculties_name').on(lower(t.name))]);

export const departments = pgTable('departments', {
  id: id(),
  facultyId: integer().notNull().references(() => faculties.id),
  name: text().notNull()
}, t => [uniqueIndex('departments_name').on(t.facultyId, lower(t.name))]);

export const classes = pgTable('classes', {
  id: id(),
  departmentId: integer().notNull().references(() => departments.id),
  year: smallint().notNull(),
  section: text().notNull()
}, t => [
  uniqueIndex('classes_section').on(t.departmentId, t.year, lower(t.section)),
  check('classes_year', sql`${t.year} between 1 and 10`)
]);

export const terms = pgTable('terms', {
  id: id(),
  name: text().notNull(),
  startsOn: date().notNull(),
  endsOn: date().notNull(),
  current: boolean().notNull().default(false)
}, t => [
  uniqueIndex('terms_name').on(lower(t.name)),
  uniqueIndex('terms_one_current').on(t.current).where(sql`${t.current}`),
  check('terms_dates', sql`${t.endsOn} > ${t.startsOn}`)
]);

/* People */

export const users = pgTable('users', {
  id: id(),
  role: roleEnum().notNull(),
  name: text().notNull(),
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
}, t => [
  uniqueIndex('users_number').on(lower(t.number)),
  uniqueIndex('users_email').on(lower(t.email)),
  index('users_role').on(t.role, t.name),
  index('users_class').on(t.classId),
  index('users_department').on(t.departmentId),
  check('users_extra_minutes', sql`${t.extraMinutes} between 0 and 600`)
]);

export const sessions = pgTable('sessions', {
  id: id(),
  tokenHash: text().notNull().unique(),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** True until the person has chosen a password. Nothing else is allowed before that. */
  needsPassword: boolean().notNull().default(false),
  device: text().notNull().default(''),
  createdAt: created(),
  lastSeenAt: created(),
  expiresAt: at().notNull()
}, t => [index('sessions_user').on(t.userId)]);

export const signInCodes = pgTable('sign_in_codes', {
  id: id(),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  codeHash: text().notNull(),
  createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
  createdAt: created(),
  expiresAt: at().notNull(),
  usedAt: at()
}, t => [index('sign_in_codes_user').on(t.userId)]);

export const blocks = pgTable('blocks', {
  id: id(),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: blockKindEnum().notNull(),
  courseId: integer().references(() => courses.id, { onDelete: 'cascade' }),
  reason: text().notNull(),
  createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
  createdAt: created(),
  endsAt: at(),
  liftedAt: at()
}, t => [
  index('blocks_user').on(t.userId),
  check('blocks_course', sql`(${t.kind} = 'course') = (${t.courseId} is not null)`)
]);

/* Courses */

export const courses = pgTable('courses', {
  id: id(),
  code: text().notNull(),
  title: text().notNull(),
  termId: integer().notNull().references(() => terms.id),
  departmentId: integer().references(() => departments.id),
  icon: text().notNull().default('book-open'),
  color: text().notNull().default('teal'),
  art: artEnum().notNull().default('surface'),
  officeHours: text().notNull().default(''),
  published: boolean().notNull().default(false),
  createdAt: created(),
  updatedAt: updated()
}, t => [
  uniqueIndex('courses_code').on(t.termId, lower(t.code)),
  index('courses_department').on(t.departmentId)
]);

export const courseMembers = pgTable('course_members', {
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: memberRoleEnum().notNull(),
  starred: boolean().notNull().default(false),
  joinedAt: created(),
  /** Set when somebody leaves. Their work stays. */
  leftAt: at()
}, t => [primaryKey({ columns: [t.courseId, t.userId] }), index('course_members_user').on(t.userId)]);

export const meetings = pgTable('meetings', {
  id: id(),
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
  kind: meetingKindEnum().notNull().default('lecture'),
  /** 1 is Monday and 7 is Sunday. */
  weekday: smallint().notNull(),
  startsAt: time().notNull(),
  endsAt: time().notNull(),
  room: text().notNull().default('')
}, t => [
  index('meetings_course').on(t.courseId),
  check('meetings_weekday', sql`${t.weekday} between 1 and 7`),
  check('meetings_times', sql`${t.endsAt} > ${t.startsAt}`)
]);

export const weeks = pgTable('weeks', {
  id: id(),
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
  number: smallint().notNull(),
  title: text().notNull(),
  summary: text().notNull().default(''),
  body: text().notNull().default(''),
  startsOn: date().notNull(),
  endsOn: date().notNull(),
  /** Students can open the week from this moment on. Null keeps it a draft. */
  opensAt: at(),
  createdAt: created(),
  updatedAt: updated()
}, t => [
  uniqueIndex('weeks_number').on(t.courseId, t.number),
  check('weeks_number_range', sql`${t.number} between 1 and 60`),
  check('weeks_dates', sql`${t.endsOn} >= ${t.startsOn}`)
]);

export const files = pgTable('files', {
  id: id(),
  name: text().notNull(),
  mime: text().notNull(),
  bytes: integer().notNull(),
  path: text().notNull().unique(),
  uploadedBy: integer().references(() => users.id, { onDelete: 'set null' }),
  createdAt: created()
});

export const materials = pgTable('materials', {
  id: id(),
  weekId: integer().notNull().references(() => weeks.id, { onDelete: 'cascade' }),
  kind: materialKindEnum().notNull(),
  title: text().notNull(),
  detail: text().notNull().default(''),
  url: text(),
  fileId: integer().references(() => files.id),
  position: smallint().notNull().default(0),
  createdAt: created()
}, t => [
  index('materials_week').on(t.weekId),
  index('materials_file').on(t.fileId),
  check('materials_target', sql`(${t.kind} = 'file') = (${t.fileId} is not null) and (${t.kind} = 'link') = (${t.url} is not null)`)
]);

export const materialsDone = pgTable('materials_done', {
  materialId: integer().notNull().references(() => materials.id, { onDelete: 'cascade' }),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  doneAt: created()
}, t => [primaryKey({ columns: [t.materialId, t.userId] })]);

/* System */

export const settings = pgTable('settings', {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: updated()
});

export const activity = pgTable('activity', {
  id: id(),
  actorId: integer().references(() => users.id, { onDelete: 'set null' }),
  action: text().notNull(),
  target: text().notNull(),
  targetId: integer(),
  before: jsonb(),
  after: jsonb(),
  createdAt: created()
}, t => [index('activity_time').on(t.createdAt), index('activity_target').on(t.target, t.targetId)]);
