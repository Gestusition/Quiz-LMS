import { describe, expect, test } from 'vitest';
import { parseExpression, slope } from './expression';

describe('parseExpression', () => {
  test.each([
    ['x^2 - 2', 3, 7],
    ['2x', 4, 8],
    ['x(x+1)', 3, 12],
    ['-x^2', 3, -9],
    ['2^-1', 0, 0.5],
    ['2^3^2', 0, 512],
    ['3sin(x)/x', Math.PI / 2, 6 / Math.PI],
    ['e^x', 1, Math.E],
    ['(x+1)(x-1)', 3, 8],
    ['x^3 - 2x + 2', 1, 1],
    ['sqrt 4 + 1', 0, 3],
    ['.5x', 4, 2],
    ['1 - -1', 0, 2],
    ['2 pi', 0, 2 * Math.PI]
  ])('%s at %d is %d', (source, x, result) => {
    expect(parseExpression(source)(x)).toBeCloseTo(result, 10);
  });

  test.each(['', 'x +', '(x', 'x)', 'alert(1)', 'constructor(1)', 'y', 'x ** 2', '1;2'])('"%s" is refused', source => {
    expect(() => parseExpression(source)).toThrow();
  });
});

test('slope', () => {
  expect(slope(parseExpression('x^2 - 2'), 2)).toBeCloseTo(4, 6);
});
