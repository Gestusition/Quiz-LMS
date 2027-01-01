import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import * as assessment from './schema/assessment';
import * as assistant from './schema/assistant';
import * as attendance from './schema/attendance';
import * as courses from './schema/courses';
import * as messages from './schema/messages';
import * as people from './schema/people';
import * as school from './schema/school';
import * as system from './schema/system';

/** Writes docs/database.md from the tables themselves, so that the drawing is never older than the database. */

const PARTS: [string, string, Record<string, unknown>][] = [
  ['School', 'What a school is made of, apart from its people.', school],
  ['People', 'Accounts, how they sign in, and what they may not do for a while.', people],
  ['Courses', 'Courses of a term, who is in them, their weeks and the files of a week.', courses],
  [
    'Quizzes, worksheets and grades',
    'The question bank, work that is given out, what students hand in, and points.',
    assessment
  ],
  ['Attendance', 'Lectures that were held, and who was there.', attendance],
  ['Messages', 'News, questions and private messages.', messages],
  ['Assistant', 'Keys for language models, what the assistant has read, and its talks.', assistant],
  ['System', 'Settings, the log, and tables that were read in.', system]
];

const ABOUT: Record<string, string> = {
  faculties: 'Faculties',
  departments: 'Departments of a faculty',
  classes: 'A year and section of a department, such as 2A',
  terms: 'Terms. Exactly one is the current one',
  users: 'Everybody, with role, number, email and the hash of the password',
  sessions: 'Who is signed in where. Only the hash of the token is kept',
  known_devices: 'Devices that somebody signed in with before. They are not slowed down by wrong tries of others',
  sign_in_codes: 'Codes for the first time and for forgotten passwords, as hashes',
  blocks: 'What somebody may not do, in the whole school, a course or one piece of work, and until when',
  courses: 'A course in one term',
  course_members: 'Who studies and who teaches in a course. Who leaves keeps the row with a date',
  meetings: 'The times of lectures and labs in a week',
  weeks: 'The plan of a course, one text for each week',
  files: 'Files on the disk, with their name, size and a hash',
  materials: 'Files and links of a week, and when students see them',
  materials_done: 'What students have ticked off',
  pictures: 'Pictures inside texts and questions',
  questions: 'The question bank. What belongs to a kind of question is in one JSON column',
  grade_groups: 'Parts of the final grade, such as quizzes for 40 percent',
  grade_changes: 'Grades that a teacher set by hand, above what was calculated',
  work: 'What is given out: quizzes, worksheets and readings, with their times',
  quizzes: 'The settings of a quiz',
  quiz_questions: 'Which questions a quiz has, in which order and for how many points',
  quiz_templates: 'Settings of a quiz to start with',
  shares: 'What a teacher of another course may read or edit: a bank, a topic, a question or a quiz',
  extra_time: 'More time in one quiz for one person',
  attempts: 'One try of one student, with its end and its points',
  attempt_items: 'Each question of an attempt as it was then, with the answer and the points',
  worksheets: 'The settings of a worksheet',
  submissions: 'What a student handed in for a worksheet, and its grade',
  submission_files: 'The files of a hand-in',
  readings_done: 'Who has read a reading',
  sessions_held: 'Lectures that were held, with the code for checking in',
  presence: 'Who was there, late, excused or absent',
  threads: 'A piece of news, a question or a private message, with its title',
  posts: 'The messages in a thread',
  thread_reads: 'How far somebody has read',
  model_keys: 'Keys of the school and of teachers, encrypted',
  sources: 'Weeks, files and documents that the assistant has read',
  passages: 'Their text in pieces, with a vector if the school has a model for it',
  chats: 'Talks with the assistant. Only their owner can read them',
  chat_messages: 'The messages of a talk, with the cards in it',
  settings: 'Settings of the school',
  activity: 'Who changed what, with the values before and after',
  imports: 'Tables that were read in, with the rows that were left out'
};

const tablesOf = (part: Record<string, unknown>) =>
  Object.values(part)
    .filter((value): value is PgTable => is(value, PgTable))
    .map(table => getTableConfig(table));
const type = (sqlType: string) =>
  sqlType
    .replace(/\(.*\)/, '')
    .replace(/ with time zone/, '_tz')
    .replace(/\W+/g, '_');
/** Columns are named like the fields in the code, and the database writes them in snake case. */
const snake = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

export function databaseDoc() {
  const lines = [
    '# The database',
    '',
    'PostgreSQL 16. The tables are written down in [`server/db/schema`](../server/db/schema), one file for each part of the',
    'school, and the migrations in [`server/db/migrations`](../server/db/migrations) bring every older database up to date',
    'when the server starts. Columns marked with `PK` are the key of a row, and `FK` points to another table.',
    '',
    'This page is made by `bun run docs:db`. A test fails when it is older than the tables.'
  ];
  for (const [title, text, part] of PARTS) {
    const tables = tablesOf(part);
    lines.push('', `## ${title}`, '', text, '', '| Table | What is in it |', '|---|---|');
    for (const table of tables) {
      const about = ABOUT[table.name];
      if (!about) throw new Error(`Say what is in the table ${table.name}, in server/db/diagram.ts.`);
      lines.push(`| \`${table.name}\` | ${about} |`);
    }
    lines.push('', '```mermaid', 'erDiagram');
    const arrows = new Set<string>();
    for (const table of tables) {
      const keys = new Set(table.primaryKeys.flatMap(key => key.columns.map(column => column.name)));
      const links = new Map<string, string>();
      for (const key of table.foreignKeys) {
        const { columns, foreignTable } = key.reference();
        const target = getTableConfig(foreignTable).name;
        for (const column of columns) links.set(column.name, target);
        arrows.add(`  ${target} ||--o{ ${table.name} : "${columns.map(column => snake(column.name)).join(', ')}"`);
      }
      lines.push(`  ${table.name} {`);
      for (const column of table.columns) {
        const marks = [(column.primary || keys.has(column.name)) && 'PK', links.has(column.name) && 'FK'].filter(
          Boolean
        );
        lines.push(
          `    ${type(column.getSQLType())} ${snake(column.name)}${marks.length ? ` ${marks.join(', ')}` : ''}`
        );
      }
      lines.push('  }');
    }
    lines.push(...arrows, '```');
  }
  return `${lines.join('\n')}\n`;
}

export const DOC = new URL('../../docs/database.md', import.meta.url);
if (import.meta.main) {
  await Bun.write(DOC, databaseDoc());
  console.log('Wrote docs/database.md.');
}
