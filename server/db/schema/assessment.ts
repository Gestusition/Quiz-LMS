import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  type AnyPgColumn
} from 'drizzle-orm/pg-core';
import type { QuizSettings } from '../../../shared/quiz';
import type { AnswerValue, Figure, QuestionContent } from '../../../shared/questions';
import { id, json, at, created, updated, score, lower } from './columns';
import { courses, weeks, files } from './courses';
import { users } from './people';

export const resultsEnum = pgEnum('results_when', ['at_once', 'after_close', 'by_hand']);
export const levelEnum = pgEnum('question_level', ['easy', 'medium', 'hard']);
export const workKindEnum = pgEnum('work_kind', ['quiz', 'worksheet', 'reading']);

export const questions = pgTable(
  'questions',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    topic: text().notNull().default(''),
    prompt: text().notNull(),
    figure: json<Figure>(),
    content: json<QuestionContent>().notNull(),
    hint: text().notNull().default(''),
    explanation: text().notNull().default(''),
    level: levelEnum().notNull().default('medium'),
    points: score().notNull().default(1),
    /** Null takes the penalty of the quiz. */
    penalty: numeric({ precision: 3, scale: 2, mode: 'number' }),
    byHand: boolean().notNull().default(false),
    createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
    /** Hidden from the bank. It stays for the quizzes that used it. */
    archivedAt: at(),
    createdAt: created(),
    updatedAt: updated()
  },
  t => [index('questions_course').on(t.courseId, t.topic), check('questions_points', sql`${t.points} > 0`)]
);

export const gradeGroups = pgTable(
  'grade_groups',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    /** Share of the final grade in percent. */
    weight: score().notNull()
  },
  t => [
    uniqueIndex('grade_groups_name').on(t.courseId, lower(t.name)),
    check('grade_groups_weight', sql`${t.weight} between 0 and 100`)
  ]
);

/** A grade that a teacher set by hand. For a piece of work it is in points, and for the whole course in percent. */
export const gradeChanges = pgTable(
  'grade_changes',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    /** Null means the grade of the course. */
    workId: integer().references((): AnyPgColumn => work.id, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id),
    points: score().notNull(),
    /** Why, for the student as well. */
    note: text().notNull().default(''),
    changedBy: integer().references(() => users.id, { onDelete: 'set null' }),
    createdAt: created()
  },
  t => [
    uniqueIndex('grade_changes_once').on(t.courseId, t.userId, sql`coalesce(${t.workId}, 0)`),
    check('grade_changes_points', sql`${t.points} >= 0`)
  ]
);

export const work = pgTable(
  'work',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    weekId: integer().references(() => weeks.id, { onDelete: 'set null' }),
    gradeGroupId: integer().references(() => gradeGroups.id, { onDelete: 'set null' }),
    kind: workKindEnum().notNull(),
    title: text().notNull(),
    body: text().notNull().default(''),
    /** Null keeps it a draft that only teachers see. */
    publishedAt: at(),
    opensAt: at(),
    closesAt: at(),
    /** For a quiz this is the sum of its questions. */
    points: score().notNull().default(0),
    createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
    createdAt: created(),
    updatedAt: updated()
  },
  t => [
    index('work_course').on(t.courseId, t.closesAt),
    index('work_week').on(t.weekId),
    check('work_times', sql`${t.closesAt} > ${t.opensAt}`)
  ]
);

export const quizzes = pgTable(
  'quizzes',
  {
    workId: integer()
      .primaryKey()
      .references(() => work.id, { onDelete: 'cascade' }),
    /** Null means no limit. */
    minutes: smallint(),
    /** Null means as often as they like. */
    tries: smallint().default(1),
    mixQuestions: boolean().notNull().default(true),
    mixOptions: boolean().notNull().default(true),
    /** Share of the points that a wrong guess costs, from 0 to 1. */
    penalty: numeric({ precision: 3, scale: 2, mode: 'number' }).notNull().default(0),
    results: resultsEnum().notNull().default('after_close'),
    releasedAt: at(),
    showKey: boolean().notNull().default(true),
    allowed: text().notNull().default(''),
    /** Config key of Safe Exam Browser. When set, the quiz opens in nothing else. */
    sebKey: text()
  },
  t => [
    check('quizzes_minutes', sql`${t.minutes} between 1 and 1440`),
    check('quizzes_tries', sql`${t.tries} between 1 and 50`),
    check('quizzes_penalty', sql`${t.penalty} between 0 and 1`)
  ]
);

export const quizQuestions = pgTable(
  'quiz_questions',
  {
    workId: integer()
      .notNull()
      .references(() => quizzes.workId, { onDelete: 'cascade' }),
    questionId: integer()
      .notNull()
      .references(() => questions.id),
    position: smallint().notNull(),
    points: score().notNull()
  },
  t => [
    primaryKey({ columns: [t.workId, t.questionId] }),
    index('quiz_questions_question').on(t.questionId),
    check('quiz_questions_points', sql`${t.points} > 0`)
  ]
);

/** Settings to start a quiz with. The ones that come with Quiz LMS are not in here. */
export const quizTemplates = pgTable(
  'quiz_templates',
  {
    id: id(),
    name: text().notNull(),
    description: text().notNull().default(''),
    settings: json<QuizSettings>().notNull(),
    /** For every teacher of this course. Without one it belongs to the person who made it. */
    courseId: integer().references(() => courses.id, { onDelete: 'cascade' }),
    createdBy: integer().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: created()
  },
  t => [index('quiz_templates_course').on(t.courseId), index('quiz_templates_by').on(t.createdBy)]
);

/** Lets a teacher of other courses into a question bank, a topic, a question or a quiz. */
export const shares = pgTable(
  'shares',
  {
    id: id(),
    courseId: integer()
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    /** With none of these three, the whole bank is shared. */
    topic: text(),
    questionId: integer().references(() => questions.id, { onDelete: 'cascade' }),
    workId: integer().references(() => work.id, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    canEdit: boolean().notNull().default(false),
    createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
    createdAt: created()
  },
  t => [
    index('shares_user').on(t.userId),
    index('shares_course').on(t.courseId),
    uniqueIndex('shares_once').on(
      t.userId,
      t.courseId,
      sql`coalesce(${t.topic}, chr(1))`,
      sql`coalesce(${t.questionId}, 0)`,
      sql`coalesce(${t.workId}, 0)`
    ),
    check('shares_one', sql`num_nonnulls(${t.topic}, ${t.questionId}, ${t.workId}) <= 1`)
  ]
);

/** More time for one person in one quiz, on top of what the person always has. */
export const extraTime = pgTable(
  'extra_time',
  {
    workId: integer()
      .notNull()
      .references(() => quizzes.workId, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    minutes: smallint().notNull()
  },
  t => [
    primaryKey({ columns: [t.workId, t.userId] }),
    check('extra_time_minutes', sql`${t.minutes} between 1 and 1440`)
  ]
);

export const attempts = pgTable(
  'attempts',
  {
    id: id(),
    workId: integer()
      .notNull()
      .references(() => quizzes.workId),
    userId: integer()
      .notNull()
      .references(() => users.id),
    number: smallint().notNull(),
    startedAt: created(),
    /** The server stops taking answers then. Null means no limit. */
    endsAt: at(),
    submittedAt: at(),
    lastSeenAt: created(),
    /** Null until every answer has its points and nobody holds the attempt. */
    score: score(),
    maxScore: score().notNull(),
    /** Why a teacher looks at this attempt before its result counts. Null when nobody has to, or somebody did. */
    heldFor: text()
  },
  t => [
    uniqueIndex('attempts_number').on(t.workId, t.userId, t.number),
    uniqueIndex('attempts_one_open')
      .on(t.workId, t.userId)
      .where(sql`${t.submittedAt} is null`),
    index('attempts_user').on(t.userId),
    index('attempts_ends')
      .on(t.endsAt)
      .where(sql`${t.submittedAt} is null`)
  ]
);

/** One question of one attempt, with a copy of the question as this student got it. Later edits do not touch it. */
export const attemptItems = pgTable(
  'attempt_items',
  {
    attemptId: integer()
      .notNull()
      .references(() => attempts.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    questionId: integer()
      .notNull()
      .references(() => questions.id),
    points: score().notNull(),
    penalty: numeric({ precision: 3, scale: 2, mode: 'number' }).notNull().default(0),
    prompt: text().notNull(),
    figure: json<Figure>(),
    content: json<QuestionContent>().notNull(),
    /** The order in which this student sees the steps of an ordering question. */
    shownOrder: json<string[]>(),
    hint: text().notNull(),
    explanation: text().notNull(),
    answer: json<AnswerValue>(),
    flagged: boolean().notNull().default(false),
    savedAt: at(),
    given: score(),
    comment: text().notNull().default(''),
    rubric: json<string[]>(),
    gradedBy: integer().references(() => users.id, { onDelete: 'set null' }),
    gradedAt: at(),
    byHand: boolean().notNull().default(false)
  },
  t => [primaryKey({ columns: [t.attemptId, t.position] }), index('attempt_items_question').on(t.questionId)]
);

export const worksheets = pgTable('worksheets', {
  workId: integer()
    .primaryKey()
    .references(() => work.id, { onDelete: 'cascade' }),
  /** Points off for every day after the end. Null takes nothing in after the end. */
  latePenalty: score(),
  /** Helpful pages and other notes for the details panel. */
  helpful: json<{ title: string; materialId: number | null }[]>().notNull().default([])
});

export const submissions = pgTable(
  'submissions',
  {
    id: id(),
    workId: integer()
      .notNull()
      .references(() => worksheets.workId),
    userId: integer()
      .notNull()
      .references(() => users.id),
    text: text().notNull().default(''),
    /** Null while the student still collects files. */
    submittedAt: at(),
    daysLate: smallint().notNull().default(0),
    given: score(),
    comment: text().notNull().default(''),
    gradedBy: integer().references(() => users.id, { onDelete: 'set null' }),
    gradedAt: at(),
    updatedAt: updated()
  },
  t => [uniqueIndex('submissions_person').on(t.workId, t.userId), index('submissions_user').on(t.userId)]
);

export const submissionFiles = pgTable(
  'submission_files',
  {
    submissionId: integer()
      .notNull()
      .references(() => submissions.id, { onDelete: 'cascade' }),
    fileId: integer()
      .notNull()
      .references(() => files.id)
  },
  t => [primaryKey({ columns: [t.submissionId, t.fileId] }), index('submission_files_file').on(t.fileId)]
);

/** Readings that somebody has finished. */
export const readingsDone = pgTable(
  'readings_done',
  {
    workId: integer()
      .notNull()
      .references(() => work.id, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    doneAt: created()
  },
  t => [primaryKey({ columns: [t.workId, t.userId] })]
);
