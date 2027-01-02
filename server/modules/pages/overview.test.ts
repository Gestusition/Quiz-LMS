import { expect, test } from 'bun:test';
import { course, person, signedIn, term } from '../../test/harness';
import { db } from '../../db';
import {
  blocks,
  courseMembers,
  imports,
  presence,
  sessionsHeld,
  submissions,
  terms,
  work,
  worksheets
} from '../../db/schema';

interface Row {
  key: string;
  level: string;
}
test('the overview names what is wrong right now, and forgets it when it is repaired', async () => {
  const [admin, teacher] = await Promise.all([signedIn('admin'), signedIn('teacher')]);
  const keys = async () => (await admin.get('/overview')).body.findings.map((row: Row) => row.key) as string[];
  expect(await keys()).toContain('term:none');
  const { id: termId } = await term({ current: true, endsOn: '2099-01-01' });
  const { id } = await course({ students: [await person('student')] }, { termId });
  await db.insert(work).values({ courseId: id, kind: 'quiz', title: 'Nothing in it', publishedAt: new Date() });
  const before = (await admin.get('/overview')).body;
  expect(before.findings.slice(0, 2).every((row: Row) => row.level === 'wrong')).toBe(true);
  expect(await keys()).toEqual(expect.arrayContaining([`course:teacher:${id}`, 'admins:one']));
  expect((await keys()).some(key => key.startsWith('quiz:empty:'))).toBe(true);

  await db.insert(courseMembers).values({ courseId: id, userId: teacher.user.id, role: 'teacher' });
  expect(await keys()).not.toContain(`course:teacher:${id}`);
  await admin.post('/overview/ignore', { key: 'admins:one', ignore: true });
  const after = (await admin.get('/overview')).body;
  expect(after.ignored.map((row: Row) => row.key)).toEqual(['admins:one']);
  expect((await teacher.get('/overview')).status).toBe(403);
});

const iso = (days: number) => new Date(Date.now() + days * 86_400_000);
const dayOf = (days: number) => iso(days).toISOString().slice(0, 10);

test('the days of the school count what was handed in, what waits, who was there and what comes', async () => {
  const [admin, teacher] = await Promise.all([signedIn('admin'), signedIn('teacher')]);
  const students = await Promise.all(Array.from({ length: 4 }, () => person('student')));
  // Only one term runs at a time.
  await db.update(terms).set({ current: false });
  const { id: termId } = await term({ current: true, startsOn: dayOf(-60), endsOn: dayOf(40) });
  const { id } = await course({ teacher: teacher.user, students }, { termId });
  const [old, soon] = await db
    .insert(work)
    .values([
      { courseId: id, kind: 'worksheet', title: 'Loops', points: 10, publishedAt: iso(-20), closesAt: iso(-9) },
      { courseId: id, kind: 'worksheet', title: 'Lists', points: 10, publishedAt: iso(-2), closesAt: iso(5) }
    ])
    .returning();
  await db.insert(worksheets).values([{ workId: old!.id }, { workId: soon!.id }]);
  await db.insert(submissions).values([
    { workId: old!.id, userId: students[0]!.id, submittedAt: iso(-10), given: 8, gradedAt: iso(-9) },
    { workId: old!.id, userId: students[1]!.id, submittedAt: iso(-10) },
    { workId: soon!.id, userId: students[2]!.id, submittedAt: iso(0) }
  ]);
  const [held] = await db
    .insert(sessionsHeld)
    .values({ courseId: id, heldOn: dayOf(-3) })
    .returning();
  await db.insert(presence).values([
    { sessionId: held!.id, userId: students[0]!.id, status: 'present' },
    { sessionId: held!.id, userId: students[1]!.id, status: 'late' },
    { sessionId: held!.id, userId: students[2]!.id, status: 'absent' },
    { sessionId: held!.id, userId: students[3]!.id, status: 'excused' }
  ]);

  const { school } = (await admin.get('/overview')).body;
  const on = (days: number) =>
    school.days.find((row: { day: string }) => row.day === dayOf(days)) ?? { day: 'missing' };
  expect(school.from).toBe(dayOf(-60));
  expect(on(-10)).toMatchObject({ handed: 2, waiting: 1, most: [{ title: 'Loops', count: 2 }] });
  expect(on(0)).toMatchObject({ handed: 1, waiting: 1 });
  expect(on(-3)).toMatchObject({ there: 2, away: 1 });
  // One of the four has handed in already, so three are still to come.
  expect(on(5)).toMatchObject({ soon: 3, handed: 0, most: [{ title: 'Lists', count: 3 }] });
  expect(school).toMatchObject({ waiting: 2, waitingLong: 1 });
  expect(school.courses[0]).toMatchObject({ id, students: 4, there: 2, away: 1, waiting: 2 });
});

test('a block and rows that were left out need the admin', async () => {
  const [admin, student] = await Promise.all([signedIn('admin'), person('student')]);
  const titles = async () =>
    (await admin.get('/overview')).body.findings.map((row: { title: string }) => row.title) as string[];
  const before = (await titles()).length;
  await db.insert(blocks).values({ userId: student.id, kind: 'account', reason: 'Asked for it' });
  await db.insert(imports).values({
    kind: 'people',
    fileName: 'students.csv',
    added: 3,
    changed: 0,
    same: 0,
    left: [{ row: 4, cells: { name: 'Nobody' }, problems: { number: 'Missing' } }]
  });
  const after = await titles();
  expect(after).toHaveLength(before + 2);
  expect(after).toEqual(
    expect.arrayContaining(['1 row of students.csv was left out', expect.stringMatching(/^1 person cannot get in/)])
  );
  expect((await admin.get('/overview')).body.imports[0]).toMatchObject({ fileName: 'students.csv', added: 3, left: 1 });
});
