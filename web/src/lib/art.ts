/**
 * The dotted drawings of a course. Each is computed from something the course is about:
 * roots: the surface -log|z^3 - 1| with the paths that Newton's method takes to its three roots,
 * surface: a normal distribution of two variables with its line of best fit,
 * tree: every call of a recursion, with one way down to a leaf, and tables: three tables and the keys between them.
 */
export type Art = 'roots' | 'surface' | 'tree' | 'tables';
export interface Dot {
  x: number;
  y: number;
  alpha: number;
  size: number;
}
/** Blue dots for the thing itself, and red ones for the way through it, in the order in which they are drawn. */
export interface Drawing {
  dots: Dot[];
  path: Dot[];
  width: number;
  height: number;
}

type Surface = (x: number, y: number) => number;
type Point = [x: number, y: number];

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

function surface(
  height: Surface,
  paths: Point[][],
  view: { range: number; columns: number; rows: number; turn: number; tilt: number; lift: number }
): Drawing {
  const { range, columns, rows, turn, tilt, lift } = view;
  const project = (x: number, y: number) => {
    const across = x * Math.cos(turn) - y * Math.sin(turn);
    const depth = x * Math.sin(turn) + y * Math.cos(turn);
    return { x: across, y: depth * tilt - height(x, y) * lift, depth };
  };
  const dots: (Dot & { depth: number })[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const point = project(-range + (2 * range * column) / columns, -range + (2 * range * row) / rows);
      const near = Math.max(0, Math.min(1, (point.depth + 1.4 * range) / (2.8 * range)));
      const edge = Math.min(
        1,
        (Math.min(column, columns - column) / columns) * 7,
        (Math.min(row, rows - row) / rows) * 7
      );
      dots.push({ ...point, alpha: (0.18 + 0.7 * near) * edge, size: 0.7 + 0.5 * near });
    }
  }
  dots.sort((a, b) => a.depth - b.depth);
  // One point of every path in turn, so that all of them grow together.
  const longest = Math.max(...paths.map(path => path.length));
  const path = Array.from({ length: longest }, (_, index) => paths.flatMap(line => (line[index] ? [line[index]] : [])))
    .flat()
    .map(([x, y]) => ({ ...project(x, y), alpha: 1, size: 1.3 }));
  return frame(dots, path);
}

function frame(dots: Dot[], path: Dot[]): Drawing {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { x, y } of [...dots, ...path]) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const move = (dot: Dot) => ({ x: dot.x - left, y: dot.y - top, alpha: dot.alpha, size: dot.size });
  return { dots: dots.map(move), path: path.map(move), width: right - left, height: bottom - top };
}

function tree(): Drawing {
  const dots: Dot[] = [];
  const branch = (x: number, y: number, angle: number, length: number, depth: number) => {
    const count = Math.max(4, Math.round(length * 42));
    for (let i = 0; i < count; i++)
      dots.push({
        x: x + (Math.cos(angle) * length * i) / count,
        y: y + (Math.sin(angle) * length * i) / count,
        alpha: 0.36 + 0.06 * (9 - depth),
        size: 1
      });
    if (depth > 8) return;
    for (const side of [-1, 1])
      branch(x + Math.cos(angle) * length, y + Math.sin(angle) * length, angle + side * 0.44, length * 0.78, depth + 1);
  };
  branch(0, 0, -Math.PI / 2, 1, 0);
  const path: Dot[] = [];
  let [x, y, angle, length] = [0, 0, -Math.PI / 2, 1];
  for (const side of [1, -1, 1, 1, -1, 1, 1, -1, 1, 1]) {
    const count = Math.round(length * 42);
    for (let i = 0; i < count; i++)
      path.push({
        x: x + (Math.cos(angle) * length * i) / count,
        y: y + (Math.sin(angle) * length * i) / count,
        alpha: 1,
        size: 1.35
      });
    x += Math.cos(angle) * length;
    y += Math.sin(angle) * length;
    angle += side * 0.44;
    length *= 0.78;
  }
  return frame(dots, path);
}

function tables(): Drawing {
  const project = (x: number, y: number, z: number) => ({ x: (x - y) * 0.62, y: (x + y) * 0.24 - z * 0.95 });
  const dots: Dot[] = [];
  for (let z = 0; z < 3; z++) {
    for (let i = 0; i <= 72; i++) {
      for (let j = 0; j <= 44; j++) {
        const line = i % 12 === 0 || j % 4 === 0;
        dots.push({ ...project(-4.5 + i / 8, -2.75 + j / 8, z), alpha: line ? 0.62 : 0.18, size: line ? 1.05 : 0.8 });
      }
    }
  }
  const keys = [
    [-1, 0.5, 2],
    [2, -1, 1],
    [0.5, 1.2, 0]
  ].map(([x, y, z]) => project(x!, y!, z!));
  const path: Dot[] = [{ ...keys[0]!, alpha: 1, size: 3.4 }];
  for (const [from, to] of [
    [keys[0]!, keys[1]!],
    [keys[1]!, keys[2]!]
  ] as const) {
    for (let i = 1; i < 46; i++)
      path.push({
        x: from.x + ((to.x - from.x) * i) / 46,
        y: from.y + ((to.y - from.y) * i) / 46,
        alpha: 1,
        size: 1.3
      });
    path.push({ ...to, alpha: 1, size: 3.4 });
  }
  return frame(dots, path);
}

const MAKE: Record<Art, () => Drawing> = {
  roots: () =>
    surface(
      (x, y) => -Math.log(0.09 + Math.hypot(x ** 3 - 3 * x * y * y - 1, 3 * x * x * y - y ** 3)) * 0.62,
      [newtonPath(-1.9, 1.5), newtonPath(1.7, -1.75), newtonPath(-1.2, -1.9)],
      { range: 2.3, columns: 190, rows: 130, turn: 0.62, tilt: 0.46, lift: 0.68 }
    ),
  surface: () =>
    surface(
      (x, y) => 2.1 * Math.exp(-(x * x + y * y - 1.1 * x * y) / 1.5),
      [
        Array.from({ length: 150 }, (_, index): Point => {
          const x = -2.6 + (5.2 * index) / 149;
          return [x, x * 0.55];
        })
      ],
      { range: 3, columns: 170, rows: 100, turn: 0.35, tilt: 0.36, lift: 0.72 }
    ),
  tree,
  tables
};
const made = new Map<Art, Drawing>();
export function drawingOf(art: Art): Drawing {
  let drawing = made.get(art);
  if (!drawing) made.set(art, (drawing = MAKE[art]()));
  return drawing;
}
