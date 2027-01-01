import { course, signedIn } from '../../test/harness';
import { expect, test } from 'bun:test';

test('a search shows only what the person may open', async () => {
  const [admin, teacher, student, stranger] = await Promise.all([
    signedIn('admin'),
    signedIn('teacher'),
    signedIn('student', { name: 'Zebra Person' }),
    signedIn('teacher')
  ]);
  const { id } = await course({ teacher: teacher.user, students: [student.user] }, { title: 'Zebra studies' });
  const choice = (prompt: string) => ({ prompt, content: { kind: 'truth', right: true } });
  const quiz = (await teacher.post(`/courses/${id}/work`, { kind: 'quiz', title: 'Zebra quiz' })).body;
  const made = await teacher.post(`/courses/${id}/questions/many`, {
    questions: [choice('Is a zebra striped?'), choice('is a ZEBRA striped?'), choice('Zebra two')],
    workId: quiz.id
  });
  expect([made.status, made.body.added]).toEqual([201, 2]);
  expect((await teacher.get(`/work/${quiz.id}`)).body).toMatchObject({ points: 2, questions: [{}, {}] });
  await teacher.post('/threads', { kind: 'news', courseId: id, title: 'Hello', body: 'The zebra is back' });
  const counts = async (who: typeof admin) => {
    const found = (await who.get('/search?q=zebra')).body as Record<string, unknown[]>;
    return Object.fromEntries(Object.entries(found).map(([key, list]) => [key, list.length]));
  };
  expect(await counts(teacher)).toEqual({ courses: 1, weeks: 0, work: 1, questions: 2, people: 0, messages: 1 });
  // The quiz is a draft, and questions are never for students.
  expect(await counts(student)).toEqual({ courses: 1, weeks: 0, work: 0, questions: 0, people: 0, messages: 1 });
  expect(await counts(stranger)).toEqual({ courses: 0, weeks: 0, work: 0, questions: 0, people: 0, messages: 0 });
  expect((await counts(admin)).people).toBe(1);
});
