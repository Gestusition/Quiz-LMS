import { course, signedIn, Browser } from '../../test/harness';
import { expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db } from '../../db';
import { pictures } from '../../db/schema';
import { sweepPictures } from './pictures';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const form = (data: Uint8Array<ArrayBuffer> | string, name = 'a.png') => { const body = new FormData(); body.append('picture', new Blob([data]), name); return body; };
const png = () => form(new Uint8Array(PNG));

test('a picture is kept under a key that only a signed-in person can use', async () => {
  const student = await signedIn('student');
  const made = await student.post('/pictures', png());
  expect([made.status, made.body.key.length]).toEqual([201, 22]);
  const answer = await student.get(`/pictures/${made.body.key}`);
  expect([answer.status, answer.headers.get('content-type')]).toEqual([200, 'image/png']);
  expect((await new Browser().get(`/pictures/${made.body.key}`)).status).toBe(401);
  expect((await student.get('/pictures/aaaaaaaaaaaaaaaaaaaaaa')).status).toBe(404);
});

test('a page with the name of a picture is refused', async () => {
  const student = await signedIn('student');
  expect((await student.post('/pictures', form('<svg onload="alert(1)"/>', 'a.png'))).status).toBe(400);
  expect((await student.post('/pictures', form('<html>', 'a.html'))).status).toBe(400);
});

test('people choose only their own picture, and an admin can take it away', async () => {
  const [admin, student, other] = await Promise.all([signedIn('admin'), signedIn('student'), signedIn('student')]);
  const { key } = (await student.post('/pictures', png())).body;
  expect((await other.patch('/me', { picture: key })).status).toBe(404);
  expect((await student.patch('/me', { picture: key })).status).toBe(204);
  expect((await student.get('/session')).body.user.picture).toBe(key);
  expect((await admin.patch(`/people/${student.user.id}`, { picture: key })).status).toBe(400);
  expect((await admin.patch(`/people/${student.user.id}`, { picture: null })).body.picture).toBe(null);
});

test('pictures that stand nowhere are removed, and the others stay', async () => {
  const teacher = await signedIn('teacher');
  const { id } = await course({ teacher: teacher.user });
  const keys: string[] = [];
  for (let index = 0; index < 4; index += 1) keys.push((await teacher.post('/pictures', png())).body.key);
  const [inText, inOption, inCover, nowhere] = keys;
  await teacher.post('/threads', { kind: 'news', courseId: id, title: 'Look', body: `![A board](/api/pictures/${inText})` });
  await teacher.post(`/courses/${id}/questions`, { prompt: 'Which one?', content: { kind: 'choice', right: 'a', options: [{ id: 'a', text: `![One](/api/pictures/${inOption})` }, { id: 'b', text: 'Two' }] } });
  await teacher.patch(`/courses/${id}`, { cover: inCover });
  expect(await sweepPictures(new Date(0))).toBe(0);
  await sweepPictures(new Date(Date.now() + 1000));
  const left = (await db.select({ key: pictures.key }).from(pictures).where(eq(pictures.uploadedBy, teacher.user.id))).map(row => row.key);
  expect(left.sort()).toEqual([inText!, inOption!, inCover!].sort());
  expect(left).not.toContain(nowhere);
});
