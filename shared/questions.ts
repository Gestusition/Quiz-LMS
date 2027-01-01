import { z } from 'zod';

/** The shape of questions and answers, for the server and for the browser. */

const key = z.string().regex(/^[a-z0-9]{1,12}$/, 'This id is not valid.');
const line = (max: number) => z.string().trim().min(1, 'Please fill this in.').max(max, `Use at most ${max} characters.`);
const unique = <T extends { id: string }>(items: T[]) => new Set(items.map(item => item.id)).size === items.length;
const numeric = z.number().refine(Number.isFinite, 'Give a number.');
const tolerance = z.number().min(0).default(0);

const option = z.object({ id: key, text: line(1000), /** For the teacher: what somebody who picks this got wrong. */ note: z.string().trim().max(200).default('') });
const options = z.array(option).min(2, 'Give at least two answers.').max(12).refine(unique, 'Every answer needs an id of its own.');

/** A blank for a number or for a text, in a table or in a question with parts. */
const blank = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('number'), value: numeric, tolerance }),
  z.object({ kind: z.literal('text'), accept: z.array(line(300)).min(1, 'Give at least one right answer.').max(30), exactCase: z.boolean().default(false) })
]);
export type Blank = z.infer<typeof blank>;

const cellKey = z.string().regex(/^\d{1,2}:[a-z0-9]{1,12}$/);

export const questionContent = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('choice'), options, right: key })
    .refine(q => q.options.some(item => item.id === q.right), { path: ['right'], error: 'Mark the right answer.' }),
  z.object({ kind: z.literal('choices'), options, right: z.array(key).min(1, 'Mark at least one right answer.') })
    .refine(q => q.right.every(id => q.options.some(item => item.id === id)), { path: ['right'], error: 'A right answer is missing from the list.' }),
  z.object({ kind: z.literal('truth'), right: z.boolean() }),
  z.object({ kind: z.literal('text'), accept: z.array(line(300)).min(1, 'Give at least one right answer.').max(30), exactCase: z.boolean().default(false) }),
  z.object({ kind: z.literal('number'), value: numeric, tolerance, unit: z.string().trim().max(20).default('') }),
  z.object({
    kind: z.literal('order'),
    /** In the right order. Students always get them mixed. */
    items: z.array(z.object({ id: key, text: line(500) })).min(2, 'Give at least two steps.').max(12).refine(unique)
  }),
  z.object({
    kind: z.literal('table'),
    columns: z.array(z.object({ id: key, label: line(60) })).min(1).max(8).refine(unique),
    rows: z.number().int().min(1).max(20),
    /** Cells by "row:column". The given ones are printed, the others are blanks. */
    given: z.record(cellKey, z.string().max(60)).default({}),
    blanks: z.record(cellKey, blank)
  }).refine(q => Object.keys(q.blanks).length > 0, { path: ['blanks'], error: 'Leave at least one cell for the student.' })
    .refine(q => [...Object.keys(q.blanks), ...Object.keys(q.given)].every(cell => {
      const [row, column] = cell.split(':');
      return Number(row) < q.rows && q.columns.some(item => item.id === column);
    }), { path: ['blanks'], error: 'A cell lies outside the table.' }),
  z.object({
    kind: z.literal('parts'),
    parts: z.array(z.object({ id: key, label: line(300), blank })).min(1).max(12).refine(unique)
  }),
  z.object({
    kind: z.literal('essay'),
    /** What a full answer contains. Only the teacher sees it. */
    key: z.string().trim().max(4000).default(''),
    rubric: z.array(z.object({ id: key, label: line(200), points: z.number().positive().max(1000) })).max(12).refine(unique).default([])
  })
]);
export type QuestionContent = z.infer<typeof questionContent>;
export type QuestionKind = QuestionContent['kind'];

const axis = z.number().min(-1e6).max(1e6);
export const figure = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('plot'),
    /** A function of x, such as x^2 - 2. The browser draws it with a parser of its own and never runs it as code. */
    f: z.string().trim().min(1).max(200).regex(/^[\dxa-z+\-*/^().,\s]+$/i, 'Use x, numbers, + - * / ^ and names such as sin.'),
    x: z.tuple([axis, axis]).refine(([from, to]) => to > from, 'The end comes after the start.'),
    y: z.tuple([axis, axis]).refine(([from, to]) => to > from, 'The end comes after the start.').nullable().default(null),
    /** Draws the tangent at this x, and the point where it meets the axis. */
    tangentAt: axis.nullable().default(null)
  }),
  z.object({ kind: z.literal('image'), fileId: z.number().int().positive(), alt: z.string().trim().min(1, 'Describe the picture for people who cannot see it.').max(300) })
]);
export type Figure = z.infer<typeof figure>;

export const questionBody = z.object({
  topic: z.string().trim().max(60).default(''),
  prompt: line(5000),
  figure: figure.nullable().default(null),
  content: questionContent,
  hint: z.string().trim().max(1000).default(''),
  explanation: z.string().trim().max(4000).default(''),
  level: z.enum(['easy', 'medium', 'hard']).default('medium'),
  points: z.number().positive('Give more than zero points.').max(1000).multipleOf(0.01).default(1)
});
export type QuestionInput = z.input<typeof questionBody>;

/** What a student sends. Cells and parts stay as they were typed. */
export const answerValue = z.union([
  z.string().max(20_000), z.boolean(), z.array(key).max(12), z.record(z.string().max(20), z.string().max(300)), z.null()
]);
export type AnswerValue = z.infer<typeof answerValue>;

/** The part of a question that a student may see during the exam. */
export type OpenContent =
  | { kind: 'choice' | 'choices'; options: { id: string; text: string }[] }
  | { kind: 'truth' | 'text' | 'essay' }
  | { kind: 'number'; unit: string }
  | { kind: 'order'; items: { id: string; text: string }[] }
  | { kind: 'table'; columns: { id: string; label: string }[]; rows: number; given: Record<string, string>; blanks: string[] }
  | { kind: 'parts'; parts: { id: string; label: string; kind: 'number' | 'text' }[] };

export function withoutKey(content: QuestionContent): OpenContent {
  switch (content.kind) {
    case 'choice':
    case 'choices': return { kind: content.kind, options: content.options.map(({ id, text }) => ({ id, text })) };
    case 'truth':
    case 'text':
    case 'essay': return { kind: content.kind };
    case 'number': return { kind: 'number', unit: content.unit };
    case 'order': return { kind: 'order', items: content.items };
    case 'table': return { kind: 'table', columns: content.columns, rows: content.rows, given: content.given, blanks: Object.keys(content.blanks) };
    case 'parts': return { kind: 'parts', parts: content.parts.map(({ id, label, blank: { kind } }) => ({ id, label, kind })) };
  }
}

export const isEmptyAnswer = (answer: AnswerValue | undefined) =>
  answer === null || answer === undefined || (typeof answer === 'string' && !answer.trim())
  || (Array.isArray(answer) && !answer.length)
  || (typeof answer === 'object' && !Array.isArray(answer) && Object.values(answer).every(value => !value.trim()));
