import type { Drawing } from './art';

/** Drawings of what a course is about. */

type Point = [x: number, y: number];
const sway = (time: number, size: number, speed = 0.22) => Math.sin(time * speed) * size;

const newtonPath = (x: number, y: number): Point[] => {
  const points: Point[] = [];
  for (let step = 0; step < 9; step++) {
    const [a, b] = [x ** 3 - 3 * x * y * y - 1, 3 * x * x * y - y ** 3];
    const [c, d] = [3 * (x * x - y * y), 6 * x * y];
    const size = c * c + d * d;
    const [nextX, nextY] = [x - (a * c + b * d) / size, y - (b * c - a * d) / size];
    for (let part = 0; part < 24; part++) points.push([x + ((nextX - x) * part) / 24, y + ((nextY - y) * part) / 24]);
    [x, y] = [nextX, nextY];
  }
  return points;
};

interface View {
  range: number;
  columns: number;
  rows: number;
  turn: number;
  tilt: number;
  lift: number;
  scale: number;
}
/** A landscape of dots that turns a little to both sides. */
function landscape(
  height: (x: number, y: number) => number,
  paths: Point[][],
  { range, columns, rows, turn, tilt, lift, scale }: View,
  place: Pick<Drawing, 'box' | 'down'>
): Drawing {
  const spots: { x: number; y: number; h: number; edge: number }[] = [];
  for (let row = 0; row <= rows; row++)
    for (let column = 0; column <= columns; column++) {
      const [x, y] = [-range + (2 * range * column) / columns, -range + (2 * range * row) / rows];
      const edge = Math.min(
        1,
        (7 * Math.min(column, columns - column)) / columns,
        (7 * Math.min(row, rows - row)) / rows
      );
      spots.push({ x, y, h: height(x, y) * lift, edge });
    }
  const lines = paths.map(path => path.map(([x, y]) => ({ x, y, h: height(x, y) * lift })));
  return {
    ...place,
    at(time, put, step) {
      const angle = turn + sway(time, 0.3);
      const [cos, sin] = [Math.cos(angle) * scale, Math.sin(angle)];
      const flat = Math.cos(angle);
      for (let index = 0; index < spots.length; index += step) {
        const { x, y, h, edge } = spots[index]!;
        const depth = x * sin + y * flat;
        const near = Math.max(0, Math.min(1, (depth + 1.4 * range) / (2.8 * range)));
        put(x * cos - y * sin * scale, (depth * tilt - h) * scale, (0.16 + 0.66 * near) * edge, 0.7 + 0.5 * near);
      }
      for (const line of lines)
        line.forEach(({ x, y, h }, index) => {
          const depth = x * sin + y * flat;
          put(x * cos - y * sin * scale, (depth * tilt - h) * scale, 1, 1.3, index / line.length);
        });
    }
  };
}

/** The surface -log|z^3 - 1| with the paths that Newton's method takes to its three roots. */
export const roots = () =>
  landscape(
    (x, y) => -Math.log(0.09 + Math.hypot(x ** 3 - 3 * x * y * y - 1, 3 * x * x * y - y ** 3)) * 0.62,
    [newtonPath(-1.9, 1.5), newtonPath(1.7, -1.75), newtonPath(-1.2, -1.9)],
    { range: 2.3, columns: 180, rows: 120, turn: 0.62, tilt: 0.46, lift: 0.68, scale: 0.5 },
    { box: [-1.6, -0.76, 1.6, 0.78], down: 0.76 }
  );

/** A normal distribution of two variables with its line of best fit. */
export const normal = () =>
  landscape(
    (x, y) => 2.1 * Math.exp(-(x * x + y * y - 1.1 * x * y) / 1.5),
    [
      Array.from({ length: 150 }, (_, index): Point => [
        -2.6 + (5.2 * index) / 149,
        (-2.6 + (5.2 * index) / 149) * 0.55
      ])
    ],
    { range: 3, columns: 160, rows: 96, turn: 0.35, tilt: 0.36, lift: 0.72, scale: 0.42 },
    { box: [-1.6, -0.66, 1.6, 0.56], down: 0.74 }
  );

/** Every call of a recursion, with one way down to a leaf. It moves in the wind, and most at its tips. */
export function tree(): Drawing {
  const SCALE = 0.26;
  const dots: { x: number; y: number; alpha: number }[] = [];
  const branch = (x: number, y: number, angle: number, length: number, depth: number) => {
    const count = Math.max(3, Math.round(length * 36));
    for (let i = 0; i < count; i++)
      dots.push({
        x: x + (Math.cos(angle) * length * i) / count,
        y: y + (Math.sin(angle) * length * i) / count,
        alpha: 0.34 + 0.06 * (9 - depth)
      });
    if (depth > 8) return;
    for (const side of [-1, 1])
      branch(x + Math.cos(angle) * length, y + Math.sin(angle) * length, angle + side * 0.44, length * 0.78, depth + 1);
  };
  branch(0, 0, -Math.PI / 2, 1, 0);
  const way: Point[] = [];
  let [x, y, angle, length] = [0, 0, -Math.PI / 2, 1];
  for (const side of [1, -1, 1, 1, -1, 1, 1, -1, 1, 1]) {
    const count = Math.round(length * 42);
    for (let i = 0; i < count; i++)
      way.push([x + (Math.cos(angle) * length * i) / count, y + (Math.sin(angle) * length * i) / count]);
    x += Math.cos(angle) * length;
    y += Math.sin(angle) * length;
    angle += side * 0.44;
    length *= 0.78;
  }
  const wind = (x: number, y: number, time: number) =>
    x * SCALE + 0.006 * y * y * (Math.sin(time * 0.9 + x * 0.5) + 0.4 * Math.sin(time * 2.1 + y));
  return {
    box: [-0.95, -1.02, 0.95, 0],
    down: 1.04,
    at(time, put, step) {
      for (let index = 0; index < dots.length; index += step) {
        const dot = dots[index]!;
        put(wind(dot.x, dot.y, time), dot.y * SCALE, dot.alpha, 1);
      }
      way.forEach(([x, y], index) => put(wind(x, y, time), y * SCALE, 1, 1.35, index / way.length));
    }
  };
}

/** Three tables that float above each other, and the keys between them. */
export function tables(): Drawing {
  const SCALE = 0.34;
  const KEYS = [
    [-1, 0.5, 2],
    [2, -1, 1],
    [0.5, 1.2, 0]
  ] as const;
  return {
    box: [-1.55, -0.98, 1.55, 0.62],
    zoom: 0.68,
    down: 0.62,
    at(time, put, step) {
      const spot = (x: number, y: number, z: number): Point => [
        (x - y) * 0.62 * SCALE,
        ((x + y) * 0.24 - z * 0.95 - 0.1 * Math.sin(time * 0.7 + z * 1.9)) * SCALE
      ];
      for (let z = 0; z < 3; z++)
        for (let i = 0; i <= 72; i += step)
          for (let j = 0; j <= 44; j += step) {
            const line = i % 12 === 0 || j % 4 === 0;
            put(...spot(-4.5 + i / 8, -2.75 + j / 8, z), line ? 0.82 : 0.24, line ? 1.1 : 0.8);
          }
      const keys = KEYS.map(([x, y, z]) => spot(x, y, z));
      put(...keys[0]!, 1, 3.4, 0);
      for (const part of [0, 1]) {
        const [from, to] = [keys[part]!, keys[part + 1]!];
        for (let i = 1; i < 46; i++)
          put(
            from[0] + ((to[0] - from[0]) * i) / 46,
            from[1] + ((to[1] - from[1]) * i) / 46,
            1,
            1.3,
            (part + i / 46) / 2
          );
        put(...to, 1, 3.4, (part + 1) / 2);
      }
    }
  };
}
