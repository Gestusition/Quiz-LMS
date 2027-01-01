import { expect, test } from 'bun:test';
import { Browser, course, person, signedIn } from '../../test/harness';
import { eq } from 'drizzle-orm';
import { db } from '../../db';
import { threadReads } from '../../db/schema';

const setUp = async () => {
  const [teacher, one, two, stranger] = await Promise.all([
    signedIn('teacher'),
    signedIn('student'),
    signedIn('student'),
    signedIn('student')
  ]);
  const { id } = await course({ teacher: teacher.user, students: [one.user, two.user] });
  return { teacher, one, two, stranger, id };
};
const waiting = async (browser: Browser) => (await browser.get('/inbox/unread')).body.count;

test('news reach the course, count as unread once, and only teachers write them', async () => {
  const { teacher, one, two, stranger, id } = await setUp();
  const news = { kind: 'news', courseId: id, title: 'No lecture on Friday', body: 'See you on **Monday**.' };
  expect((await one.post('/threads', news)).status).toBe(403);
  const made = (await teacher.post('/threads', news)).body;
  expect([await waiting(one), await waiting(two), await waiting(stranger), await waiting(teacher)]).toEqual([
    1, 1, 0, 0
  ]);
  expect((await stranger.get(`/threads/${made.id}`)).status).toBe(404);
  await one.post(`/threads/${made.id}/read`);
  expect(await waiting(one)).toBe(0);
  expect((await one.post(`/threads/${made.id}/posts`, { body: 'Why?' })).status).toBe(403);
  await teacher.patch(`/threads/${made.id}`, { open: true });
  expect((await one.post(`/threads/${made.id}/posts`, { body: 'Why?' })).status).toBe(201);
  expect([await waiting(teacher), await waiting(one)]).toEqual([1, 0]);
});

test('a private question is for the teachers and its author alone', async () => {
  const { teacher, one, two, id } = await setUp();
  const made = (
    await one.post('/threads', {
      kind: 'question',
      courseId: id,
      title: 'My grade',
      body: 'Could you look again?',
      private: true
    })
  ).body;
  expect((await two.get(`/threads/${made.id}`)).status).toBe(404);
  expect((await two.get(`/inbox?courseId=${id}`)).body.items).toHaveLength(0);
  expect((await two.post(`/threads/${made.id}/posts`, { body: 'Hello' })).status).toBe(404);
  expect((await teacher.post(`/threads/${made.id}/posts`, { body: 'Yes.' })).status).toBe(201);
  const letter = (
    await teacher.post('/threads', {
      kind: 'question',
      courseId: id,
      title: 'Your project',
      body: 'Come by.',
      personId: two.user.id
    })
  ).body;
  expect((await two.get(`/threads/${letter.id}`)).status).toBe(200);
  expect((await one.get(`/threads/${letter.id}`)).status).toBe(404);
});

test('people change and delete what they wrote, and teachers may delete the rest', async () => {
  const { teacher, one, two, id } = await setUp();
  const made = (
    await one.post('/threads', { kind: 'question', courseId: id, title: 'Secant', body: 'Why two points?' })
  ).body;
  const own = made.posts[0].id;
  expect((await two.patch(`/posts/${own}`, { body: 'x' })).status).toBe(403);
  expect((await two.delete(`/posts/${own}`)).status).toBe(403);
  expect((await one.patch(`/posts/${own}`, { body: 'Why *two* points?' })).body.posts[0].editedAt).toBeTruthy();
  const after = (await teacher.delete(`/posts/${own}`)).body.posts[0];
  expect([after.body, Boolean(after.deletedAt)]).toEqual(['', true]);
  await teacher.patch(`/threads/${made.id}`, { archived: true });
  expect((await one.post(`/threads/${made.id}/posts`, { body: 'Still there?' })).status).toBe(409);
  expect((await one.get('/inbox?show=archived')).body.items).toHaveLength(1);
});

test('a block stops messages, in one course or everywhere', async () => {
  const { one, id } = await setUp();
  const admin = await signedIn('admin');
  const ask = () => one.post('/threads', { kind: 'question', courseId: id, title: 'Hello', body: 'Hello' });
  await admin.post(`/people/${one.user.id}/blocks`, { kind: 'messages', courseId: id, reason: 'Rude words' });
  expect((await ask()).body.error.message).toContain('Rude words');
  const [block] = (await admin.get(`/people/${one.user.id}`)).body.blocks;
  await admin.delete(`/people/${one.user.id}/blocks/${block.id}`);
  expect((await ask()).status).toBe(201);
  await admin.post(`/people/${one.user.id}/blocks`, { kind: 'messages', reason: 'Everywhere' });
  expect((await ask()).status).toBe(403);
});

test('somebody who cannot sign in reaches the admins, and a code answers the request', async () => {
  const [admin, teacher, who] = await Promise.all([signedIn('admin'), signedIn('teacher'), person('student')]);
  const outside = new Browser();
  expect((await outside.post('/auth/help', { login: who.number, note: 'New phone' })).status).toBe(204);
  await outside.post('/auth/help', { login: who.number, note: 'Please hurry' });
  expect((await outside.post('/auth/help', { login: 'nobody-here' })).status).toBe(204);
  const mine = async (show: string) =>
    (await admin.get(`/inbox?show=${show}`)).body.items.filter(
      (item: { personId: number }) => item.personId === who.id
    );
  const [request] = await mine('open');
  expect(request.answers).toBe(1);
  expect((await teacher.get(`/threads/${request.id}`)).status).toBe(404);
  await admin.post(`/people/${who.id}/code`);
  expect(await mine('open')).toHaveLength(0);
  expect(await mine('archived')).toHaveLength(1);
});

test('only an admin writes to the whole school, and everybody can read it', async () => {
  const [admin, teacher, student] = await Promise.all([signedIn('admin'), signedIn('teacher'), signedIn('student')]);
  const news = { kind: 'news', courseId: null, title: 'Holiday', body: 'The school is closed on Monday.' };
  expect((await teacher.post('/threads', news)).status).toBe(403);
  const made = (await admin.post('/threads', news)).body;
  expect((await student.get(`/threads/${made.id}`)).status).toBe(200);
  await student.post('/inbox/read');
  expect(await waiting(student)).toBe(0);
  expect(await db.select().from(threadReads).where(eq(threadReads.threadId, made.id))).toHaveLength(2);
});
