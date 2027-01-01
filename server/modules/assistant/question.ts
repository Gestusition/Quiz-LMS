import { questionBody, type Blank, type QuestionContent, type QuestionInput } from '../../../shared/questions';

/** A question as a model writes it. One flat shape is far easier to get right than one shape for each kind. */
export interface Written {
  kind?: string;
  prompt?: string;
  options?: string[];
  right?: (string | number | boolean)[];
  unit?: string;
  tolerance?: number;
  items?: string[];
  columns?: string[];
  rows?: string[][];
  parts?: { label?: string; answer?: string | number; weight?: number }[];
  key?: string;
  rubric?: { label?: string; points?: number }[];
  explanation?: string;
  hint?: string;
  topic?: string;
  level?: string;
  points?: number;
  sources?: number[];
}

const texts = (items: unknown) => (Array.isArray(items) ? items.map(item => String(item).trim()).filter(Boolean) : []);
const ids = (items: string[]) => items.map((text, index) => ({ id: `o${index + 1}`, text }));
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const asNumber = (value: unknown) => {
  const number = Number(String(value).trim().replace(',', '.'));
  return String(value).trim() === '' ? NaN : number;
};
/** An answer such as "+ {+; -}" is a choice: the right one, and then what the student chooses from. */
const blank = (answer: unknown) => {
  const pick = /^(.+?)\s*\{(.+;.+)\}$/s.exec(String(answer).trim());
  if (pick)
    return {
      kind: 'pick' as const,
      right: pick[1]!.trim(),
      options: pick[2]!
        .split(';')
        .map(text => text.trim())
        .filter(Boolean)
    };
  const value = asNumber(answer);
  return Number.isNaN(value)
    ? {
        kind: 'text' as const,
        accept: String(answer)
          .split('|')
          .map(text => text.trim())
          .filter(Boolean),
        exactCase: false
      }
    : { kind: 'number' as const, value, tolerance: 0 };
};
const solution = (one: Blank) =>
  one.kind === 'number'
    ? one.value
    : one.kind === 'pick'
      ? `${one.right} {${one.options.join('; ')}}`
      : one.accept.join('|');

/** Turns it into a question of Quiz LMS, or says what is wrong in words that the model can act on. */
export function toQuestion(raw: Written): { question: QuestionInput } | { problem: string } {
  const right = Array.isArray(raw.right) ? raw.right : raw.right === undefined ? [] : [raw.right];
  const options = ids(texts(raw.options)).map(option => ({ ...option, note: '' }));
  // The right answer comes as the text of an option, and now and then as its letter.
  const picked = texts(right).flatMap(
    answer =>
      options.find(option => same(option.text, answer))?.id ??
      (/^[a-l]$/i.test(answer) ? (options[answer.toLowerCase().charCodeAt(0) - 97]?.id ?? []) : [])
  );
  let content: unknown;
  switch (raw.kind) {
    case 'choice':
    case 'choices':
      if (!picked.length || picked.length !== texts(right).length)
        return { problem: 'Each entry of "right" has to be the exact text of one of the options.' };
      content = { kind: raw.kind, options, right: raw.kind === 'choice' ? picked[0] : [...new Set(picked)] };
      break;
    case 'truth': {
      const answer = String(right[0]).toLowerCase();
      if (answer !== 'true' && answer !== 'false')
        return { problem: 'For truth, "right" has to be [true] or [false].' };
      content = { kind: 'truth', right: answer === 'true' };
      break;
    }
    case 'text':
      content = { kind: 'text', accept: texts(right), exactCase: false };
      break;
    case 'number': {
      const value = asNumber(right[0]);
      if (Number.isNaN(value)) return { problem: 'For number, "right" has to hold one number.' };
      content = { kind: 'number', value, tolerance: Math.abs(raw.tolerance ?? 0), unit: raw.unit ?? '' };
      break;
    }
    case 'order':
      content = { kind: 'order', items: ids(texts(raw.items)) };
      break;
    case 'table': {
      const columns = texts(raw.columns).map((label, index) => ({ id: `c${index + 1}`, label }));
      const given: Record<string, string> = {};
      const blanks: Record<string, unknown> = {};
      for (const [row, cells] of (raw.rows ?? []).entries())
        for (const [index, cell] of cells.entries()) {
          const key = `${row}:c${index + 1}`;
          if (String(cell).startsWith('=')) blanks[key] = blank(String(cell).slice(1).trim());
          else given[key] = String(cell);
        }
      content = { kind: 'table', columns, rows: raw.rows?.length ?? 0, given, blanks };
      break;
    }
    case 'parts':
      content = {
        kind: 'parts',
        parts: (raw.parts ?? []).map((part, index) => ({
          id: `p${index + 1}`,
          label: part.label ?? '',
          weight: part.weight ?? 1,
          blank: blank(part.answer ?? '')
        }))
      };
      break;
    case 'essay':
      content = {
        kind: 'essay',
        key: raw.key ?? '',
        rubric: (raw.rubric ?? []).map((line, index) => ({
          id: `r${index + 1}`,
          label: line.label ?? '',
          points: line.points ?? 1
        }))
      };
      break;
    default:
      return { problem: 'The kind has to be choice, choices, truth, text, number, order, table, parts or essay.' };
  }
  const level = ['easy', 'medium', 'hard'].includes(raw.level ?? '') ? raw.level : 'medium';
  const parsed = questionBody.safeParse({
    prompt: raw.prompt ?? '',
    content,
    topic: (raw.topic ?? '').slice(0, 60),
    level,
    points: Math.round((raw.points ?? 5) * 100) / 100,
    hint: (raw.hint ?? '').slice(0, 1000),
    explanation: (raw.explanation ?? '').slice(0, 4000)
  });
  if (parsed.success) return { question: parsed.data };
  const [first] = parsed.error.issues;
  return { problem: `${first!.path.join('.')}: ${first!.message}` };
}

/** What the model reads about a question, so that it can change one that it wrote before. */
export function describe(question: {
  prompt: string;
  content: QuestionContent;
  level: string;
  points: number;
  topic: string;
}) {
  const { content } = question;
  const more: Record<string, unknown> =
    'options' in content
      ? {
          options: content.options.map(option => option.text),
          right: content.options.filter(option => [content.right].flat().includes(option.id)).map(option => option.text)
        }
      : content.kind === 'truth'
        ? { right: [content.right] }
        : content.kind === 'text'
          ? { right: content.accept }
          : content.kind === 'number'
            ? { right: [content.value], tolerance: content.tolerance, unit: content.unit }
            : content.kind === 'order'
              ? { items: content.items.map(item => item.text) }
              : content.kind === 'essay'
                ? { key: content.key, rubric: content.rubric.map(({ label, points }) => ({ label, points })) }
                : content.kind === 'parts'
                  ? { parts: content.parts.map(part => ({ label: part.label, answer: solution(part.blank) })) }
                  : {
                      columns: content.columns.map(column => column.label),
                      rows: Array.from({ length: content.rows }, (_, row) =>
                        content.columns.map(({ id }) => {
                          const cell = content.blanks[`${row}:${id}`];
                          return cell ? `=${solution(cell)}` : (content.given[`${row}:${id}`] ?? '');
                        })
                      )
                    };
  return {
    kind: content.kind,
    prompt: question.prompt,
    ...more,
    topic: question.topic,
    level: question.level,
    points: question.points
  };
}
