import { describe, expect, test } from 'bun:test';
import { questionContent, type QuestionContent } from '../../shared/questions';
import { grade, penaltyFor, readNumber, shareRight } from './grading';

const make = (content: unknown): QuestionContent => questionContent.parse(content);
const choice = make({
  kind: 'choice',
  right: 'b',
  options: [
    { id: 'a', text: '1' },
    { id: 'b', text: '2' }
  ]
});

describe('readNumber', () => {
  test.each([
    ['1.5', 1.5],
    ['1,5', 1.5],
    [' -3e-4 ', -3e-4],
    ['.5', 0.5],
    ['1/2', 0.5],
    ['−2', -2],
    ['1,5/3', 0.5],
    ['+7', 7]
  ])('%s is a number', (text, value) => {
    expect(readNumber(text)).toBeCloseTo(value, 12);
  });
  test.each(['1 elephant', '', '1.2.3', '1/0', '1/2/3', '1,234.5', 'NaN', 'Infinity', '0x10', '--1'])(
    '"%s" is not',
    text => {
      expect(readNumber(text)).toBeNaN();
    }
  );
});

describe('numbers', () => {
  const one = make({ kind: 'number', value: 1 });
  test('a half and an elephant are not one', () => {
    expect(grade(one, '1/2', 5)).toBe(0);
    expect(grade(one, '1 elephant', 5)).toBe(0);
    expect(grade(one, '2/2', 5)).toBe(5);
  });
  test('the tolerance counts on both sides, and storing decimals costs nothing', () => {
    const question = make({ kind: 'number', value: 0.3, tolerance: 0.01 });
    expect(grade(question, '0.31', 1)).toBe(1);
    expect(grade(question, '0.29', 1)).toBe(1);
    expect(grade(question, '0.3101', 1)).toBe(0);
  });
});

describe('text', () => {
  const question = make({ kind: 'text', accept: ['Newton yöntemi', 'IĞDIR'] });
  test('spaces and case do not matter, also with Turkish letters', () => {
    for (const answer of ['  newton   YÖNTEMİ ', 'ığdır', 'Iğdır']) expect(shareRight(question, answer)).toBe(1);
    expect(shareRight(question, 'newton')).toBe(0);
  });
  test('unless the teacher wants the exact case', () => {
    const exact = make({ kind: 'text', accept: ['SELECT'], exactCase: true });
    expect(shareRight(exact, 'select')).toBe(0);
    expect(shareRight(exact, ' SELECT ')).toBe(1);
  });
});

describe('choices', () => {
  const question = make({
    kind: 'choices',
    right: ['a', 'b'],
    options: ['a', 'b', 'c', 'd'].map(id => ({ id, text: id }))
  });
  test('picking everything gives nothing', () => {
    expect(grade(question, ['a', 'b', 'c', 'd'], 4)).toBe(0);
    expect(grade(question, ['a', 'b'], 4)).toBe(4);
    expect(grade(question, ['a'], 4)).toBe(2);
    expect(grade(question, ['a', 'a'], 4)).toBe(2);
    expect(grade(question, ['a', 'c'], 4)).toBe(0);
  });
});

test('order, table and parts give a share of the points', () => {
  const order = make({ kind: 'order', items: ['a', 'b', 'c', 'd'].map(id => ({ id, text: id })) });
  expect(grade(order, ['a', 'b', 'd', 'c'], 4)).toBe(2);
  const table = make({
    kind: 'table',
    columns: [
      { id: 'x', label: 'x' },
      { id: 'y', label: 'y' }
    ],
    rows: 2,
    given: { '0:x': '1' },
    blanks: {
      '0:y': { kind: 'number', value: 1 },
      '1:x': { kind: 'number', value: 1.5, tolerance: 0.01 },
      '1:y': { kind: 'text', accept: ['yes'] }
    }
  });
  expect(grade(table, { '0:y': '1', '1:x': '1,5', '1:y': 'no' }, 3)).toBe(2);
  const parts = make({
    kind: 'parts',
    parts: [
      { id: 'p', label: 'a', blank: { kind: 'number', value: 2 } },
      { id: 'q', label: 'b', blank: { kind: 'text', accept: ['x'] } }
    ]
  });
  expect(grade(parts, { p: '2', q: '' }, 1)).toBe(0.5);
  const weighted = make({
    kind: 'parts',
    parts: [
      { id: 'p', label: 'a', weight: 3, blank: { kind: 'number', value: 2 } },
      { id: 'q', label: 'b', blank: { kind: 'text', accept: ['x'] } }
    ]
  });
  expect(grade(weighted, { p: '2', q: 'no' }, 4)).toBe(3);
});

test('a wrong guess costs points, an empty answer does not', () => {
  expect(grade(choice, 'a', 4, 0.25)).toBe(-1);
  expect(grade(choice, null, 4, 0.25)).toBe(0);
  expect(grade(choice, 'b', 4, 0.25)).toBe(4);
  // The penalty of a quiz is for guesses. One that belongs to the question always counts.
  const number = make({ kind: 'number', value: 1 });
  expect([
    penaltyFor(choice, null, 0.25),
    penaltyFor(number, null, 0.25),
    penaltyFor(number, 0.5, 0.25),
    penaltyFor(choice, 0, 0.25)
  ]).toEqual([0.25, 0, 0.5, 0]);
  expect(grade(number, '2', 4, 0.5)).toBe(-2);
});

test('an essay waits for a person, an empty one gets zero', () => {
  const essay = make({ kind: 'essay' });
  expect(grade(essay, 'Because.', 5)).toBeNull();
  expect(grade(essay, '  ', 5)).toBe(0);
});

test('an answer of the wrong shape is wrong and does not stop the server', () => {
  for (const answer of [['b'], { a: 'b' }, true, 'zzz'] as const) expect(grade(choice, answer as never, 1)).toBe(0);
});

test('questions that cannot be answered are refused', () => {
  const bad = [
    {
      kind: 'choice',
      right: 'z',
      options: [
        { id: 'a', text: '1' },
        { id: 'b', text: '2' }
      ]
    },
    {
      kind: 'choice',
      right: 'a',
      options: [
        { id: 'a', text: '1' },
        { id: 'a', text: '2' }
      ]
    },
    {
      kind: 'choice',
      right: 'a',
      options: [
        { id: 'a', text: 'same' },
        { id: 'b', text: ' same ' }
      ]
    },
    { kind: 'table', columns: [{ id: 'x', label: 'x' }], rows: 1, blanks: {} },
    { kind: 'table', columns: [{ id: 'x', label: 'x' }], rows: 1, blanks: { '5:x': { kind: 'number', value: 1 } } }
  ];
  for (const content of bad) expect(questionContent.safeParse(content).success).toBe(false);
});
