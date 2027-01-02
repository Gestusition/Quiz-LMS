import type { Drawing, Put } from './art';

/** Drawings that live from their movement. */

const TURN = Math.PI * 2;
const part = (value: number) => value - Math.floor(value);
/** The same numbers on every computer, so that a drawing always looks the same. */
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
/** Turns a point around the upright axis, tips it towards the eye, and says how near it is. */
const look = (turn: number, tip: number) => {
  const [a, b, c, d] = [Math.cos(turn), Math.sin(turn), Math.cos(tip), Math.sin(tip)];
  return (x: number, y: number, z: number): [x: number, y: number, near: number] => {
    const [across, deep] = [x * a - z * b, x * b + z * a];
    return [across, y * c - deep * d, y * d + deep * c];
  };
};
/** A light that runs along a line and leaves a tail behind. */
function comet(
  put: Put,
  length: number,
  tail: number,
  head: number,
  spot: (index: number) => [number, number, number]
) {
  for (let back = 0; back < tail; back++) {
    const index = Math.floor(head - back);
    const [x, y] = spot(((index % length) + length) % length);
    const left = 1 - back / tail;
    put(x, y, left * left, back ? 1.25 : 2.6, 0);
  }
}

/** A planet that breathes, with a moon on its way around it. */
export function sphere(): Drawing {
  const COUNT = 2600;
  const spots = Array.from({ length: COUNT }, (_, index) => {
    const y = 1 - (2 * (index + 0.5)) / COUNT;
    const [ring, angle] = [Math.sqrt(1 - y * y), index * Math.PI * (3 - Math.sqrt(5))];
    return [Math.cos(angle) * ring, y, Math.sin(angle) * ring] as const;
  });
  return {
    box: [-1.05, -0.72, 1.05, 0.72],
    down: 0.8,
    at(time, put, step) {
      const see = look(time * 0.16, 0.32);
      for (let index = 0; index < COUNT; index += step) {
        const [x, y, z] = spots[index]!;
        const size = 0.64 * (1 + 0.035 * Math.sin(5 * y + time * 1.1) + 0.03 * Math.sin(4 * x - time * 0.8));
        const [left, top, near] = see(x * size, y * size, z * size);
        const front = (0.64 - near) / 1.28;
        put(left, top, 0.1 + 0.75 * front * front, 0.75 + 0.6 * front);
      }
      const path = look(0.5, 0.3);
      comet(put, 720, 300, time * 62, index => {
        const angle = (index / 720) * TURN;
        return path(Math.cos(angle) * 0.96, Math.sin(angle) * 0.14, Math.sin(angle) * 0.96);
      });
    }
  };
}

/** Two stones in the water, and how their waves meet. */
export function waves(): Drawing {
  const [COLUMNS, ROWS] = [150, 62];
  const SOURCES = [
    [-0.75, -0.1],
    [0.8, 0.25]
  ] as const;
  const height = (x: number, z: number, time: number) =>
    SOURCES.reduce((sum, [a, b]) => {
      const away = Math.hypot(x - a, z - b);
      return sum + Math.sin(away * 15 - time * 2) / (1 + 1.5 * away);
    }, 0) * 0.075;
  return {
    box: [-1.75, -0.6, 1.75, 0.6],
    down: 0.55,
    at(time, put, step) {
      for (let row = 0; row <= ROWS; row++)
        for (let column = row % step; column <= COLUMNS; column += step) {
          const [x, z] = [-1.9 + (3.8 * column) / COLUMNS, -1.25 + (2.5 * row) / ROWS];
          const h = height(x, z, time);
          const edge = Math.min(1, 1.8 * (1.9 - Math.abs(x)), 2.6 * (1.25 - Math.abs(z)));
          put(x * (0.84 + z * 0.12), z * 0.4 - h, Math.max(0, (0.34 + 3.6 * h) * edge), 0.85 + 0.35 * (z + 1));
        }
      for (let index = 0; index < 260; index++) {
        const x = -1.75 + (3.5 * index) / 260;
        put(x * 0.9, 0.5 * 0.4 - height(x, 0.5, time), Math.min(1, 2 * (1.75 - Math.abs(x))), 1.3, index / 260);
      }
    }
  };
}

/** The double helix, turning on its side. */
export function helix(): Drawing {
  const LONG = 1.75;
  return {
    box: [-1.8, -0.52, 1.8, 0.52],
    down: 0.5,
    at(time, put, step) {
      const spot = (x: number, side: number, lane = 0) => {
        const angle = x * 3.3 + time * 0.7 + side * Math.PI * 0.86;
        return [x + lane * 0.02, Math.cos(angle) * 0.34 - x * 0.1 + lane * 0.014, Math.sin(angle)] as const;
      };
      const fade = (x: number) => Math.min(1, 2.4 * (LONG - Math.abs(x)));
      for (const side of [0, 1])
        for (let lane = -2; lane <= 2; lane++)
          for (let index = 0; index < 420; index += step) {
            const at = -LONG + (2 * LONG * index) / 420;
            const [x, y, near] = spot(at, side, lane);
            put(x, y, (0.24 + 0.34 * (near + 1)) * fade(at) * (lane ? 0.7 : 1), 0.85 + 0.3 * (near + 1));
          }
      for (let at = -LONG + 0.05; at < LONG; at += 0.115) {
        const [[x, top, near], [, bottom]] = [spot(at, 0), spot(at, 1)];
        for (let index = 1; index < 17; index++)
          put(x, top + ((bottom - top) * index) / 17, (0.16 + 0.14 * (near + 1)) * fade(at), 0.95);
      }
      for (let index = 0; index < 340; index++) {
        const at = -LONG + (2 * LONG * index) / 340;
        const [x, y, near] = spot(at, 0);
        if (near > -0.15) put(x, y, fade(at), 1.35, index / 340);
      }
    }
  };
}

/** The attractor of Lorenz: weather that never comes back to where it was. */
export function attractor(): Drawing {
  const COUNT = 7600;
  const spots: [number, number, number][] = [];
  let [x, y, z] = [0.6, 0.9, 20];
  for (let index = -400; index < COUNT; index++) {
    for (let small = 0; small < 2; small++) {
      const [dx, dy, dz] = [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z];
      [x, y, z] = [x + dx * 0.0045, y + dy * 0.0045, z + dz * 0.0045];
    }
    if (index >= 0) spots.push([x * 0.03, (24 - z) * 0.026, y * 0.03]);
  }
  return {
    box: [-0.85, -0.66, 0.85, 0.62],
    down: 0.54,
    at(time, put, step) {
      const see = look(time * 0.13 + 0.4, 0.08);
      for (let index = 0; index < COUNT; index += step) {
        const [left, top, near] = see(...spots[index]!);
        put(left * 1.25, top, 0.22 + 0.3 * (0.7 - near), 0.85);
      }
      comet(put, COUNT, 420, 900 + time * 170, index => {
        const [left, top, near] = see(...spots[index]!);
        return [left * 1.25, top, near];
      });
    }
  };
}

/** Stars in two arms around a bright middle. */
export function galaxy(): Drawing {
  const COUNT = 4200;
  const roll = dice(7);
  const stars = Array.from({ length: COUNT }, (_, index) => {
    const away = 0.04 + 1.5 * roll() ** 0.75;
    const loose = (roll() + roll() + roll() - 1.5) * (0.5 + 0.35 / (0.3 + away));
    const angle = ((index >> 1) % 2) * Math.PI + Math.log(away + 0.12) * 2.7 + loose;
    return { away, angle, lift: (roll() - 0.5) * 0.14 * Math.exp(-away * 2), light: 0.3 + 0.7 * roll() };
  });
  return {
    box: [-1.55, -0.62, 1.55, 0.62],
    down: 0.52,
    at(time, put, step) {
      const turn = -time * 0.1;
      for (let index = 0; index < COUNT; index += step) {
        const { away, angle, lift, light } = stars[index]!;
        const at = angle + turn;
        const shine = light * (0.82 + 0.18 * Math.sin(time * 1.7 + index));
        const [x, z] = [Math.cos(at) * away, Math.sin(at) * away];
        put(x, z * 0.4 + lift + x * -0.1, shine * Math.min(1, 1.9 - away), 0.7 + light * 0.7);
      }
      for (let index = 0; index < 190; index++) {
        const away = 0.1 + (1.3 * index) / 190;
        const at = Math.log(away + 0.12) * 2.7 + turn;
        const x = Math.cos(at) * away;
        put(x, Math.sin(at) * away * 0.4 - x * 0.1, 1 - (0.75 * index) / 190, 1.35, index / 190);
      }
    }
  };
}

/** A knot that cannot be undone without cutting it. */
export function knot(): Drawing {
  const [LONG, AROUND] = [460, 11];
  const middle = (share: number) => {
    const angle = share * TURN;
    const away = 0.44 + 0.19 * Math.cos(3 * angle);
    return [away * Math.cos(2 * angle), away * Math.sin(2 * angle), 0.24 * Math.sin(3 * angle)] as const;
  };
  const spots: [number, number, number][] = [];
  for (let index = 0; index < LONG; index++) {
    const [x, y, z] = middle(index / LONG);
    const [x2, y2, z2] = middle((index + 1) / LONG);
    const size = Math.hypot(x2 - x, y2 - y, z2 - z);
    const [a, b, c] = [(x2 - x) / size, (y2 - y) / size, (z2 - z) / size];
    const flat = Math.hypot(a, b) || 1;
    for (let round = 0; round < AROUND; round++) {
      const angle = ((round + (index % 2) / 2) / AROUND) * TURN;
      const [p, q] = [Math.cos(angle) * 0.1, Math.sin(angle) * 0.1];
      spots.push([x + (-b / flat) * p - ((a * c) / flat) * q, y + (a / flat) * p - ((b * c) / flat) * q, z + flat * q]);
    }
  }
  return {
    box: [-0.8, -0.78, 0.8, 0.78],
    down: 0.56,
    at(time, put, step) {
      const see = look(Math.sin(time * 0.21) * 1.1, Math.cos(time * 0.17) * 0.5);
      for (let index = 0; index < spots.length; index += step) {
        const [left, top, near] = see(...spots[index]!);
        const front = Math.max(0, Math.min(1, (0.42 - near) / 0.84));
        put(left, top, 0.07 + 0.72 * front ** 1.6, 0.7 + 0.55 * front);
      }
      comet(put, 900, 250, time * 95, index => see(...middle(index / 900)));
    }
  };
}

/** The lines around a magnet, on which everything flows from one end to the other. */
export function field(): Drawing {
  const LINES = Array.from({ length: 15 }, (_, index) => 0.2 * 1.19 ** index);
  return {
    box: [-1.75, -0.62, 1.75, 0.62],
    down: 0.5,
    at(time, put, step) {
      LINES.forEach((size, line) => {
        const count = Math.round(24 + size * 62);
        for (const side of [-1, 1])
          for (let index = 0; index < count; index += step) {
            const angle = ((index + part(time * 0.9) * step) / count) * Math.PI;
            const away = size * Math.sin(angle) ** 2;
            const light = (0.72 - 0.028 * line) * Math.min(1, 4 * Math.sin(angle));
            const mine = line === 9 && side === 1;
            put(
              side * away * Math.sin(angle),
              -away * Math.cos(angle) * 1.05,
              mine ? 1 : light,
              mine ? 1.35 : 1,
              mine ? index / count : undefined
            );
          }
      });
      for (let index = -9; index <= 9; index++) put(0, index * 0.011, 1, 2, 0);
    }
  };
}

/** Hills behind hills, drawn by something that hums. */
export function ridges(): Drawing {
  const [LINES, COLUMNS] = [24, 320];
  const lowest = new Float32Array(COLUMNS + 1);
  return {
    box: [-1.6, -0.78, 1.6, 0.5],
    down: 0.64,
    at(time, put, step) {
      lowest.fill(Infinity);
      // From the front to the back. What stands behind a hill is not drawn.
      for (let line = LINES - 1; line >= 0; line--) {
        const base = -0.5 + (line / (LINES - 1)) * 0.88;
        for (let column = 0; column <= COLUMNS; column += step) {
          const x = -1.6 + (3.2 * column) / COLUMNS;
          const hill =
            0.55 +
            0.3 * Math.sin(x * 5.1 + line * 1.7 + time * 0.55) +
            0.24 * Math.sin(x * 9.3 - line * 2.3 - time * 0.8) +
            0.14 * Math.sin(x * 17 + line * 4.1 + time * 1.3);
          const y =
            base - Math.max(0, hill) * 0.44 * Math.exp(-x * x * 1.9) - 0.006 * Math.sin(x * 30 + line + time * 3);
          if (y > lowest[column]! - 0.004) continue;
          lowest[column] = y;
          const edge = Math.min(1, 2.2 * (1.6 - Math.abs(x)));
          if (line === 15) put(x, y, edge, 1.3, column / COLUMNS);
          else put(x, y, (0.28 + 0.5 * (line / LINES)) * edge, 1);
        }
      }
    }
  };
}

/** Strings that swing, each with one node more than the one before. */
export function strings(): Drawing {
  const [COUNT, DOTS] = [13, 230];
  return {
    box: [-1.7, -0.56, 1.7, 0.56],
    down: 0.5,
    at(time, put, step) {
      for (let string = 0; string < COUNT; string++) {
        const tone = string + 1;
        const swing = (0.085 / Math.sqrt(tone)) * (0.6 + 0.4 * Math.sin(time * 0.37 + string));
        for (const echo of [0, 1, 2])
          for (let index = 0; index <= DOTS; index += step) {
            const share = index / DOTS;
            const now = Math.cos(time * (0.9 + 0.22 * tone) - echo * 0.34);
            const y = -0.44 + (0.88 * string) / (COUNT - 1) + swing * 2.1 * Math.sin(share * Math.PI * tone) * now;
            const x = -1.7 + 3.4 * share;
            const edge = Math.min(1, 9 * share, 9 * (1 - share));
            if (string === 3 && !echo) put(x, y, edge, 1.35, share);
            else put(x, y, [0.66, 0.26, 0.12][echo]! * edge, 1);
          }
      }
    }
  };
}

/** Wind over a map: every stream goes its own way, and none of them crosses another. */
export function flow(): Drawing {
  const LONG = 64;
  const roll = dice(21);
  const way = (x: number, y: number) =>
    0.9 * Math.sin(x * 1.7 + 0.6) * Math.cos(y * 2.6) + 0.55 * Math.sin(y * 4.2 - x * 1.3) - 0.12;
  const streams = Array.from({ length: 190 }, () => {
    let [x, y] = [-2 + 3.4 * roll(), -0.72 + 1.44 * roll()];
    const start = roll();
    const spots = Array.from({ length: LONG }, () => {
      const angle = way(x, y);
      [x, y] = [x + Math.cos(angle) * 0.0165, y + Math.sin(angle) * 0.0165];
      return [x, y] as const;
    });
    return { start, speed: 0.1 + 0.08 * roll(), spots };
  });
  return {
    box: [-1.7, -0.62, 1.7, 0.62],
    down: 0.5,
    at(time, put, step) {
      streams.forEach(({ start, speed, spots }, stream) => {
        const mine = stream % 21 === 4;
        const head = part(start + time * speed) * 1.5;
        for (let index = 0; index < LONG; index += step) {
          const behind = head - index / LONG;
          // A faint trace stays, and the gust runs over it.
          const gust = behind > 0 && behind < 0.5 ? 1 - behind / 0.5 : 0;
          const [x, y] = spots[index]!;
          const edge = Math.min(1, 2.6 * (1.75 - Math.abs(x)));
          if (edge <= 0) continue;
          if (mine && gust) put(x, y, gust * edge, 1.45, 0);
          else put(x, y, (0.1 + 0.7 * gust) * edge, 0.9 + 0.35 * gust);
        }
      });
    }
  };
}
