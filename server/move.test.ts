import { Browser } from './test/harness';
import { expect, test } from 'bun:test';
import { Database } from 'bun:sqlite';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { db } from './db';
import { attempts, blocks, courses, presence, questions, quizTemplates, shares } from './db/schema';
import { convertAnswer, convertQuestion, moveOld } from './move';

/** A small copy of what version 1 wrote. Only the columns that matter here, because the reader has to cope with gaps. */
const OLD: Record<string, Record<string, Record<string, string | number | null>[]>> = {
  users: {
    users: [
      {
        id: 1,
        name: 'Ada Admin',
        username: 'admin',
        email: '',
        role: 'admin',
        status: 'active',
        createdAt: '2026-01-01 10:00:00'
      },
      {
        id: 2,
        name: 'Tom Teacher',
        username: 'tom',
        email: 'tom@old.example',
        role: 'teacher',
        status: 'active',
        createdAt: ''
      },
      {
        id: 3,
        name: 'Sue Student',
        username: 'sue',
        email: 'sue@old.example',
        role: 'student',
        status: 'active',
        createdAt: ''
      },
      {
        id: 4,
        name: 'Sam Gone',
        username: 'sue2',
        email: 'sam@old.example',
        role: 'student',
        status: 'disabled',
        createdAt: ''
      },
      {
        id: 5,
        name: 'Tia Teacher',
        username: 'tia',
        email: 'tia@old.example',
        role: 'teacher',
        status: 'active',
        createdAt: ''
      }
    ],
    resource_access_grants: [
      { id: 1, resourceType: 'category', resourceId: 5, teacherUserId: 5, accessLevel: 'write', grantedBy: 2 },
      { id: 2, resourceType: 'quiz', resourceId: 1, teacherUserId: 5, accessLevel: 'read', grantedBy: 2 }
    ],
    user_restrictions: [
      {
        id: 1,
        userId: 3,
        restrictionType: 'quiz_blocked',
        scopeType: 'quiz',
        scopeId: 1,
        reason: 'Cheating',
        endsAt: '',
        isActive: 1,
        createdBy: 1
      },
      { id: 2, userId: 3, restrictionType: 'chat_muted', scopeType: 'global', reason: 'Old', endsAt: '', isActive: 0 },
      {
        id: 3,
        userId: 3,
        restrictionType: 'manual_review_required',
        scopeType: 'global',
        reason: 'Twice the same answers',
        endsAt: '',
        isActive: 1
      }
    ]
  },
  teacher: {
    teacher_profiles: [{ id: 1, userId: 2, academicTitle: 'Dr.', officeHours: 'Mon 10:00', departmentId: 1 }]
  },
  student: {
    student_profiles: [
      { id: 1, userId: 3, studentNumber: '2024-001', sectionId: 1 },
      { id: 2, userId: 4, studentNumber: '2024-001', sectionId: null }
    ]
  },
  learning: {
    faculties: [{ id: 1, name: 'Science' }],
    departments: [{ id: 1, facultyId: 1, name: 'Maths' }],
    class_years: [{ id: 1, departmentId: 1, yearNumber: 2 }],
    sections: [{ id: 1, classYearId: 1, name: 'A' }],
    academic_terms: [{ id: 1, name: 'Spring', startDate: '2026-02-02', endDate: '2026-06-12', isActive: 1 }],
    courses: [
      {
        id: 1,
        code: 'num1',
        title: 'Numerics',
        description: 'About numbers',
        credits: 4,
        visibility: 'published',
        departmentId: 1,
        createdBy: 2
      }
    ],
    course_offerings: [{ id: 7, courseId: 1, termId: 1, instructorId: 2, departmentId: 1, capacity: 40 }],
    course_offering_enrollments: [{ id: 1, courseOfferingId: 7, studentId: 3, status: 'active' }],
    enrollments: [{ id: 1, courseId: 1, userId: 4, role: 'student', status: 'suspended' }],
    categories: [{ id: 5, courseId: 1, name: 'Roots' }],
    course_weeks: [
      {
        id: 1,
        courseId: 1,
        weekNumber: 1,
        title: 'Start',
        description: 'Hello',
        startsAt: '',
        endsAt: '',
        visible: 1,
        createdAt: '2026-02-01 08:00:00'
      }
    ],
    attendance_sessions: [{ id: 1, courseOfferingId: 7, sessionDate: '2026-02-03', topic: 'One', createdBy: 2 }],
    attendance_records: [{ id: 1, sessionId: 1, studentId: 3, status: 'late', note: 'Bus' }]
  },
  assessment: {
    questions: [
      {
        id: 1,
        categoryId: 5,
        text: 'Pick',
        type: 'MC',
        options: '["a","b","c"]',
        correctAnswer: '1',
        difficulty: 'EASY',
        gradingType: 'negative',
        points: 2,
        richText: '',
        createdBy: 2
      },
      {
        id: 2,
        categoryId: 5,
        text: 'Explain',
        type: 'ES',
        options: '[]',
        correctAnswer: '',
        difficulty: 'HARD',
        points: 3,
        richText: '',
        createdBy: 2,
        mediaUrl: '/uploads/pic.png'
      }
    ],
    quizzes: [
      {
        id: 1,
        courseId: 1,
        title: 'Old quiz',
        description: '',
        status: 'published',
        startAt: '',
        endAt: '',
        openAt: '',
        closeAt: '',
        timeLimitMinutes: 20,
        durationMinutes: 30,
        attemptsAllowed: 1,
        maxAttempts: 1,
        shuffleQuestions: 0,
        shuffleOptions: 0,
        showCorrectAnswers: 1,
        showResultPolicy: 'immediately',
        penaltyEnabled: 0,
        penaltyRatio: 0,
        requiresSeb: 1,
        createdBy: 2,
        createdAt: '2026-03-01 09:00:00'
      }
    ],
    exam_templates: [
      {
        id: 1,
        name: 'Mine',
        isSystem: 0,
        createdBy: 2,
        defaultsJson: '{"durationMinutes":25,"maxAttempts":2,"showResultPolicy":"after_close"}'
      },
      { id: 2, name: 'Theirs', isSystem: 1 }
    ],
    quiz_questions: [
      { id: 1, quizId: 1, questionId: 1, points: 2, position: 0 },
      { id: 2, quizId: 1, questionId: 2, points: 3, position: 1 }
    ],
    quiz_attempts: [
      {
        id: 9,
        quizId: 1,
        userId: 3,
        attemptNumber: 1,
        startedAt: '2026-03-02 10:00:00',
        submittedAt: '2026-03-02 10:12:00',
        score: 2,
        maxScore: 5
      }
    ],
    attempt_answers: [
      { id: 1, attemptId: 9, questionId: 1, answer: '1', pointsAwarded: 2 },
      { id: 2, attemptId: 9, questionId: 2, answer: 'Because.', pointsAwarded: 0 }
    ],
    assignments: [
      {
        id: 1,
        courseOfferingId: 7,
        title: 'Sheet',
        description: 'Do it',
        dueDate: '2026-03-10',
        status: 'published',
        createdBy: 2,
        createdAt: ''
      }
    ],
    assignment_submissions: [
      {
        id: 1,
        assignmentId: 1,
        studentId: 3,
        submissionText: 'Done',
        submissionUrl: '/uploads/submissions/a.pdf',
        fileName: 'a.pdf',
        grade: '88,5',
        feedback: 'Good',
        submittedAt: '2026-03-09 10:00:00',
        gradedAt: '',
        gradedBy: 2
      }
    ]
  },
  content: {
    announcements: [
      { id: 1, courseId: 1, title: 'Hi', body: 'Welcome', createdBy: 2, createdAt: '2026-02-01 08:00:00' }
    ],
    course_threads: [
      {
        id: 1,
        courseId: 1,
        title: 'Why?',
        body: 'Why?',
        createdBy: 3,
        status: 'locked',
        createdAt: '2026-02-02 08:00:00'
      }
    ],
    course_thread_replies: [{ id: 1, threadId: 1, body: 'So.', createdBy: 2, createdAt: '2026-02-03 08:00:00' }],
    resources: [
      {
        id: 1,
        courseId: 1,
        title: 'Plan',
        type: 'link',
        url: 'https://example.com/plan',
        visibleFrom: '2026-02-05 08:00:00',
        createdBy: 2
      }
    ]
  }
};

test('the data of version 1 arrives with its links, its answers and its points', async () => {
  const folder = path.join(tmpdir(), `old-${crypto.randomUUID()}`);
  await mkdir(path.join(folder, 'up/submissions'), { recursive: true });
  await writeFile(path.join(folder, 'up/pic.png'), 'x');
  await writeFile(path.join(folder, 'up/submissions/a.pdf'), 'pdf');
  for (const [place, tables] of Object.entries(OLD)) {
    const file = new Database(path.join(folder, `quiz.${place}.sqlite`), { create: true });
    for (const [name, rows] of Object.entries(tables)) {
      const columns = [...new Set(rows.flatMap(row => Object.keys(row)))];
      file.run(`create table ${name} (${columns.join(', ')})`);
      for (const row of rows)
        file
          .query(`insert into ${name} values (${columns.map(() => '?').join(', ')})`)
          .run(...columns.map(column => row[column] ?? null));
    }
    file.close();
  }
  const { counts, notes, codes } = await moveOld(folder, path.join(folder, 'up'));
  expect(counts).toMatchObject({
    people: 5,
    templates: 1,
    shares: 2,
    blocks: 2,
    courses: 1,
    questions: 2,
    quizzes: 1,
    attempts: 1,
    worksheets: 1,
    'hand-ins': 1,
    'attendance lists': 1,
    messages: 2,
    materials: 1,
    weeks: 1
  });
  expect(notes).toEqual(['"Old quiz" needed Safe Exam Browser. Enter its key again in the settings of the quiz.']);
  await expect(moveOld(folder, null)).rejects.toThrow('in use already');

  const admin = new Browser();
  expect((await admin.post('/auth/code', { login: codes[0]!.number, code: codes[0]!.code })).status).toBe(204);
  await admin.post('/auth/password', { password: 'a new long password' });
  const people = (await admin.get('/people')).body.items as {
    number: string;
    name: string;
    active: boolean;
    year: number | null;
  }[];
  // Two students had the same number, so the second one keeps the user name.
  expect(people.map(row => [row.number, row.active, row.year])).toEqual([
    ['admin', true, null],
    ['sue2', false, null],
    ['2024-001', true, 2],
    ['tia', true, null],
    ['tom', true, null]
  ]);
  const [course] = await db.select().from(courses);
  expect(course).toMatchObject({
    code: 'NUM1',
    description: 'About numbers',
    credits: 4,
    capacity: 40,
    officeHours: 'Mon 10:00',
    published: true
  });
  expect((await admin.get(`/courses/${course!.id}`)).body).toMatchObject({
    students: 1,
    teachers: [{ name: 'Dr. Tom Teacher' }]
  });
  const bank = await db.select().from(questions).orderBy(questions.id);
  expect(bank[0]).toMatchObject({
    penalty: null,
    byHand: false,
    topic: 'Roots',
    level: 'easy',
    content: { kind: 'choice', right: 'o2' }
  });
  expect(bank[1]!.prompt).toMatch(/!\[Picture\]\(\/api\/pictures\/[\w-]{22}\)$/);
  expect((await db.select().from(quizTemplates))[0]).toMatchObject({
    name: 'Mine',
    settings: { minutes: 25, tries: 2, results: 'after_close' }
  });
  expect((await db.select().from(shares)).map(row => [row.topic, row.workId !== null, row.canEdit])).toEqual([
    ['Roots', false, true],
    [null, true, false]
  ]);
  expect((await db.select().from(blocks))[0]).toMatchObject({
    kind: 'quizzes',
    reason: 'Cheating',
    workId: expect.any(Number)
  });
  expect((await db.select().from(presence))[0]).toMatchObject({ status: 'late', note: 'Bus' });
  // The essay was never graded, so it waits for points now.
  const [attempt] = await db.select().from(attempts);
  expect([attempt!.score, attempt!.maxScore]).toEqual([null, 5]);
  expect((await admin.get('/to-grade')).body).toMatchObject([{ waiting: 1 }]);
  const book = (await admin.get(`/courses/${course!.id}/gradebook`)).body;
  expect(book.students[0].cells.map((cell: { given: number | null }) => cell.given)).toContain(88.5);
});

test('every kind of question and answer of version 1 has a place', () => {
  const part = (more: object) => ({
    partLabel: '(a)',
    partText: 'x',
    correctAnswer: '1.5',
    acceptedAnswers: '[]',
    points: 2,
    ...more
  });
  const order = convertQuestion({ type: 'OR', options: '["x","y"]', correctAnswer: '0,1' }, [], undefined);
  expect([order, convertAnswer(order, '1,0')]).toEqual([
    {
      kind: 'order',
      items: [
        { id: 'o1', text: 'x' },
        { id: 'o2', text: 'y' }
      ]
    },
    ['o2', 'o1']
  ]);
  const parts = convertQuestion(
    { type: 'MP' },
    [part({}), part({ correctAnswer: '+', acceptedAnswers: '["plus"]' })],
    undefined
  );
  expect(parts).toMatchObject({
    parts: [{ weight: 2, blank: { kind: 'number', value: 1.5 } }, { blank: { kind: 'text', accept: ['+', 'plus'] } }]
  });
  expect(convertQuestion({ type: 'MP' }, [part({ correctAnswer: '-', answerType: 'sign' })], undefined)).toMatchObject({
    parts: [{ blank: { kind: 'pick', options: ['+', '-'], right: '-' } }]
  });
  expect(convertAnswer(parts, '{"part_0":"1.5","part_1":"-"}')).toEqual({ p1: '1.5', p2: '-' });
  const table = convertQuestion({ type: 'MT' }, [], {
    columnsJson: '[{"header":"i"},{"header":"a"}]',
    rowCount: 1,
    prefillJson: '{"r0_c0":"0"}',
    correctDataJson: '{"r0_c1":"2"}'
  });
  expect(table).toMatchObject({ given: { '0:c1': '0' }, blanks: { '0:c2': { value: 2 } } });
  expect(convertAnswer(table, '{"r0_c1":"2"}')).toEqual({ '0:c2': '2' });
  expect(
    convertAnswer(convertQuestion({ type: 'MR', options: '["a","b","c"]', correctAnswer: '0,2' }, [], undefined), '0,1')
  ).toEqual(['o1', 'o2']);
  expect(convertAnswer({ kind: 'truth', right: true }, 'False')).toBe(false);
  expect(convertQuestion({ type: 'MC', options: '["only"]', correctAnswer: '0' }, [], undefined).kind).toBe('essay');
});
