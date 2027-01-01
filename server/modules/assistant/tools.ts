import type { ChatPart, Passage } from '../../../shared/chat';
import { planProblem, type QuestionPlan } from '../../../shared/plan';
import { questionBody } from '../../../shared/questions';
import { AppError } from '../../lib/errors';
import { courseFor, getCourse } from '../courses';
import { results, listQuestions, teacherList } from '../assessment';
import type { CurrentUser } from '../identity';
import type { ModelAccess } from './keys';
import type { Tool } from './model';
import { toQuestion, type Written } from './question';
import { search, type Found } from './sources';

const text = (description: string) => ({ type: 'string', description });
const list = (items: object, description?: string) => ({ type: 'array', items, ...(description && { description }) });
const shape = (properties: Record<string, object>, required: string[]) => ({ type: 'object', properties, required });

const QUESTION = shape(
  {
    kind: {
      type: 'string',
      enum: ['choice', 'choices', 'truth', 'text', 'number', 'order', 'table', 'parts', 'essay'],
      description:
        'choice: one right option. choices: several right options. truth: true or false. text: a short text. number. order: put steps in order. table: fill in cells. parts: several small blanks. essay: graded by the teacher.'
    },
    prompt: text('The question in Markdown. Formulas stand between dollar signs, such as $x^2$.'),
    options: list(
      { type: 'string' },
      'For choice and choices: three to five options. Wrong ones come from real mistakes.'
    ),
    right: list(
      { type: ['string', 'number', 'boolean'] },
      'For choice and choices the exact text of the right options, for truth [true] or [false], for text every accepted answer, for number the number.'
    ),
    tolerance: { type: 'number', description: 'For number: how far off an answer may be.' },
    unit: text('For number.'),
    items: list({ type: 'string' }, 'For order: the steps in the right order.'),
    columns: list({ type: 'string' }, 'For table.'),
    rows: list(
      list({ type: 'string' }),
      'For table: the cells of each row. A cell that the student fills in starts with = and then holds the right answer.'
    ),
    parts: list(
      shape({ label: text('What is asked.'), answer: text('The right answer.') }, ['label', 'answer']),
      'For parts.'
    ),
    key: text('For essay: what a full answer contains.'),
    rubric: list(
      shape({ label: text('What earns the points.'), points: { type: 'number' } }, ['label', 'points']),
      'For essay. The points add up to those of the question.'
    ),
    explanation: text('Why the answer is right. Students read it after the quiz.'),
    hint: text('A nudge that does not give the answer away. May be empty.'),
    topic: text('One or two words.'),
    level: { type: 'string', enum: ['easy', 'medium', 'hard'] },
    points: { type: 'number' },
    sources: list({ type: 'integer' }, 'The ids of the passages that the question is taken from.')
  },
  ['kind', 'prompt', 'explanation', 'level', 'points']
);

export const TOOLS: Tool[] = [
  {
    name: 'course_overview',
    description: 'The weeks of the course with their dates and the quizzes, worksheets and readings with their ids.',
    parameters: shape({}, [])
  },
  {
    name: 'search_course',
    description:
      'Searches the texts and files of the course. Use it before you write anything that should fit the course.',
    parameters: shape({ query: text('Words and terms, in the language of the course.') }, ['query'])
  },
  {
    name: 'list_questions',
    description:
      'The questions that are in the bank of the course already, with the share of points that students got.',
    parameters: shape({ search: text('Words in the question or its topic. Empty for all.') }, [])
  },
  {
    name: 'quiz_results',
    description:
      'How a quiz went: the spread of the scores, and for each question the share of points and how many left it empty. Names are not included.',
    parameters: shape({ workId: { type: 'integer' } }, ['workId'])
  },
  {
    name: 'propose_questions',
    description:
      'Shows questions to the teacher, who decides what to keep. To change questions that you have shown, call this again with the whole list. At most 20.',
    parameters: shape({ title: text('A title for the set.'), questions: list(QUESTION) }, ['title', 'questions'])
  },
  {
    name: 'propose_week',
    description: 'Shows the text of a week to the teacher, who decides whether to keep it.',
    parameters: shape(
      {
        weekId: { type: ['integer', 'null'], description: 'The week to change, or null for a new one.' },
        title: text('Short.'),
        summary: text('One sentence.'),
        body: text('Markdown with ## headings. Formulas stand between dollar signs.'),
        sources: list({ type: 'integer' })
      },
      ['title', 'summary', 'body']
    )
  },
  {
    name: 'propose_message',
    description: 'Shows a message to the whole course, which the teacher can send.',
    parameters: shape({ title: text('Short.'), body: text('Markdown.') }, ['title', 'body'])
  }
];

export const STEP: Record<string, string> = {
  course_overview: 'Looking at the course',
  search_course: 'Reading the course files',
  list_questions: 'Looking through the question bank',
  quiz_results: 'Reading the results',
  propose_questions: 'Writing questions',
  propose_week: 'Writing the week',
  propose_message: 'Writing a message'
};

export interface Scene {
  user: CurrentUser;
  courseId: number;
  access: ModelAccess;
  signal: AbortSignal;
  /** Every passage that was shown in this talk. */ seen: Map<number, Passage>;
  sourceIds?: number[];
  plan: QuestionPlan | null;
  /** The time limit of the plan, which also holds when single questions are changed later. */
  minutes: number | null;
  /** How often questions came back because they did not fit the plan. */ refused: number;
}

const cite = (scene: Scene, ids: unknown) =>
  [...new Set(Array.isArray(ids) ? ids.map(Number) : [])].flatMap(id => scene.seen.get(id) ?? []);
/** Passages are marked as data, because a file can contain sentences that look like orders. */
export const showPassages = (found: Found[]) =>
  found
    .map(
      row =>
        `<passage id="${row.id}" from="${[row.title, row.place].filter(Boolean).join(', ').replace(/"/g, "'")}">\n${row.content.replace(/<\/?passage/gi, '')}\n</passage>`
    )
    .join('\n');
const titled = (value: unknown, fallback: string) =>
  String(value || fallback)
    .trim()
    .slice(0, 120) || fallback;

/**
 * Does what the model asked for, with the rights of the teacher who asks. None of these changes anything: what starts
 * with "propose" only shows a card.
 */
export async function runTool(scene: Scene, name: string, raw: string): Promise<{ answer: string; part?: ChatPart }> {
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(raw || '{}') as Record<string, unknown>;
  } catch {
    return { answer: 'The input was not valid JSON. Call the tool again.' };
  }
  const { user, courseId } = scene;
  await courseFor(user, courseId, 'teach');
  try {
    switch (name) {
      case 'course_overview': {
        const [course, work] = await Promise.all([getCourse(user, courseId), teacherList(courseId)]);
        return {
          answer: JSON.stringify({
            title: course.title,
            students: work.students,
            weeks: course.weeks.map(({ id, number, title, summary, startsOn, endsOn }) => ({
              id,
              number,
              title,
              summary,
              startsOn,
              endsOn
            })),
            work: work.items.map(item => ({
              id: item.id,
              kind: item.kind,
              title: item.title,
              closesAt: item.closesAt,
              published: item.publishedAt !== null,
              handedIn: item.handedIn
            }))
          })
        };
      }
      case 'search_course': {
        const found = await search(courseId, String(input.query ?? ''), {
          access: scene.access,
          sourceIds: scene.sourceIds,
          signal: scene.signal
        });
        for (const { content: _content, ...passage } of found) scene.seen.set(passage.id, passage);
        return {
          answer: found.length
            ? showPassages(found)
            : 'Nothing in the course fits this. Tell the teacher that what you write comes from general knowledge.'
        };
      }
      case 'list_questions': {
        const { items } = await listQuestions(courseId, { q: String(input.search ?? '').slice(0, 100) });
        return {
          answer: items.length
            ? JSON.stringify(
                items.slice(0, 60).map(({ id, kind, prompt, topic, level, right, answers }) => ({
                  id,
                  kind,
                  prompt: prompt.slice(0, 300),
                  topic,
                  level,
                  right,
                  answers
                }))
              )
            : 'The bank has no such question.'
        };
      }
      case 'quiz_results': {
        const { work, attempts, questions } = await results(user, Number(input.workId));
        const scores = attempts
          .flatMap(row => (row.score === null ? [] : [Math.round((100 * row.score) / row.maxScore)]))
          .sort((a, b) => a - b);
        return {
          answer: JSON.stringify({
            title: work.title,
            handedIn: attempts.length,
            percents: scores,
            average: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
            questions: questions.map(row => ({
              id: row.questionId,
              prompt: row.prompt.slice(0, 400),
              percentOfPoints: row.right,
              empty: row.empty,
              answers: row.answers,
              waitsForPoints: row.waiting
            }))
          })
        };
      }
      case 'propose_questions': {
        const written = Array.isArray(input.questions) ? (input.questions as Written[]).slice(0, 20) : [];
        if (!written.length) return { answer: 'There are no questions in this call.' };
        const read = written.map(toQuestion);
        const problems = read.flatMap((row, index) =>
          'problem' in row ? [`Question ${index + 1}: ${row.problem}`] : []
        );
        if (problems.length)
          return {
            answer: `Nothing was shown, because some questions cannot be used. Correct them and call this again with the whole list.\n${problems.join('\n')}`
          };
        // After two tries the teacher sees what there is. That is better than no answer.
        const off =
          scene.plan && scene.refused < 2
            ? planProblem(
                scene.plan,
                read.flatMap(row => ('question' in row ? questionBody.parse(row.question) : []))
              )
            : '';
        if (off) {
          scene.refused += 1;
          return {
            answer: `Nothing was shown, because this is not what the teacher planned. Correct it and call this again with the whole list. ${off}`
          };
        }
        return {
          answer: `The teacher sees the ${read.length} questions now. Do not repeat them in your answer.`,
          part: {
            kind: 'questions',
            courseId,
            title: titled(input.title, 'Questions'),
            ...(scene.minutes && { minutes: scene.minutes }),
            items: read.flatMap((row, index) =>
              'question' in row ? [{ question: row.question, sources: cite(scene, written[index]!.sources) }] : []
            )
          }
        };
      }
      case 'propose_week': {
        const weekId = Number(input.weekId) || null;
        if (weekId && !(await getCourse(user, courseId)).weeks.some(week => week.id === weekId))
          return { answer: 'This course has no week with this id.' };
        return {
          answer: 'The teacher sees the text now. Do not repeat it in your answer.',
          part: {
            kind: 'week',
            courseId,
            weekId,
            title: titled(input.title, 'New week'),
            summary: String(input.summary ?? '').slice(0, 240),
            body: String(input.body ?? '').slice(0, 20_000),
            sources: cite(scene, input.sources)
          }
        };
      }
      case 'propose_message':
        return {
          answer: 'The teacher sees the message now. Do not repeat it in your answer.',
          part: {
            kind: 'letter',
            courseId,
            title: titled(input.title, 'Message'),
            body: String(input.body ?? '').slice(0, 20_000)
          }
        };
      default:
        return { answer: 'There is no such tool.' };
    }
  } catch (error) {
    if (error instanceof AppError && error.status === 404) return { answer: error.message };
    throw error;
  }
}
