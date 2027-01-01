import { isEmptyAnswer } from '../../shared/content';
import type { AnswerValue, Blank, QuestionContent } from '../../shared/questions';

/**
 * Reads the whole text as one number, such as 1.5, 1,5, -3e-4, .5 or 1/3.
 * Anything left over makes it no number at all, so "1 elephant" is not 1.
 */
export function readNumber(value: string): number {
  const text = value
    .trim()
    .replace(/[\u2212\u2013]/g, '-')
    .replace(/\s+/g, '');
  const one = (part: string) => {
    const plain = /^[+-]?\d+,\d+$/.test(part) ? part.replace(',', '.') : part;
    return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(plain) ? Number(plain) : NaN;
  };
  const [top, bottom, ...rest] = text.split('/');
  if (rest.length) return NaN;
  if (bottom === undefined) return one(top!);
  const result = one(top!) / one(bottom);
  return Number.isFinite(result) ? result : NaN;
}

const closeEnough = (given: string, value: number, tolerance: number) => {
  const number = readNumber(given);
  // The extra term only covers how computers store decimals, for example 0.1 + 0.2.
  return Number.isFinite(number) && Math.abs(number - value) <= tolerance + Math.max(1, Math.abs(value)) * 1e-9;
};

const tidy = (text: string, exactCase: boolean) => {
  const plain = text.normalize('NFKC').trim().replace(/\s+/g, ' ');
  return exactCase
    ? plain
    : plain
        .toLocaleLowerCase('tr')
        .replace(/ı/g, 'i')
        .normalize('NFKD')
        .replace(/\u0307/g, '');
};
const sameText = (given: string, accept: string[], exactCase: boolean) =>
  accept.some(right => tidy(right, exactCase) === tidy(given, exactCase));

const fits = (given: string | undefined, blank: Blank) =>
  Boolean(given?.trim()) &&
  (blank.kind === 'number'
    ? closeEnough(given!, blank.value, blank.tolerance)
    : blank.kind === 'pick'
      ? given === blank.right
      : sameText(given!, blank.accept, blank.exactCase));

/** How much of the answer is right, from 0 to 1. Null means that a person has to read it. */
export function shareRight(content: QuestionContent, answer: AnswerValue): number | null {
  if (isEmptyAnswer(answer)) return 0;
  const words = typeof answer === 'string' ? answer : null;
  const list = Array.isArray(answer) ? answer : null;
  const cells = answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : null;
  const part = (blanks: [string, Blank][]) =>
    cells ? blanks.filter(([id, blank]) => fits(cells[id], blank)).length / blanks.length : 0;

  switch (content.kind) {
    case 'choice':
      return Number(words === content.right);
    case 'truth':
      return Number(answer === content.right);
    case 'text':
      return Number(words !== null && sameText(words, content.accept, content.exactCase));
    case 'number':
      return Number(words !== null && closeEnough(words, content.value, content.tolerance));
    case 'choices': {
      if (!list) return 0;
      const picked = new Set(list);
      const hits = content.right.filter(id => picked.has(id)).length;
      // A wrong pick takes a right one away. Otherwise picking everything would give full points.
      return Math.max(0, hits - (picked.size - hits)) / content.right.length;
    }
    case 'order':
      return list ? content.items.filter((item, index) => list[index] === item.id).length / content.items.length : 0;
    case 'table':
      return part(Object.entries(content.blanks));
    case 'parts': {
      const total = content.parts.reduce((sum, { weight }) => sum + (weight ?? 1), 0);
      return cells
        ? content.parts.reduce((sum, { id, blank, weight }) => sum + (fits(cells[id], blank) ? (weight ?? 1) : 0), 0) /
            total
        : 0;
    }
    case 'essay':
      return null;
  }
}

export const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** The lines that a teacher ticks for an essay are written for the points in the bank. A quiz can give more or fewer. */
export const forPoints = (content: QuestionContent, bank: number, here: number): QuestionContent =>
  content.kind !== 'essay' || bank === here
    ? content
    : { ...content, rubric: content.rubric.map(line => ({ ...line, points: round((line.points * here) / bank) })) };

/** What a wrong answer costs. The penalty of a quiz counts only where guessing pays off, and a question can have one of its own. */
export const penaltyFor = (content: QuestionContent, own: number | null, quiz: number) =>
  own ?? (content.kind === 'choice' || content.kind === 'truth' ? quiz : 0);

/** Points for an answer. `penalty` is the share of the points that a wrong answer costs. */
export function grade(
  content: QuestionContent,
  answer: AnswerValue,
  points: number,
  penalty = 0,
  byHand = false
): number | null {
  // Nobody has to read an empty answer.
  if (byHand && !isEmptyAnswer(answer)) return null;
  const share = shareRight(content, answer);
  if (share === null) return null;
  if (share === 0 && !isEmptyAnswer(answer)) return round(-points * penalty) || 0;
  return round(points * share);
}

/** Mixes a copy. */
export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}
