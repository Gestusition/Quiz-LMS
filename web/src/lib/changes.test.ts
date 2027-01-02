import { expect, test } from 'vitest';
import { changesIn, sentence } from './changes';

const year = new Date().getFullYear();

test('fields, times and choices read as people say them', () => {
  const opensAt = new Date(year, 0, 8, 14, 0).toISOString();
  expect(
    changesIn(
      { opensAt: null, results: 'after_close', minutes: null, mixQuestions: true, penalty: 0 },
      { opensAt, results: 'at_once', minutes: 20, mixQuestions: false, penalty: 0.25 }
    )
  ).toEqual([
    { name: 'opens', values: ['no time', expect.stringMatching(/^\w{3} 8 Jan, 14:00$/)] },
    { name: 'results come', values: ['when it closes', 'right after handing in'] },
    { name: 'time', values: ['no limit', '20 minutes'] },
    { name: 'questions in mixed order', values: ['yes', 'no'] },
    { name: 'a wrong guess costs', values: ['nothing', '25% of the points'] }
  ]);
  expect(changesIn({ endsOn: '2020-01-22' }, { endsOn: '2020-02-01' })[0]!.values).toEqual([
    '22 January 2020',
    '1 February 2020'
  ]);
});

test('long texts only say that they changed, and a new field still reads well', () => {
  expect(changesIn({ body: 'a', someNewField: 1 }, { body: 'b', someNewField: 2 })).toEqual([
    { name: 'text' },
    { name: 'some new field', values: ['1', '2'] }
  ]);
  const off = (message: string) => ({ maintenance: { on: false, message } });
  expect(changesIn(off(''), off('Back soon'))).toEqual([{ name: 'maintenance' }]);
  expect(changesIn(null, { title: 'Roots' })).toEqual([]);
});

test('a sentence says what it is about, and only once', () => {
  const say = (action: string, about: string, before: unknown = null, after: unknown = null) =>
    sentence({ action, about, before, after });
  expect(say('changed a quiz', 'Roots', { minutes: 1 }, { minutes: 2 })).toBe('changed a quiz: Roots');
  expect(say('changed a quiz', 'Roots', { title: 'Root' }, { title: 'Roots' })).toBe('changed a quiz: Roots');
  expect(say('made a quiz: Roots', 'Roots')).toBe('made a quiz: Roots');
  expect(say('added a week: Splines', 'Algebra')).toBe('added a week: Splines, Algebra');
  expect(say('took attendance on 2027-01-02', 'Algebra')).toBe('took attendance on 2 Jan: Algebra');
  expect(say('changed the settings', '')).toBe('changed the settings');
});
