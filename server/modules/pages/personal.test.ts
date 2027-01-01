import { course, signedIn } from '../../test/harness';
import { expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { strFromU8, unzipSync } from 'fflate';
import { readdir } from 'node:fs/promises';
import { config } from '../../config';
import { db, pool } from '../../db';
import { users } from '../../db/schema';

let round = 0;
/** A student who has left a trace in every part of the school. */
async function busy() {
  round += 1;
  const [first, last] = [`Zeynep${round}x`, `Yıldırım${round}x`];
  const name = `${first} "Zey" ${last}`;
  const [teacher, student, admin] = [
    await signedIn('teacher'),
    await signedIn('student', { name, email: `zey${Math.random()}@x.example`, extraMinutes: 20 }),
    await signedIn('admin')
  ];
  const { id: courseId } = await course({ teacher: teacher.user, students: [student.user] });
  const make = async (kind: string, more: object = {}) =>
    (await teacher.post(`/courses/${courseId}/work`, { kind, title: `The ${kind}`, ...more })).body.id as number;
  const [quiz, sheet] = [await make('quiz'), await make('worksheet')];
  const { id: question } = (
    await teacher.post(`/courses/${courseId}/questions`, {
      prompt: 'Why?',
      points: 4,
      content: { kind: 'text', accept: ['because'] }
    })
  ).body;
  await teacher.put(`/work/${quiz}/questions`, { questions: [{ id: question, points: 4 }] });
  for (const id of [quiz, sheet]) await teacher.post(`/work/${id}/publish`);
  await teacher.patch(`/work/${quiz}`, { quiz: { results: 'by_hand' } });
  const { id: attempt } = (await student.post(`/work/${quiz}/attempts`)).body;
  await student.put(`/attempts/${attempt}/items/1`, { answer: 'because' });
  const form = new FormData();
  form.append('files', new File(['my secret homework'], `home work ${round}x.txt`));
  await student.post(`/work/${sheet}/submission/files`, form);
  await student.put(`/work/${sheet}/submission`, { text: `My own words ${round}x` });
  const { body: handed } = await student.post(`/work/${sheet}/submission/hand-in`);
  await teacher.put(`/submissions/${handed.id}/points`, { given: 7, comment: `Well done ${round}x` });
  await student.post('/threads', { kind: 'question', courseId, title: `I am ${first}`, body: `${first} asks` });
  await teacher.put(`/courses/${courseId}/grades/${student.user.id}`, {
    workId: null,
    points: 88,
    note: `For ${first}`
  });
  await admin.post(`/people/${student.user.id}/blocks`, { kind: 'review', reason: `${first} copied` });
  return {
    teacher,
    student,
    admin,
    courseId,
    quiz,
    question,
    attempt,
    name,
    words: [first, last, `home work ${round}x`, `My own words ${round}x`, `Well done ${round}x`]
  };
}
const unpack = (body: string) => {
  const files = unzipSync(Buffer.from(body, 'latin1'));
  return { files: Object.keys(files), data: JSON.parse(strFromU8(files['data.json']!)) };
};
const download = async (who: { cookie: string }, base: string) => {
  const response = await fetch(base, { headers: { Cookie: who.cookie } });
  return { status: response.status, body: Buffer.from(await response.arrayBuffer()).toString('latin1') };
};

/** Every place in the database where one of these words still stands. */
async function tracesOf(words: string[]) {
  const found: string[] = [];
  const { rows: tables } = await pool.query<{ name: string }>(
    `select table_name as name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`
  );
  for (const { name } of tables)
    for (const word of words) {
      const {
        rows: [row]
      } = await pool.query<{ count: number }>(`select count(*)::int count from "${name}" t where t::text ilike $1`, [
        `%${word}%`
      ]);
      if (row!.count) found.push(`${name}: ${word}`);
    }
  return found;
}

test('people can download what is known about them, and nothing that is not out yet', async () => {
  const { student, admin, attempt, teacher, quiz, name, words } = await busy();
  await student.post(`/attempts/${attempt}/hand-in`);
  const base = student.base;
  const mine = unpack((await download(student, `${base}/api/me/export`)).body);
  expect(mine.files).toEqual(['data.json', `worksheets/1 ${words[2]}.txt`]);
  expect(mine.data).toMatchObject({
    person: { name, extraMinutes: 20 },
    worksheets: [{ text: words[3], points: 7 }],
    quizzes: [{ points: null, resultsAreOut: false, answers: [{ answer: 'because' }] }],
    blocks: []
  });
  expect(JSON.stringify(mine.data)).not.toContain('copied');
  await teacher.post(`/attempts/${attempt}/approve`);
  await teacher.post(`/work/${quiz}/release`, { released: true });
  expect(unpack((await download(student, `${base}/api/me/export`)).body).data.quizzes[0]).toMatchObject({
    points: 4,
    resultsAreOut: true
  });
  expect((await student.get(`/people/${student.user.id}/export`)).status).toBe(403);
  expect(
    unpack((await download(admin, `${base}/api/people/${student.user.id}/export`)).body).data.blocks
  ).toMatchObject([{ reason: `${words[0]} copied` }]);
});

test('an erased person leaves points without a name, or nothing at all', async () => {
  for (const keep of ['points', 'nothing'] as const) {
    const { student, admin, teacher, attempt, courseId, question, words } = await busy();
    const { id, number, email } = student.user;
    const ask = (body: object, by = admin) => by.post(`/people/${id}/erase`, { number, keep, ...body });
    expect((await ask({})).status).toBe(409);
    await student.post(`/attempts/${attempt}/hand-in`);
    expect((await ask({}, teacher)).status).toBe(403);
    expect((await ask({ number: 'x' })).status).toBe(400);
    const before = (await readdir(config.uploadDir)).length;
    expect((await ask({})).status).toBe(200);
    expect((await readdir(config.uploadDir)).length).toBe(before - 1);
    expect(await tracesOf([...words, email!])).toEqual([]);
    expect((await student.get('/courses')).status).toBe(401);
    const { students } = (await teacher.get(`/courses/${courseId}/gradebook`)).body;
    if (keep === 'points') {
      expect(students).toMatchObject([
        { name: `Deleted person ${id}`, percent: 88, cells: [{ given: 4 }, { given: 7 }] }
      ]);
      await teacher.post(`/questions/${question}/regrade`);
      expect((await teacher.get(`/courses/${courseId}/gradebook`)).body.students[0].cells[0].given).toBe(4);
    } else {
      expect(students).toEqual([]);
      expect(await db.select().from(users).where(eq(users.id, id))).toEqual([]);
    }
  }
});

test('a teacher can be erased, and the course goes on', async () => {
  const [teacher, admin] = [await signedIn('teacher', { name: 'Orhan Veli Kanık' }), await signedIn('admin')];
  const student = await signedIn('student');
  const { id } = await course({ teacher: teacher.user, students: [student.user] });
  await teacher.post('/threads', { kind: 'news', courseId: id, title: 'Welcome', body: 'We start on Monday' });
  expect(
    (await admin.post(`/people/${teacher.user.id}/erase`, { number: teacher.user.number, keep: 'nothing' })).status
  ).toBe(200);
  expect(await tracesOf(['Orhan Veli'])).toEqual([]);
  expect((await admin.get(`/courses/${id}`)).status).toBe(200);
  expect(JSON.stringify((await student.get('/inbox')).body)).toContain('Welcome');
  expect(
    (await admin.post(`/people/${admin.user.id}/erase`, { number: admin.user.number, keep: 'nothing' })).status
  ).toBe(400);
});
