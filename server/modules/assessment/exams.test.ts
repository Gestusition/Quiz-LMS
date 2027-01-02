import { Browser, course, person, signedIn, term } from '../../test/harness';
import { describe, expect, test } from 'bun:test';
import { and, eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { db } from '../../db';
import { attemptItems, attempts, courseMembers, quizzes, work } from '../../db/schema';
import { closeExpired } from './attempts';
import { gradeSoFar } from './grades';

const option = (id: string) => ({ id, text: `Option ${id}`, note: `secret note ${id}` });
const CHOICE = {
  prompt: 'Pick b',
  points: 4,
  content: { kind: 'choice', right: 'b', options: ['a', 'b', 'c', 'd'].map(option) },
  explanation: 'secret explanation'
};
const NUMBER = { prompt: 'One?', points: 2, content: { kind: 'number', value: 1 } };
const ORDER = {
  prompt: 'Sort',
  points: 4,
  content: { kind: 'order', items: ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, text: `Step ${id}` })) }
};
const ESSAY = {
  prompt: 'Why?',
  points: 5,
  content: { kind: 'essay', key: 'secret key', rubric: [{ id: 'r', label: 'A reason', points: 2 }] }
};
const minutes = (count: number) => new Date(Date.now() + count * 60_000).toISOString();

/** A published quiz with these questions, its teacher and a student. */
async function exam(list: object[], settings: Record<string, unknown> = {}, body: Record<string, unknown> = {}) {
  const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
  const { id: courseId } = await course({ teacher: teacher.user, students: [student.user] });
  const { id } = (await teacher.post(`/courses/${courseId}/work`, { kind: 'quiz', title: 'Midterm', ...body })).body;
  const made = [];
  for (const question of list) made.push((await teacher.post(`/courses/${courseId}/questions`, question)).body);
  const put = await teacher.put(`/work/${id}/questions`, {
    questions: made.map(question => ({ id: question.id, points: question.points }))
  });
  if (put.status !== 200) throw new Error(JSON.stringify(put.body));
  await teacher.patch(`/work/${id}`, { quiz: { mixQuestions: false, results: 'at_once', ...settings } });
  const published = await teacher.post(`/work/${id}/publish`);
  if (published.status !== 200) throw new Error(JSON.stringify(published.body));
  return { teacher, student, courseId, id, questions: made };
}
const begin = async (student: Browser, id: number) => {
  const answer = await student.post(`/work/${id}/attempts`);
  if (answer.status !== 201) throw new Error(JSON.stringify(answer.body));
  return answer.body.id as number;
};
const join = async (courseId: number, count = 1) =>
  Promise.all(
    Array.from({ length: count }, async () => {
      const student = await signedIn('student');
      await db.insert(courseMembers).values({ courseId, userId: student.user.id, role: 'student' });
      return student;
    })
  );
/** Moves the end of an attempt into the past, as if the time had gone by. */
const runOut = (attemptId: number, secondsAgo: number) =>
  db
    .update(attempts)
    .set({ endsAt: new Date(Date.now() - secondsAgo * 1000) })
    .where(eq(attempts.id, attemptId));

describe('during an exam', () => {
  test('answers survive a closed page: they are saved one by one', async () => {
    const { student, id } = await exam([CHOICE, NUMBER]);
    const attempt = await begin(student, id);
    expect((await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' })).status).toBe(200);
    expect(
      (await student.put(`/attempts/${attempt}/items/2`, { answer: '1', flagged: true })).body.savedAt
    ).toBeString();
    // The same person comes back on another device and goes on with the same attempt.
    expect(await begin(student, id)).toBe(attempt);
    const { items } = (await student.get(`/attempts/${attempt}`)).body;
    expect(items.map((item: any) => [item.answer, item.flagged])).toEqual([
      ['b', false],
      ['1', true]
    ]);
  });

  test('nothing that the browser receives gives an answer away', async () => {
    const { student, id } = await exam([CHOICE, NUMBER, ORDER, ESSAY]);
    const attempt = await begin(student, id);
    for (const path of [`/attempts/${attempt}`, `/work/${id}`]) {
      const text = JSON.stringify((await student.get(path)).body);
      for (const secret of ['secret', '"right"', '"value"', '"tolerance"', 'rubric":[{'])
        expect(text).not.toContain(secret);
    }
  });

  test('the steps of an ordering question never arrive in the right order', async () => {
    const { student, id, teacher, courseId } = await exam([ORDER], { tries: null });
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const attempt = await begin(student, id);
      const [item] = (await student.get(`/attempts/${attempt}`)).body.items;
      seen.add(item.content.items.map((step: any) => step.id).join(''));
      await student.post(`/attempts/${attempt}/hand-in`);
    }
    expect(seen.has('abcde')).toBe(false);
    expect(seen.size).toBeGreaterThan(3);
    expect((await teacher.get(`/courses/${courseId}/work`)).body.items[0].handedIn).toBe(1);
  });

  test('questions and options are mixed for every student when the teacher wants it', async () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ ...CHOICE, prompt: `Question ${index}` }));
    const { courseId, id } = await exam(many, { mixQuestions: true });
    const orders = await Promise.all(
      (await join(courseId, 6)).map(async student => {
        const { items } = (await student.get(`/attempts/${await begin(student, id)}`)).body;
        expect(items.map((item: any) => item.prompt).sort()).toEqual(many.map(question => question.prompt));
        return [
          items.map((item: any) => item.prompt).join(),
          items.map((item: any) => item.content.options.map((o: any) => o.id).join('')).join()
        ];
      })
    );
    expect(new Set(orders.map(order => order[0])).size).toBeGreaterThan(3);
    expect(new Set(orders.map(order => order[1])).size).toBeGreaterThan(3);
  });

  test('two clicks on start give one attempt', async () => {
    const { student, id } = await exam([CHOICE]);
    const ids = await Promise.all(Array.from({ length: 5 }, () => begin(student, id)));
    expect(new Set(ids).size).toBe(1);
  });

  test('nobody else can read or write an attempt', async () => {
    const { student, id, courseId } = await exam([CHOICE]);
    const attempt = await begin(student, id);
    const [classmate] = await join(courseId);
    expect((await classmate!.get(`/attempts/${attempt}`)).status).toBe(404);
    expect((await classmate!.put(`/attempts/${attempt}/items/1`, { answer: 'a' })).status).toBe(404);
    expect((await classmate!.post(`/attempts/${attempt}/hand-in`)).status).toBe(404);
  });

  test('changing a question does not touch an exam that runs', async () => {
    const {
      student,
      teacher,
      id,
      questions: [question]
    } = await exam([CHOICE]);
    const attempt = await begin(student, id);
    await teacher.put(`/questions/${question.id}`, {
      ...CHOICE,
      prompt: 'Something else',
      content: { ...CHOICE.content, right: 'a' }
    });
    await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' });
    await student.post(`/attempts/${attempt}/hand-in`);
    const { body } = await student.get(`/attempts/${attempt}`);
    expect(body.items[0].prompt).toBe('Pick b');
    expect(body.score).toBe(4);
  });

  test('the list of questions is fixed once somebody has started, and a used quiz stays', async () => {
    const {
      student,
      teacher,
      id,
      questions: [question]
    } = await exam([CHOICE]);
    await begin(student, id);
    expect((await teacher.put(`/work/${id}/questions`, { questions: [] })).status).toBe(409);
    expect((await teacher.delete(`/work/${id}`)).status).toBe(409);
    expect((await teacher.post(`/work/${id}/hide`)).status).toBe(409);
    expect((await teacher.delete(`/questions/${question.id}`)).status).toBe(204);
    expect((await teacher.get(`/work/${id}`)).body.questions).toHaveLength(1);
  });
});

describe('time', () => {
  test('the server decides when it is over, and hands in what was saved', async () => {
    const { student, id } = await exam([CHOICE, NUMBER], { minutes: 30 });
    const attempt = await begin(student, id);
    await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' });
    await runOut(attempt, 3 * 3600);
    const late = await student.put(`/attempts/${attempt}/items/2`, { answer: '1' });
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe('time_over');
    await student.post(`/attempts/${attempt}/hand-in`);
    const { body } = await student.get(`/attempts/${attempt}`);
    expect(body.score).toBe(4);
    expect(Date.now() - Date.parse(body.submittedAt)).toBeGreaterThan(3 * 3600 * 1000 - 5000);
  });

  test('an answer that is still on its way when the time ends counts', async () => {
    const { student, id } = await exam([CHOICE], { minutes: 30 });
    const attempt = await begin(student, id);
    await runOut(attempt, 3);
    expect((await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' })).status).toBe(200);
  });

  test('exams whose time is over are handed in even if nobody comes back', async () => {
    const { student, id } = await exam([CHOICE], { minutes: 30 });
    const attempt = await begin(student, id);
    await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' });
    await runOut(attempt, 60);
    await closeExpired();
    const [row] = await db.select().from(attempts).where(eq(attempts.id, attempt));
    expect(row).toMatchObject({ score: 4 });
    expect(row!.submittedAt).not.toBeNull();
  });

  test('somebody who starts late gets the time until the quiz closes, and people with extra time get more', async () => {
    const { student, courseId, id } = await exam([CHOICE], { minutes: 90 }, { closesAt: minutes(60) });
    const slow = await signedIn('student', { extraMinutes: 10 });
    await db.insert(courseMembers).values({ courseId, userId: slow.user.id, role: 'student' });
    const left = async (browser: Browser) => {
      const { endsAt } = (await browser.get(`/attempts/${await begin(browser, id)}`)).body;
      return Math.round((Date.parse(endsAt) - Date.now()) / 60_000);
    };
    expect(await left(student)).toBe(60);
    expect(await left(slow)).toBe(70);
  });

  test('more time reaches those who are writing', async () => {
    const { student, teacher, courseId, id } = await exam([CHOICE], { minutes: 30 });
    const [other] = await join(courseId);
    const [first, second] = [await begin(student, id), await begin(other!, id)];
    const end = async (browser: Browser, attempt: number) =>
      Date.parse((await browser.post(`/attempts/${attempt}/ping`)).body.endsAt);
    const before = [await end(student, first), await end(other!, second)];
    await teacher.post(`/work/${id}/extra-time`, { userIds: [student.user.id], minutes: 10 });
    await teacher.post(`/work/${id}/extra-time`, { userIds: null, minutes: 5 });
    expect(((await end(student, first)) - before[0]!) / 60_000).toBeCloseTo(15, 1);
    expect(((await end(other!, second)) - before[1]!) / 60_000).toBeCloseTo(5, 1);
  });

  test('a quiz cannot be started before it opens, after it closes, or more often than allowed', async () => {
    const early = await exam([CHOICE], {}, { opensAt: minutes(10) });
    expect((await early.student.post(`/work/${early.id}/attempts`)).body.error.message).toContain('not open');
    const once = await exam([CHOICE], { tries: 1 });
    await once.student.post(`/attempts/${await begin(once.student, once.id)}/hand-in`);
    expect((await once.student.post(`/work/${once.id}/attempts`)).status).toBe(409);
    await once.teacher.patch(`/work/${once.id}`, {
      closesAt: new Date(Date.now() - 1000).toISOString(),
      quiz: { tries: 3 }
    });
    expect((await once.student.post(`/work/${once.id}/attempts`)).body.error.message).toContain('closed');
  });

  test('times need a time zone', async () => {
    const { teacher, id } = await exam([CHOICE]);
    expect((await teacher.patch(`/work/${id}`, { opensAt: '2027-01-15T14:00' })).status).toBe(400);
    expect((await teacher.patch(`/work/${id}`, { opensAt: '2027-01-15T14:00:00+03:00' })).body.opensAt).toBe(
      '2027-01-15T11:00:00.000Z'
    );
  });
});

describe('results', () => {
  test('students see them when the teacher wants it', async () => {
    const { student, teacher, id } = await exam([CHOICE], { results: 'by_hand' });
    const attempt = await begin(student, id);
    await student.put(`/attempts/${attempt}/items/1`, { answer: 'a' });
    await student.post(`/attempts/${attempt}/hand-in`);
    const hidden = (await student.get(`/attempts/${attempt}`)).body;
    expect(hidden).toMatchObject({ visible: false, score: null, items: [] });
    expect((await student.get('/my/grades')).body.map((row: any) => row.percent)).toContain(null);
    await teacher.post(`/work/${id}/release`, { released: true });
    const shown = (await student.get(`/attempts/${attempt}`)).body;
    expect(shown).toMatchObject({ visible: true, score: 0 });
    expect(shown.items[0].key.right).toBe('b');
    expect(JSON.stringify(shown)).not.toContain('secret note');
    await teacher.patch(`/work/${id}`, { quiz: { showKey: false } });
    expect((await student.get(`/attempts/${attempt}`)).body.items[0].key).toBeNull();
  });

  test('with "after it closes" nobody can pass the answers on', async () => {
    const { student, teacher, id } = await exam([CHOICE], { results: 'after_close' }, { closesAt: minutes(60) });
    const attempt = await begin(student, id);
    await student.post(`/attempts/${attempt}/hand-in`);
    expect((await student.get(`/attempts/${attempt}`)).body.visible).toBe(false);
    await teacher.patch(`/work/${id}`, { closesAt: new Date(Date.now() - 1000).toISOString() });
    expect((await student.get(`/attempts/${attempt}`)).body.visible).toBe(true);
  });

  test('an essay waits for the teacher, and the score appears after the last one', async () => {
    const {
      student,
      teacher,
      id,
      questions: [, essay]
    } = await exam([CHOICE, ESSAY]);
    const attempt = await begin(student, id);
    await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' });
    await student.put(`/attempts/${attempt}/items/2`, { answer: 'Because the slope is zero.' });
    await student.post(`/attempts/${attempt}/hand-in`);
    expect((await student.get(`/attempts/${attempt}`)).body.score).toBeNull();
    const waiting = (await teacher.get('/to-grade')).body.find((row: any) => row.workId === id);
    expect(waiting).toMatchObject({ kind: 'question', questionId: essay.id, waiting: 1 });
    const { answers } = (await teacher.get(`/work/${id}/answers?questionId=${essay.id}`)).body;
    expect(answers[0].answer).toBe('Because the slope is zero.');
    const path = `/attempts/${attempt}/items/${answers[0].position}/points`;
    expect((await teacher.put(path, { given: 6 })).status).toBe(400);
    expect((await student.put(path, { given: 5 })).status).toBe(403);
    expect((await teacher.put(path, { given: 3.5, comment: 'Good', rubric: ['r'] })).status).toBe(204);
    const { body } = await student.get(`/attempts/${attempt}`);
    expect(body.score).toBe(7.5);
    expect(body.items[1].result).toMatchObject({ given: 3.5, comment: 'Good', rubric: [{ id: 'r', met: true }] });
    expect((await teacher.get('/to-grade')).body.some((row: any) => row.workId === id)).toBe(false);
  });

  test('correcting the key grades everybody again, except what a teacher graded by hand', async () => {
    const {
      student,
      teacher,
      courseId,
      id,
      questions: [question]
    } = await exam([CHOICE]);
    const [other] = await join(courseId);
    const ids: number[] = [];
    for (const browser of [student, other!]) {
      const attempt = await begin(browser, id);
      await browser.put(`/attempts/${attempt}/items/1`, { answer: 'a' });
      await browser.post(`/attempts/${attempt}/hand-in`);
      ids.push(attempt);
    }
    await teacher.put(`/attempts/${ids[1]}/items/1/points`, { given: 1 });
    await teacher.put(`/questions/${question.id}`, { ...CHOICE, content: { ...CHOICE.content, right: 'a' } });
    expect((await teacher.post(`/questions/${question.id}/regrade`)).body).toEqual({ attempts: 2, skipped: 0 });
    expect((await student.get(`/attempts/${ids[0]}`)).body.score).toBe(4);
    expect((await other!.get(`/attempts/${ids[1]}`)).body.score).toBe(1);
  });

  test('a wrong guess costs points when the teacher set it, and a score never falls below zero', async () => {
    const { student, id } = await exam([CHOICE, NUMBER], { penalty: 0.25 });
    const attempt = await begin(student, id);
    await student.put(`/attempts/${attempt}/items/1`, { answer: 'a' });
    await student.put(`/attempts/${attempt}/items/2`, { answer: '1' });
    await student.post(`/attempts/${attempt}/hand-in`);
    expect((await student.get(`/attempts/${attempt}`)).body.score).toBe(1);
  });

  test('an attempt that was handed in by accident can be opened again with its answers', async () => {
    const { student, teacher, id } = await exam([CHOICE, NUMBER]);
    const attempt = await begin(student, id);
    await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' });
    await student.post(`/attempts/${attempt}/hand-in`);
    expect((await teacher.post(`/attempts/${attempt}/reopen`, { endsAt: minutes(5) })).status).toBe(204);
    expect((await student.get(`/attempts/${attempt}`)).body.items[0].answer).toBe('b');
    await student.put(`/attempts/${attempt}/items/2`, { answer: '1' });
    await student.post(`/attempts/${attempt}/hand-in`);
    expect((await student.get(`/attempts/${attempt}`)).body.score).toBe(6);
  });

  test('the overview shows what the class got in each question', async () => {
    const { student, teacher, courseId, id } = await exam([CHOICE]);
    for (const [index, browser] of [student, ...(await join(courseId, 3))].entries()) {
      const attempt = await begin(browser, id);
      await browser.put(`/attempts/${attempt}/items/1`, { answer: index ? 'b' : 'c' });
      await browser.post(`/attempts/${attempt}/hand-in`);
    }
    const { body } = await teacher.get(`/work/${id}/results`);
    expect(body.questions[0]).toMatchObject({ answers: 4, right: 75, waiting: 0 });
    expect((await student.get(`/work/${id}/results`)).status).toBe(403);
    const bank = (await teacher.get(`/courses/${courseId}/questions`)).body.items[0];
    expect(bank).toMatchObject({ quizzes: 1, answers: 4, right: 75 });
    expect((await teacher.get(`/questions/${bank.id}`)).body.picks).toEqual({ b: 3, c: 1 });
  });
});

test('the live view shows who writes, who is gone and who has not started, without answers', async () => {
  const { student, teacher, courseId, id } = await exam([CHOICE, NUMBER]);
  const [gone, done, never] = await join(courseId, 3);
  const attempt = await begin(student, id);
  await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' });
  await db
    .update(attempts)
    .set({ lastSeenAt: new Date(Date.now() - 4 * 60_000) })
    .where(eq(attempts.id, await begin(gone!, id)));
  await done!.post(`/attempts/${await begin(done!, id)}/hand-in`);
  const { body } = await teacher.get(`/work/${id}/live`);
  const states = Object.fromEntries(body.people.map((row: any) => [row.userId, row.state]));
  expect(states).toEqual({
    [student.user.id]: 'writing',
    [gone!.user.id]: 'lost',
    [done!.user.id]: 'handed_in',
    [never!.user.id]: 'not_started'
  });
  expect(body.people.find((row: any) => row.userId === student.user.id).answered).toBe(1);
  expect(Object.keys(body.people[0])).not.toContain('answer');
  const [running] = (await teacher.get('/my/today')).body.running;
  expect(running.questions).toBe(body.questions);
  expect(running.people.map((row: any) => `${row.state} ${row.name}`).sort()).toEqual(
    body.people.map((row: any) => `${row.state} ${row.name}`).sort()
  );
});

test('a quiz with a Safe Exam Browser key opens nowhere else', async () => {
  const key = 'a'.repeat(64);
  const { student, id } = await exam([CHOICE], { sebKey: key });
  expect((await student.post(`/work/${id}/attempts`)).body.error.code).toBe('seb');
  expect(JSON.stringify((await student.get(`/work/${id}`)).body)).not.toContain(key);
  const url = `http://exam.example/api/work/${id}/attempts`;
  const hash = createHash('sha256')
    .update(url + key)
    .digest('hex');
  expect(
    (
      await student.send('POST', `/work/${id}/attempts`, undefined, {
        Host: 'exam.example',
        'X-SafeExamBrowser-ConfigKeyHash': hash
      })
    ).status
  ).toBe(201);
});

test('on Mac and iPad, Safe Exam Browser proves itself through the page', async () => {
  const key = 'b'.repeat(64);
  const { student, id } = await exam([CHOICE], { sebKey: key });
  const proof = (page: string, sign = page) =>
    student.send('POST', `/work/${id}/attempts`, undefined, {
      Host: 'exam.example',
      'X-Seb-Page': page,
      'X-Seb-Hash': createHash('sha256')
        .update(sign + key)
        .digest('hex')
    });
  // A page of somebody else, and a hash for another page
  expect((await proof('https://evil.example/')).status).toBe(403);
  expect((await proof('https://exam.example/work/1', 'https://exam.example/')).status).toBe(403);
  expect((await proof('https://exam.example/work/1')).status).toBe(201);
});

describe('worksheets', () => {
  const sheet = async (body: Record<string, unknown> = {}, worksheet: Record<string, unknown> = {}) => {
    const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
    const { id: courseId } = await course({ teacher: teacher.user, students: [student.user] });
    const { id } = (
      await teacher.post(`/courses/${courseId}/work`, {
        kind: 'worksheet',
        title: 'Convergence',
        closesAt: minutes(60),
        ...body
      })
    ).body;
    await teacher.patch(`/work/${id}`, { worksheet });
    await teacher.post(`/work/${id}/publish`);
    return { teacher, student, courseId, id };
  };
  const file = () => {
    const form = new FormData();
    form.append('files', new File(['my work'], 'work.pdf'));
    return form;
  };

  test('a teacher sees files only after they are handed in, and classmates never do', async () => {
    const { teacher, student, courseId, id } = await sheet();
    const [classmate] = await join(courseId);
    expect((await student.post(`/work/${id}/submission/hand-in`)).status).toBe(400);
    const {
      files: [stored]
    } = (await student.post(`/work/${id}/submission/files`, file())).body;
    expect((await teacher.get(`/files/${stored.id}`)).status).toBe(404);
    expect((await student.post(`/work/${id}/submission/hand-in`)).body.daysLate).toBe(0);
    expect((await teacher.get(`/files/${stored.id}`)).body).toBe('my work');
    expect((await classmate!.get(`/files/${stored.id}`)).status).toBe(404);
    const { people } = (await teacher.get(`/work/${id}/submissions`)).body;
    expect(people.find((row: any) => row.userId === student.user.id).submission.files[0].name).toBe('work.pdf');
  });

  test('points and comment reach the student, and then nothing can be changed', async () => {
    const { teacher, student, id } = await sheet();
    await student.put(`/work/${id}/submission`, { text: 'My answer' });
    const { body } = await student.post(`/work/${id}/submission/hand-in`);
    expect((await teacher.put(`/submissions/${body.id}/points`, { given: 11 })).status).toBe(400);
    expect((await teacher.put(`/submissions/${body.id}/points`, { given: 8.5, comment: 'Clean work' })).status).toBe(
      204
    );
    const seen = (await student.get(`/work/${id}`)).body;
    expect(seen.submission).toMatchObject({ given: 8.5, comment: 'Clean work' });
    expect(seen.mine).toMatchObject({ state: 'graded', given: 8.5 });
    expect((await student.put(`/work/${id}/submission`, { text: 'Changed' })).status).toBe(409);
  });

  test('late work loses points for each day, or is not taken at all', async () => {
    const late = await sheet({}, { latePenalty: 1 });
    await late.teacher.patch(`/work/${late.id}`, { closesAt: minutes(-25 * 60) });
    await late.student.put(`/work/${late.id}/submission`, { text: 'Sorry' });
    const { body } = await late.student.post(`/work/${late.id}/submission/hand-in`);
    expect(body.daysLate).toBe(2);
    await late.teacher.put(`/submissions/${body.id}/points`, { given: 9 });
    expect((await late.student.get(`/work/${late.id}`)).body.mine.given).toBe(7);

    const strict = await sheet();
    await strict.teacher.patch(`/work/${strict.id}`, { closesAt: minutes(-1) });
    expect((await strict.student.put(`/work/${strict.id}/submission`, { text: 'Sorry' })).status).toBe(409);
  });
});

describe('grades', () => {
  test('weights, missing groups and letters', () => {
    const groups = [
      { id: 1, name: 'Midterm', weight: 40 },
      { id: 2, name: 'Final', weight: 60 }
    ];
    expect(
      gradeSoFar(
        [
          { points: 50, given: 40, gradeGroupId: 1 },
          { points: 100, given: null, gradeGroupId: 2 }
        ],
        groups
      )
    ).toBe(80);
    expect(
      gradeSoFar(
        [
          { points: 50, given: 40, gradeGroupId: 1 },
          { points: 100, given: 50, gradeGroupId: 2 }
        ],
        groups
      )
    ).toBe(62);
    expect(
      gradeSoFar(
        [
          { points: 10, given: 5, gradeGroupId: null },
          { points: 30, given: 30, gradeGroupId: null }
        ],
        []
      )
    ).toBe(87.5);
    expect(gradeSoFar([], groups)).toBeNull();
  });

  test('the student and the gradebook of the teacher agree', async () => {
    const { student, teacher, courseId, id } = await exam([CHOICE], {}, { closesAt: minutes(30) });
    const groups = (
      await teacher.put(`/courses/${courseId}/grade-groups`, { groups: [{ name: 'Exams', weight: 100 }] })
    ).body;
    expect(
      (await teacher.put(`/courses/${courseId}/grade-groups`, { groups: [{ name: 'Exams', weight: 90 }] })).status
    ).toBe(400);
    await teacher.patch(`/work/${id}`, { gradeGroupId: groups[0].id });
    const [absent] = await join(courseId);
    const attempt = await begin(student, id);
    await student.put(`/attempts/${attempt}/items/1`, { answer: 'b' });
    await student.post(`/attempts/${attempt}/hand-in`);
    await teacher.patch(`/work/${id}`, { closesAt: new Date(Date.now() - 1000).toISOString() });
    const { students } = (await teacher.get(`/courses/${courseId}/gradebook`)).body;
    const of = (browser: { user: { id: number } }) => students.find((row: any) => row.id === browser.user.id);
    expect(of(student)).toMatchObject({ percent: 100, letter: 'AA' });
    expect(of(absent!)).toMatchObject({ percent: 0, letter: 'FF' });
    expect((await student.get(`/courses/${courseId}/grades`)).body).toMatchObject({ percent: 100, letter: 'AA' });
    expect((await absent!.get(`/courses/${courseId}/grades`)).body).toMatchObject({ percent: 0, letter: 'FF' });
  });
});

test('my work lists what is open and the lectures of today', async () => {
  const { student, teacher, courseId, id } = await exam([CHOICE], {}, { closesAt: minutes(60) });
  await teacher.post(`/courses/${courseId}/work`, { kind: 'worksheet', title: 'Draft that nobody should see' });
  await teacher.patch(`/courses/${courseId}`, {
    meetings: [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, startsAt: '13:30', endsAt: '15:15', room: 'B-204' }))
  });
  const { body } = await student.get('/my/work');
  expect(body.items.map((item: any) => [item.id, item.state, item.canStart])).toEqual([[id, 'todo', true]]);
  expect(body.lectures).toHaveLength(1);
  const week = (await student.get('/my/calendar?from=2027-01-04&to=2027-01-10')).body;
  expect(week.lectures).toHaveLength(7);
  expect((await teacher.get('/my/calendar?from=2027-01-04&to=2027-01-10')).body.work.length).toBeGreaterThanOrEqual(0);
  expect((await student.get('/my/calendar?from=2027-01-04&to=2030-01-10')).status).toBe(400);
});

test('sixty students start, answer and hand in at the same time', async () => {
  const { courseId, id } = await exam([CHOICE, NUMBER, ORDER], { mixQuestions: true, minutes: 30 });
  const students = await join(courseId, 60);
  await Promise.all(
    students.map(async student => {
      const attempt = await begin(student, id);
      const { items } = (await student.get(`/attempts/${attempt}`)).body;
      for (const item of items) {
        const answer =
          item.content.kind === 'choice' ? 'b' : item.content.kind === 'number' ? '1' : ['a', 'b', 'c', 'd', 'e'];
        expect((await student.put(`/attempts/${attempt}/items/${item.position}`, { answer })).status).toBe(200);
      }
      expect((await student.post(`/attempts/${attempt}/hand-in`)).status).toBe(204);
    })
  );
  const rows = await db.select().from(attempts).where(eq(attempts.workId, id));
  expect(rows).toHaveLength(60);
  expect(rows.every(row => row.score === 10)).toBe(true);
}, 30_000);

test('a save and a hand-in at the same moment never lose each other', async () => {
  const { student, id } = await exam([NUMBER], { tries: null });
  for (let i = 0; i < 15; i++) {
    const attempt = await begin(student, id);
    const [saved] = await Promise.all([
      student.put(`/attempts/${attempt}/items/1`, { answer: '1' }),
      student.post(`/attempts/${attempt}/hand-in`)
    ]);
    const [item] = await db
      .select()
      .from(attemptItems)
      .where(and(eq(attemptItems.attemptId, attempt), eq(attemptItems.position, 1)));
    // Either the answer came first and counts, or the student was told that it was too late.
    expect(item!.given).toBe(saved.status === 200 ? 2 : 0);
  }
});

test('people outside the course cannot reach its work', async () => {
  const {
    id,
    questions: [question]
  } = await exam([CHOICE]);
  const stranger = await signedIn('teacher');
  for (const path of [
    `/work/${id}`,
    `/work/${id}/live`,
    `/work/${id}/results`,
    `/questions/${question.id}`,
    `/work/${id}/answers?questionId=${question.id}`
  ]) {
    expect((await stranger.get(path)).status).toBe(404);
  }
  await person('student');
});

test('a quiz can be copied as a draft, also into another course', async () => {
  const { teacher, student, courseId, id } = await exam([CHOICE, NUMBER], { minutes: 45, penalty: 0.25 });
  const here = (await teacher.post(`/work/${id}/copy`, {})).body;
  expect(here).toMatchObject({
    title: 'Midterm (copy)',
    publishedAt: null,
    points: 6,
    quiz: { minutes: 45, penalty: 0.25 }
  });
  expect(here.questions).toHaveLength(2);
  const other = await course({ teacher: teacher.user });
  const there = (await teacher.post(`/work/${id}/copy`, { courseId: other.id })).body;
  expect(there.questions.map((row: any) => row.prompt)).toEqual(['Pick b', 'One?']);
  // The other course has questions of its own now, so that changing them does not reach back.
  expect((await teacher.get(`/courses/${other.id}/questions`)).body.items).toHaveLength(2);
  expect((await teacher.get(`/courses/${courseId}/questions`)).body.items).toHaveLength(2);
  const foreign = await course();
  expect((await teacher.post(`/work/${id}/copy`, { courseId: foreign.id })).status).toBe(404);
  expect((await student.post(`/work/${id}/copy`, {})).status).toBe(403);
});

test('a teacher hears that the same students have another quiz then, in whichever course it is', async () => {
  const [teacher, colleague, admin] = [await signedIn('teacher'), await signedIn('teacher'), await signedIn('admin')];
  const students = [await signedIn('student'), await signedIn('student'), await signedIn('student')];
  const { id: termId } = await term();
  const mine = await course({ teacher: teacher.user, students: students.map(row => row.user) }, { termId });
  const other = await course({ teacher: colleague.user, students: [students[0]!.user, students[1]!.user] }, { termId });
  const start = Date.now() + 3 * 86_400_000;
  const quiz = async (courseId: number, title: string, from: number, to: number, published: boolean) => {
    const [item] = await db
      .insert(work)
      .values({
        courseId,
        kind: 'quiz',
        title,
        opensAt: new Date(start + from * 60_000),
        closesAt: new Date(start + to * 60_000),
        publishedAt: published ? new Date() : null
      })
      .returning();
    await db.insert(quizzes).values({ workId: item!.id, minutes: 60 });
    return item!.id;
  };
  const own = await quiz(mine.id, 'Mine', 0, 60, false);
  const same = await quiz(other.id, 'Theirs', 30, 90, true);
  await quiz(other.id, 'A draft of theirs', 0, 60, false);
  await quiz(other.id, 'Open for a week', -3 * 1440, 4 * 1440, true);

  const clashes = async () => (await teacher.get(`/work/${own}/clashes`)).body;
  expect(await clashes()).toEqual([expect.objectContaining({ id: same, title: 'Theirs', students: 2, how: 'clash' })]);
  expect((await colleague.get(`/work/${own}/clashes`)).status).toBe(404);
  expect((await students[0]!.get(`/work/${own}/clashes`)).status).toBeGreaterThanOrEqual(403);

  // An admin hears of it as soon as both are published.
  const titles = async () =>
    (await admin.get('/overview')).body.findings.map((row: { title: string }) => row.title) as string[];
  expect(await titles()).not.toContain('Mine and Theirs are at the same time');
  await db.update(work).set({ publishedAt: new Date() }).where(eq(work.id, own));
  expect(await titles()).toContain('Mine and Theirs are at the same time');

  // With more time for both of them, nobody has to choose.
  await db
    .update(work)
    .set({ closesAt: new Date(start + 180 * 60_000) })
    .where(eq(work.id, own));
  expect((await clashes()).filter((row: { how: string }) => row.how !== 'day')).toEqual([]);
  expect(await titles()).not.toContain('Mine and Theirs are at the same time');
});
