import { expect, test } from 'bun:test';
import { spread } from './quiz';

test('points make exactly the total and keep their shares', () => {
  expect(spread([5, 5, 10], 100)).toEqual([25, 25, 50]);
  const thirds = spread([1, 1, 1], 100);
  expect([
    thirds.reduce((sum, one) => Math.round((sum + one) * 100) / 100, 0),
    Math.max(...thirds) - Math.min(...thirds) < 0.011
  ]).toEqual([100, true]);
  expect(spread([0.01, 1000], 1).reduce((sum, one) => sum + one, 0)).toBeCloseTo(1, 10);
  expect(spread([], 100)).toEqual([]);
});
