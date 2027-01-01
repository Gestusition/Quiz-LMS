import { AppError } from './errors';

const DAY = 86_400_000;
/** From this many wrong tries a day on, each further one waits this long. */
export type Step = [tries: number, waitMs: number];

const tooMany = (ms: number, what: string) => {
  const seconds = Math.ceil(ms / 1000);
  const [count, unit] = seconds < 90 ? [seconds, 'second'] : [Math.ceil(seconds / 60), 'minute'];
  return new AppError(
    429,
    'too_many',
    `${what} Try again in ${count} ${unit}${count === 1 ? '' : 's'}.`,
    undefined,
    seconds
  );
};

/**
 * Slows down guessing without locking anybody out for long. After the first step every wrong try has to wait, and
 * somebody who goes on all day waits longer and longer. Right answers are never counted.
 */
export class Throttle {
  private readonly entries = new Map<
    string,
    { total: number; since: number; last: number; /** When the try before the last one was. */ before: number }
  >();

  constructor(private readonly steps: Step[]) {}

  private entry(key: string) {
    const entry = this.entries.get(key);
    return entry && Date.now() - entry.since < DAY ? entry : null;
  }

  /** How many milliseconds somebody has to wait before the next try. */
  wait(key: string) {
    const entry = this.entry(key);
    const step = entry && this.steps.findLast(([tries]) => entry.total >= tries);
    return step ? Math.max(0, entry.last + step[1] - Date.now()) : 0;
  }

  check(key: string) {
    const wait = this.wait(key);
    if (wait) throw tooMany(wait, 'Too many wrong tries.');
  }

  /** Counts a wrong try. Returns true when the next one has to wait. */
  fail(key: string) {
    if (this.entries.size > 20_000)
      for (const old of this.entries.keys()) if (!this.entry(old)) this.entries.delete(old);
    const entry = this.entry(key) ?? { total: 0, since: Date.now(), last: 0, before: 0 };
    this.entries.set(key, { ...entry, total: entry.total + 1, before: entry.last, last: Date.now() });
    return this.wait(key) > 0;
  }

  clear(key: string) {
    this.entries.delete(key);
  }

  /** Takes one try back that turned out to be right. */
  forgive(key: string) {
    const entry = this.entry(key);
    if (entry && entry.total > 1) this.entries.set(key, { ...entry, total: entry.total - 1, last: entry.before });
    else this.entries.delete(key);
  }
}

/** Lets `burst` requests through at once and `perSecond` after that, counted for each key. */
export class RateLimit {
  private readonly buckets = new Map<string, { left: number; at: number }>();

  constructor(
    private readonly burst: number,
    private readonly perSecond: number
  ) {}

  private left(key: string) {
    const bucket = this.buckets.get(key);
    return bucket ? Math.min(this.burst, bucket.left + ((Date.now() - bucket.at) / 1000) * this.perSecond) : this.burst;
  }

  take(key: string, what = 'Too many requests.') {
    // A bucket that is full again says nothing, so it can go.
    if (this.buckets.size > 20_000)
      for (const old of this.buckets.keys()) if (this.left(old) >= this.burst) this.buckets.delete(old);
    const left = this.left(key);
    if (left < 1) throw tooMany(((1 - left) / this.perSecond) * 1000, what);
    this.buckets.set(key, { left: left - 1, at: Date.now() });
  }
}
