import type { QuestionInput } from './questions';

/** One piece of a message in a talk with the assistant. */
export type ChatPart =
  | { kind: 'text'; text: string }
  /** What the assistant did in between, such as reading the course files. */
  | { kind: 'step'; label: string }
  | {
      kind: 'questions';
      courseId: number;
      title: string;
      /** The time limit that the teacher planned. */ minutes?: number | null;
      items: { question: QuestionInput; sources: Passage[] }[];
    }
  | {
      kind: 'week';
      courseId: number;
      weekId: number | null;
      title: string;
      summary: string;
      body: string;
      sources: Passage[];
    }
  | { kind: 'letter'; courseId: number; title: string; body: string }
  | { kind: 'problem'; text: string };

export interface Passage {
  id: number;
  title: string;
  place: string;
}

/** What the server sends while it answers, one line of JSON after the other. */
export type ChatEvent =
  | { type: 'start'; chatId: number; title: string }
  | { type: 'step'; label: string }
  | { type: 'text'; text: string }
  | { type: 'part'; part: ChatPart }
  | { type: 'end' }
  | { type: 'error'; message: string };
