import { expect, test } from 'bun:test';
import { course, person, signedIn } from '../../test/harness';
import { eq } from 'drizzle-orm';
import { db } from '../../db';
import { departments, faculties, questions, users } from '../../db/schema';
import { questionFrom } from './import';

let counter = 0;
const department = async () => {
  counter += 1;
  const [faculty] = await db
    .insert(faculties)
    .values({ name: `Faculty ${counter} ${Date.now()}` })
    .returning();
  const [row] = await db
    .insert(departments)
    .values({ facultyId: faculty!.id, name: `Department ${counter} ${Date.now()}` })
    .returning();
  return row!;
};
const does = (answer: { body: { rows: { does: string }[] } }) => answer.body.rows.map(row => row.does);

test('people are checked first, and one wrong row keeps everything out', async () => {
  const admin = await signedIn('admin');
  const { name } = await department();
  const rows = [
    { number: 'imp1', name: 'Ada Ak', email: 'ada@imp.example', department: name, class: '2a' },
    { number: 'imp2', first: 'Bora', last: 'Can', email: 'not an email' },
    { number: 'imp1', name: 'Twice' }
  ];
  const first = await admin.post('/import', { kind: 'people', rows, check: false });
  expect([does(first), first.body.written]).toEqual([['add', 'wrong', 'wrong'], false]);
  expect(Object.keys(first.body.rows[1].problems)).toEqual(['email']);
  expect(await db.select().from(users).where(eq(users.number, 'imp1'))).toHaveLength(0);

  const good = [rows[0]!, { number: 'imp2', first: 'Bora', last: 'Can' }];
  expect((await admin.post('/import', { kind: 'people', rows: good, check: true })).body.written).toBe(false);
  expect((await admin.post('/import', { kind: 'people', rows: good, check: false })).body.written).toBe(true);
  const [ada] = await db.select().from(users).where(eq(users.number, 'imp1'));
  expect([ada!.role, ada!.departmentId, ada!.classId === null]).toEqual(['student', null, false]);

  const again = await admin.post('/import', {
    kind: 'people',
    check: false,
    rows: [
      { number: 'IMP1', email: 'ada2@imp.example' },
      { number: 'imp2' },
      { number: 'imp1b', name: 'X Y', email: 'ada2@imp.example' }
    ]
  });
  expect(does(again)).toEqual(['change', 'same', 'wrong']);
});

test('courses come with their teachers, and members find them by code', async () => {
  const [admin, teacher, student] = await Promise.all([signedIn('admin'), person('teacher'), person('student')]);
  const { termId } = await course();
  const rows = [
    { code: 'imp 101', title: 'Read in', teachers: teacher.number, credits: '4', capacity: '1' },
    { code: 'imp 102', title: 'No teacher', teachers: 'nobody.here' }
  ];
  expect(does(await admin.post('/import', { kind: 'courses', termId, rows, check: true }))).toEqual(['add', 'wrong']);
  await admin.post('/import', { kind: 'courses', termId, rows: [rows[0]!], check: false });
  const other = await person('student');
  const members = (people: string[]) =>
    admin.post('/import', {
      kind: 'members',
      termId,
      rows: people.map(one => ({ person: one, course: 'IMP 101' })),
      check: false
    });
  expect(does(await members([student.number, other.number]))).toEqual(['wrong', 'wrong']);
  expect(does(await members([student.number, teacher.number]))).toEqual(['add', 'same']);
});

test('a teacher reads in members and questions for their own course, and nothing else', async () => {
  const [teacher, stranger, student] = await Promise.all([signedIn('teacher'), signedIn('teacher'), person('student')]);
  const { id } = await course({ teacher: teacher.user });
  const members = { kind: 'members', courseId: id, rows: [{ person: student.number }], check: false };
  expect((await stranger.post('/import', members)).status).toBe(404);
  expect((await teacher.post('/import', members)).body.written).toBe(true);
  expect(
    (await teacher.post('/import', { kind: 'people', rows: [{ number: 'zz9', name: 'Z Z' }], check: true })).status
  ).toBe(403);
  const rows = [
    { question: 'Is 2 prime?', right: 'true' },
    { question: 'is 2 prime?', right: 'true' },
    { question: '$1+1$', a: '1', b: '2', right: 'B', points: '2,5' }
  ];
  expect(does(await teacher.post('/import', { kind: 'questions', courseId: id, rows, check: false }))).toEqual([
    'add',
    'same',
    'add'
  ]);
  const made = await db.select().from(questions).where(eq(questions.courseId, id));
  expect(made.map(question => [question.content.kind, question.points]).sort()).toEqual([
    ['choice', 2.5],
    ['truth', 1]
  ]);
});

test('the kind of a question follows from its cells', () => {
  const kind = (row: Record<string, string>) => {
    const read = questionFrom({ question: 'Q', ...row });
    return 'question' in read ? read.question.content : read.problems;
  };
  expect(kind({ a: 'x', b: 'y', c: 'z', right: 'A, C' })).toMatchObject({ kind: 'choices', right: ['a', 'c'] });
  expect(kind({ a: 'red', b: 'blue', right: 'Blue' })).toMatchObject({ kind: 'choice', right: 'b' });
  expect(kind({ right: '1,41 ± 0,01' })).toMatchObject({ kind: 'number', value: 1.41, tolerance: 0.01 });
  expect(kind({ right: 'Newton | Raphson' })).toMatchObject({ kind: 'text', accept: ['Newton', 'Raphson'] });
  expect(kind({ right: '' })).toMatchObject({ kind: 'essay' });
  expect(kind({ kind: 'sıralama', a: 'one', b: 'two' })).toMatchObject({ kind: 'order' });
  expect(kind({ a: 'x', b: 'y', right: 'Q' })).toHaveProperty('right');
  expect(kind({ kind: 'table' })).toHaveProperty('kind');
});
