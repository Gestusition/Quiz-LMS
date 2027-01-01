import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { fold } from '../../../shared/text';
import { IMPORT_KINDS, type ImportResult, type ImportRow } from '../../../shared/import';
import { questionBody, type QuestionContent, type QuestionInput } from '../../../shared/questions';
import { db, type Tx } from '../../db';
import { classes, courseMembers, courses, departments, imports, questions, terms, users } from '../../db/schema';
import { AppError, badRequest, forbidden, notFound } from '../../lib/errors';
import { idParam, required, route } from '../../lib/route';
import { courseFor, courseCode, enrol } from '../courses';
import { record } from '../platform';
import { personBody, type CurrentUser } from '../identity';

const MAX_ROWS = 5000;
const body = z.object({
  kind: z.enum(IMPORT_KINDS),
  rows: z
    .array(z.record(z.string().max(30), z.string().max(20_000)))
    .min(1, 'There are no rows.')
    .max(MAX_ROWS, `Read in at most ${MAX_ROWS} rows at once.`),
  /** For questions, and for members of one course. */
  courseId: z.number().int().nullable().default(null),
  termId: z.number().int().nullable().default(null),
  /** For people without a role in their row. */
  role: z.enum(['student', 'teacher']).default('student'),
  fileName: z.string().trim().max(200).default(''),
  /** Reads in the good rows and keeps the wrong ones for later. Without it, one wrong row stops the whole table. */
  skipWrong: z.boolean().default(false),
  /** An earlier table whose left rows are corrected with this one. */
  from: z.number().int().nullable().default(null),
  /** A check does all the work and then takes it back. */
  check: z.boolean()
});
type Input = z.infer<typeof body>;
type Line = ImportResult['rows'][number];

const key = (value: string) => value.trim().toLowerCase();
const wrong = (problems: Record<string, string>): Line => ({ does: 'wrong', problems });
const fine = (does: Exclude<Line['does'], 'wrong'>): Line => ({ does, problems: {} });
const problemsOf = (error: z.ZodError, names: Record<string, string> = {}) =>
  Object.fromEntries(
    error.issues
      .map(issue => {
        const field = String(issue.path[0] ?? 'row');
        return [names[field] ?? field, issue.message];
      })
      .reverse()
  );
const wholeNumber = (value: string) => (value === '' ? undefined : Number(value));

const byName = <T>(names: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(names).map(([name, value]) => [fold(name), value]));
const ROLES = byName<'student' | 'teacher' | 'admin'>({
  student: 'student',
  öğrenci: 'student',
  teacher: 'teacher',
  instructor: 'teacher',
  öğretmen: 'teacher',
  hoca: 'teacher',
  admin: 'admin',
  administrator: 'admin',
  yönetici: 'admin'
});

async function readPeople(tx: Tx, { rows, role: fallback }: Input) {
  const [known, places, rooms] = await Promise.all([
    tx.select().from(users),
    tx.select().from(departments),
    tx.select().from(classes)
  ]);
  const byNumber = new Map(known.map(user => [key(user.number), user]));
  const byEmail = new Map(known.flatMap(user => (user.email ? [[key(user.email), user.id] as const] : [])));
  const seen = new Set<string>();
  const lines: Line[] = [];
  for (const row of rows) {
    const problems: Record<string, string> = {};
    const role = row.role ? ROLES[fold(row.role)] : fallback;
    if (!role) problems.role = 'Use student, teacher or admin.';
    const name = row.name || [row.first, row.last].filter(Boolean).join(' ');
    let departmentId: number | null | undefined;
    if (row.department) {
      const found = places.filter(place => fold(place.name) === fold(row.department!));
      if (found.length !== 1)
        problems.department = found.length
          ? 'Two faculties have a department with this name.'
          : 'There is no such department. Add it under School.';
      departmentId = found[0]?.id;
    }
    let classId: number | null | undefined;
    const old = byNumber.get(key(row.number ?? ''));
    if (row.class) {
      const [, year, section] = /^\s*(\d{1,2})\s*[-./ ]?\s*(.{1,20}?)\s*$/.exec(row.class) ?? [];
      const at =
        departmentId ??
        rooms.find(room => room.id === old?.classId)?.departmentId ??
        (places.length === 1 ? places[0]!.id : undefined);
      if (!year || Number(year) < 1 || Number(year) > 10)
        problems.class = 'Write the year and the section, such as 2A.';
      else if (at === undefined) problems.class = 'Give the department too.';
      else if (!problems.department) {
        let room = rooms.find(
          other => other.departmentId === at && other.year === Number(year) && fold(other.section) === fold(section!)
        );
        if (!room) {
          [room] = await tx
            .insert(classes)
            .values({ departmentId: at, year: Number(year), section: section!.toLocaleUpperCase('tr') })
            .returning();
          rooms.push(room!);
        }
        classId = room!.id;
      }
    }
    const parsed = personBody.safeParse({
      role: role ?? 'student',
      name: name || old?.name || '',
      number: row.number ?? '',
      email: row.email || (old?.email ?? null),
      title: row.title || old?.title || '',
      departmentId: departmentId ?? old?.departmentId ?? null,
      classId: classId ?? old?.classId ?? null,
      extraMinutes: wholeNumber(row.extra ?? '') ?? old?.extraMinutes ?? 0,
      active: old?.active ?? true
    });
    if (!parsed.success)
      Object.assign(problems, { ...problemsOf(parsed.error, { extraMinutes: 'extra' }), ...problems });
    const person = parsed.data;
    if (person) {
      if (seen.has(key(person.number))) problems.number = 'This number stands in the table twice.';
      seen.add(key(person.number));
      const owner = person.email ? byEmail.get(key(person.email)) : undefined;
      if (owner !== undefined && owner !== old?.id) problems.email = 'Somebody else has this email.';
      if (old && role && old.role !== role)
        problems.role = `This number belongs to ${old.role === 'admin' ? 'an admin' : `a ${old.role}`}.`;
    }
    if (!person || Object.keys(problems).length) {
      lines.push(wrong(problems));
      continue;
    }
    // A student belongs to a class and not to a department of their own.
    const place =
      person.role === 'student'
        ? { classId: person.classId, departmentId: person.classId ? null : person.departmentId }
        : { classId: null, departmentId: person.departmentId };
    const values = { ...person, ...place };
    if (!old) {
      const [created] = await tx.insert(users).values(values).returning();
      byNumber.set(key(values.number), created!);
      if (values.email) byEmail.set(key(values.email), created!.id);
      lines.push(fine('add'));
    } else if (
      (Object.keys(values) as (keyof typeof values)[]).some(field => field !== 'number' && values[field] !== old[field])
    ) {
      await tx
        .update(users)
        .set({ ...values, number: old.number })
        .where(eq(users.id, old.id));
      if (values.email) byEmail.set(key(values.email), old.id);
      lines.push(fine('change'));
    } else lines.push(fine('same'));
  }
  return lines;
}

const courseRow = z.object({
  code: courseCode,
  title: required(120),
  credits: z.number('Give a number.').int('Give a whole number.').min(0).max(60).optional(),
  capacity: z.number('Give a number.').int('Give a whole number.').min(1).max(5000).optional()
});

async function readCourses(tx: Tx, { rows, termId }: Input) {
  const [term] = await tx
    .select()
    .from(terms)
    .where(termId ? eq(terms.id, termId) : eq(terms.current, true));
  if (!term) throw badRequest('Choose a term.', { termId: 'Choose a term.' });
  const [known, places, staff] = await Promise.all([
    tx.select().from(courses).where(eq(courses.termId, term.id)),
    tx.select().from(departments),
    tx.select({ id: users.id, number: users.number, email: users.email }).from(users).where(eq(users.role, 'teacher'))
  ]);
  const byCode = new Map(known.map(course => [key(course.code), course]));
  const byLogin = new Map(
    staff.flatMap(
      user =>
        [
          [key(user.number), user.id],
          [key(user.email ?? user.number), user.id]
        ] as const
    )
  );
  const seen = new Set<string>();
  const lines: Line[] = [];
  for (const row of rows) {
    const problems: Record<string, string> = {};
    const parsed = courseRow.safeParse({
      code: row.code ?? '',
      title: row.title ?? '',
      credits: wholeNumber(row.credits ?? ''),
      capacity: wholeNumber(row.capacity ?? '')
    });
    if (!parsed.success) Object.assign(problems, problemsOf(parsed.error));
    const found = row.department ? places.filter(place => fold(place.name) === fold(row.department!)) : [];
    if (row.department && found.length !== 1)
      problems.department = found.length
        ? 'Two faculties have a department with this name.'
        : 'There is no such department. Add it under School.';
    const logins = (row.teachers ?? '').split(/[,;|]/).map(key).filter(Boolean);
    const missing = logins.filter(login => !byLogin.has(login));
    if (missing.length) problems.teachers = `Nobody teaches here as ${missing.join(', ')}.`;
    const data = parsed.data;
    if (data && seen.has(key(data.code))) problems.code = 'This code stands in the table twice.';
    if (data) seen.add(key(data.code));
    if (!data || Object.keys(problems).length) {
      lines.push(wrong(problems));
      continue;
    }
    const values = {
      code: data.code,
      title: data.title,
      ...(data.credits !== undefined && { credits: data.credits }),
      ...(data.capacity !== undefined && { capacity: data.capacity }),
      ...(found[0] && { departmentId: found[0].id })
    };
    const old = byCode.get(key(data.code));
    let does: 'add' | 'change' | 'same' = 'add';
    let id = old?.id;
    if (old) {
      does = (Object.keys(values) as (keyof typeof values)[]).some(field => values[field] !== old[field])
        ? 'change'
        : 'same';
      if (does === 'change') await tx.update(courses).set(values).where(eq(courses.id, old.id));
    } else {
      const [created] = await tx
        .insert(courses)
        .values({ ...values, termId: term.id })
        .returning();
      id = created!.id;
    }
    const added = await enrol(
      tx,
      id!,
      logins.map(login => byLogin.get(login)!),
      'teacher'
    );
    lines.push(fine(added && does === 'same' ? 'change' : does));
  }
  return lines;
}

async function readMembers(tx: Tx, { rows, courseId, termId }: Input) {
  const [known, list, members] = await Promise.all([
    tx.select({ id: users.id, number: users.number, email: users.email, role: users.role }).from(users),
    tx
      .select({ id: courses.id, code: courses.code })
      .from(courses)
      .innerJoin(terms, eq(terms.id, courses.termId))
      .where(courseId ? eq(courses.id, courseId) : termId ? eq(terms.id, termId) : eq(terms.current, true)),
    tx
      .select({ courseId: courseMembers.courseId, userId: courseMembers.userId })
      .from(courseMembers)
      .where(isNull(courseMembers.leftAt))
  ]);
  const byLogin = new Map(
    known.flatMap(
      user =>
        [
          [key(user.number), user],
          [key(user.email ?? user.number), user]
        ] as const
    )
  );
  const byCode = new Map(list.map(course => [key(course.code), course.id]));
  const there = new Set(members.map(row => `${row.courseId} ${row.userId}`));
  const groups = new Map<string, { courseId: number; role: 'student' | 'teacher'; rows: number[]; ids: number[] }>();
  const lines: Line[] = rows.map((row, index) => {
    const user = byLogin.get(key(row.person ?? ''));
    const at = courseId ?? byCode.get(key(row.course ?? ''));
    const problems: Record<string, string> = {};
    if (!row.person) problems.person = 'Please fill this in.';
    else if (!user) problems.person = 'Nobody has this number or email.';
    else if (user.role === 'admin') problems.person = 'An admin does not join courses.';
    if (at === undefined)
      problems.course = row.course ? 'There is no such course in this term.' : 'Please fill this in.';
    if (!user || user.role === 'admin' || at === undefined) return wrong(problems);
    if (there.has(`${at} ${user.id}`)) return fine('same');
    there.add(`${at} ${user.id}`);
    const group = groups.get(`${at} ${user.role}`) ?? { courseId: at, role: user.role, rows: [], ids: [] };
    group.rows.push(index);
    group.ids.push(user.id);
    groups.set(`${at} ${user.role}`, group);
    return fine('add');
  });
  for (const group of groups.values()) {
    try {
      await enrol(tx, group.courseId, group.ids, group.role);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      for (const index of group.rows) lines[index] = wrong({ [courseId ? 'person' : 'course']: error.message });
    }
  }
  return lines;
}

const KINDS = byName<QuestionContent['kind']>({
  choice: 'choice',
  mc: 'choice',
  'multiple choice': 'choice',
  'çoktan seçmeli': 'choice',
  choices: 'choices',
  mr: 'choices',
  'several right answers': 'choices',
  'multiple response': 'choices',
  truth: 'truth',
  tf: 'truth',
  'true or false': 'truth',
  'true/false': 'truth',
  'doğru yanlış': 'truth',
  text: 'text',
  fb: 'text',
  'short text': 'text',
  'fill in the blank': 'text',
  'boşluk doldurma': 'text',
  number: 'number',
  sa: 'number',
  numeric: 'number',
  sayı: 'number',
  order: 'order',
  or: 'order',
  'put in order': 'order',
  ordering: 'order',
  sıralama: 'order',
  essay: 'essay',
  es: 'essay',
  'açık uçlu': 'essay'
});
const TRUE = ['true', 't', 'yes', 'doğru', 'd', 'evet'].map(fold);
const FALSE = ['false', 'f', 'no', 'yanlış', 'y', 'hayır'].map(fold);
const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'];
const LEVELS: Record<string, 'easy' | 'medium' | 'hard'> = {
  '': 'medium',
  easy: 'easy',
  kolay: 'easy',
  medium: 'medium',
  orta: 'medium',
  hard: 'hard',
  zor: 'hard'
};
const decimal = (value: string) => (value.trim() === '' ? NaN : Number(value.trim().replace(',', '.')));

/** Builds a question from the cells of one row, or says which cell is wrong. */
export function questionFrom(row: ImportRow): { question: QuestionInput } | { problems: Record<string, string> } {
  const right = (row.right ?? '').trim();
  const options = LETTERS.flatMap(letter =>
    row[letter]?.trim() ? [{ id: letter, text: row[letter].trim(), note: '' }] : []
  );
  // The right answer may be a letter or the text itself.
  const picked = right
    .split(/[,;|\s]+/)
    .filter(Boolean)
    .map(key);
  const letters =
    picked.length && picked.every(letter => options.some(option => option.id === letter))
      ? picked
      : options.filter(option => fold(option.text) === fold(right)).map(option => option.id);
  const named = row.kind ? KINDS[fold(row.kind)] : undefined;
  if (row.kind && !named)
    return {
      problems: {
        kind: ['table', 'parts'].includes(fold(row.kind))
          ? 'Write this kind in the question bank.'
          : 'Use choice, choices, truth, text, number, order or essay.'
      }
    };
  const kind =
    named ??
    (options.length
      ? letters.length > 1
        ? 'choices'
        : 'choice'
      : [...TRUE, ...FALSE].includes(fold(right)) && right.length > 1
        ? 'truth'
        : /^[-+]?[\d.,]+(\s*(±|\+-|\+\/-)\s*[\d.,]+)?$/.test(right)
          ? 'number'
          : right
            ? 'text'
            : 'essay');
  const level = LEVELS[fold(row.level ?? '')];
  const points = row.points ? decimal(row.points) : 1;
  const problems: Record<string, string> = {};
  if (!level) problems.level = 'Use easy, medium or hard.';
  if (!(points > 0)) problems.points = 'Give a number above zero.';
  let content: unknown;
  if (kind === 'choice' || kind === 'choices') {
    if (options.length < 2) problems.a = 'Give at least two answers.';
    if (!letters.length) problems.right = 'Name the right answer by its letter, such as B.';
    else if (kind === 'choice' && letters.length > 1) problems.right = 'Only one answer can be right here.';
    content = { kind, options, right: kind === 'choice' ? letters[0] : letters };
  } else if (kind === 'truth') {
    const is = TRUE.includes(fold(right)) ? true : FALSE.includes(fold(right)) ? false : null;
    if (is === null) problems.right = 'Write true or false.';
    content = { kind, right: is };
  } else if (kind === 'number') {
    const [value, tolerance = '0'] = right.split(/±|\+-|\+\/-/);
    if (Number.isNaN(decimal(value!)) || !(decimal(tolerance) >= 0))
      problems.right = 'Give a number, such as 1.41 or 1.41 ± 0.01.';
    content = { kind, value: decimal(value!), tolerance: decimal(tolerance), unit: '' };
  } else if (kind === 'text') {
    const accept = right
      .split('|')
      .map(text => text.trim())
      .filter(Boolean);
    if (!accept.length) problems.right = 'Give a right answer. Separate several with |.';
    content = { kind, accept, exactCase: false };
  } else if (kind === 'order') {
    if (options.length < 2) problems.a = 'Write the steps into A, B, C and so on, in the right order.';
    content = { kind, items: options.map(({ id, text }) => ({ id, text })) };
  } else content = { kind, key: right, rubric: [] };
  if (Object.keys(problems).length)
    return { problems: { ...(row.question ? {} : { question: 'Please fill this in.' }), ...problems } };
  const parsed = questionBody.safeParse({
    prompt: row.question ?? '',
    content,
    topic: row.topic ?? '',
    level,
    points,
    hint: row.hint ?? '',
    explanation: row.explanation ?? ''
  });
  return parsed.success
    ? { question: parsed.data }
    : { problems: problemsOf(parsed.error, { prompt: 'question', content: options.length ? 'a' : 'right' }) };
}

async function readQuestions(tx: Tx, { rows, courseId }: Input, user: CurrentUser) {
  const old = await tx
    .select({ prompt: questions.prompt })
    .from(questions)
    .where(and(eq(questions.courseId, courseId!), isNull(questions.archivedAt)));
  const seen = new Set(old.map(row => fold(row.prompt)));
  const lines: Line[] = [];
  const fresh: (typeof questions.$inferInsert)[] = [];
  for (const row of rows) {
    const read = questionFrom(row);
    if ('problems' in read) {
      lines.push(wrong(read.problems));
      continue;
    }
    const question = questionBody.parse(read.question);
    if (seen.has(fold(question.prompt))) {
      lines.push(fine('same'));
      continue;
    }
    seen.add(fold(question.prompt));
    fresh.push({ ...question, courseId: courseId!, createdBy: user.id });
    lines.push(fine('add'));
  }
  for (let at = 0; at < fresh.length; at += 500) await tx.insert(questions).values(fresh.slice(at, at + 500));
  return lines;
}

const NOUN = { people: 'people', courses: 'courses', members: 'course members', questions: 'questions' } as const;
class TakeBack extends Error {
  constructor(readonly rows: Line[]) {
    super();
  }
}

const mayRead = (user: CurrentUser) => (user.role === 'admin' ? undefined : eq(imports.userId, user.id));
async function importFor(user: CurrentUser, id: number) {
  const [row] = await db
    .select()
    .from(imports)
    .where(and(eq(imports.id, id), mayRead(user)));
  if (!row) throw notFound('This table');
  return row;
}
const listImports = (user: CurrentUser) =>
  db
    .select({
      id: imports.id,
      kind: imports.kind,
      courseId: imports.courseId,
      course: courses.title,
      fileName: imports.fileName,
      added: imports.added,
      changed: imports.changed,
      same: imports.same,
      left: sql<number>`jsonb_array_length(${imports.left})`.mapWith(Number),
      done: imports.done,
      createdAt: imports.createdAt,
      by: users.name
    })
    .from(imports)
    .leftJoin(users, eq(users.id, imports.userId))
    .leftJoin(courses, eq(courses.id, imports.courseId))
    .where(mayRead(user))
    .orderBy(desc(imports.id))
    .limit(50);
export type ImportList = Awaited<ReturnType<typeof listImports>>;
export type ImportDetail = Awaited<ReturnType<typeof importFor>>;

/** Everything or nothing: a table with one wrong row changes nothing, unless the wrong rows may be left out. */
async function runImport(user: CurrentUser, input: Input): Promise<ImportResult> {
  if (input.courseId !== null) await courseFor(user, input.courseId, 'teach');
  else if (input.kind === 'questions') throw badRequest('Choose a course.', { courseId: 'Choose a course.' });
  if (user.role !== 'admin' && (input.courseId === null || input.kind === 'people' || input.kind === 'courses'))
    throw forbidden();
  if (input.from !== null) await importFor(user, input.from);
  try {
    return await db.transaction(async tx => {
      // Two imports at once would not see each other's rows.
      await tx.execute(sql`select pg_advisory_xact_lock(7421)`);
      const rows = await { people: readPeople, courses: readCourses, members: readMembers, questions: readQuestions }[
        input.kind
      ](tx, input, user);
      const wrongRows = rows.flatMap((row, index) =>
        row.does === 'wrong' ? [{ row: index + 1, cells: input.rows[index]!, problems: row.problems }] : []
      );
      if (input.check || (wrongRows.length && !input.skipWrong) || wrongRows.length === rows.length)
        throw new TakeBack(rows);
      const tally = (does: Line['does']) => rows.filter(row => row.does === does).length;
      const numbers = { added: tally('add'), changed: tally('change'), same: tally('same') };
      await tx
        .insert(imports)
        .values({
          userId: user.id,
          courseId: input.courseId,
          kind: input.kind,
          fileName: input.fileName,
          ...numbers,
          left: wrongRows,
          done: !wrongRows.length
        });
      if (input.from !== null) await tx.update(imports).set({ left: [], done: true }).where(eq(imports.id, input.from));
      await record(tx, user.id, `read in ${NOUN[input.kind]}`, 'import', input.courseId, undefined, {
        file: input.fileName || 'pasted',
        ...numbers,
        left: wrongRows.length
      });
      return { rows, written: true };
    });
  } catch (error) {
    if (error instanceof TakeBack) return { rows: error.rows, written: false };
    throw error;
  }
}

export const importRoutes = Router()
  .get(
    '/imports',
    route({ access: ['teacher', 'admin'] }, ({ user }) => listImports(user))
  )
  .get(
    '/imports/:id',
    route({ access: ['teacher', 'admin'], params: idParam }, ({ params, user }) => importFor(user, params.id))
  )
  /** The rows that were left out are not needed any more. */
  .post(
    '/imports/:id/done',
    route({ access: ['teacher', 'admin'], params: idParam }, async ({ params, user }) => {
      await importFor(user, params.id);
      await db.update(imports).set({ left: [], done: true }).where(eq(imports.id, params.id));
    })
  )
  .post(
    '/import',
    route({ rate: [60, 30], access: ['teacher', 'admin'], body }, ({ body: input, user }) => runImport(user, input))
  );
