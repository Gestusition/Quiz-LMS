import { course, signedIn } from '../../test/harness';
import { expect, test } from 'bun:test';

test('a quiz starts with the settings of a template, and a template can be made from a quiz', async () => {
  const [teacher, second, stranger] = [await signedIn('teacher'), await signedIn('teacher'), await signedIn('teacher')];
  const { id } = await course({ teacher: teacher.user });
  await teacher.post(`/courses/${id}/people`, { userIds: [second.user.id], role: 'teacher' });
  const templates = async (who = teacher) =>
    (await who.get(`/courses/${id}/quiz-templates`)).body as {
      id: number;
      name: string;
      settings: Record<string, unknown>;
    }[];

  const final = (await templates()).find(row => row.name === 'Final exam')!;
  const quiz = (await teacher.post(`/courses/${id}/work`, { kind: 'quiz', title: 'Final', templateId: final.id })).body;
  expect(quiz.quiz).toMatchObject({ minutes: 120, results: 'by_hand', showKey: false });
  expect((await teacher.post(`/courses/${id}/work`, { kind: 'quiz', title: 'X', templateId: 999 })).status).toBe(404);

  const own = { name: 'Mine', settings: { ...final.settings, minutes: 50 } };
  const { id: mine } = (await teacher.post(`/courses/${id}/quiz-templates`, own)).body;
  const { id: shared } = (
    await teacher.post(`/courses/${id}/quiz-templates`, { ...own, name: 'Ours', forCourse: true })
  ).body;
  expect((await templates()).slice(0, 2).map(row => row.name)).toEqual(['Mine', 'Ours']);
  expect((await templates(second))[0]!.name).toBe('Ours');
  expect((await second.put(`/quiz-templates/${mine}`, own)).status).toBe(404);
  expect((await second.put(`/quiz-templates/${shared}`, { ...own, name: 'Ours too' })).status).toBe(204);
  expect((await stranger.delete(`/quiz-templates/${shared}`)).status).toBe(404);
  expect((await teacher.delete(`/quiz-templates/${mine}`)).status).toBe(204);
  expect((await teacher.post(`/courses/${id}/quiz-templates`, { name: 'Bad', settings: { minutes: 0 } })).status).toBe(
    400
  );
});
