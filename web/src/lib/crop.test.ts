import { expect, test } from 'vitest';
import { cutOut, hold } from './crop';

const wide = { width: 400, height: 200 };
test('the middle is cut out at first', () => {
  expect(cutOut({ x: 0, y: 0, zoom: 1 }, wide, 100)).toEqual([100, 0, 200]);
});
test('moving the picture to the right shows more of its left side, and never what lies beside it', () => {
  const far = hold({ x: 999, y: 30, zoom: 1 }, wide, 100);
  expect(far).toEqual({ x: 50, y: 0, zoom: 1 });
  expect(cutOut(far, wide, 100)).toEqual([0, 0, 200]);
});
test('a larger picture shows a smaller part, up to four times', () => {
  expect(cutOut(hold({ x: 0, y: 0, zoom: 2 }, wide, 100), wide, 100)).toEqual([150, 50, 100]);
  expect(hold({ x: 0, y: 0, zoom: 9 }, wide, 100).zoom).toBe(4);
  expect(hold({ x: 0, y: 0, zoom: 0.2 }, wide, 100).zoom).toBe(1);
});
