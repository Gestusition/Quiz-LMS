import { Browser, course, person, signedIn } from '../../test/harness';
import { afterAll, beforeEach, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import type { ChatEvent, ChatPart } from '../../../shared/chat';
import { db } from '../../db';
import { attempts, chatMessages, modelKeys, passages, questions, sources, weeks, work } from '../../db/schema';
import { toQuestion } from './question';

/** A language model that says what the test wants, in the form in which the real ones stream. */
type Turn = { text?: string; call?: { name: string; input: object }; status?: number; hang?: boolean };
let script: Turn[] = [];
let heard: { path: string; key: string | null; body: any }[] = [];
const model = Bun.serve({
  port: 0,
  async fetch(request) {
    const url = new URL(request.url);
    const body = await request.json();
    heard.push({
      path: url.pathname,
      key: request.headers.get('authorization') ?? request.headers.get('api-key'),
      body
    });
    // The meaning of a text, for this test: whether it speaks about cats.
    if (url.pathname.endsWith('/embeddings'))
      return Response.json({
        data: (body as any).input.map((text: string, index: number) => ({
          index,
          embedding: /cat|felin/i.test(text) ? [1, 0] : [0, 1]
        }))
      });
    const turn = script.shift() ?? { text: 'ready' };
    if (turn.status) return new Response('{"error":"secret-key-1234 is wrong"}', { status: turn.status });
    const line = (data: object) => `data: ${JSON.stringify(data)}\n\n`;
    const pieces = turn.call
      ? (JSON.stringify(turn.call.input).match(/.{1,40}/gs) ?? []).map((part, index) =>
          line({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      ...(index === 0 && { id: 'c1' }),
                      function: { ...(index === 0 && { name: turn.call!.name }), arguments: part }
                    }
                  ]
                }
              }
            ]
          })
        )
      : ((turn.text ?? '').match(/.{1,5}/gs)?.map(part => line({ choices: [{ delta: { content: part } }] })) ?? []);
    return new Response(
      new ReadableStream({
        async start(out) {
          for (const piece of pieces) out.enqueue(new TextEncoder().encode(piece));
          if (turn.hang) return;
          out.enqueue(new TextEncoder().encode(`${line({ choices: [], usage: { total_tokens: 7 } })}data: [DONE]\n\n`));
          out.close();
        }
      }),
      { headers: { 'Content-Type': 'text/event-stream' } }
    );
  }
});
afterAll(() => model.stop(true));

const KEY = {
  service: 'compatible',
  endpoint: `http://localhost:${model.port}/v1`,
  model: 'test-model',
  secret: 'secret-key-1234'
};
beforeEach(async () => {
  script = [];
  heard = [];
  await db.delete(modelKeys);
});
const connect = async (more: object = {}) => {
  const admin = await signedIn('admin');
  expect((await admin.put('/assistant/keys/school', { ...KEY, ...more })).status).toBe(200);
  heard = [];
  return admin;
};
const setUp = async () => {
  const teacher = await signedIn('teacher');
  const { id } = await course({ teacher: teacher.user });
  return { teacher, id };
};
const say = async (browser: Browser, body: object) => {
  const answer = await browser.post('/chats/say', body);
  const raw = answer.body as unknown;
  const events =
    typeof raw === 'string'
      ? raw
          .trim()
          .split('\n')
          .map(line => JSON.parse(line) as ChatEvent)
      : [raw as ChatEvent];
  return {
    status: answer.status,
    events,
    text: events.flatMap(event => (event.type === 'text' ? event.text : [])).join(''),
    parts: events.flatMap(event => (event.type === 'part' ? [event.part] : []))
  };
};

test('a key is tried before it is saved, is kept encrypted, and never comes back', async () => {
  const [admin, teacher, student] = await Promise.all([signedIn('admin'), signedIn('teacher'), signedIn('student')]);
  script = [{ status: 401 }];
  const wrong = await admin.put('/assistant/keys/school', KEY);
  expect(wrong.status).toBe(502);
  expect(JSON.stringify(wrong.body)).not.toContain('secret-key');
  expect(await db.select().from(modelKeys)).toHaveLength(0);
  const state = (await admin.put('/assistant/keys/school', KEY)).body;
  expect(state).toMatchObject({ ready: true, from: 'school', school: { hint: '1234' } });
  expect(JSON.stringify(state)).not.toContain('secret-key');
  const [row] = await db.select().from(modelKeys);
  expect(row!.secret).not.toContain('secret-key');
  expect((await teacher.get('/assistant')).body).toMatchObject({ ready: true, from: 'school', school: null });
  expect((await student.get('/assistant')).status).toBe(403);
  // The saved key goes only to the address that it was saved with.
  expect((await admin.put('/assistant/keys/school', { ...KEY, secret: undefined, model: 'other' })).status).toBe(200);
  expect(
    (
      await admin.put('/assistant/keys/school', {
        ...KEY,
        secret: undefined,
        endpoint: `http://127.0.0.1:${model.port}/v1`
      })
    ).status
  ).toBe(400);
});

test('two admins who save a key at the same moment leave one', async () => {
  const admins = await Promise.all([signedIn('admin'), signedIn('admin')]);
  const answers = await Promise.all([...admins, ...admins].map(admin => admin.put('/assistant/keys/school', KEY)));
  expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
  expect(await db.select().from(modelKeys)).toHaveLength(1);
});

test('a teacher can only connect services that are known, and not machines in the network', async () => {
  const teacher = await signedIn('teacher');
  for (const endpoint of [
    'http://localhost:5432',
    'https://intranet.school.example/v1',
    'https://10.0.0.5/',
    'https://api.openai.com.evil.example'
  ])
    expect((await teacher.put('/assistant/keys/own', { ...KEY, endpoint })).status).toBe(400);
  expect((await teacher.put('/assistant/keys/school', KEY)).status).toBe(404);
  expect(heard).toHaveLength(0);
});

test('it reads the course, shows questions with their sources, and saves nothing by itself', async () => {
  await connect();
  const { teacher, id } = await setUp();
  await db.insert(weeks).values({
    courseId: id,
    number: 1,
    title: 'Roots',
    body: "Newton's method squares the error near a simple root.",
    startsOn: '2026-10-05',
    endsOn: '2026-10-09'
  });
  script = [
    { call: { name: 'search_course', input: { query: 'Newton error' } } },
    {
      call: {
        name: 'propose_questions',
        input: {
          title: 'Newton',
          questions: [
            {
              kind: 'choice',
              prompt: 'How fast?',
              options: ['Linear', 'Quadratic'],
              right: ['Cubic'],
              explanation: '',
              level: 'easy',
              points: 5
            }
          ]
        }
      }
    },
    {
      call: {
        name: 'propose_questions',
        input: {
          title: 'Newton',
          questions: [
            {
              kind: 'choice',
              prompt: 'How fast?',
              options: ['Linear', 'Quadratic'],
              right: ['Quadratic'],
              explanation: 'The error is squared.',
              level: 'easy',
              points: 5,
              sources: [0, 999_999]
            }
          ]
        }
      }
    },
    { text: 'I wrote one question.' }
  ];
  const first = await say(teacher, { courseId: id, text: 'Write a question about Newton' });
  const passage = (
    await db
      .select({ id: passages.id })
      .from(passages)
      .innerJoin(sources, eq(sources.id, passages.sourceId))
      .where(eq(sources.courseId, id))
  )[0]!;
  expect(heard[1]!.body.messages.at(-1).content).toContain(`<passage id="${passage.id}" from="Week 1, Roots">`);
  // The first list had a wrong answer key, so the model had to try again before anybody saw it.
  expect(heard[2]!.body.messages.at(-1).content).toContain('Question 1');
  expect(first.parts).toHaveLength(1);
  expect(first.parts[0]).toMatchObject({
    kind: 'questions',
    items: [{ question: { prompt: 'How fast?', content: { kind: 'choice', right: 'o2' } }, sources: [] }]
  });
  expect([first.text, first.events.at(-1)!.type]).toEqual(['I wrote one question.', 'end']);
  expect(await db.select().from(questions).where(eq(questions.courseId, id))).toHaveLength(0);

  const { chatId } = first.events[0] as { chatId: number };
  script = [{ text: 'Sure.' }];
  await say(teacher, { chatId, courseId: id, text: 'Make it harder' });
  const sent = heard.at(-1)!.body.messages as { role: string; content: string }[];
  expect(sent.find(message => message.role === 'assistant')!.content).toContain('"right":["Quadratic"]');
  const saved = (await teacher.get(`/chats/${chatId}`)).body;
  expect(saved.messages.map((message: { fromUser: boolean }) => message.fromUser)).toEqual([true, false, true, false]);
  expect((await (await signedIn('teacher')).get(`/chats/${chatId}`)).status).toBe(404);
});

test('results go to the model without names, and only for courses that the teacher teaches', async () => {
  await connect();
  const { teacher, id } = await setUp();
  const other = await setUp();
  const student = await person('student', { name: 'Very Secret Name' });
  const [quiz] = await db.insert(work).values({ courseId: id, kind: 'quiz', title: 'Midterm', points: 10 }).returning();
  const { quizzes } = await import('../../db/schema');
  await db.insert(quizzes).values({ workId: quiz!.id });
  await db.insert(attempts).values({
    workId: quiz!.id,
    userId: student.id,
    number: 1,
    startedAt: new Date(),
    submittedAt: new Date(),
    maxScore: 10,
    score: 7
  });
  script = [{ call: { name: 'quiz_results', input: { workId: quiz!.id } } }, { text: 'Fine.' }];
  await say(teacher, { courseId: id, text: 'How was it?' });
  const result = heard[1]!.body.messages.at(-1).content as string;
  expect(result).toContain('"percents":[70]');
  expect(JSON.stringify(heard)).not.toContain('Very Secret Name');
  script = [{ call: { name: 'quiz_results', input: { workId: quiz!.id } } }, { text: 'No.' }];
  await say(other.teacher, { courseId: other.id, text: 'How was theirs?' });
  expect(heard.at(-1)!.body.messages.at(-1).content).toBe('This course was not found.');
  expect((await say(other.teacher, { courseId: id, text: 'Hello' })).status).toBe(404);
});

test('a stopped answer keeps what was written, and a broken connection is told in plain words', async () => {
  await connect();
  const { teacher, id } = await setUp();
  script = [{ text: 'Half of an answer', hang: true }];
  const controller = new AbortController();
  const running = teacher
    .send('POST', '/chats/say', { courseId: id, text: 'Go on' }, {}, controller.signal)
    .catch(() => null);
  const mine = () => teacher.get('/chats').then(answer => answer.body as { id: number }[]);
  while (!heard.length) await Bun.sleep(10);
  await Bun.sleep(80);
  controller.abort();
  await running;
  const [{ id: stopped }] = (await mine()) as [{ id: number }];
  let messages: { parts: ChatPart[] }[] = [];
  for (let round = 0; round < 50 && messages.length < 2; round += 1) {
    await Bun.sleep(20);
    messages = (await teacher.get(`/chats/${stopped}`)).body.messages;
  }
  expect(messages[1]!.parts).toEqual([{ kind: 'text', text: 'Half of an answer' }]);
  script = [{ status: 500 }, { status: 500 }];
  const broken = await say(teacher, { courseId: id, text: 'Hi' });
  expect(broken.events.at(-1)).toEqual({ type: 'error', message: 'The language model answered with an error (500).' });
  const { chatId } = broken.events[0] as { chatId: number };
  const kept = await db.select().from(chatMessages).where(eq(chatMessages.chatId, chatId));
  expect((kept[1]!.parts as ChatPart[]).at(-1)!.kind).toBe('problem');
});

test('a search finds words and, with a second model, also meaning', async () => {
  await connect({ embeddingModel: 'meaning' });
  const { teacher, id } = await setUp();
  for (const [title, text] of [
    ['Animals', 'Cats sleep most of the day.'],
    ['Cars', 'An engine needs oil.']
  ])
    expect((await teacher.post(`/courses/${id}/sources`, { title, text })).status).toBe(201);
  script = [{ call: { name: 'search_course', input: { query: 'feline habits' } } }, { text: 'Done.' }];
  await say(teacher, { courseId: id, text: 'Look' });
  const answer = heard.findLast(row => row.path.endsWith('completions'))!.body.messages.at(-1).content as string;
  expect(answer.indexOf('Cats sleep')).toBeGreaterThan(-1);
  const list = (await teacher.get(`/courses/${id}/sources`)).body;
  expect(list.map((row: { title: string }) => row.title)).toEqual(['Animals', 'Cars']);
  expect((await (await signedIn('teacher')).delete(`/sources/${list[0].id}`)).status).toBe(404);
  expect((await teacher.delete(`/sources/${list[0].id}`)).status).toBe(204);
});

test('every kind of question can be written', () => {
  const good = (raw: object) => {
    const read = toQuestion({ prompt: 'Q', ...raw } as never);
    return 'question' in read ? read.question.content : read.problem;
  };
  expect(good({ kind: 'choices', options: ['a', 'b', 'c'], right: ['a', 'C'] })).toMatchObject({ right: ['o1', 'o3'] });
  expect(good({ kind: 'truth', right: [false] })).toEqual({ kind: 'truth', right: false });
  expect(good({ kind: 'number', right: ['1,5'], tolerance: 0.1, unit: 'm' })).toMatchObject({
    value: 1.5,
    tolerance: 0.1,
    unit: 'm'
  });
  expect(good({ kind: 'order', items: ['one', 'two'] })).toMatchObject({ kind: 'order' });
  expect(
    good({
      kind: 'table',
      columns: ['n', 'x'],
      rows: [
        ['0', '1'],
        ['1', '= 1.5']
      ]
    })
  ).toMatchObject({ rows: 2, given: { '0:c1': '0' }, blanks: { '1:c2': { kind: 'number', value: 1.5 } } });
  expect(good({ kind: 'parts', parts: [{ label: 'a', answer: 'Newton|Raphson' }] })).toMatchObject({
    parts: [{ blank: { kind: 'text', accept: ['Newton', 'Raphson'] } }]
  });
  expect(good({ kind: 'essay', rubric: [{ label: 'why', points: 3 }] })).toMatchObject({ rubric: [{ points: 3 }] });
  expect(good({ kind: 'choice', options: ['a', 'a'], right: ['a'] })).toContain('same');
  expect(good({ kind: 'song' })).toContain('kind');
});

test('a plan for questions is kept to, also when the model does not', async () => {
  await connect();
  const { teacher, id } = await setUp();
  const truth = (level: string, prompt: string) => ({
    kind: 'truth',
    prompt,
    right: [true],
    explanation: 'It is so.',
    level,
    points: 2
  });
  const plan = { topic: 'cats', counts: { truth: 2 }, level: 'hard', language: 'Turkish', minutes: 15, wishes: '' };
  script = [
    { call: { name: 'propose_questions', input: { title: 'Cats', questions: [truth('hard', 'One?')] } } },
    {
      call: {
        name: 'propose_questions',
        input: { title: 'Cats', questions: [truth('hard', 'One?'), truth('easy', 'Two?')] }
      }
    },
    {
      call: {
        name: 'propose_questions',
        input: { title: 'Cats', questions: [truth('hard', 'One?'), truth('hard', 'Two?')] }
      }
    },
    { text: 'Done' }
  ];
  const { parts } = await say(teacher, { courseId: id, text: 'Write 2', plan });
  expect(parts).toHaveLength(1);
  expect(parts[0]).toMatchObject({
    kind: 'questions',
    minutes: 15,
    items: [{ question: { level: 'hard' } }, { question: { level: 'hard' } }]
  });
  const [{ id: chatId }] = (await teacher.get('/chats')).body;
  script = [
    { call: { name: 'propose_questions', input: { title: 'Cats', questions: [truth('easy', 'Three?')] } } },
    { text: 'Done' }
  ];
  const before = heard.length;
  expect((await say(teacher, { courseId: id, chatId, text: 'Another one' })).parts[0]).toMatchObject({ minutes: 15 });
  heard.length = before;
  const answers = JSON.stringify(heard.at(-1)!.body.messages.filter((message: any) => message.role === 'tool'));
  expect(answers).toContain('wants 2 of the kind truth, and there are 1');
  expect(answers).toContain('has to have the level hard');
  expect(
    (await teacher.post('/chats/say', { courseId: id, text: 'x', plan: { ...plan, counts: { truth: 15, essay: 6 } } }))
      .status
  ).toBe(400);
});

test('it explains a question that is there, and only to those who teach the course', async () => {
  await connect();
  const { teacher, id } = await setUp();
  const question = { prompt: 'Is $1+1=2$?', content: { kind: 'truth', right: true }, points: 1 };
  script = [{ text: 'Because one and one make two.' }];
  expect((await teacher.post('/assistant/explanation', { courseId: id, question })).body).toEqual({
    explanation: 'Because one and one make two.'
  });
  expect((await (await signedIn('teacher')).post('/assistant/explanation', { courseId: id, question })).status).toBe(
    404
  );
  expect((await (await signedIn('student')).post('/assistant/explanation', { courseId: id, question })).status).toBe(
    403
  );
});
