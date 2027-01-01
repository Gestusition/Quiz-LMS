import { sql } from 'drizzle-orm';
import { boolean, check, date, integer, pgTable, smallint, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { id, lower } from './columns';

export const faculties = pgTable(
  'faculties',
  {
    id: id(),
    name: text().notNull()
  },
  t => [uniqueIndex('faculties_name').on(lower(t.name))]
);

export const departments = pgTable(
  'departments',
  {
    id: id(),
    facultyId: integer()
      .notNull()
      .references(() => faculties.id),
    name: text().notNull()
  },
  t => [uniqueIndex('departments_name').on(t.facultyId, lower(t.name))]
);

export const classes = pgTable(
  'classes',
  {
    id: id(),
    departmentId: integer()
      .notNull()
      .references(() => departments.id),
    year: smallint().notNull(),
    section: text().notNull()
  },
  t => [
    uniqueIndex('classes_section').on(t.departmentId, t.year, lower(t.section)),
    check('classes_year', sql`${t.year} between 1 and 10`)
  ]
);

export const terms = pgTable(
  'terms',
  {
    id: id(),
    name: text().notNull(),
    startsOn: date().notNull(),
    endsOn: date().notNull(),
    current: boolean().notNull().default(false)
  },
  t => [
    uniqueIndex('terms_name').on(lower(t.name)),
    uniqueIndex('terms_one_current')
      .on(t.current)
      .where(sql`${t.current}`),
    check('terms_dates', sql`${t.endsOn} > ${t.startsOn}`)
  ]
);
