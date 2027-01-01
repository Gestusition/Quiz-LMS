import { course, signedIn } from './test/harness';
import { expect, test } from 'bun:test';

test('the description of the API names every address with who may call it and what it takes', async () => {
  const [teacher, student] = await Promise.all([signedIn('teacher'), signedIn('student')]);
  expect((await student.get('/openapi.json')).status).toBe(403);
  const api = (await teacher.get('/openapi.json')).body;
  const all = Object.values(api.paths as Record<string, Record<string, { tags: string[]; 'x-access': unknown }>>).flatMap(path => Object.values(path));
  expect(all.length).toBeGreaterThan(130);
  expect(all.filter(item => item.tags[0] === 'Other')).toHaveLength(3);
  expect(api.paths['/people/{id}'].patch['x-access']).toBe('admin');
  expect(api.paths['/courses/{id}/questions'].post.requestBody.content['application/json'].schema.required).toEqual(expect.arrayContaining(['prompt', 'content']));
  expect(api.paths['/courses'].get.parameters.map((item: { name: string }) => item.name)).toEqual(['q', 'termId']);
});

test('a course is deleted only while nobody has worked in it, and topics can be renamed', async () => {
  const [teacher, student] = await Promise.all([signedIn('teacher'), signedIn('student')]);
  const { id } = await course({ teacher: teacher.user, students: [student.user] });
  const truth = (prompt: string, topic: string) => ({ prompt, topic, content: { kind: 'truth', right: true } });
  const quiz = (await teacher.post(`/courses/${id}/work`, { kind: 'quiz', title: 'Quiz' })).body;
  await teacher.post(`/courses/${id}/questions/many`, { questions: [truth('One', 'Root'), truth('Two', 'Roots')], workId: quiz.id });
  expect((await teacher.patch(`/courses/${id}/topics`, { from: 'Root', to: 'Roots' })).body.topics).toEqual([{ topic: 'Roots', count: 2 }]);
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
