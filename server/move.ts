/**
 * Brings the data of version 1, which kept it in SQLite files, into an empty database of this version.
 *
 *   bun run move <folder with quiz.users.sqlite and the others> [folder with the old uploads]
 *
 * Passwords cannot be taken over, because they were kept in another way. Everybody gets a code from an admin, and the
 * admins get theirs printed here.
 */
import { Database } from 'bun:sqlite';
import { sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fold } from '../shared/text';
import { questionBody, type AnswerValue, type QuestionContent } from '../shared/questions';
import { config } from './config';
import { db, migrateDb, pool, type Tx } from './db';
import {
  attemptItems,
  attempts,
  blocks,
  classes,
  courseMembers,
  courses,
  departments,
  faculties,
  files,
  materials,
  pictures,
  posts,
  presence,
  questions,
  quizQuestions,
  quizTemplates,
  quizzes,
  sessionsHeld,
  shares,
  signInCodes,
  submissionFiles,
  submissions,
  terms,
  threads,
  users,
  weeks,
  work,
  worksheets
} from './db/schema';
import { hashSecret } from './lib/password';
import { newCode } from './lib/tokens';

type Old = Record<string, string | number | null>;
const FILES = ['users', 'admin', 'teacher', 'student', 'learning', 'assessment', 'content'] as const;

/** Reads a whole table. One that an older copy does not have yet is empty. */
function openOld(folder: string) {
  const base = ['quiz', 'quiz.db'].find(name => existsSync(path.join(folder, `${name}.users.sqlite`)));
  if (!base) throw new Error(`There is no quiz.users.sqlite in ${folder}.`);
  const open = new Map<string, Database>();
  for (const name of FILES) {
    const file = path.join(folder, `${base}.${name}.sqlite`);
    if (existsSync(file)) open.set(name, new Database(file, { readonly: true }));
  }
  return {
    read: (place: (typeof FILES)[number], table: string) => {
      const from = open.get(place);
      if (!from?.query('select 1 from sqlite_master where name = ?').get(table)) return [];
      return from.query(`select * from ${table}`).all() as Old[];
    },
    close: () => open.forEach(database => database.close())
  };
}

const text = (value: unknown, most = 20_000) =>
  String(value ?? '')
    .trim()
    .slice(0, most);
/** Old texts sometimes hold a written \n in place of a line break. In formulas, \n starts names such as \neq. */
const lines = (value: unknown, most = 20_000) => text(value, most).replace(/\\n(?![a-z])/g, '\n');
const parse = <T>(value: unknown, fallback: T): T => {
  try {
    return (JSON.parse(String(value || 'null')) as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};
/** SQLite wrote moments in UTC without saying so. */
const moment = (value: unknown) => {
  const raw = text(value);
  if (!raw) return null;
  const date = new Date(/^\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?$/.test(raw) ? `${raw.replace(' ', 'T')}Z` : raw);
  return Number.isNaN(date.getTime()) ? null : date;
};
const day = (value: unknown) => /^\d{4}-\d\d-\d\d/.exec(text(value))?.[0] ?? null;
const plusDays = (value: string, days: number) =>
  new Date(Date.parse(`${value}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const clamp = (value: unknown, from: number, to: number, otherwise: number) => {
  const number = Number(value);
  return value === null || value === '' || !Number.isFinite(number) ? otherwise : Math.min(to, Math.max(from, number));
};

const SIGNS = ['+', '-'];
const blank = (right: string, more: string[] = [], choices: string[] = []) => {
  const options = [...new Set(choices.map(item => item.trim()).filter(Boolean))];
  if (options.length > 1 && options.includes(right))
    return { kind: 'pick' as const, options: options.slice(0, 8), right };
  const number = Number(right);
  return right !== '' && Number.isFinite(number)
    ? { kind: 'number' as const, value: number, tolerance: Math.abs(number) * 0.001 }
    : {
        kind: 'text' as const,
        accept: [...new Set([right, ...more].map(item => item.trim()).filter(Boolean))].slice(0, 30),
        exactCase: false
      };
};

/** A question in the new shape. What cannot be graded by itself becomes an essay, so that nothing is lost. */
export function convertQuestion(row: Old, parts: Old[], table: Old | undefined): QuestionContent {
  const options = parse<unknown[]>(row.options, [])
    .map((option, index) => ({ id: `o${index + 1}`, text: text(option, 1000), note: '' }))
    .filter(option => option.text);
  const right = text(row.correctAnswer, 1000);
  const picked = right
    .split(',')
    .map(index => `o${Number(index) + 1}`)
    .filter(id => options.some(option => option.id === id));
  const make = (): unknown => {
    switch (row.type) {
      case 'MC':
        return { kind: 'choice', options, right: picked[0] };
      case 'MR':
        return { kind: 'choices', options, right: picked };
      case 'TF':
        return { kind: 'truth', right: right.toLowerCase() === 'true' };
      case 'FB':
        return {
          kind: 'text',
          accept: [right, ...parts.flatMap(part => parse<string[]>(part.acceptedAnswers, []))]
            .map(String)
            .filter(Boolean),
          exactCase: false
        };
      case 'SA':
        return { kind: 'number', value: Number(right), tolerance: Math.abs(Number(right)) * 0.001, unit: '' };
      case 'OR':
        return { kind: 'order', items: options.map(({ id, text: step }) => ({ id, text: step.slice(0, 500) })) };
      case 'MP':
        return {
          kind: 'parts',
          parts: parts.map((part, index) => ({
            id: `p${index + 1}`,
            label: [text(part.partLabel, 20), text(part.partText, 270)].filter(Boolean).join(' '),
            weight: clamp(part.points, 0.01, 100, 1),
            blank: blank(
              text(part.correctAnswer, 300),
              parse<string[]>(part.acceptedAnswers, []),
              part.answerType === 'sign' ? SIGNS : []
            )
          }))
        };
      case 'MT': {
        const list = parse<{ header?: string; type?: string }[]>(table?.columnsJson, []);
        const columns = list.map((column, index) => ({
          id: `c${index + 1}`,
          label: text(column.header, 60) || String(index + 1)
        }));
        const cell = (key: string) => {
          const [, r, c] = /^r(\d+)_c(\d+)$/.exec(key) ?? [];
          return r === undefined ? null : `${r}:c${Number(c) + 1}`;
        };
        const turn = <T>(source: unknown, make: (value: string, type?: string) => T) =>
          Object.fromEntries(
            Object.entries(parse<Record<string, unknown>>(source, {})).flatMap(([key, value]) => {
              const to = cell(key);
              return to && text(value)
                ? [[to, make(text(value, 60), list[Number(to.split(':c')[1]) - 1]?.type)] as const]
                : [];
            })
          );
        return {
          kind: 'table',
          columns,
          rows: clamp(table?.rowCount, 1, 20, 1),
          given: turn(table?.prefillJson, value => value),
          blanks: turn(table?.correctDataJson, (value, type) => blank(value, [], type === 'sign' ? SIGNS : []))
        };
      }
      default:
        return { kind: 'essay', key: '', rubric: [] };
    }
  };
  const read = questionBody.shape.content.safeParse(make());
  return read.success
    ? read.data
    : {
        kind: 'essay',
        key: [right, options.map(option => option.text).join('\n')].filter(Boolean).join('\n').slice(0, 4000),
        rubric: []
      };
}

/** What a student answered, in the new shape. */
export function convertAnswer(content: QuestionContent, raw: unknown): AnswerValue {
  const old = text(raw);
  if (!old) return null;
  const ids = () =>
    old
      .replace(/[[\]"\s]/g, '')
      .split(',')
      .filter(Boolean)
      .map(index => `o${Number(index) + 1}`);
  switch (content.kind) {
    case 'choice':
      return ids()[0] ?? null;
    case 'choices':
    case 'order':
      return ids();
    case 'truth':
      return old.toLowerCase() === 'true';
    case 'parts': {
      const given = parse<Record<string, unknown>>(old, {});
      return Object.fromEntries(content.parts.map((part, index) => [part.id, text(given[`part_${index}`], 300)]));
    }
    case 'table':
      return Object.fromEntries(
        Object.entries(parse<Record<string, unknown>>(old, {})).flatMap(([key, value]) => {
          const [, row, column] = /^r(\d+)_c(\d+)$/.exec(key) ?? [];
          return row === undefined ? [] : [[`${row}:c${Number(column) + 1}`, text(value, 300)]];
        })
      );
    default:
      return old;
  }
}

const resultsOf = (policy: unknown) =>
  /manual/.test(text(policy))
    ? ('by_hand' as const)
    : /close|end/.test(text(policy))
      ? ('after_close' as const)
      : ('at_once' as const);

const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain'
};

export async function moveOld(folder: string, uploads: string | null) {
  const old = openOld(folder);
  const notes: string[] = [];
  const counts: Record<string, number> = {};
  const count = (what: string) => {
    counts[what] = (counts[what] ?? 0) + 1;
  };
  await mkdir(config.uploadDir, { recursive: true });
  /** Copies a file that an old address such as /uploads/resources/a.pdf points to. */
  const take = async (address: unknown) => {
    const inside = /^\/uploads\/(.+)$/.exec(text(address))?.[1];
    if (!inside) return null;
    const from = uploads && path.resolve(uploads, inside);
    if (!from || !from.startsWith(path.resolve(uploads!) + path.sep) || !existsSync(from)) {
      notes.push(`The file ${text(address)} was not found.`);
      return null;
    }
    const name = crypto.randomUUID();
    await copyFile(from, path.join(config.uploadDir, name));
    return {
      path: name,
      bytes: (await stat(from)).size,
      mime: TYPES[path.extname(from).toLowerCase()] ?? 'application/octet-stream'
    };
  };
  const insertFile = async (tx: Tx, address: unknown, name: unknown, by: number | null) => {
    const taken = await take(address);
    return (
      taken &&
      (
        await tx
          .insert(files)
          .values({ ...taken, name: text(name, 200) || path.basename(text(address)), uploadedBy: by })
          .returning()
      )[0]!
    );
  };

  const codes: { name: string; number: string; code: string }[] = [];
  try {
    await db.transaction(async tx => {
      await tx.execute(sql`lock table ${users} in exclusive mode`);
      if ((await tx.select({ id: users.id }).from(users).limit(1)).length)
        throw new Error('This database is in use already. Start with an empty one.');

      // The school
      const places = {
        faculty: new Map<number, number>(),
        department: new Map<number, number>(),
        class: new Map<number, number>(),
        term: new Map<number, number>()
      };
      for (const row of old.read('learning', 'faculties'))
        places.faculty.set(
          Number(row.id),
          (
            await tx
              .insert(faculties)
              .values({ name: text(row.name, 120) || `Faculty ${row.id}` })
              .returning()
          )[0]!.id
        );
      for (const row of old.read('learning', 'departments')) {
        const facultyId = places.faculty.get(Number(row.facultyId));
        if (facultyId)
          places.department.set(
            Number(row.id),
            (
              await tx
                .insert(departments)
                .values({ facultyId, name: text(row.name, 120) })
                .returning()
            )[0]!.id
          );
      }
      const years = new Map(old.read('learning', 'class_years').map(row => [Number(row.id), row]));
      for (const row of old.read('learning', 'sections')) {
        const year = years.get(Number(row.classYearId));
        const departmentId = places.department.get(Number(year?.departmentId));
        if (departmentId)
          places.class.set(
            Number(row.id),
            (
              await tx
                .insert(classes)
                .values({ departmentId, year: clamp(year!.yearNumber, 1, 10, 1), section: text(row.name, 20) })
                .returning()
            )[0]!.id
          );
      }
      const today = new Date().toISOString().slice(0, 10);
      const names = new Set<string>();
      const unique = (name: string) => {
        let result = name;
        for (let round = 2; names.has(fold(result)); round += 1) result = `${name} ${round}`;
        names.add(fold(result));
        return result;
      };
      let current = 0;
      for (const row of old.read('learning', 'academic_terms')) {
        const startsOn = day(row.startDate) ?? today;
        const end = day(row.endDate);
        const [term] = await tx
          .insert(terms)
          .values({
            name: unique(text(row.name, 50) || 'Term'),
            startsOn,
            endsOn: end && end > startsOn ? end : plusDays(startsOn, 120),
            current: row.isActive === 1 && !current
          })
          .returning();
        places.term.set(Number(row.id), term!.id);
        if (term!.current) current = term!.id;
      }
      current ||=
        [...places.term.values()].at(-1) ??
        (
          await tx
            .insert(terms)
            .values({ name: 'Moved', startsOn: plusDays(today, -60), endsOn: plusDays(today, 60), current: true })
            .returning()
        )[0]!.id;
      await tx
        .update(terms)
        .set({ current: true })
        .where(sql`${terms.id} = ${current}`);
      const termRows = new Map((await tx.select().from(terms)).map(row => [row.id, row]));

      // People
      const profile = (place: 'teacher' | 'student' | 'admin', table: string) =>
        new Map(old.read(place, table).map(row => [Number(row.userId), row]));
      const about = {
        teacher: profile('teacher', 'teacher_profiles'),
        student: profile('student', 'student_profiles'),
        admin: profile('admin', 'admin_profiles')
      };
      const person = new Map<number, { id: number; role: string }>();
      const taken = new Set<string>();
      for (const row of old.read('users', 'users')) {
        const role = row.role as 'student' | 'teacher' | 'admin';
        const more = about[role].get(Number(row.id));
        const wishes = [
          role === 'student' ? more?.studentNumber : null,
          row.username,
          text(row.email).split('@')[0],
          `user-${row.id}`
        ].map(wish => text(wish, 60).replace(/[^\p{L}\d._-]/gu, '-'));
        const number = wishes.find(wish => wish.length > 1 && !taken.has(wish.toLowerCase())) ?? `user-${row.id}`;
        taken.add(number.toLowerCase());
        const classId = role === 'student' ? (places.class.get(Number(more?.sectionId)) ?? null) : null;
        const [made] = await tx
          .insert(users)
          .values({
            role,
            number,
            name: text(row.name, 120) || number,
            title: text(role === 'teacher' ? more?.academicTitle : role === 'admin' ? more?.adminTitle : '', 40),
            email: text(row.email, 200) || null,
            classId,
            departmentId: classId ? null : (places.department.get(Number(more?.departmentId)) ?? null),
            active: row.status !== 'disabled',
            createdAt: moment(row.createdAt) ?? new Date()
          })
          .returning();
        person.set(Number(row.id), made!);
        count('people');
        if (role === 'admin' && made!.active) {
          const code = newCode();
          await tx
            .insert(signInCodes)
            .values({
              userId: made!.id,
              codeHash: await hashSecret(code),
              expiresAt: new Date(Date.now() + 7 * 86_400_000)
            });
          codes.push({ name: made!.name, number, code });
        }
      }
      const who = (id: unknown) => person.get(Number(id))?.id ?? null;

      // Courses. In version 1 a course could be offered in several terms. Its content goes with the newest one.
      const offerings = old.read('learning', 'course_offerings');
      const byOffering = new Map<number, number>();
      const byCourse = new Map<number, number>();
      const members = new Map<string, typeof courseMembers.$inferInsert>();
      const join = (courseId: number, oldUser: unknown, role: 'student' | 'teacher', active = true) => {
        const one = person.get(Number(oldUser));
        if (one && one.role === role)
          members.set(`${courseId} ${one.id}`, { courseId, userId: one.id, role, leftAt: active ? null : new Date() });
      };
      const officeHours = (id: unknown) => text(about.teacher.get(Number(id))?.officeHours, 120);
      for (const row of old.read('learning', 'courses')) {
        const mine = offerings
          .filter(offering => offering.courseId === row.id)
          .sort((a, b) =>
            (termRows.get(places.term.get(Number(a.termId)) ?? 0)?.startsOn ?? '').localeCompare(
              termRows.get(places.term.get(Number(b.termId)) ?? 0)?.startsOn ?? ''
            )
          );
        const seen = new Map<number, number>();
        for (const offering of mine.length ? mine : [null]) {
          const termId = (offering && places.term.get(Number(offering.termId))) ?? current;
          // Two sections of a course in the same term need codes of their own.
          const again = seen.get(termId) ?? 0;
          seen.set(termId, again + 1);
          const [course] = await tx
            .insert(courses)
            .values({
              termId,
              description: lines(row.description, 5000),
              code: `${text(row.code, 16).toUpperCase() || `C${row.id}`}${again ? `-${again + 1}` : ''}`,
              title: text(row.title, 120) || text(row.code, 20),
              departmentId: places.department.get(Number(offering?.departmentId ?? row.departmentId)) ?? null,
              credits: clamp(row.credits, 0, 60, 3),
              capacity: Number(offering?.capacity) > 0 ? clamp(offering!.capacity, 1, 5000, 1) : null,
              published: row.visibility === 'published',
              officeHours: officeHours(offering?.instructorId ?? row.createdBy)
            })
            .returning();
          if (offering) {
            byOffering.set(Number(offering.id), course!.id);
            join(course!.id, offering.instructorId, 'teacher');
          }
          byCourse.set(Number(row.id), course!.id);
          count('courses');
        }
        const main = byCourse.get(Number(row.id))!;
        join(main, row.createdBy, 'teacher');
        for (const item of old.read('learning', 'enrollments').filter(item => item.courseId === row.id))
          join(main, item.userId, item.role as 'student', item.status !== 'suspended');
      }
      for (const row of old.read('learning', 'course_offering_enrollments')) {
        const courseId = byOffering.get(Number(row.courseOfferingId));
        if (courseId) join(courseId, row.studentId, 'student', row.status !== 'dropped');
      }
      if (members.size) await tx.insert(courseMembers).values([...members.values()]);
      const thresholds = old.read('assessment', 'grade_thresholds');
      for (const scheme of old.read('assessment', 'grade_schemes')) {
        const courseId = byCourse.get(Number(scheme.courseId));
        const letters = thresholds
          .filter(row => row.gradeSchemeId === scheme.id)
          .map(row => ({ letter: text(row.letterGrade, 6), from: clamp(row.minScore, 0, 100, 0) }))
          .sort((a, b) => b.from - a.from);
        if (
          courseId &&
          letters.some(step => step.from === 0) &&
          new Set(letters.map(step => step.from)).size === letters.length
        )
          await tx
            .update(courses)
            .set({ letters })
            .where(sql`${courses.id} = ${courseId}`);
      }

      // Weeks and what stands in them
      const weekOf = new Map<number, number>();
      const firstWeek = new Map<number, number>();
      for (const row of old.read('learning', 'course_weeks')) {
        const courseId = byCourse.get(Number(row.courseId));
        if (!courseId) continue;
        const term = termRows.get(
          (
            await tx
              .select({ id: courses.termId })
              .from(courses)
              .where(sql`${courses.id} = ${courseId}`)
          )[0]!.id
        )!;
        const startsOn = day(row.startsAt) ?? plusDays(term.startsOn, (Number(row.weekNumber) - 1) * 7);
        const end = day(row.endsAt);
        const [week] = await tx
          .insert(weeks)
          .values({
            courseId,
            number: Number(row.weekNumber),
            title: text(row.title, 120) || `Week ${row.weekNumber}`,
            body: lines(row.description),
            startsOn,
            endsOn: end && end >= startsOn ? end : plusDays(startsOn, 4),
            opensAt: row.visible === 0 ? null : (moment(row.createdAt) ?? new Date())
          })
          .returning();
        weekOf.set(Number(row.id), week!.id);
        if (!firstWeek.has(courseId)) firstWeek.set(courseId, week!.id);
        count('weeks');
      }
      const placed = new Map<number, number>();
      const addMaterial = async (weekId: number, row: Old, address: unknown) => {
        const url = text(address, 2000);
        const file =
          row.type === 'file' ? await insertFile(tx, url, row.fileName || row.title, who(row.createdBy)) : null;
        if (!file && !/^https?:\/\//.test(url)) return;
        const position = (placed.get(weekId) ?? 0) + 1;
        placed.set(weekId, position);
        await tx
          .insert(materials)
          .values({
            weekId,
            kind: file ? 'file' : 'link',
            title: text(row.title, 160) || 'Material',
            detail: '',
            url: file ? null : url,
            fileId: file?.id ?? null,
            opensAt: moment(row.visibleFrom),
            closesAt: moment(row.visibleUntil),
            position
          });
        count('materials');
      };
      for (const row of old.read('content', 'week_resources')) {
        const weekId = weekOf.get(Number(row.weekId));
        if (weekId) await addMaterial(weekId, row, row.content);
      }
      for (const row of old.read('content', 'resources')) {
        const courseId = byCourse.get(Number(row.courseId));
        if (!courseId) continue;
        let weekId = weekOf.get(Number(row.weekId)) ?? firstWeek.get(courseId);
        if (!weekId) {
          const [course] = await tx
            .select({ startsOn: terms.startsOn })
            .from(courses)
            .innerJoin(terms, sql`${terms.id} = ${courses.termId}`)
            .where(sql`${courses.id} = ${courseId}`);
          weekId = (
            await tx
              .insert(weeks)
              .values({
                courseId,
                number: 1,
                title: 'Materials',
                startsOn: course!.startsOn,
                endsOn: plusDays(course!.startsOn, 4),
                opensAt: new Date()
              })
              .returning()
          )[0]!.id;
          firstWeek.set(courseId, weekId);
        }
        await addMaterial(weekId, row, row.url);
      }

      // Questions
      const topics = new Map(old.read('learning', 'categories').map(row => [Number(row.id), row]));
      const groupBy = (rows: Old[], key: string) => {
        const map = new Map<number, Old[]>();
        for (const row of rows) map.set(Number(row[key]), [...(map.get(Number(row[key])) ?? []), row]);
        return map;
      };
      const partsOf = groupBy(old.read('assessment', 'question_parts'), 'questionId');
      const tableOf = new Map(
        old.read('assessment', 'question_table_config').map(row => [Number(row.questionId), row])
      );
      const quizRows = old.read('assessment', 'quizzes');
      const listed = groupBy(old.read('assessment', 'quiz_questions'), 'quizId');
      /** What a wrong answer cost in a quiz of version 1, where only questions marked as "negative" lost points. */
      const costOf = (row: Old) => {
        const list = (listed.get(Number(row.id)) ?? []).map(item => Number(item.points) || 1);
        const fixed = Number(row.penaltyPerWrong) || 0;
        return (
          Math.round(
            clamp(
              fixed && list.length ? (fixed * list.length) / list.reduce((sum, one) => sum + one, 0) : row.penaltyRatio,
              0,
              1,
              0
            ) * 100
          ) / 100
        );
      };
      const costFor = (id: number) =>
        Math.max(
          0,
          ...quizRows
            .filter(row => listed.get(Number(row.id))?.some(item => Number(item.questionId) === id))
            .map(costOf)
        );
      const fallback = [...byCourse.values()][0];
      /** One question for each course that uses it, because a bank belongs to one course now. */
      const made = new Map<string, typeof questions.$inferSelect>();
      const source = new Map(old.read('assessment', 'questions').map(row => [Number(row.id), row]));
      const questionIn = async (courseId: number, id: number) => {
        const key = `${courseId} ${id}`;
        const ready = made.get(key);
        if (ready) return ready;
        const row = source.get(id);
        if (!row) return null;
        const parts = (partsOf.get(id) ?? []).sort((a, b) => Number(a.position) - Number(b.position));
        const content = convertQuestion(row, parts, tableOf.get(id));
        if (content.kind === 'essay' && row.type !== 'ES')
          notes.push(`Question ${id} could not be read and is an essay now: ${text(row.text, 60)}`);
        let prompt = [lines(row.text, 5000), lines(row.richText, 5000)].filter(Boolean).join('\n\n').slice(0, 4900);
        const picture = await take(row.mediaUrl);
        if (picture?.mime.startsWith('image/')) {
          const code = randomBytes(16).toString('base64url');
          await tx.insert(pictures).values({ key: code, ...picture, uploadedBy: who(row.createdBy) });
          prompt = `${prompt}\n\n![Picture](/api/pictures/${code})`;
        }
        const [question] = await tx
          .insert(questions)
          .values({
            courseId,
            topic: text(topics.get(Number(row.categoryId))?.name, 60),
            prompt: prompt || 'Question',
            content,
            level: (text(row.difficulty).toLowerCase() || 'medium') as 'medium',
            points: clamp(row.points, 0.01, 1000, 1),
            byHand: row.gradingType === 'manual' && content.kind !== 'essay',
            penalty:
              row.gradingType !== 'negative'
                ? 0
                : content.kind === 'choice' || content.kind === 'truth'
                  ? null
                  : costFor(id),
            hint: lines(row.hintText, 1000),
            explanation: lines(row.explanationText, 4000),
            createdBy: who(row.createdBy)
          })
          .returning();
        made.set(key, question!);
        count('questions');
        return question!;
      };
      for (const row of source.values()) {
        const courseId = byCourse.get(Number(topics.get(Number(row.categoryId))?.courseId)) ?? fallback;
        if (courseId) await questionIn(courseId, Number(row.id));
      }

      // Quizzes with their attempts
      const placedWork = new Map<string, { id: number; courseId: number }>();
      const tries = groupBy(old.read('assessment', 'quiz_attempts'), 'quizId');
      const answersOf = groupBy(old.read('assessment', 'attempt_answers'), 'attemptId');
      for (const row of quizRows) {
        const courseId = byCourse.get(Number(row.courseId));
        if (!courseId) continue;
        const list: { question: typeof questions.$inferSelect; points: number; old: number }[] = [];
        for (const item of (listed.get(Number(row.id)) ?? []).sort((a, b) => Number(a.position) - Number(b.position))) {
          const question = await questionIn(courseId, Number(item.questionId));
          if (question)
            list.push({
              question,
              points: clamp(item.points, 0.01, 1000, question.points),
              old: Number(item.questionId)
            });
        }
        const minutes = clamp(row.timeLimitMinutes, 0, 1440, 0) || clamp(row.durationMinutes, 0, 1440, 0);
        const allowed = Math.max(Number(row.attemptsAllowed) || 0, Number(row.maxAttempts) || 0);
        const attempted = tries.get(Number(row.id)) ?? [];
        const [item] = await tx
          .insert(work)
          .values({
            courseId,
            kind: 'quiz',
            title: text(row.title, 160) || 'Quiz',
            body: lines(row.description),
            points: Math.round(list.reduce((sum, { points }) => sum + points, 0) * 100) / 100,
            opensAt: moment(row.startAt) ?? moment(row.openAt),
            closesAt:
              moment(row.endAt) ??
              moment(row.closeAt) ??
              (row.status === 'closed' ? (moment(row.updatedAt) ?? new Date()) : null),
            publishedAt: row.status === 'draft' && !attempted.length ? null : (moment(row.createdAt) ?? new Date()),
            createdBy: who(row.createdBy)
          })
          .returning();
        const policy = text(row.showResultPolicy);
        await tx.insert(quizzes).values({
          workId: item!.id,
          minutes: minutes || null,
          tries: allowed >= 99 ? null : Math.max(1, allowed),
          mixQuestions: row.shuffleQuestions === 1,
          mixOptions: row.shuffleOptions === 1,
          showKey: row.showCorrectAnswers !== 0,
          results: resultsOf(policy),
          releasedAt: moment(row.manualResultReleasedAt),
          penalty: costOf(row)
        });
        placedWork.set(`quiz ${row.id}`, { id: item!.id, courseId });
        if (Number(row.penaltyPerWrong) > 0)
          notes.push(
            `"${item!.title}" took ${row.penaltyPerWrong} points for a wrong answer. It is ${Math.round(costOf(row) * 100)}% of the points now.`
          );
        if (row.requiresSeb === 1)
          notes.push(`"${item!.title}" needed Safe Exam Browser. Enter its key again in the settings of the quiz.`);
        if (list.length)
          await tx
            .insert(quizQuestions)
            .values(
              list.map(({ question, points }, index) => ({
                workId: item!.id,
                questionId: question.id,
                points,
                position: index + 1
              }))
            );
        count('quizzes');
        for (const attempt of attempted) {
          const userId = who(attempt.userId);
          if (!userId) continue;
          const given = new Map(
            (answersOf.get(Number(attempt.id)) ?? []).map(answer => [Number(answer.questionId), answer])
          );
          const rows = list.map(({ question, points, old: id }, index) => {
            const answer = given.get(id);
            const value = answer ? convertAnswer(question.content, answer.answer) : null;
            // Version 1 could not grade essays. They wait for points now.
            return {
              position: index + 1,
              questionId: question.id,
              points,
              prompt: question.prompt,
              content: question.content,
              hint: question.hint,
              explanation: question.explanation,
              answer: value,
              given:
                question.content.kind === 'essay' && value !== null
                  ? null
                  : clamp(answer?.pointsAwarded, -1000, points, 0)
            };
          });
          if (!rows.length) continue;
          const startedAt = moment(attempt.startedAt) ?? new Date();
          const waiting = rows.some(row => row.given === null);
          const [kept] = await tx
            .insert(attempts)
            .values({
              workId: item!.id,
              userId,
              number: Number(attempt.attemptNumber) || 1,
              startedAt,
              endsAt: null,
              submittedAt: moment(attempt.submittedAt) ?? new Date(),
              lastSeenAt: moment(attempt.submittedAt) ?? startedAt,
              score: waiting ? null : clamp(attempt.score, 0, 100_000, 0),
              maxScore: Math.round(rows.reduce((sum, row) => sum + row.points, 0) * 100) / 100
            })
            .returning();
          await tx.insert(attemptItems).values(rows.map(row => ({ ...row, attemptId: kept!.id })));
          count('attempts');
        }
      }

      // Worksheets
      const sheets = groupBy(old.read('assessment', 'assignment_submissions'), 'assignmentId');
      for (const row of old.read('assessment', 'assignments')) {
        const courseId = byOffering.get(Number(row.courseOfferingId));
        if (!courseId) continue;
        const [item] = await tx
          .insert(work)
          .values({
            courseId,
            kind: 'worksheet',
            title: text(row.title, 160) || 'Worksheet',
            body: lines(row.description),
            points: 100,
            closesAt: moment(row.dueDate),
            publishedAt: row.status === 'draft' ? null : (moment(row.createdAt) ?? new Date()),
            createdBy: who(row.createdBy)
          })
          .returning();
        await tx.insert(worksheets).values({ workId: item!.id, latePenalty: null });
        placedWork.set(`assignment ${row.id}`, { id: item!.id, courseId });
        count('worksheets');
        for (const sheet of sheets.get(Number(row.id)) ?? []) {
          const userId = who(sheet.studentId);
          if (!userId) continue;
          const grade = Number(text(sheet.grade).replace(',', '.'));
          const graded = text(sheet.grade) !== '' && Number.isFinite(grade);
          const comment = [!graded && text(sheet.grade, 20), lines(sheet.feedback, 4000)].filter(Boolean).join('\n\n');
          const [kept] = await tx
            .insert(submissions)
            .values({
              workId: item!.id,
              userId,
              text: lines(sheet.submissionText),
              submittedAt: moment(sheet.submittedAt) ?? new Date(),
              given: graded ? clamp(grade, 0, 100, 0) : null,
              comment,
              gradedAt: graded ? (moment(sheet.gradedAt) ?? new Date()) : null,
              gradedBy: graded ? who(sheet.gradedBy) : null
            })
            .returning();
          const file = await insertFile(tx, sheet.submissionUrl, sheet.fileName, userId);
          if (file) await tx.insert(submissionFiles).values({ submissionId: kept!.id, fileId: file.id });
          count('hand-ins');
        }
      }

      // Attendance
      const marks = groupBy(old.read('learning', 'attendance_records'), 'sessionId');
      for (const row of old.read('learning', 'attendance_sessions')) {
        const courseId = byOffering.get(Number(row.courseOfferingId));
        const heldOn = day(row.sessionDate);
        if (!courseId || !heldOn) continue;
        const [held] = await tx
          .insert(sessionsHeld)
          .values({ courseId, heldOn, topic: text(row.topic, 120), createdBy: who(row.createdBy) })
          .returning();
        const list = (marks.get(Number(row.id)) ?? []).flatMap(mark => {
          const userId = who(mark.studentId);
          return userId && ['present', 'late', 'excused', 'absent'].includes(String(mark.status))
            ? [{ sessionId: held!.id, userId, status: mark.status as 'present', note: text(mark.note, 200) }]
            : [];
        });
        if (list.length) await tx.insert(presence).values(list);
        count('attendance lists');
      }

      // Templates and what teachers shared with each other. The templates of the system are part of Quiz LMS.
      for (const row of old.read('assessment', 'exam_templates')) {
        const courseId = byCourse.get(Number(row.courseId)) ?? null;
        if (row.isSystem === 1 || (!courseId && !who(row.createdBy))) continue;
        const from = parse<Record<string, unknown>>(row.defaultsJson, {});
        const tries = clamp(from.maxAttempts ?? from.attemptsAllowed, 1, 999, 1);
        await tx.insert(quizTemplates).values({
          name: text(row.name, 80) || 'Template',
          description: text(row.description, 200),
          courseId,
          createdBy: who(row.createdBy),
          settings: {
            minutes: clamp(from.timeLimitMinutes, 0, 1440, 0) || clamp(from.durationMinutes, 0, 1440, 0) || null,
            tries: tries >= 99 ? null : Math.min(50, tries),
            mixQuestions: from.shuffleQuestions !== false,
            mixOptions: from.shuffleOptions !== false,
            penalty: clamp(from.penaltyRatio, 0, 1, 0),
            results: resultsOf(from.showResultPolicy),
            showKey: from.showCorrectAnswers !== false && from.showCorrectAnswers !== 0,
            allowed: ''
          }
        });
        count('templates');
      }
      for (const row of old.read('users', 'resource_access_grants')) {
        const teacher = person.get(Number(row.teacherUserId));
        if (teacher?.role !== 'teacher') continue;
        const category = topics.get(
          Number(row.resourceType === 'category' ? row.resourceId : source.get(Number(row.resourceId))?.categoryId)
        );
        const courseId =
          row.resourceType === 'quiz'
            ? placedWork.get(`quiz ${row.resourceId}`)?.courseId
            : (byCourse.get(Number(category?.courseId)) ?? fallback);
        const target =
          row.resourceType === 'quiz'
            ? { workId: placedWork.get(`quiz ${row.resourceId}`)?.id }
            : row.resourceType === 'category'
              ? { topic: category && text(category.name, 60) }
              : { questionId: made.get(`${courseId} ${row.resourceId}`)?.id };
        if (
          !courseId ||
          Object.values(target)[0] === undefined ||
          members.get(`${courseId} ${teacher.id}`)?.role === 'teacher'
        )
          continue;
        await tx
          .insert(shares)
          .values({
            courseId,
            ...target,
            userId: teacher.id,
            canEdit: row.accessLevel === 'write',
            createdBy: who(row.grantedBy)
          })
          .onConflictDoNothing();
        count('shares');
      }

      // Blocks that still hold
      const KINDS = {
        account_suspended: 'account',
        quiz_blocked: 'quizzes',
        assignment_blocked: 'worksheets',
        chat_muted: 'messages',
        course_access_blocked: 'course',
        manual_review_required: 'review'
      } as const;
      for (const row of old.read('users', 'user_restrictions')) {
        const one = person.get(Number(row.userId));
        const kind = KINDS[row.restrictionType as keyof typeof KINDS];
        const endsAt = moment(row.endsAt);
        if (
          !one ||
          one.role === 'admin' ||
          !kind ||
          (kind === 'review' && (one.role !== 'student' || row.scopeType === 'assignment')) ||
          row.isActive !== 1 ||
          (endsAt && endsAt <= new Date())
        )
          continue;
        const only =
          row.scopeType === 'quiz' || row.scopeType === 'assignment'
            ? placedWork.get(`${row.scopeType} ${row.scopeId}`)
            : undefined;
        const courseId = row.scopeType === 'course' ? byCourse.get(Number(row.scopeId)) : only?.courseId;
        if ((row.scopeType !== 'global' && !courseId) || (kind === 'course' && !courseId)) {
          notes.push(`A block of ${text(row.reason, 60) || 'somebody'} had no place any more and was left out.`);
          continue;
        }
        await tx
          .insert(blocks)
          .values({
            userId: one.id,
            kind,
            courseId: kind === 'account' ? null : (courseId ?? null),
            workId: kind === 'quizzes' || kind === 'worksheets' || kind === 'review' ? (only?.id ?? null) : null,
            reason: text(row.reason, 300) || 'Moved from version 1',
            endsAt,
            createdBy: who(row.createdBy)
          });
        count('blocks');
      }

      // Messages
      const write = async (row: Old, kind: 'news' | 'question', open: boolean, answers: Old[]) => {
        const courseId = byCourse.get(Number(row.courseId));
        if (!courseId) return;
        const at = (item: Old) => moment(item.createdAt) ?? new Date();
        const all = [row, ...answers];
        const [thread] = await tx
          .insert(threads)
          .values({
            kind,
            courseId,
            title: text(row.title, 160) || 'Message',
            open,
            archivedAt: row.status === 'archived' ? new Date() : null,
            createdBy: who(row.createdBy),
            createdAt: at(row),
            lastAt: at(all.at(-1)!)
          })
          .returning();
        await tx
          .insert(posts)
          .values(
            all.map(item => ({
              threadId: thread!.id,
              authorId: who(item.createdBy),
              body: lines(item.body) || '-',
              createdAt: at(item)
            }))
          );
        count('messages');
      };
      const replies = groupBy(old.read('content', 'course_thread_replies'), 'threadId');
      for (const row of old.read('content', 'announcements')) await write(row, 'news', false, []);
      for (const row of old.read('content', 'course_threads'))
        await write(row, 'question', row.status === 'open', replies.get(Number(row.id)) ?? []);
    });
  } finally {
    old.close();
  }
  return { counts, notes, codes };
}

if (import.meta.main) {
  const [folder = 'data', uploads = 'public/uploads'] = process.argv.slice(2);
  try {
    await migrateDb();
    const { counts, notes, codes } = await moveOld(
      path.resolve(folder),
      existsSync(uploads) ? path.resolve(uploads) : null
    );
    console.log(
      `Moved ${
        Object.entries(counts)
          .map(([what, number]) => `${number} ${what}`)
          .join(', ') || 'nothing'
      }.`
    );
    for (const note of notes) console.log(`  ${note}`);
    console.log('\nSign-in codes for the admins. Each works once, for seven days:');
    for (const { name, number, code } of codes) console.log(`  ${name}: user name ${number}, code ${code}`);
    console.log('\nEverybody else gets a code under People.');
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
