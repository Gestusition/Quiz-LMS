import { course, signedIn, Browser } from '../../test/harness';
import { expect, test } from 'bun:test';

const people = [
  { number: 'n900', name: 'Good One' },
  { number: 'n901', name: '' },
  { number: 'n902', name: 'Good Two', role: 'pilot' }
];
const table = (more: object = {}) => ({ kind: 'people', rows: people, check: false, fileName: 'list.csv', ...more });

test('good rows are read in, wrong ones wait, and a corrected table settles them', async () => {
  const [admin, teacher] = [await signedIn('admin'), await signedIn('teacher')];
  expect((await admin.post('/import', table())).body.written).toBe(false);
  expect((await admin.post('/import', table({ check: true, skipWrong: true }))).body.written).toBe(false);
  expect((await admin.get('/imports')).body).toEqual([]);
  expect((await admin.post('/import', table({ skipWrong: true }))).body.written).toBe(true);
  const [first] = (await admin.get('/imports')).body;
  expect(first).toMatchObject({ fileName: 'list.csv', kind: 'people', added: 1, left: 2, done: false });
  expect((await admin.get(`/imports/${first.id}`)).body.left).toMatchObject([
    { row: 2, cells: { number: 'n901' }, problems: { name: expect.any(String) } },
    { row: 3, problems: { role: 'Use student, teacher or admin.' } }
  ]);
  expect((await teacher.get('/imports')).body).toEqual([]);
  expect((await teacher.get(`/imports/${first.id}`)).status).toBe(404);
  // Only wrong rows: there is nothing to read in.
  expect(
    (await admin.post('/import', table({ rows: [people[1]], skipWrong: true, from: first.id }))).body.written
  ).toBe(false);
  expect(
    (
      await admin.post(
        '/import',
        table({ rows: [{ number: 'n901', name: 'Now Fine' }, people[2]], skipWrong: true, from: first.id })
      )
    ).body.written
  ).toBe(true);
  const [second, old] = (await admin.get('/imports')).body;
  expect([second, old]).toMatchObject([
    { added: 1, left: 1, done: false },
    { left: 0, done: true }
  ]);
  expect((await admin.post(`/imports/${second.id}/done`)).status).toBeLessThan(300);
  expect((await admin.get(`/imports/${second.id}`)).body).toMatchObject({ left: [], done: true });
});

test('the log knows failed sign-ins and the work of students, beside the changes', async () => {
  const [admin, teacher, student] = [await signedIn('admin'), await signedIn('teacher'), await signedIn('student')];
  const stranger = new Browser();
  for (let count = 0; count < 3; count += 1)
    expect((await stranger.post('/auth/sign-in', { login: student.user.number, password: 'not it' })).status).toBe(401);
  await stranger.post('/auth/sign-in', { login: 'my secret typed into the wrong field', password: 'x' });
  const { items } = (await admin.get('/activity?target=sign-in')).body;
  expect(items).toHaveLength(2);
  expect(items[1]).toMatchObject({
    action: `A wrong password for ${student.user.name}`,
    targetId: student.user.id,
    after: { tries: 3 }
  });
  expect(JSON.stringify(items)).not.toContain('secret');

  const { id } = await course({ teacher: teacher.user, students: [student.user] });
  const quiz = (await teacher.post(`/courses/${id}/work`, { kind: 'quiz', title: 'Roots' })).body.id;
  const question = (
    await teacher.post(`/courses/${id}/questions`, {
      prompt: 'Why?',
      points: 4,
      content: { kind: 'text', accept: ['so'] }
    })
  ).body.id;
  await teacher.put(`/work/${quiz}/questions`, { questions: [{ id: question, points: 4 }] });
  await teacher.post(`/work/${quiz}/publish`);
  const attempt = (await student.post(`/work/${quiz}/attempts`)).body.id;
  await student.post(`/attempts/${attempt}/hand-in`);
  const actions = async (query: string) =>
    (await admin.get(`/activity?${query}`)).body.items.map((row: any) => row.action);
  expect(await actions('target=student')).toEqual(['handed in Roots', 'started Roots']);
  const changes = await actions('');
  expect(changes).toContain('made a quiz: Roots');
  expect(changes.join()).not.toContain('handed in');
  expect((await teacher.get('/activity?target=sign-in')).status).toBe(403);
});

test('the log says names in the place of numbers, and never the key for Safe Exam Browser', async () => {
  const [admin, teacher, student] = [await signedIn('admin'), await signedIn('teacher'), await signedIn('student')];
  const { id } = await course({ teacher: teacher.user, students: [student.user] });
  const week = (
    await teacher.post(`/courses/${id}/weeks`, { title: 'Splines', startsOn: '2027-01-04', endsOn: '2027-01-08' })
  ).body.id;
  const quiz = (await teacher.post(`/courses/${id}/work`, { kind: 'quiz', title: 'Roots' })).body.id;
  const latest = async (target: string, targetId: number) =>
    (await admin.get(`/activity?target=${target}&targetId=${targetId}`)).body.items[0];

  const keys = ['a'.repeat(64), 'b'.repeat(64)];
  expect((await teacher.patch(`/work/${quiz}`, { weekId: week, quiz: { sebKey: keys[0] } })).status).toBe(200);
  expect(await latest('work', quiz)).toMatchObject({
    about: 'Roots',
    before: { week: null, sebKey: null },
    after: { week: 'Splines', sebKey: 'set' }
  });
  await teacher.patch(`/work/${quiz}`, { quiz: { sebKey: keys[1] } });
  const again = await latest('work', quiz);
  expect(again).toMatchObject({ before: { sebKey: 'set' }, after: { sebKey: 'another one' } });
  expect(JSON.stringify(again)).not.toMatch(/aaaa|bbbb/);

  await teacher.delete(`/weeks/${week}`);
  const { items } = (await admin.get(`/activity?target=work&targetId=${quiz}`)).body;
  expect(items[1].after.week).toBe('one that is gone');

  await teacher.delete(`/courses/${id}/people/${student.user.id}`);
  expect((await latest('course', id)).about).toStartWith(`${student.user.name}, `);
});
