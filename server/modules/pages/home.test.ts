import { expect, test } from 'bun:test';
import { course, person, signedIn, term } from '../../test/harness';
import { db } from '../../db';
import { posts, presence, sessionsHeld, submissions, threads, weeks, work, worksheets } from '../../db/schema';

const iso = (days: number) => new Date(Date.now() + days * 86_400_000);
const dayOf = (days: number) => iso(days).toISOString().slice(0, 10);

const setUp = async () => {
  const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
  const other = await person('student');
  const { id: termId } = await term({ startsOn: dayOf(-60), endsOn: dayOf(40) });
  const made = await course({ teacher: teacher.user, students: [student.user, other] }, { termId });
  const [done, next] = await db
    .insert(work)
    .values([
      { courseId: made.id, kind: 'worksheet', title: 'Loops', points: 10, publishedAt: iso(-20), closesAt: iso(-9) },
      { courseId: made.id, kind: 'worksheet', title: 'Lists', points: 10, publishedAt: iso(-2), closesAt: iso(5) }
    ])
    .returning();
  await db.insert(worksheets).values([{ workId: done!.id }, { workId: next!.id }]);
  await db.insert(submissions).values([
    { workId: done!.id, userId: student.user.id, submittedAt: iso(-10), given: 8, gradedAt: iso(-8) },
    { workId: done!.id, userId: other.id, submittedAt: iso(-10), given: 4, gradedAt: iso(-8) }
  ]);
  await db.insert(weeks).values(
    [-14, -7, 0, 7].map((start, index) => ({
      courseId: made.id,
      number: index + 1,
      title: `Week ${index + 1}`,
      startsOn: dayOf(start),
      endsOn: dayOf(start + 6)
    }))
  );
  const [held] = await db
    .insert(sessionsHeld)
    .values({ courseId: made.id, heldOn: dayOf(-3) })
    .returning();
  await db.insert(presence).values([
    { sessionId: held!.id, userId: student.user.id, status: 'late' },
    { sessionId: held!.id, userId: other.id, status: 'absent' }
  ]);
  return { teacher, student, other, id: made.id, next: next! };
};

test('the first page of a student has the course, the next work and the newest result', async () => {
  const { student, teacher, id, next } = await setUp();
  const { body } = await student.get('/my/home');
  expect(body.courses).toEqual([expect.objectContaining({ id, percent: 80, there: 1, held: 1, week: 3, weeks: 4 })]);
  expect(body.open.map((item: { id: number }) => item.id)).toEqual([next.id]);
  expect(body.results).toEqual([expect.objectContaining({ title: 'Loops', given: 8, points: 10 })]);
  expect((await teacher.get('/my/home')).status).toBe(403);
});

test('a teacher sees where everybody stands, and questions until somebody has answered', async () => {
  const { student, teacher, id, next } = await setUp();
  const { body: taught } = await teacher.get('/my/teaching');
  expect(taught).toEqual([expect.objectContaining({ id, there: 1, held: 2, week: 3, weeks: 4 })]);
  expect(taught[0].students.map((row: { percent: number }) => row.percent).sort()).toEqual([40, 80]);
  expect((await student.get('/my/teaching')).status).toBe(403);

  const today = async () => (await teacher.get('/my/today')).body;
  expect((await today()).next).toEqual([expect.objectContaining({ id: next.id, handedIn: 0, students: 2 })]);
  expect((await today()).questions.count).toBe(0);
  const [thread] = await db
    .insert(threads)
    .values({ kind: 'question', courseId: id, title: 'Why?', createdBy: student.user.id })
    .returning();
  const write = (authorId: number, minutesAgo: number) =>
    db
      .insert(posts)
      .values({ threadId: thread!.id, authorId, body: 'Hm', createdAt: new Date(Date.now() - minutesAgo * 60_000) });
  await write(student.user.id, 30);
  expect((await today()).questions).toMatchObject({ count: 1, items: [{ title: 'Why?', person: student.user.name }] });
  await write(teacher.user.id, 20);
  expect((await today()).questions.count).toBe(0);
  await write(student.user.id, 10);
  expect((await today()).questions.count).toBe(1);
});
