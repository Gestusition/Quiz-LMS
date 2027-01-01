import { course, signedIn } from '../../test/harness';
import { expect, test } from 'bun:test';

const NUMBER = (topic: string, prompt = `Q ${topic}`) => ({
  prompt,
  points: 2,
  topic,
  content: { kind: 'number', value: 1 }
});

async function two() {
  const [owner, guest, student] = [
    await signedIn('teacher', { email: `own${Math.random()}@x.example` }),
    await signedIn('teacher'),
    await signedIn('student')
  ];
  const { id } = await course({ teacher: owner.user, students: [student.user] });
  const { id: other } = await course({ teacher: guest.user });
  const add = async (topic: string) => (await owner.post(`/courses/${id}/questions`, NUMBER(topic))).body.id as number;
  return { owner, guest, student, id, other, roots: await add('Roots'), sums: await add('Sums') };
}

test('a shared topic can be read and copied, and nothing around it', async () => {
  const { owner, guest, id, other, roots, sums } = await two();
  expect((await guest.get(`/questions/${roots}`)).status).toBe(404);
  const given = await owner.post(`/courses/${id}/shares`, { who: guest.user.number.toUpperCase(), topic: 'Roots' });
  expect([given.status, given.body.items.length, given.body.history.length]).toEqual([201, 1, 1]);

  const [share] = (await guest.get('/my/shares')).body;
  expect(share).toMatchObject({ topic: 'Roots', canEdit: false, by: owner.user.name });
  expect((await guest.get(`/my/shares/${share.id}/questions`)).body.map((row: { id: number }) => row.id)).toEqual([
    roots
  ]);
  expect((await guest.get(`/questions/${roots}`)).body).toMatchObject({ reach: 'read', usedIn: [] });
  expect((await guest.get(`/questions/${sums}`)).status).toBe(404);
  expect((await guest.put(`/questions/${roots}`, NUMBER('Roots', 'Mine now'))).status).toBe(403);
  expect((await guest.delete(`/questions/${roots}`)).status).toBe(403);
  for (const path of [`/courses/${id}`, `/courses/${id}/questions`, `/courses/${id}/people`, `/courses/${id}/shares`])
    expect((await guest.get(path)).status).toBe(404);

  expect((await guest.post(`/courses/${other}/questions/copies`, { ids: [roots] })).body).toEqual({ added: 1 });
  expect((await guest.post(`/courses/${other}/questions/copies`, { ids: [roots, sums] })).status).toBe(404);
  expect((await guest.get(`/courses/${other}/questions`)).body.items).toMatchObject([{ prompt: 'Q Roots' }]);
});

test('editing is given on its own, and ends when the share is taken back', async () => {
  const { owner, guest, id, roots } = await two();
  await owner.post(`/courses/${id}/shares`, { who: guest.user.number, topic: 'Roots' });
  const after = (await owner.post(`/courses/${id}/shares`, { who: guest.user.number, topic: 'Roots', canEdit: true }))
    .body;
  expect(after.items).toMatchObject([{ canEdit: true }]);
  // The topic stays, because it is what was shared.
  expect((await guest.put(`/questions/${roots}`, NUMBER('Elsewhere', 'Better'))).body).toMatchObject({
    prompt: 'Better',
    topic: 'Roots'
  });
  expect((await guest.post(`/courses/${id}/questions`, NUMBER('Roots', 'New one'))).status).toBe(201);
  expect((await guest.post(`/courses/${id}/questions`, NUMBER('Sums', 'New one'))).status).toBe(404);
  expect((await guest.post(`/questions/${roots}/regrade`)).status).toBe(403);
  // A new name for the topic takes nothing away.
  await owner.patch(`/courses/${id}/topics`, { from: 'Roots', to: 'Zeros' });
  expect((await guest.get(`/questions/${roots}`)).body).toMatchObject({ topic: 'Zeros', reach: 'edit' });
  expect((await owner.delete(`/shares/${after.items[0].id}`)).status).toBe(204);
  expect((await guest.get(`/questions/${roots}`)).status).toBe(404);
  expect((await owner.get(`/courses/${id}/shares`)).body.history.length).toBe(3);
});

test('a shared quiz shows its questions and settings, and never a student', async () => {
  const { owner, guest, student, id, other, roots } = await two();
  const { id: quiz } = (await owner.post(`/courses/${id}/work`, { kind: 'quiz', title: 'Midterm' })).body;
  await owner.put(`/work/${quiz}/questions`, { questions: [{ id: roots, points: 2 }] });
  await owner.post(`/work/${quiz}/extra-time`, { userIds: [student.user.id], minutes: 10 });
  await owner.post(`/work/${quiz}/publish`);
  await owner.post(`/courses/${id}/shares`, { who: guest.user.number, workId: quiz });
  expect((await guest.get(`/work/${quiz}`)).body).toMatchObject({
    reach: 'read',
    questions: [{ questionId: roots }],
    extraTime: []
  });
  expect((await guest.get(`/questions/${roots}`)).body.reach).toBe('read');
  for (const path of ['live', 'results', `answers?questionId=${roots}`])
    expect((await guest.get(`/work/${quiz}/${path}`)).status).toBe(404);
  expect((await guest.patch(`/work/${quiz}`, { title: 'Mine' })).status).toBe(403);
  const copy = (await guest.post(`/work/${quiz}/copy`, { courseId: other })).body;
  expect(copy).toMatchObject({ courseId: other, reach: 'own', publishedAt: null, questions: [{ prompt: 'Q Roots' }] });
  expect((await guest.post(`/work/${quiz}/copy`, {})).status).toBe(404);

  await owner.post(`/courses/${id}/shares`, { who: guest.user.number, workId: quiz, canEdit: true });
  expect((await guest.patch(`/work/${quiz}`, { title: 'Better', quiz: { minutes: 20 } })).body).toMatchObject({
    title: 'Better',
    quiz: { minutes: 20 }
  });
  for (const path of ['publish', 'hide']) expect((await guest.post(`/work/${quiz}/${path}`)).status).toBe(404);
  expect((await guest.delete(`/work/${quiz}`)).status).toBe(404);
});

test('only teachers of other courses get something, and only what belongs to the course', async () => {
  const { owner, guest, student, id, other, roots } = await two();
  const share = (body: object) => owner.post(`/courses/${id}/shares`, body);
  expect((await share({ who: student.user.number })).status).toBe(400);
  expect((await share({ who: owner.user.number })).status).toBe(400);
  expect((await share({ who: guest.user.number, topic: 'Roots', questionId: roots })).status).toBe(400);
  const { id: foreign } = (await guest.post(`/courses/${other}/questions`, NUMBER('X'))).body;
  expect((await share({ who: guest.user.number, questionId: foreign })).status).toBe(404);
  expect((await guest.post(`/courses/${id}/shares`, { who: guest.user.number })).status).toBe(404);
  expect((await student.get('/my/shares')).status).toBe(403);
});
