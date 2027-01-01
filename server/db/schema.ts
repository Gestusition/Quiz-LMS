import { sql } from 'drizzle-orm';
import type { ChatPart } from '../../shared/chat';
import type { QuizSettings } from '../../shared/quiz';
import type { AnswerValue, Figure, QuestionContent } from '../../shared/questions';
import {
  boolean, check, customType, date, index, real, integer, numeric, pgEnum, pgTable, primaryKey, smallint, text, time, timestamp,
  uniqueIndex, type AnyPgColumn
} from 'drizzle-orm/pg-core';

const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
/**
 * JSON as it is. The column type of Drizzle parses text a second time, which turns the answer "1" into the number 1.
 */
const json = <T>() => customType<{ data: T; driverData: string }>({
  dataType: () => 'jsonb',
  toDriver: value => JSON.stringify(value),
  fromDriver: value => value as unknown as T
})();
const at = () => timestamp({ withTimezone: true, mode: 'date' });
const created = () => at().notNull().defaultNow();
const updated = () => at().notNull().defaultNow().$onUpdate(() => new Date());
const score = () => numeric({ precision: 8, scale: 2, mode: 'number' });
const lower = (column: AnyPgColumn) => sql`lower(${column})`;

export const roleEnum = pgEnum('role', ['student', 'teacher', 'admin']);
export const memberRoleEnum = pgEnum('member_role', ['student', 'teacher']);
export const blockKindEnum = pgEnum('block_kind', ['account', 'course', 'quizzes', 'worksheets', 'messages']);
export const meetingKindEnum = pgEnum('meeting_kind', ['lecture', 'lab']);
export const materialKindEnum = pgEnum('material_kind', ['file', 'link']);
export const workKindEnum = pgEnum('work_kind', ['quiz', 'worksheet', 'reading']);
export const levelEnum = pgEnum('question_level', ['easy', 'medium', 'hard']);
export const resultsEnum = pgEnum('results_when', ['at_once', 'after_close', 'by_hand']);
export const presenceEnum = pgEnum('presence_status', ['present', 'late', 'excused', 'absent']);
export const threadKindEnum = pgEnum('thread_kind', ['news', 'question', 'help']);
export const sourceKindEnum = pgEnum('source_kind', ['week', 'file', 'text']);
export const modelServiceEnum = pgEnum('model_service', ['azure', 'compatible']);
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
  /** One quiz or worksheet alone. */
  workId: integer().references((): AnyPgColumn => work.id, { onDelete: 'cascade' }),
  reason: text().notNull(),
  createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
  createdAt: created(),
  endsAt: at(),
  liftedAt: at()
}, t => [
  index('blocks_user').on(t.userId),
  // Quizzes, worksheets and messages can be blocked in one course or, without a course, everywhere.
  check('blocks_course', sql`case ${t.kind} when 'account' then ${t.courseId} is null when 'course' then ${t.courseId} is not null else true end`)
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
}, t => [
  uniqueIndex('courses_code').on(t.termId, lower(t.code)),
  check('courses_credits', sql`${t.credits} between 0 and 60`),
  check('courses_capacity', sql`${t.capacity} > 0`),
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

/**
 * Pictures inside texts, and those of people and courses. The key cannot be guessed, so whoever reads the text may load
 * its pictures, and nobody else knows where they are.
 */
export const pictures = pgTable('pictures', {
  id: id(),
  key: text().notNull().unique(),
  mime: text().notNull(),
  bytes: integer().notNull(),
  path: text().notNull().unique(),
  uploadedBy: integer().references(() => users.id, { onDelete: 'set null' }),
  createdAt: created()
}, t => [index('pictures_by').on(t.uploadedBy, t.createdAt)]);

export const materials = pgTable('materials', {
  id: id(),
  weekId: integer().notNull().references(() => weeks.id, { onDelete: 'cascade' }),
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

/* Questions and work */

export const questions = pgTable('questions', {
  id: id(),
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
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
}, t => [index('questions_course').on(t.courseId, t.topic), check('questions_points', sql`${t.points} > 0`)]);

export const gradeGroups = pgTable('grade_groups', {
  id: id(),
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  /** Share of the final grade in percent. */
  weight: score().notNull()
}, t => [
  uniqueIndex('grade_groups_name').on(t.courseId, lower(t.name)),
  check('grade_groups_weight', sql`${t.weight} between 0 and 100`)
]);

export const work = pgTable('work', {
  id: id(),
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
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
}, t => [
  index('work_course').on(t.courseId, t.closesAt),
  index('work_week').on(t.weekId),
  check('work_times', sql`${t.closesAt} > ${t.opensAt}`)
]);

export const quizzes = pgTable('quizzes', {
  workId: integer().primaryKey().references(() => work.id, { onDelete: 'cascade' }),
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
}, t => [
  check('quizzes_minutes', sql`${t.minutes} between 1 and 1440`),
  check('quizzes_tries', sql`${t.tries} between 1 and 50`),
  check('quizzes_penalty', sql`${t.penalty} between 0 and 1`)
]);

export const quizQuestions = pgTable('quiz_questions', {
  workId: integer().notNull().references(() => quizzes.workId, { onDelete: 'cascade' }),
  questionId: integer().notNull().references(() => questions.id),
  position: smallint().notNull(),
  points: score().notNull()
}, t => [primaryKey({ columns: [t.workId, t.questionId] }), index('quiz_questions_question').on(t.questionId), check('quiz_questions_points', sql`${t.points} > 0`)]);

/** Settings to start a quiz with. The ones that come with Quiz LMS are not in here. */
export const quizTemplates = pgTable('quiz_templates', {
  id: id(),
  name: text().notNull(),
  description: text().notNull().default(''),
  settings: json<QuizSettings>().notNull(),
  /** For every teacher of this course. Without one it belongs to the person who made it. */
  courseId: integer().references(() => courses.id, { onDelete: 'cascade' }),
  createdBy: integer().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: created()
}, t => [index('quiz_templates_course').on(t.courseId), index('quiz_templates_by').on(t.createdBy)]);

/** Lets a teacher of other courses into a question bank, a topic, a question or a quiz. */
export const shares = pgTable('shares', {
  id: id(),
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
  /** With none of these three, the whole bank is shared. */
  topic: text(),
  questionId: integer().references(() => questions.id, { onDelete: 'cascade' }),
  workId: integer().references(() => work.id, { onDelete: 'cascade' }),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  canEdit: boolean().notNull().default(false),
  createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
  createdAt: created()
}, t => [
  index('shares_user').on(t.userId), index('shares_course').on(t.courseId),
  uniqueIndex('shares_once').on(t.userId, t.courseId, sql`coalesce(${t.topic}, chr(1))`, sql`coalesce(${t.questionId}, 0)`, sql`coalesce(${t.workId}, 0)`),
  check('shares_one', sql`num_nonnulls(${t.topic}, ${t.questionId}, ${t.workId}) <= 1`)
]);

/** More time for one person in one quiz, on top of what the person always has. */
export const extraTime = pgTable('extra_time', {
  workId: integer().notNull().references(() => quizzes.workId, { onDelete: 'cascade' }),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  minutes: smallint().notNull()
}, t => [primaryKey({ columns: [t.workId, t.userId] }), check('extra_time_minutes', sql`${t.minutes} between 1 and 1440`)]);

export const attempts = pgTable('attempts', {
  id: id(),
  workId: integer().notNull().references(() => quizzes.workId),
  userId: integer().notNull().references(() => users.id),
  number: smallint().notNull(),
  startedAt: created(),
  /** The server stops taking answers then. Null means no limit. */
  endsAt: at(),
  submittedAt: at(),
  lastSeenAt: created(),
  /** Null until every answer has its points. */
  score: score(),
  maxScore: score().notNull()
}, t => [
  uniqueIndex('attempts_number').on(t.workId, t.userId, t.number),
  uniqueIndex('attempts_one_open').on(t.workId, t.userId).where(sql`${t.submittedAt} is null`),
  index('attempts_user').on(t.userId),
  index('attempts_ends').on(t.endsAt).where(sql`${t.submittedAt} is null`)
]);

/** One question of one attempt, with a copy of the question as this student got it. Later edits do not touch it. */
export const attemptItems = pgTable('attempt_items', {
  attemptId: integer().notNull().references(() => attempts.id, { onDelete: 'cascade' }),
  position: smallint().notNull(),
  questionId: integer().notNull().references(() => questions.id),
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
}, t => [primaryKey({ columns: [t.attemptId, t.position] }), index('attempt_items_question').on(t.questionId)]);

export const worksheets = pgTable('worksheets', {
  workId: integer().primaryKey().references(() => work.id, { onDelete: 'cascade' }),
  /** Points off for every day after the end. Null takes nothing in after the end. */
  latePenalty: score(),
  /** Helpful pages and other notes for the details panel. */
  helpful: json<{ title: string; materialId: number | null }[]>().notNull().default([])
});

export const submissions = pgTable('submissions', {
  id: id(),
  workId: integer().notNull().references(() => worksheets.workId),
  userId: integer().notNull().references(() => users.id),
  text: text().notNull().default(''),
  /** Null while the student still collects files. */
  submittedAt: at(),
  daysLate: smallint().notNull().default(0),
  given: score(),
  comment: text().notNull().default(''),
  gradedBy: integer().references(() => users.id, { onDelete: 'set null' }),
  gradedAt: at(),
  updatedAt: updated()
}, t => [uniqueIndex('submissions_person').on(t.workId, t.userId), index('submissions_user').on(t.userId)]);

export const submissionFiles = pgTable('submission_files', {
  submissionId: integer().notNull().references(() => submissions.id, { onDelete: 'cascade' }),
  fileId: integer().notNull().references(() => files.id)
}, t => [primaryKey({ columns: [t.submissionId, t.fileId] }), index('submission_files_file').on(t.fileId)]);

/** Readings that somebody has finished. */
export const readingsDone = pgTable('readings_done', {
  workId: integer().notNull().references(() => work.id, { onDelete: 'cascade' }),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  doneAt: created()
}, t => [primaryKey({ columns: [t.workId, t.userId] })]);

/* Attendance */

export const sessionsHeld = pgTable('sessions_held', {
  id: id(),
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
  heldOn: date().notNull(),
  topic: text().notNull().default(''),
  /** Students who type this code in time mark themselves as present. */
  code: text(),
  codeUntil: at(),
  createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
  createdAt: created()
}, t => [index('sessions_held_course').on(t.courseId, t.heldOn)]);

export const presence = pgTable('presence', {
  sessionId: integer().notNull().references(() => sessionsHeld.id, { onDelete: 'cascade' }),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: presenceEnum().notNull(),
  /** Why, for the teacher and the student. */
  note: text().notNull().default(''),
  /** True when the student typed the code. */
  bySelf: boolean().notNull().default(false),
  markedAt: created()
}, t => [primaryKey({ columns: [t.sessionId, t.userId] }), index('presence_user').on(t.userId)]);

/* Messages */

export const threads = pgTable('threads', {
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
}, t => [
  index('threads_course').on(t.courseId, t.lastAt), index('threads_last').on(t.lastAt), index('threads_person').on(t.personId),
  check('threads_place', sql`case ${t.kind} when 'question' then ${t.courseId} is not null when 'help' then ${t.courseId} is null and ${t.personId} is not null else true end`)
]);

export const posts = pgTable('posts', {
  id: id(),
  threadId: integer().notNull().references(() => threads.id, { onDelete: 'cascade' }),
  authorId: integer().references(() => users.id, { onDelete: 'set null' }),
  body: text().notNull(),
  createdAt: created(),
  editedAt: at(),
  deletedAt: at()
}, t => [index('posts_thread').on(t.threadId, t.id)]);

export const threadReads = pgTable('thread_reads', {
  threadId: integer().notNull().references(() => threads.id, { onDelete: 'cascade' }),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  readAt: created()
}, t => [primaryKey({ columns: [t.threadId, t.userId] })]);

/* Assistant */

/** What the assistant can read in a course: texts of weeks, files of weeks, and documents that only it gets. */
export const sources = pgTable('sources', {
  id: id(),
  courseId: integer().notNull().references(() => courses.id, { onDelete: 'cascade' }),
  title: text().notNull(),
  kind: sourceKindEnum().notNull(),
  weekId: integer().references(() => weeks.id, { onDelete: 'cascade' }),
  materialId: integer().unique().references(() => materials.id, { onDelete: 'cascade' }),
  /** Why nothing could be read, in words for the teacher. */
  problem: text(),
  createdBy: integer().references(() => users.id, { onDelete: 'set null' }),
  indexedAt: created()
}, t => [index('sources_course').on(t.courseId), uniqueIndex('sources_week').on(t.weekId).where(sql`${t.kind} = 'week'`)]);

export const passages = pgTable('passages', {
  id: id(),
  sourceId: integer().notNull().references(() => sources.id, { onDelete: 'cascade' }),
  position: integer().notNull(),
  /** Such as the page. */
  place: text().notNull().default(''),
  content: text().notNull(),
  embedding: real().array()
}, t => [index('passages_source').on(t.sourceId, t.position), index('passages_words').using('gin', sql`to_tsvector('simple', ${t.content})`)]);

/** Access to a language model. The row without a person is the one of the school. */
export const modelKeys = pgTable('model_keys', {
  id: id(),
  userId: integer().unique('model_keys_user').references(() => users.id, { onDelete: 'cascade' }),
  service: modelServiceEnum().notNull(),
  endpoint: text().notNull(),
  model: text().notNull(),
  embeddingModel: text().notNull().default(''),
  apiVersion: text().notNull().default(''),
  /** Encrypted with a key that is not in the database. */
  secret: text().notNull(),
  hint: text().notNull(),
  updatedAt: updated()
}, t => [uniqueIndex('model_keys_school').on(sql`(1)`).where(sql`${t.userId} is null`)]);

export const chats = pgTable('chats', {
  id: id(),
  userId: integer().notNull().references(() => users.id, { onDelete: 'cascade' }),
  courseId: integer().references(() => courses.id, { onDelete: 'set null' }),
  title: text().notNull(),
  createdAt: created(),
  lastAt: created()
}, t => [index('chats_user').on(t.userId, t.lastAt)]);

export const chatMessages = pgTable('chat_messages', {
  id: id(),
  chatId: integer().notNull().references(() => chats.id, { onDelete: 'cascade' }),
  fromUser: boolean().notNull(),
  parts: json<ChatPart[]>().notNull(),
  tokens: integer().notNull().default(0),
  createdAt: created()
}, t => [index('chat_messages_chat').on(t.chatId, t.id), index('chat_messages_time').on(t.createdAt)]);

/* System */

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
