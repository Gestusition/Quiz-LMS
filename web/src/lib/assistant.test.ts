import { expect, test } from 'vitest';
import type { ChatEvent, ChatPart } from '../../../shared/chat';
import { grow } from './assistant';

test('events of an answer become text, one line for steps, and cards', () => {
  const events: ChatEvent[] = [
    { type: 'start', chatId: 1, title: 'x' },
    { type: 'step', label: 'Reading the course files' },
    { type: 'step', label: 'Reading the course files' },
    { type: 'text', text: 'Here ' },
    { type: 'text', text: 'they are.' },
    { type: 'step', label: 'Writing question 1' },
    { type: 'step', label: 'Writing question 2' },
    { type: 'step', label: 'Writing questions' },
    { type: 'part', part: { kind: 'letter', courseId: 1, title: 'a', body: 'b' } },
    { type: 'end' },
    { type: 'error', message: 'Gone' }
  ];
  expect(events.reduce<ChatPart[]>(grow, [])).toEqual([
    { kind: 'step', label: 'Reading the course files' },
    { kind: 'text', text: 'Here they are.' },
    { kind: 'step', label: 'Writing questions' },
    { kind: 'letter', courseId: 1, title: 'a', body: 'b' },
    { kind: 'problem', text: 'Gone' }
  ]);
});
