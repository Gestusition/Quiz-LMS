import { course, signedIn } from '../../test/harness';
import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db } from '../../db';
import { sessionsHeld } from '../../db/schema';

const setUp = async () => {
  const [teacher, student, other] = [await signedIn('teacher'), await signedIn('student'), await signedIn('student')];
  const { id } = await course({ teacher: teacher.user, students: [student.user, other.user] });
  const held = (await teacher.post(`/courses/${id}/attendance`, { heldOn: '2027-01-08', topic: 'Lecture 14' })).body
    .id as number;
  return { teacher, student, other, id, held };
};

describe('attendance', () => {
  test('a code marks the student who types it in time, and nobody else', async () => {
    const { teacher, student, other, id, held } = await setUp();
    const { code } = (await teacher.post(`/attendance/${held}/code`, { minutes: 5 })).body;
    expect((await student.get(`/courses/${id}/my-attendance`)).body).toMatchObject({ open: true, percent: null });
    expect(JSON.stringify((await student.get(`/courses/${id}/my-attendance`)).body)).not.toContain(code);
    expect((await student.post(`/courses/${id}/check-in`, { code: code.toLowerCase() })).status).toBe(204);
    expect((await student.get(`/courses/${id}/my-attendance`)).body).toMatchObject({ open: false, percent: 100 });
    await db
      .update(sessionsHeld)
      .set({ codeUntil: new Date(Date.now() - 1000) })
      .where(eq(sessionsHeld.id, held));
    expect((await other.post(`/courses/${id}/check-in`, { code })).status).toBe(400);
    const { students } = (await teacher.get(`/courses/${id}/attendance`)).body;
    expect(students.find((row: any) => row.id === student.user.id).marks).toEqual([
      { status: 'present', note: '', bySelf: true }
    ]);
    expect(students.find((row: any) => row.id === other.user.id).marks).toEqual([null]);
  });

  test('guessing codes stops soon', async () => {
    const { teacher, student, id, held } = await setUp();
    await teacher.post(`/attendance/${held}/code`, { minutes: 5 });
    const answers = [];
    for (let i = 0; i < 10; i++)
      answers.push((await student.post(`/courses/${id}/check-in`, { code: `0${i}00` })).status);
    expect(answers.at(-1)).toBe(429);
  });

  test('what the teacher sets stays, and late and excused are counted fairly', async () => {
    const { teacher, student, other, id, held } = await setUp();
    await teacher.put(`/attendance/${held}/marks`, {
      marks: [
        { userId: student.user.id, status: 'absent' },
        { userId: other.user.id, status: 'excused' }
      ]
    });
    const { code } = (await teacher.post(`/attendance/${held}/code`, { minutes: 5 })).body;
    await student.post(`/courses/${id}/check-in`, { code });
    expect((await student.get(`/courses/${id}/my-attendance`)).body.percent).toBe(0);
    expect((await other.get(`/courses/${id}/my-attendance`)).body.percent).toBeNull();
    const second = (await teacher.post(`/courses/${id}/attendance`, { heldOn: '2027-01-15' })).body.id;
    await teacher.put(`/attendance/${second}/marks`, { marks: [{ userId: student.user.id, status: 'late' }] });
    expect((await student.get(`/courses/${id}/my-attendance`)).body.percent).toBe(50);
  });

  test('strangers and students cannot touch the list', async () => {
    const { student, id, held } = await setUp();
    const stranger = await signedIn('teacher');
    expect((await stranger.get(`/courses/${id}/attendance`)).status).toBe(404);
    expect(
      (await student.put(`/attendance/${held}/marks`, { marks: [{ userId: student.user.id, status: 'present' }] }))
        .status
    ).toBe(403);
  });
});
