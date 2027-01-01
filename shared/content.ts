import type { AnswerValue, QuestionContent } from './questions';

/** What the server and the browser both do with questions. Without the checks, which only the server needs. */

/** The part of a question that a student may see during the exam. */
export type OpenContent =
  | { kind: 'choice' | 'choices'; options: { id: string; text: string }[] }
  | { kind: 'truth' }
  | { kind: 'text' | 'essay' }
  | { kind: 'number'; unit: string }
  | { kind: 'order'; items: { id: string; text: string }[] }
  | { kind: 'table'; columns: { id: string; label: string }[]; rows: number; given: Record<string, string>; blanks: string[] }
  | { kind: 'parts'; parts: { id: string; label: string; kind: 'number' | 'text' }[] };

export function withoutKey(content: QuestionContent): OpenContent {
  switch (content.kind) {
    case 'choice':
    case 'choices': return { kind: content.kind, options: content.options.map(({ id, text }) => ({ id, text })) };
    case 'truth': return { kind: 'truth' };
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
