import { expect, test } from 'vitest';
import { ART_NAMES } from '../../../shared/art';
import { drawingOf } from './art';

const look = (name: (typeof ART_NAMES)[number], time: number, step = 1) => {
  const dots: [number, number, number, number, number | undefined][] = [];
  drawingOf(name).at(time, (...dot) => void dots.push(dot as (typeof dots)[number]), step);
  return dots;
};

test.each(ART_NAMES)('%s moves, stays inside its box and never breaks', name => {
  const { box } = drawingOf(name);
  // Also after a page has been open for a whole day.
  for (const time of [0, 7, 3600, 86_400]) {
    const dots = look(name, time);
    expect(dots.length).toBeGreaterThan(300);
    expect(dots.length).toBeLessThan(25_000);
    expect(dots.flat().every(value => value === undefined || Number.isFinite(value))).toBe(true);
    const inside = dots.filter(
      ([x, y, alpha]) => alpha < 0.05 || (x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3])
    );
    expect(inside.length / dots.length).toBeGreaterThan(0.6);
    // Every drawing has a way through it, in the second colour.
    expect(dots.some(dot => dot[4] !== undefined)).toBe(true);
  }
  expect(look(name, 7)).not.toEqual(look(name, 8));
  expect(look(name, 7, 2).length).toBeLessThan(look(name, 7).length);
});
