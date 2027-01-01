import { course, signedIn } from '../../test/harness';
import { expect, test } from 'bun:test';

const PICK = { kind: 'pick', options: ['+', '-'], right: '-' };
const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

async function exam(questions: object[], quiz: object = {}) {
  const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
  const { id: courseId } = await course({ teacher: teacher.user, students: [student.user] });
  const { id } = (await teacher.post(`/courses/${courseId}/work`, { kind: 'quiz', title: 'Quiz' })).body;
  const made: { id: number; points: number }[] = [];
  for (const question of questions) { const answer = await teacher.post(`/courses/${courseId}/questions`, question); if (answer.status !== 201) throw new Error(JSON.stringify(answer.body)); made.push(answer.body); }
  await teacher.put(`/work/${id}/questions`, { questions: made.map(({ id: question, points }) => ({ id: question, points })) });
  await teacher.patch(`/work/${id}`, { quiz: { mixQuestions: false, results: 'at_once', ...quiz } });
  await teacher.post(`/work/${id}/publish`);
  const take = async (answers: unknown[]) => {
    const { id: attempt } = (await student.post(`/work/${id}/attempts`)).body;
    for (const [index, answer] of answers.entries()) await student.put(`/attempts/${attempt}/items/${index + 1}`, { answer });
    await student.post(`/attempts/${attempt}/hand-in`);
    return (await student.get(`/attempts/${attempt}`)).body;
  };
  return { teacher, student, courseId, id, made, take };
}

test('a question can have a penalty of its own, or none, whatever the quiz says', async () => {
  const number = (penalty: number | null) => ({ prompt: `N ${penalty}`, points: 4, penalty, content: { kind: 'number', value: 1 } });
  const truth = (penalty: number | null) => ({ prompt: `T ${penalty}`, points: 4, penalty, content: { kind: 'truth', right: true } });
  const { take } = await exam([number(null), number(0.5), truth(null), truth(0), truth(1)], { penalty: 0.25 });
  const { items } = await take(['7', '7', false, false, false]);
  expect(items.map((item: { result: { given: number } }) => item.result.given)).toEqual([0, -2, -1, 0, -4]);
});

test('a question that is graded by hand waits for the teacher, unless nothing was written', async () => {
  const question = { prompt: 'One?', points: 4, byHand: true, content: { kind: 'number', value: 1 } };
  const { teacher, id, made, take } = await exam([question, { ...question, prompt: 'Two?' }]);
  const attempt = await take(['1']);
  expect([attempt.score, attempt.items.map((item: { result: { given: number | null } }) => item.result.given)]).toEqual([null, [null, 0]]);
  expect((await teacher.get('/to-grade')).body).toMatchObject([{ questionId: made[0]!.id, waiting: 1 }]);
  expect((await teacher.get(`/work/${id}/answers?questionId=${made[0]!.id}`)).body.answers).toMatchObject([{ byHand: true, suggested: 4 }]);
  // Without the mark, grading again lets the computer do it.
  await teacher.put(`/questions/${made[0]!.id}`, { ...question, byHand: false });
  await teacher.post(`/questions/${made[0]!.id}/regrade`);
  expect((await teacher.get('/to-grade')).body).toEqual([]);
});

test('a blank can be a choice, and the student sees the choices but not the right one', async () => {
  const table = { prompt: 'Signs', points: 2, content: { kind: 'table', columns: [{ id: 'a', label: 'f(a)' }, { id: 'b', label: 'f(b)' }], rows: 1, given: {}, blanks: { '0:a': PICK, '0:b': { ...PICK, right: '+' } } } };
  const parts = { prompt: 'Sign', points: 1, content: { kind: 'parts', parts: [{ id: 'p', label: 'x', blank: PICK }] } };
  const { teacher, student, courseId, id } = await exam([table, parts]);
  const { id: attempt } = (await student.post(`/work/${id}/attempts`)).body;
  const open = (await student.get(`/attempts/${attempt}`)).body;
  expect(open.items.map((item: { content: object }) => item.content)).toMatchObject([{ picks: { '0:a': ['+', '-'], '0:b': ['+', '-'] } }, { parts: [{ kind: 'pick', options: ['+', '-'] }] }]);
  expect(JSON.stringify(open)).not.toContain('"right"');
  await student.put(`/attempts/${attempt}/items/1`, { answer: { '0:a': '-', '0:b': '-' } });
  await student.put(`/attempts/${attempt}/items/2`, { answer: { p: '-' } });
  await student.post(`/attempts/${attempt}/hand-in`);
  expect((await student.get(`/attempts/${attempt}`)).body.score).toBe(2);
  const wrong = { ...parts, content: { kind: 'parts', parts: [{ id: 'p', label: 'x', blank: { ...PICK, right: 'x' } }] } };
  expect((await teacher.post(`/courses/${courseId}/questions`, wrong)).status).toBe(400);
});

test('somebody can be blocked from one quiz alone', async () => {
  const one = { prompt: 'One?', points: 1, content: { kind: 'number', value: 1 } };
  const { teacher, student, courseId, id, made } = await exam([one]);
  const { id: second } = (await teacher.post(`/work/${id}/copy`, {})).body;
  await teacher.post(`/work/${second}/publish`);
  const admin = await signedIn('admin');
  const block = (body: object) => admin.post(`/people/${student.user.id}/blocks`, { reason: 'Phone', ...body });
  expect((await block({ kind: 'worksheets', workId: id })).status).toBe(400);
  expect((await block({ kind: 'quizzes', workId: id })).body.blocks).toMatchObject([{ workId: id, work: 'Quiz', courseId }]);
  expect((await block({ kind: 'quizzes', workId: id })).status).toBe(409);
  expect((await student.post(`/work/${id}/attempts`)).status).toBe(403);
  expect((await student.post(`/work/${second}/attempts`)).status).toBe(201);
  expect(made.length).toBe(1);
});

test('students see a material only between its two times', async () => {
  const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
  const { id: courseId } = await course({ teacher: teacher.user, students: [student.user] });
  const { id: week } = (await teacher.post(`/courses/${courseId}/weeks`, { title: 'One', startsOn: '2026-10-05', endsOn: '2026-10-09', opensAt: inHours(-1) })).body;
  const form = new FormData();
  form.append('files', new File(['hello'], 'key.txt', { type: 'text/plain' }));
  const [file] = (await teacher.post(`/weeks/${week}/files`, form)).body.materials;
  const sees = async () => [(await student.get(`/weeks/${week}`)).body.materials.length, (await student.get(`/files/${file.fileId}`)).status, (await student.put(`/materials/${file.id}/done`, { done: true })).status, (await student.get(`/courses/${courseId}`)).body.weeks[0].materials];
  const times = (opensAt: string | null, closesAt: string | null) => teacher.patch(`/materials/${file.id}`, { opensAt, closesAt });
  expect(await sees()).toEqual([1, 200, 204, 1]);
  await times(inHours(1), null);
  expect(await sees()).toEqual([0, 404, 404, 0]);
  await times(inHours(-2), inHours(-1));
  expect(await sees()).toEqual([0, 404, 404, 0]);
  expect((await teacher.get(`/weeks/${week}`)).body.materials.length).toBe(1);
  expect((await times(inHours(2), inHours(1))).status).toBe(400);
});

test('a mark can have a note, which stays when only the mark changes', async () => {
  const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
  const { id: courseId } = await course({ teacher: teacher.user, students: [student.user] });
  const { id } = (await teacher.post(`/courses/${courseId}/attendance`, { heldOn: '2026-10-05' })).body;
  const mark = (body: object) => teacher.put(`/attendance/${id}/marks`, { marks: [{ userId: student.user.id, ...body }] });
  await mark({ status: 'excused', note: 'Doctor' });
  await mark({ status: 'late' });
  expect((await teacher.get(`/courses/${courseId}/attendance`)).body.students[0].marks).toEqual([{ status: 'late', note: 'Doctor', bySelf: false }]);
  expect((await student.get(`/courses/${courseId}/my-attendance`)).body.sessions[0].note).toBe('Doctor');
});

test('a course has a description, and the log can show one day', async () => {
  const [teacher, admin] = [await signedIn('teacher'), await signedIn('admin')];
  const { id } = await course({ teacher: teacher.user });
  expect((await teacher.patch(`/courses/${id}`, { description: 'About numbers' })).body.description).toBe('About numbers');
  const today = new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Istanbul' }).format();
  const on = async (day: string) => (await admin.get(`/activity?target=course&targetId=${id}&on=${day}`)).body.items.length;
  expect([await on(today), await on('2020-01-01')]).toEqual([1, 0]);
});

test('a worksheet can be given back, and then the student can change it after the end', async () => {
  const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
  const { id: courseId } = await course({ teacher: teacher.user, students: [student.user] });
  const { id } = (await teacher.post(`/courses/${courseId}/work`, { kind: 'worksheet', title: 'Sheet', closesAt: inHours(1) })).body;
  await teacher.post(`/work/${id}/publish`);
  await student.put(`/work/${id}/submission`, { text: 'First' });
  const { body: sheet } = await student.post(`/work/${id}/submission/hand-in`);
  await teacher.patch(`/work/${id}`, { closesAt: inHours(-30) });
  expect((await student.put(`/work/${id}/submission`, { text: 'Second' })).status).toBe(409);
  expect((await teacher.post(`/submissions/${sheet.id}/return`, { comment: ' ' })).status).toBe(400);
  expect((await teacher.post(`/submissions/${sheet.id}/return`, { comment: 'Show the steps' })).status).toBe(204);
  expect((await teacher.post(`/submissions/${sheet.id}/return`, { comment: 'Again' })).status).toBe(409);
  expect((await student.get(`/work/${id}`)).body).toMatchObject({ mine: { state: 'returned' }, submission: { comment: 'Show the steps', submittedAt: null } });
  await student.put(`/work/${id}/submission`, { text: 'Second' });
  expect((await student.post(`/work/${id}/submission/hand-in`)).body).toMatchObject({ text: 'Second', daysLate: 0, submittedAt: expect.any(String) });
  expect((await teacher.get('/to-grade')).body).toMatchObject([{ kind: 'worksheet', waiting: 1 }]);
});

test('the lines for an essay follow the points that the quiz gives for it', async () => {
  const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
  const { id: courseId } = await course({ teacher: teacher.user, students: [student.user] });
  const { id: essay } = (await teacher.post(`/courses/${courseId}/questions`, { prompt: 'Why?', points: 5, content: { kind: 'essay', rubric: [{ id: 'a', label: 'One', points: 3 }, { id: 'b', label: 'Two', points: 2 }] } })).body;
  const { id } = (await teacher.post(`/courses/${courseId}/work`, { kind: 'quiz', title: 'Quiz' })).body;
  await teacher.put(`/work/${id}/questions`, { questions: [{ id: essay, points: 25 }] });
  await teacher.post(`/work/${id}/publish`);
  const { id: attempt } = (await student.post(`/work/${id}/attempts`)).body;
  await student.put(`/attempts/${attempt}/items/1`, { answer: 'Because.' });
  await student.post(`/attempts/${attempt}/hand-in`);
  const lines = async () => (await teacher.get(`/work/${id}/answers?questionId=${essay}`)).body.question.content.rubric.map((line: { points: number }) => line.points);
  expect(await lines()).toEqual([15, 10]);
  await teacher.post(`/questions/${essay}/regrade`);
  expect(await lines()).toEqual([15, 10]);
});
