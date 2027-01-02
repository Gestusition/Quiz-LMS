import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  uniqueIndex
} from 'drizzle-orm/pg-core';
import { ART_NAMES, TONE_NAMES } from '../../../shared/art';
import { id, json, at, created, updated, lower } from './columns';
import { users } from './people';
import { departments, terms } from './school';

export const artEnum = pgEnum('course_art', ART_NAMES);
export const toneEnum = pgEnum('course_tone', TONE_NAMES);
export const materialKindEnum = pgEnum('material_kind', ['file', 'link']);
export const meetingKindEnum = pgEnum('meeting_kind', ['lecture', 'lab']);
export const memberRoleEnum = pgEnum('member_role', ['student', 'teacher']);

export const courses = pgTable(
  'courses',
  {
    id: id(),
    code: text().notNull(),
    title: text().notNull(),
    termId: integer()
      .notNull()
      .references(() => terms.id),
    departmentId: integer().references(() => departments.id),
    icon: text().notNull().default('book-open'),
    color: text().notNull().default('teal'),
    art: artEnum().notNull().default('surface'),
    tone: toneEnum().notNull().default('blue'),
    officeHours: text().notNull().default(''),
    /** What the course is about. Students read it on top of the weeks. */
    description: text().notNull().default(''),
    /** The key of a picture that stands in place of the drawing. */
    cover: text(),
    /** How much the course counts in the average of all courses. */
    credits: smallint().notNull().default(3),
    /** Most students that the course takes. Null means no limit. */
    capacity: smallint(),
    /** Letter grades of this course. Null takes those of the school. */
    letters: json<{ letter: string; from: number }[]>(),
    published: boolean().notNull().default(false),
    createdAt: created(),
    updatedAt: updated()
  },
  t => [
    uniqueIndex('courses_code').on(t.termId, lower(t.code)),
    check('courses_credits', sql`${t.credits} between 0 and 60`),
    check('courses_capacity', sql`${t.capacity} > 0`),
    index('courses_department').on(t.departmentId)
  ]
);

export const courseMembers = pgTable(
  'course_members',
  {
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: memberRoleEnum().notNull(),
    starred: boolean().notNull().default(false),
    joinedAt: created(),
    /** Set when somebody leaves. Their work stays. */
    leftAt: at()
  },
  t => [primaryKey({ columns: [t.courseId, t.userId] }), index('course_members_user').on(t.userId)]
);

export const meetings = pgTable(
  'meetings',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    kind: meetingKindEnum().notNull().default('lecture'),
    /** 1 is Monday and 7 is Sunday. */
    weekday: smallint().notNull(),
    startsAt: time().notNull(),
    endsAt: time().notNull(),
    room: text().notNull().default('')
  },
  t => [
    index('meetings_course').on(t.courseId),
    check('meetings_weekday', sql`${t.weekday} between 1 and 7`),
    check('meetings_times', sql`${t.endsAt} > ${t.startsAt}`)
  ]
);

export const weeks = pgTable(
  'weeks',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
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
  },
  t => [
    uniqueIndex('weeks_number').on(t.courseId, t.number),
    check('weeks_number_range', sql`${t.number} between 1 and 60`),
    check('weeks_dates', sql`${t.endsOn} >= ${t.startsOn}`)
  ]
);

export const files = pgTable('files', {
  id: id(),
  name: text().notNull(),
  mime: text().notNull(),
  bytes: integer().notNull(),
  path: text().notNull().unique(),
  uploadedBy: integer().references(() => users.id, { onDelete: 'set null' }),
  createdAt: created()
});

/**
 * Pictures inside texts, and those of people and courses. The key cannot be guessed, so whoever reads the text may load
 * its pictures, and nobody else knows where they are.
 */
export const pictures = pgTable(
  'pictures',
  {
    id: id(),
    key: text().notNull().unique(),
    mime: text().notNull(),
    bytes: integer().notNull(),
    path: text().notNull().unique(),
    uploadedBy: integer().references(() => users.id, { onDelete: 'set null' }),
    createdAt: created()
  },
  t => [index('pictures_by').on(t.uploadedBy, t.createdAt)]
);

export const materials = pgTable(
  'materials',
  {
    id: id(),
    weekId: integer()
      .notNull()
      .references(() => weeks.id, { onDelete: 'cascade' }),
    kind: materialKindEnum().notNull(),
    title: text().notNull(),
    detail: text().notNull().default(''),
    url: text(),
    fileId: integer().references(() => files.id),
    /** Students see it only between these two, if they are set. */
    opensAt: at(),
    closesAt: at(),
    position: smallint().notNull().default(0),
    createdAt: created()
  },
  t => [
    index('materials_week').on(t.weekId),
    index('materials_file').on(t.fileId),
    check(
      'materials_target',
      sql`(${t.kind} = 'file') = (${t.fileId} is not null) and (${t.kind} = 'link') = (${t.url} is not null)`
    )
  ]
);

export const materialsDone = pgTable(
  'materials_done',
  {
    materialId: integer()
      .notNull()
      .references(() => materials.id, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    doneAt: created()
  },
  t => [primaryKey({ columns: [t.materialId, t.userId] })]
);
