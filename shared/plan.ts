import type { QuestionKind } from './questions';

/** A set of questions that a teacher orders from the assistant: how many of each kind, how hard, and about what. */
export interface QuestionPlan {
  topic: string;
  counts: Partial<Record<QuestionKind, number>>;
  level: 'easy' | 'medium' | 'hard' | 'mixed';
  language: string;
  /** The time limit of the quiz, if a new one is made of them. */
  minutes: number | null;
  wishes: string;
}

const NAMES: Record<QuestionKind, [string, string]> = {
  choice: ['multiple choice question', 'multiple choice questions'],
  choices: ['question with several right answers', 'questions with several right answers'],
  truth: ['true or false question', 'true or false questions'],
  text: ['question with a short text', 'questions with a short text'],
  number: ['question with a number', 'questions with a number'],
  order: ['ordering question', 'ordering questions'],
  table: ['table', 'tables'],
  parts: ['question in parts', 'questions in parts'],
  essay: ['essay question', 'essay questions']
};
const entries = (plan: QuestionPlan) =>
  (Object.entries(plan.counts) as [QuestionKind, number][]).filter(([, count]) => count > 0);
export const planTotal = (plan: QuestionPlan) => entries(plan).reduce((sum, [, count]) => sum + count, 0);

/** The plan as a sentence, which stands in the talk like a message that somebody typed. */
export function planText(plan: QuestionPlan) {
  const kinds = entries(plan).map(([kind, count]) => `${count} ${NAMES[kind][count === 1 ? 0 : 1]}`);
  return [
    `Write ${kinds.join(', ')}${plan.topic ? ` about ${plan.topic}` : ''}.`,
    plan.level === 'mixed' ? 'Mix easy, medium and hard ones.' : `All of them ${plan.level}.`,
    plan.language && `In ${plan.language}.`,
    plan.minutes && `The quiz takes ${plan.minutes} minutes.`,
    plan.wishes
  ]
    .filter(Boolean)
    .join(' ');
}

/** Says what is different from the plan, or nothing. */
export function planProblem(plan: QuestionPlan, questions: { content: { kind: QuestionKind }; level: string }[]) {
  const problems: string[] = [];
  const planned = new Map(entries(plan));
  for (const kind of new Set([...planned.keys(), ...questions.map(question => question.content.kind)])) {
    const [want, got] = [planned.get(kind) ?? 0, questions.filter(question => question.content.kind === kind).length];
    if (want !== got) problems.push(`The teacher wants ${want} of the kind ${kind}, and there are ${got}.`);
  }
  const levels = new Set(questions.map(question => question.level));
  if (plan.level !== 'mixed' && (levels.size > 1 || !levels.has(plan.level)))
    problems.push(`Every question has to have the level ${plan.level}.`);
  if (plan.level === 'mixed' && planTotal(plan) >= 3 && levels.size < 3)
    problems.push('There have to be easy, medium and hard questions.');
  return problems.join(' ');
}
