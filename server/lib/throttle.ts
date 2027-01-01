import { AppError } from './errors';

/**
 * Slows down guessing without locking anybody out. After `burst` wrong tries the next one has to wait, each time for
 * `leakMs`. Nobody can close an account for a quarter of an hour with it, not even from the same network.
 */
export class Throttle {
  private readonly levels = new Map<string, { level: number; at: number }>();

  constructor(private readonly burst: number, private readonly leakMs: number) {}

  private level(key: string) {
    const entry = this.levels.get(key);
    return entry ? Math.max(0, entry.level - (Date.now() - entry.at) / this.leakMs) : 0;
  }

  /** How many milliseconds somebody has to wait before the next try. */
  wait(key: string) {
    const over = this.level(key) - this.burst + 1;
    return over > 0 ? Math.ceil(over * this.leakMs) : 0;
  }

  check(key: string) {
    const seconds = Math.ceil(this.wait(key) / 1000);
    if (seconds) throw new AppError(429, 'too_many', `Too many wrong tries. Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`);
  }

  /** Counts a wrong try. Returns true when the next one has to wait. */
  fail(key: string) {
    if (this.levels.size > 20_000) for (const old of this.levels.keys()) if (!this.level(old)) this.levels.delete(old);
    this.levels.set(key, { level: Math.min(this.burst, this.level(key) + 1), at: Date.now() });
    return this.wait(key) > 0;
  }

  clear(key: string) {
    this.levels.delete(key);
  }
}
