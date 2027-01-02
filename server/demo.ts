/** Fills an empty database with a school to look around in. The dates are set around today. */
import { questionBody, type QuestionContent, type QuestionInput } from '../shared/questions';
import { eq } from 'drizzle-orm';
import { db, migrateDb, pool } from './db';
import {
  activity,
  attemptItems,
  attempts,
  classes,
  courseMembers,
  courses,
  departments,
  faculties,
  gradeGroups,
  materials,
  materialsDone,
  meetings,
  questions,
  quizQuestions,
  quizzes,
  posts,
  presence,
  sessionsHeld,
  submissions,
  terms,
  threadReads,
  threads,
  users,
  weeks,
  work,
  worksheets
} from './db/schema';
import { grade, round } from './lib/grading';
import { hashSecret } from './lib/password';

export const DEMO_PASSWORD = 'demo school 2027';

const now = new Date();
const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1 - (now.getDay() || 7));
/** The day so many days after this week's Monday, at a time. */
const at = (days: number, hours = 0, minutes = 0) =>
  new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + days, hours, minutes);
const day = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
/** The same numbers every time, so that the demo always looks alike. */
let seed = 7;
const random = () => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return seed / 2_147_483_648;
};

const options = (...texts: [text: string, note?: string][]) =>
  texts.map(([text, note = ''], index) => ({ id: 'abcdefgh'[index]!, text, note }));
const QUESTIONS: QuestionInput[] = [
  {
    topic: 'Newton',
    level: 'medium',
    points: 5,
    prompt: "The line is the tangent to $f(x)=x^2-2$ at $x_0=2$. What is the next guess $x_1$ in Newton's method?",
    figure: { kind: 'plot', f: 'x^2 - 2', x: [-0.8, 3.1], y: [-2.7, 4.3], tangentAt: 2 },
    hint: 'Where does the line cross zero?',
    explanation: '$x_1 = 2 - \\frac{2}{4} = 1.5$',
    content: {
      kind: 'choice',
      right: 'c',
      options: options(
        ['1.25', 'Used the slope of f at 1'],
        ['1.41', 'The root itself'],
        ['1.5'],
        ['1.75', 'Went half way']
      )
    }
  },
  {
    topic: 'Root finding',
    level: 'easy',
    points: 5,
    prompt: 'Bisection always converges when $f$ is continuous and changes its sign on $[a, b]$.',
    explanation: 'The interval halves in every step and always holds a root.',
    content: { kind: 'truth', right: true }
  },
  {
    topic: 'Root finding',
    level: 'hard',
    points: 5,
    prompt: 'Bisection starts on $[1, 2]$. How many steps make the error smaller than $0.01$?',
    explanation: '$2^{-7} = 0.0078 < 0.01$, and $2^{-6} = 0.0156$ is still too large.',
    content: { kind: 'choice', right: 'c', options: options(['5'], ['6', 'The error is 0.0156'], ['7'], ['10']) }
  },
  {
    topic: 'Newton',
    level: 'medium',
    points: 5,
    prompt: "How fast does Newton's method converge near a simple root?",
    explanation: 'The error is squared in every step, so the number of right digits doubles.',
    content: {
      kind: 'choice',
      right: 'b',
      options: options(['Linear'], ['Quadratic'], ['Cubic'], ['It depends on the start only'])
    }
  },
  {
    topic: 'Secant',
    level: 'medium',
    points: 5,
    prompt: 'Take one secant step for $f(x)=x^2-2$ from $x_0=1$ and $x_1=2$. Give $x_2$.',
    explanation: '$x_2 = 2 - 2 \\cdot \\frac{2-1}{2-(-1)} = \\frac{4}{3}$',
    content: { kind: 'number', value: 4 / 3, tolerance: 0.005 }
  },
  {
    topic: 'Newton',
    level: 'hard',
    points: 10,
    prompt: "Fill in two steps of Newton's method for $f(x)=x^2-2$.",
    explanation: "Each row uses $x_{n+1} = x_n - \\frac{f(x_n)}{f'(x_n)}$.",
    content: {
      kind: 'table',
      columns: [
        { id: 'n', label: '$n$' },
        { id: 'x', label: '$x_n$' },
        { id: 'f', label: '$f(x_n)$' },
        { id: 'd', label: "$f'(x_n)$" }
      ],
      rows: 3,
      given: { '0:n': '0', '0:x': '2', '1:n': '1', '2:n': '2' },
      blanks: {
        '0:f': { kind: 'number', value: 2 },
        '0:d': { kind: 'number', value: 4 },
        '1:x': { kind: 'number', value: 1.5 },
        '1:f': { kind: 'number', value: 0.25 },
        '1:d': { kind: 'number', value: 3 },
        '2:x': { kind: 'number', value: 1.41667, tolerance: 0.001 }
      }
    }
  },
  {
    topic: 'Linear systems',
    level: 'medium',
    points: 5,
    prompt: 'Put the steps of Gauss elimination in order.',
    explanation: 'Eliminate downwards first, then solve from the last row up.',
    content: {
      kind: 'order',
      items: [
        { id: 'a', text: 'Write the augmented matrix' },
        { id: 'b', text: 'Choose the pivot of the column' },
        { id: 'c', text: 'Make the entries below it zero' },
        { id: 'd', text: 'Repeat for the next column' },
        { id: 'e', text: 'Solve from the last row upwards' }
      ]
    }
  },
  {
    topic: 'Root finding',
    level: 'medium',
    points: 5,
    prompt: 'Which of these methods find roots?',
    explanation: 'Euler and Runge-Kutta solve differential equations.',
    content: {
      kind: 'choices',
      right: ['a', 'c', 'd'],
      options: options(['Bisection'], ['Euler'], ['Newton'], ['Secant'], ['Runge-Kutta'])
    }
  },
  {
    topic: 'Floating point',
    level: 'easy',
    points: 5,
    prompt:
      'What is the name of the smallest number $\\varepsilon$ for which $1 + \\varepsilon \\neq 1$ on a computer?',
    explanation: 'In double precision it is about $2.2 \\cdot 10^{-16}$.',
    content: { kind: 'text', accept: ['machine epsilon', 'epsilon', 'unit roundoff'] }
  },
  {
    topic: 'Newton',
    level: 'hard',
    points: 5,
    prompt: "Explain why Newton's method can fail to converge. Give one function and a starting point where it does.",
    explanation: 'For $x^3-2x+2$ the guesses jump between 0 and 1 forever when you start at 0.',
    content: {
      kind: 'essay',
      key: 'A flat tangent or a cycle, with a function and a starting point that show it.',
      rubric: [
        { id: 'a', label: 'Gives a reason', points: 2 },
        { id: 'b', label: 'Shows a failing case', points: 2 },
        { id: 'c', label: 'Says how it ends', points: 1 }
      ]
    }
  },
  {
    topic: 'Error',
    level: 'medium',
    points: 5,
    prompt: 'Give the absolute error of $3.14$ as a value for $\\pi$, and say if it has three right digits.',
    explanation: '$|\\pi - 3.14| \\approx 0.0016$',
    content: {
      kind: 'parts',
      parts: [
        { id: 'a', label: 'Absolute error', blank: { kind: 'number', value: 0.00159, tolerance: 0.0002 } },
        { id: 'b', label: 'Three right digits, yes or no?', blank: { kind: 'text', accept: ['yes', 'evet'] } }
      ]
    }
  },
  {
    topic: 'Error',
    level: 'easy',
    points: 5,
    prompt: 'Rounding $2.71828$ to three decimals gives',
    explanation: 'The fourth decimal is 2, so nothing is added.',
    content: { kind: 'choice', right: 'a', options: options(['2.718'], ['2.719'], ['2.720'], ['2.717']) }
  }
];

const WEEKS: [title: string, summary: string][] = [
  ['Why numbers go wrong', 'What a computer does with 0.1'],
  ['Taylor polynomials', 'A curve that copies another one'],
  ['Derivatives', 'Slopes from two points'],
  ['Integrals', 'Areas from rectangles and parabolas'],
  ['Differential equations', 'Small steps along a slope'],
  ['Runge-Kutta', 'Better steps'],
  ['Matrices', 'Norms and condition'],
  ['Fixed points', 'Where a function meets the line y = x'],
  ['Least squares', 'The best line through noisy points'],
  ['Linear systems', 'Gauss elimination and LU'],
  ['Floating point', 'How 64 bits hold a number'],
  ['Error analysis', 'How far off, and how we know'],
  ['Root finding', 'Where does a function meet zero?'],
  ['Newton and secant', 'Follow the tangent line to the root, and see when that goes wrong'],
  ['Interpolation', 'One curve through all the points'],
  ['Review', 'Old exams and questions from you']
];
const NEWTON = `## What this week is about

Bisection is safe but slow. Newton's method uses the slope as well: from a guess $x_n$ it follows the tangent line down to zero and takes that point as the next guess.

$$
x_{n+1} = x_n - \\frac{f(x_n)}{f'(x_n)}
$$

Near a simple root the error is squared in every step, so the number of right digits doubles. Far from the root nothing is promised.

## Before the lecture

- Read chapter 2.3 up to the proof
- Run \`newton.py\` with three starting points of your own`;

const NAMES =
  'Elif Aydın,Mert Şahin,Zeynep Kaya,Burak Demir,Ayşe Koç,Emre Polat,Kaan Doğan,Arda Taş,Selin Arslan,Can Öztürk,Ece Yıldız,Defne Kurt,Nehir Aksoy,Onur Çelik,Derya Bulut,Umut Tekin,Ozan Aydın,Pelin Öztürk,Kerem Ateş,Lara Sezer,Yusuf Bal,Nazlı Uçar,Doruk Taş,Efe Acar,Melis Güneş'.split(
    ','
  );

async function main() {
  await migrateDb();
  if ((await db.select({ id: users.id }).from(users).limit(1)).length)
    throw new Error('This database is in use. The demo only fills an empty one.');
  const passwordHash = await hashSecret(DEMO_PASSWORD);

  await db.transaction(async tx => {
    const one = <T>(rows: T[]) => rows[0]!;
    const engineering = one(await tx.insert(faculties).values({ name: 'Engineering' }).returning());
    const science = one(await tx.insert(faculties).values({ name: 'Science' }).returning());
    const computer = one(
      await tx.insert(departments).values({ facultyId: engineering.id, name: 'Computer Engineering' }).returning()
    );
    const maths = one(await tx.insert(departments).values({ facultyId: science.id, name: 'Mathematics' }).returning());
    const rooms = await tx
      .insert(classes)
      .values([1, 2, 3, 4].flatMap(year => ['A', 'B'].map(section => ({ departmentId: computer.id, year, section }))))
      .returning();
    const [second, secondB] = rooms.filter(room => room.year === 2);

    const admin = one(
      await tx
        .insert(users)
        .values({
          role: 'admin',
          name: 'Pelin Öz',
          number: 'pelin.oz',
          email: 'pelin.oz@uni.example',
          passwordHash,
          departmentId: computer.id
        })
        .returning()
    );
    const [deniz, seda, levent] = await tx
      .insert(users)
      .values(
        [
          ['Deniz Karaca', 'deniz.karaca', computer.id],
          ['Seda Erol', 'seda.erol', maths.id],
          ['Levent Ay', 'levent.ay', maths.id]
        ].map(([name, number, departmentId]) => ({
          role: 'teacher' as const,
          name: String(name),
          number: String(number),
          email: `${number}@uni.example`,
          passwordHash,
          departmentId: Number(departmentId)
        }))
      )
      .returning();
    const students = await tx
      .insert(users)
      .values(
        NAMES.map((name, index) => ({
          role: 'student' as const,
          name,
          number: String(20_260_114 + index),
          passwordHash,
          classId: (index % 2 ? secondB! : second!).id,
          extraMinutes: name === 'Arda Taş' ? 10 : 0
        }))
      )
      .returning();
    const elif = students[0]!;

    const term = one(
      await tx
        .insert(terms)
        .values({ name: 'Fall term', startsOn: day(at(-91)), endsOn: day(at(25)), current: true })
        .returning()
    );
    await tx.insert(terms).values({ name: 'Spring term', startsOn: day(at(35)), endsOn: day(at(151)) });

    const makeCourse = async (
      values: Omit<typeof courses.$inferInsert, 'termId'>,
      teacherId: number,
      members: { id: number }[],
      times: Omit<typeof meetings.$inferInsert, 'courseId'>[]
    ) => {
      const course = one(
        await tx
          .insert(courses)
          .values({ ...values, termId: term.id, published: true })
          .returning()
      );
      await tx
        .insert(courseMembers)
        .values([
          { courseId: course.id, userId: teacherId, role: 'teacher' as const },
          ...members.map(({ id }) => ({ courseId: course.id, userId: id, role: 'student' as const }))
        ]);
      await tx.insert(meetings).values(times.map(time => ({ ...time, courseId: course.id })));
      return course;
    };
    const today = now.getDay() || 7;
    const numeric = await makeCourse(
      {
        code: 'MATH240',
        title: 'Numerical Methods',
        departmentId: maths.id,
        icon: 'spline',
        color: 'teal',
        art: 'roots',
        officeHours: 'Tue 14:00, A-317'
      },
      deniz!.id,
      students,
      [
        { weekday: 3, startsAt: '09:00', endsAt: '10:45', room: 'B-204' },
        { weekday: today, startsAt: '13:30', endsAt: '15:15', room: 'B-204' }
      ]
    );
    const programming = await makeCourse(
      {
        code: 'CENG101',
        title: 'Programming',
        departmentId: computer.id,
        icon: 'terminal',
        color: 'orange',
        art: 'tree',
        tone: 'ink',
        officeHours: 'Mon 11:00, A-112'
      },
      deniz!.id,
      students.slice(0, 18),
      [
        { weekday: 1, startsAt: '09:00', endsAt: '10:45', room: 'A-101' },
        { weekday: 3, startsAt: '14:00', endsAt: '15:45', room: 'Lab 3', kind: 'lab' }
      ]
    );
    const databases = await makeCourse(
      {
        code: 'CENG210',
        title: 'Databases',
        departmentId: computer.id,
        icon: 'database',
        color: 'violet',
        art: 'tables',
        tone: 'own'
      },
      levent!.id,
      students.slice(0, 15),
      [{ weekday: 2, startsAt: '10:00', endsAt: '11:45', room: 'B-112' }]
    );
    const statistics = await makeCourse(
      {
        code: 'STAT202',
        title: 'Statistics',
        departmentId: maths.id,
        icon: 'chart-scatter',
        color: 'green',
        art: 'ridges',
        tone: 'ink'
      },
      seda!.id,
      students.slice(0, 20),
      [
        { weekday: 1, startsAt: '13:00', endsAt: '14:45', room: 'C-310' },
        { weekday: 4, startsAt: '10:00', endsAt: '11:45', room: 'C-310' }
      ]
    );

    const plan = await tx
      .insert(weeks)
      .values(
        WEEKS.map(([title, summary], index) => ({
          courseId: numeric.id,
          number: index + 1,
          title,
          summary,
          body: title === 'Newton and secant' ? NEWTON : '',
          startsOn: day(at((index - 13) * 7)),
          endsOn: day(at((index - 13) * 7 + 4)),
          opensAt: index > 14 ? null : at((index - 13) * 7)
        }))
      )
      .returning();
    for (const [course, titles] of [
      [programming, ['Loops', 'Functions', 'Recursion', 'Files']],
      [databases, ['Joins', 'Keys and indexes', 'Normal forms']],
      [statistics, ['Distributions', 'Sampling', 'Confidence intervals', 'Tests']]
    ] as const) {
      await tx.insert(weeks).values(
        titles.map((title, index) => ({
          courseId: course.id,
          number: index + 1,
          title,
          startsOn: day(at((index - 2) * 7)),
          endsOn: day(at((index - 2) * 7 + 4)),
          opensAt: at((index - 2) * 7)
        }))
      );
    }
    const thisWeek = plan[13]!;
    const links = await tx
      .insert(materials)
      .values(
        [
          ['Lecture 14', '31 pages', 'https://example.com/lecture-14'],
          ['Newton fractals', '12 min', 'https://www.youtube.com/watch?v=-RdOwhmqP5s'],
          ['Burden, chapter 2.3', '', 'https://example.com/burden'],
          ['newton.py', '', 'https://example.com/newton.py']
        ].map(([title, detail, url], position) => ({
          weekId: thisWeek.id,
          kind: 'link' as const,
          title: title!,
          detail: detail!,
          url: url!,
          position
        }))
      )
      .returning();
    await tx.insert(materialsDone).values({ materialId: links[0]!.id, userId: elif.id });

    const [exams, sheets] = await tx
      .insert(gradeGroups)
      .values([
        { courseId: numeric.id, name: 'Exams', weight: 60 },
        { courseId: numeric.id, name: 'Worksheets', weight: 40 }
      ])
      .returning();
    const bank = await tx
      .insert(questions)
      .values(
        QUESTIONS.map(question => ({ ...questionBody.parse(question), courseId: numeric.id, createdBy: deniz!.id }))
      )
      .returning();

    const makeWork = async (
      values: typeof work.$inferInsert,
      extra: {
        quiz?: Partial<typeof quizzes.$inferInsert>;
        list?: typeof bank;
        worksheet?: Partial<typeof worksheets.$inferInsert>;
      } = {}
    ) => {
      const points = extra.list
        ? extra.list.reduce((sum, question) => sum + question.points, 0)
        : (values.points ?? (values.kind === 'worksheet' ? 10 : 0));
      const item = one(
        await tx
          .insert(work)
          .values({ publishedAt: at(-7), createdBy: deniz!.id, ...values, points })
          .returning()
      );
      if (values.kind === 'quiz') {
        await tx.insert(quizzes).values({ workId: item.id, ...extra.quiz });
        if (extra.list?.length)
          await tx.insert(quizQuestions).values(
            extra.list.map((question, index) => ({
              workId: item.id,
              questionId: question.id,
              points: question.points,
              position: index + 1
            }))
          );
      }
      if (values.kind === 'worksheet')
        await tx.insert(worksheets).values({ workId: item.id, latePenalty: 1, ...extra.worksheet });
      return item;
    };
    /** An answer that is right with this chance. */
    const answerTo = (content: QuestionContent, right: boolean) => {
      switch (content.kind) {
        case 'choice':
          return right ? content.right : content.options.find(option => option.id !== content.right)!.id;
        case 'truth':
          return right ? content.right : !content.right;
        case 'number':
          return right ? String(Math.round(content.value * 1000) / 1000) : '1';
        case 'text':
          return right ? content.accept[0]! : 'rounding';
        case 'choices':
          return right ? content.right : content.right.slice(1);
        case 'order':
          return right ? content.items.map(step => step.id) : [...content.items].reverse().map(step => step.id);
        case 'table':
          return Object.fromEntries(
            Object.entries(content.blanks).map(([cell, blank], index) => [
              cell,
              blank.kind === 'number'
                ? String(right || index % 2 ? blank.value : 0)
                : blank.kind === 'pick'
                  ? blank.right
                  : blank.accept[0]!
            ])
          );
        case 'parts':
          return Object.fromEntries(
            content.parts.map(({ id, blank }) => [
              id,
              blank.kind === 'number'
                ? String(right ? blank.value : 1)
                : blank.kind === 'pick'
                  ? blank.right
                  : blank.accept[0]!
            ])
          );
        case 'essay':
          return right
            ? "Newton's method follows the tangent line to the next guess, so it depends on the derivative. If the derivative is close to zero the tangent is almost flat, and the next guess jumps very far away.\n\nIt can also get stuck in a loop. For x^3 - 2x + 2 with a start at 0, the next guess is 1 and then 0 again, so it never reaches the root."
            : 'Because the function is too steep.';
      }
    };
    const take = async (
      quiz: { id: number },
      list: typeof bank,
      student: { id: number },
      startedAt: Date,
      options: { chance: number; done?: number; endsAt?: Date; open?: boolean; lost?: boolean; gradeEssays?: boolean }
    ) => {
      const maxScore = list.reduce((sum, question) => sum + question.points, 0);
      const items = list.map((question, index) => {
        const answer =
          index < (options.done ?? list.length) ? answerTo(question.content, random() < options.chance) : null;
        const auto = options.open ? null : grade(question.content, answer, question.points);
        const given = auto ?? (options.gradeEssays ? round(question.points * (0.5 + 0.5 * random())) : null);
        return {
          position: index + 1,
          questionId: question.id,
          points: question.points,
          prompt: question.prompt,
          figure: question.figure,
          content: question.content,
          hint: question.hint,
          explanation: question.explanation,
          answer,
          savedAt: answer === null ? null : startedAt,
          given: options.open ? null : given
        };
      });
      const complete = items.every(item => item.given !== null);
      const attempt = one(
        await tx
          .insert(attempts)
          .values({
            workId: quiz.id,
            userId: student.id,
            number: 1,
            startedAt,
            endsAt: options.endsAt,
            maxScore,
            submittedAt: options.open ? null : new Date(startedAt.getTime() + (22 + random() * 40) * 60_000),
            lastSeenAt: options.lost ? new Date(now.getTime() - 4 * 60_000) : now,
            score: complete && !options.open ? round(items.reduce((sum, item) => sum + item.given!, 0)) : null
          })
          .returning()
      );
      await tx.insert(attemptItems).values(items.map(item => ({ ...item, attemptId: attempt.id })));
    };

    const earlier = await makeWork(
      {
        courseId: numeric.id,
        weekId: plan[12]!.id,
        gradeGroupId: exams!.id,
        kind: 'quiz',
        title: 'Root finding',
        opensAt: at(-5, 9),
        closesAt: at(-3, 18)
      },
      { quiz: { minutes: 30, mixQuestions: false }, list: bank.slice(1, 9) }
    );
    for (const student of students.slice(0, 23))
      await take(earlier, bank.slice(1, 9), student, at(-4, 10 + Math.floor(random() * 6)), { chance: 0.74 });
    const sheet = await makeWork({
      courseId: numeric.id,
      weekId: plan[12]!.id,
      gradeGroupId: sheets!.id,
      kind: 'worksheet',
      title: 'Root finding worksheet',
      closesAt: at(-2, 23, 59),
      body: 'Show the steps, not only the result.'
    });
    for (const [index, student] of students.slice(0, 20).entries()) {
      const graded = index < 15;
      await tx.insert(submissions).values({
        workId: sheet.id,
        userId: student.id,
        text: 'My steps:\n\n1. $x_1 = 1.5$\n2. $x_2 = 1.4167$\n3. The slope is 2, so the error gets two times smaller in every step.',
        submittedAt: at(-3, 15 + (index % 6)),
        ...(graded && {
          given: index ? round(6 + random() * 4) : 8.5,
          comment: index
            ? 'Good work.'
            : 'Clean work, Elif. One idea to fix before the final: slope 2 means that the number of right digits **doubles**. Halving would be slope 1, like bisection.',
          gradedBy: deniz!.id,
          gradedAt: at(-1, 10)
        })
      });
    }

    const closesAt = new Date(Math.max(now.getTime() + 3 * 3_600_000, at(today - 1, 17).getTime()));
    const midterm = await makeWork(
      {
        courseId: numeric.id,
        weekId: thisWeek.id,
        gradeGroupId: exams!.id,
        kind: 'quiz',
        title: 'Midterm',
        body: 'Weeks 10 to 13, and a little of this week.',
        opensAt: new Date(now.getTime() - 2.4 * 3_600_000),
        closesAt
      },
      { quiz: { minutes: 90, allowed: 'A calculator and one page of notes', results: 'by_hand' }, list: bank }
    );
    for (const [index, student] of students.entries()) {
      if (index === 0 || index > 21) continue;
      const startedAt = new Date(now.getTime() - (20 + random() * 45) * 60_000);
      if (index < 9) await take(midterm, bank, student, new Date(now.getTime() - 130 * 60_000), { chance: 0.78 });
      else
        await take(midterm, bank, student, startedAt, {
          chance: 0.75,
          open: true,
          done: 3 + Math.floor(random() * 8),
          lost: index === 17,
          endsAt: new Date(Math.min(startedAt.getTime() + 90 * 60_000, closesAt.getTime()))
        });
    }
    await makeWork({
      courseId: numeric.id,
      weekId: thisWeek.id,
      gradeGroupId: sheets!.id,
      kind: 'worksheet',
      title: 'Convergence worksheet',
      closesAt: at(6, 23, 59),
      body: "Work on paper or in a file. Show the steps, not only the result.\n\n1. Use Newton's method on $f(x)=x^3-x-1$ from $x_0=1.5$. Stop when two guesses agree to four decimals.\n2. Do the same with the secant method from 1 and 2. How many more steps does it need?\n3. Plot the error of both with a log scale. What do the slopes tell you?\n4. Find a starting point where Newton's method on $\\sin x$ misses the closest root."
    });
    await makeWork(
      {
        courseId: numeric.id,
        weekId: plan[14]!.id,
        gradeGroupId: exams!.id,
        kind: 'quiz',
        title: 'Interpolation',
        opensAt: at(11, 14),
        closesAt: at(11, 18)
      },
      { quiz: { minutes: 20 }, list: bank.slice(0, 7) }
    );
    await makeWork({
      courseId: numeric.id,
      weekId: plan[14]!.id,
      gradeGroupId: sheets!.id,
      kind: 'worksheet',
      title: 'Spline worksheet',
      opensAt: at(7, 9),
      closesAt: at(13, 23, 59)
    });
    await makeWork({
      courseId: programming.id,
      kind: 'worksheet',
      title: 'Recursion worksheet',
      closesAt: at(today - 1, 23, 59),
      body: 'Write a function that counts the calls of `fib(n)`.'
    });
    await makeWork({
      courseId: programming.id,
      kind: 'worksheet',
      title: 'Final project',
      closesAt: at(18, 23, 59),
      points: 100,
      body: 'Work in groups of three.'
    });
    await makeWork({
      courseId: databases.id,
      kind: 'worksheet',
      title: 'Normal forms',
      closesAt: at(9, 18),
      body: 'Bring the table into third normal form.',
      createdBy: levent!.id
    });
    await makeWork({
      courseId: statistics.id,
      kind: 'reading',
      title: 'Read chapter 5.2',
      closesAt: at(6, 23, 59),
      createdBy: seda!.id
    });
    await makeWork({
      courseId: statistics.id,
      kind: 'worksheet',
      title: 'Confidence intervals',
      closesAt: at(8, 23, 59),
      body: 'Use the data of the class survey.',
      createdBy: seda!.id
    });

    // What was handed in and graded since the beginning of the term, so that there is something to look back on.
    const past: [courseId: number, teacherId: number, title: string, weeksAgo: number][] = [
      [programming.id, deniz!.id, 'Hello, world', 13],
      [statistics.id, seda!.id, 'Reading a chart', 13],
      [programming.id, deniz!.id, 'Variables and types', 12],
      [databases.id, levent!.id, 'Tables and keys', 12],
      [programming.id, deniz!.id, 'Conditions', 11],
      [databases.id, levent!.id, 'Select', 11],
      [statistics.id, seda!.id, 'Mean and median', 10],
      [programming.id, deniz!.id, 'Loops', 9],
      [databases.id, levent!.id, 'Where', 9],
      [statistics.id, seda!.id, 'Spread of data', 9],
      [programming.id, deniz!.id, 'Strings', 8],
      [databases.id, levent!.id, 'Joins', 8],
      [programming.id, deniz!.id, 'Lists', 7],
      [statistics.id, seda!.id, 'Chance', 7],
      [databases.id, levent!.id, 'Grouping', 6],
      [programming.id, deniz!.id, 'Dictionaries', 5],
      [statistics.id, seda!.id, 'Dice and coins', 5],
      [programming.id, deniz!.id, 'Functions', 4],
      [databases.id, levent!.id, 'Subqueries', 4],
      [statistics.id, seda!.id, 'Distributions', 4],
      [programming.id, deniz!.id, 'Scope', 3],
      [databases.id, levent!.id, 'Views', 3],
      [programming.id, deniz!.id, 'Errors', 2],
      [statistics.id, seda!.id, 'Normal distribution', 2],
      [databases.id, levent!.id, 'Indexes', 1]
    ];
    const inCourse = await tx
      .select({ courseId: courseMembers.courseId, userId: courseMembers.userId })
      .from(courseMembers)
      .where(eq(courseMembers.role, 'student'));
    const membersOf = (courseId: number) =>
      students.filter(student => inCourse.some(row => row.courseId === courseId && row.userId === student.id));
    for (const [courseId, teacherId, title, weeksAgo] of past) {
      const sheet = await makeWork({
        courseId,
        kind: 'worksheet',
        title,
        closesAt: at(4 - weeksAgo * 7, 23, 59),
        body: 'Hand in your answers as one file or write them below.',
        publishedAt: at(-6 - weeksAgo * 7, 8),
        createdBy: teacherId
      });
      await tx.insert(submissions).values(
        membersOf(courseId)
          .filter((student, index) => student.id === elif.id || (index * 7 + weeksAgo) % 11 !== 3)
          .map((student, index) => {
            // Most people hand in on the last day, and some long before.
            const handed = new Date(
              at(4 - weeksAgo * 7 - Math.floor(random() ** 1.6 * 6), 9).getTime() + random() * 13 * 3_600_000
            );
            return {
              workId: sheet.id,
              userId: student.id,
              text: 'My answers are below.',
              submittedAt: handed,
              given:
                Math.round(
                  Math.min(10, 4.2 + ((index + 4) % 6) * 0.7 + random() * 3.4 - (index % 9 === 4 ? 3 : 0)) * 2
                ) / 2,
              gradedBy: teacherId,
              gradedAt: new Date(Math.min(handed.getTime() + 3 * 86_400_000, now.getTime() - 3_600_000))
            };
          })
      );
    }

    // Lists of the last lectures, and messages of every kind.
    for (const [index, topic] of [
      'Fixed points',
      'Least squares',
      'Linear systems',
      'Error analysis',
      'Root finding',
      'Newton and secant'
    ].entries()) {
      const held = one(
        await tx
          .insert(sessionsHeld)
          .values({ courseId: numeric.id, heldOn: day(at((index - 5) * 7 - 5)), topic, createdBy: deniz!.id })
          .returning()
      );
      await tx.insert(presence).values(
        students.map(student => {
          const luck = random();
          return {
            sessionId: held.id,
            userId: student.id,
            status:
              luck < 0.82
                ? ('present' as const)
                : luck < 0.9
                  ? ('late' as const)
                  : luck < 0.94
                    ? ('excused' as const)
                    : ('absent' as const),
            bySelf: luck < 0.7
          };
        })
      );
    }
    for (const [courseId, teacherId, topics] of [
      [programming.id, deniz!.id, ['Conditions', 'Loops', 'Lists', 'Functions', 'Recursion']],
      [databases.id, levent!.id, ['Keys', 'Joins', 'Grouping', 'Indexes']],
      [statistics.id, seda!.id, ['Median', 'Spread', 'Normal distribution', 'Samples']]
    ] as const)
      for (const [index, topic] of topics.entries()) {
        const held = one(
          await tx
            .insert(sessionsHeld)
            .values({ courseId, heldOn: day(at((index - topics.length) * 7 + 3)), topic, createdBy: teacherId })
            .returning()
        );
        await tx.insert(presence).values(
          membersOf(courseId).map(student => {
            const luck = student.id === elif.id ? 0.5 : random();
            const status = luck < 0.8 ? 'present' : luck < 0.87 ? 'late' : luck < 0.91 ? 'excused' : 'absent';
            return { sessionId: held.id, userId: student.id, status: status as 'present' };
          })
        );
      }
    const write = async (
      values: Omit<typeof threads.$inferInsert, 'lastAt'>,
      lines: [authorId: number, body: string, hoursAgo: number][],
      read: number[] = []
    ) => {
      const time = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
      const thread = one(
        await tx
          .insert(threads)
          .values({
            ...values,
            createdBy: values.createdBy ?? lines[0]![0],
            createdAt: time(lines[0]![2]),
            lastAt: time(lines.at(-1)![2])
          })
          .returning()
      );
      await tx
        .insert(posts)
        .values(
          lines.map(([authorId, body, hours]) => ({ threadId: thread.id, authorId, body, createdAt: time(hours) }))
        );
      const readers = [...new Set([lines.at(-1)![0], ...read])];
      await tx.insert(threadReads).values(readers.map(userId => ({ threadId: thread.id, userId })));
    };
    await tx.update(courseMembers).set({ joinedAt: at(-80) });
    await tx.update(users).set({ createdAt: at(-90) });
    for (const [index, { id }] of students.entries())
      if (index % 9 !== 7)
        await tx
          .update(users)
          .set({ lastSeenAt: new Date(now.getTime() - random() * random() * 20 * 86_400_000) })
          .where(eq(users.id, id));
    await write(
      { kind: 'news', courseId: null, title: 'The library stays open until midnight', open: false },
      [[admin.id, 'During the exam weeks the library is open from 8:00 to 24:00, also on Saturday and Sunday.', 70]],
      [elif.id]
    );
    await write(
      { kind: 'news', courseId: numeric.id, title: 'What to bring to the midterm', open: true },
      [
        [
          deniz!.id,
          'Bring a calculator and **one page of notes**, written by hand.\n\n- The quiz opens in B-204 and on your own computer\n- You have 90 minutes\n- Weeks 10 to 13 count, and a little of this week',
          50
        ],
        [students[3]!.id, 'May the page be written on both sides?', 47],
        [deniz!.id, 'Yes, both sides.', 46]
      ],
      [elif.id]
    );
    await write({ kind: 'question', courseId: numeric.id, title: 'Why does the secant method need two points?' }, [
      [students[5]!.id, 'Newton needs one starting point. Why does the secant method need two?', 27],
      [
        students[8]!.id,
        'Because the slope comes from the last two guesses: $x_{n+1} = x_n - f(x_n)\\,\\frac{x_n - x_{n-1}}{f(x_n) - f(x_{n-1})}$',
        25
      ],
      [
        deniz!.id,
        'Exactly. You save the derivative and pay with a second start. The order drops from $2$ to about $1.618$.',
        21
      ]
    ]);
    await write(
      { kind: 'question', courseId: numeric.id, title: 'Could you look at question 4 again?', personId: elif.id },
      [
        [elif.id, 'In *Root finding* I wrote $x_2 = 1.4167$ and got no points. Is the rounding wrong?', 5],
        [deniz!.id, 'The quiz asked for four decimals, and yours has four. I graded it again, please look.', 2]
      ]
    );
    await write({ kind: 'question', courseId: programming.id, title: 'Groups for the final project' }, [
      [students[11]!.id, 'We are two and look for a third person. Anybody?', 30]
    ]);
    await write({ kind: 'help', title: 'Cannot sign in', personId: students[20]!.id, open: false }, [
      [students[20]!.id, 'I have a new phone and do not know my password. I am in A-204 until four.', 1]
    ]);
    await tx.insert(activity).values([
      {
        actorId: admin.id,
        action: 'added a term',
        target: 'term',
        targetId: term.id,
        after: { name: 'Fall term' },
        createdAt: at(-90, 10)
      },
      {
        actorId: admin.id,
        action: 'changed a person',
        target: 'person',
        targetId: elif.id,
        before: { extraMinutes: 0 },
        after: { extraMinutes: 15 },
        createdAt: at(-6, 11)
      },
      {
        actorId: deniz!.id,
        action: 'graded a question again',
        target: 'question',
        targetId: bank[3]!.id,
        after: { title: 'Root finding' },
        createdAt: new Date(now.getTime() - 2 * 3_600_000)
      }
    ]);
  });
  console.log(
    `The demo is ready. Everybody has the password "${DEMO_PASSWORD}".\n  Student: 20260114\n  Teacher: deniz.karaca\n  Admin:   pelin.oz`
  );
}

if (import.meta.main) await main().finally(() => pool.end());
