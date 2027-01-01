import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { expect, test } from 'vitest';
import { useFilters, type FilterGroup } from './filters';

interface Row {
  text: string;
  topic: string;
  level: string;
}
const ROWS: Row[] = [
  { text: 'Newton step', topic: 'newton', level: 'easy' },
  { text: 'Newton fails', topic: 'newton', level: 'hard' },
  { text: 'IŞIK table', topic: 'table', level: 'hard' }
];
const GROUPS: FilterGroup<Row>[] = [
  {
    key: 'topic',
    label: 'Topic',
    of: row => row.topic,
    items: ['newton', 'table'].map(value => ({ value, label: value }))
  },
  {
    key: 'level',
    label: 'Level',
    of: row => row.level,
    items: ['easy', 'hard'].map(value => ({ value, label: value }))
  }
];
const search = (row: Row) => row.text;
const start = (address = '/') =>
  renderHook(() => ({ filters: useFilters(ROWS, GROUPS, search), address: useLocation().search }), {
    wrapper: ({ children }) => <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>
  });
const texts = (rows: Row[]) => rows.map(row => row.text);

test('one match in a group is enough, and every group has to match', () => {
  const { result } = start();
  act(() => result.current.filters.toggle('level', 'hard'));
  expect(texts(result.current.filters.shown)).toEqual(['Newton fails', 'IŞIK table']);
  act(() => result.current.filters.toggle('topic', 'newton'));
  expect(texts(result.current.filters.shown)).toEqual(['Newton fails']);
  act(() => result.current.filters.toggle('level', 'easy'));
  expect(result.current.filters.shown).toHaveLength(2);
});

test('a number says what a click would show, also when its group is in use', () => {
  const { result } = start('/?topic=newton');
  expect(result.current.filters.counts).toEqual({
    'topic:newton': 2,
    'topic:table': 1,
    'level:easy': 1,
    'level:hard': 1
  });
});

test('the address keeps the filters, and clearing empties it', () => {
  const { result } = start('/?topic=table&other=1');
  expect(texts(result.current.filters.shown)).toEqual(['IŞIK table']);
  act(() => result.current.filters.setQuery('ışık'));
  expect(result.current.filters.shown).toHaveLength(1);
  act(() => result.current.filters.clear());
  expect(result.current.address).toBe('?other=1');
});
