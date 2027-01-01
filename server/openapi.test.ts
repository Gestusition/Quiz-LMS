import { course, signedIn } from './test/harness';
import { API_TEXTS } from './api-texts';
import { expect, test } from 'bun:test';

test('the description of the API names every address with who may call it and what it takes', async () => {
  const [teacher, student] = await Promise.all([signedIn('teacher'), signedIn('student')]);
  expect((await student.get('/openapi.json')).status).toBe(403);
  const api = (await teacher.get('/openapi.json')).body;
  const all = Object.values(
    api.paths as Record<string, Record<string, { tags: string[]; 'x-access': unknown }>>
  ).flatMap(path => Object.values(path));
  expect(all.length).toBeGreaterThan(130);
  expect(all.filter(item => item.tags[0] === 'Other')).toHaveLength(3);
  // Nothing without words, and no words for an address that is gone.
  const names = Object.entries(api.paths as Record<string, object>).flatMap(([path, methods]) =>
    Object.keys(methods).map(method => `${method.toUpperCase()} ${path}`)
  );
  expect(names.sort()).toEqual(Object.keys(API_TEXTS).sort());
  expect(api.paths['/people/{id}'].patch['x-access']).toBe('admin');
  expect(api.paths['/courses/{id}/questions'].post.requestBody.content['application/json'].schema.required).toEqual(
    expect.arrayContaining(['prompt', 'content'])
  );
  expect(api.paths['/courses'].get.parameters.map((item: { name: string }) => item.name)).toEqual(['q', 'termId']);
});

test('a course is deleted only while nobody has worked in it, and topics can be renamed', async () => {
  const [teacher, student] = await Promise.all([signedIn('teacher'), signedIn('student')]);
  const { id } = await course({ teacher: teacher.user, students: [student.user] });
  const truth = (prompt: string, topic: string) => ({ prompt, topic, content: { kind: 'truth', right: true } });
  const quiz = (await teacher.post(`/courses/${id}/work`, { kind: 'quiz', title: 'Quiz' })).body;
  await teacher.post(`/courses/${id}/questions/many`, {
    questions: [truth('One', 'Root'), truth('Two', 'Roots')],
    workId: quiz.id
  });
  expect((await teacher.patch(`/courses/${id}/topics`, { from: 'Root', to: 'Roots' })).body.topics).toEqual([
    { topic: 'Roots', count: 2 }
  ]);
  await teacher.post(`/work/${quiz.id}/publish`);
  const attempt = (await student.post(`/work/${quiz.id}/attempts`)).body;
  expect((await teacher.delete(`/courses/${id}`)).status).toBe(409);
  expect(attempt.id).toBeTruthy();
  const other = await course({ teacher: teacher.user });
  await teacher.post(`/courses/${other.id}/questions`, truth('Three', ''));
  expect((await student.delete(`/courses/${other.id}`)).status).toBe(403);
  expect((await teacher.delete(`/courses/${other.id}`)).status).toBe(204);
  expect((await teacher.get(`/courses/${other.id}`)).status).toBe(404);
});

test('an address that is said to be for teachers of the course refuses its students', async () => {
  const [teacher, student] = await Promise.all([signedIn('teacher'), signedIn('student')]);
  const { id } = await course({ teacher: teacher.user, students: [student.user] });
  const quiz = (await teacher.post(`/courses/${id}/work`, { kind: 'quiz', title: 'Quiz' })).body;
  const question = (
    await teacher.post(`/courses/${id}/questions`, { prompt: 'One', content: { kind: 'truth', right: true } })
  ).body;
  await teacher.post(`/work/${quiz.id}/publish`);
  const ids: Record<string, number> = { courses: id, work: quiz.id, questions: question.id };
  for (const name of Object.keys(API_TEXTS).filter(
    key => key.startsWith('GET ') && API_TEXTS[key]![1] === 'Teachers of the course'
  )) {
    const [, area] = /^GET \/(\w+)\//.exec(name)!;
    if (!ids[area!]) continue;
    const path = `${name.slice(4).replace('{id}', String(ids[area!]))}${name.endsWith('/answers') ? `?questionId=${question.id}` : ''}`;
    expect([name, [403, 404].includes((await student.get(path)).status)]).toEqual([name, true]);
  }
});
