import { AppError } from './errors';

/** Counts failures only, so that a class that signs in at the same time is never shut out. */
export class FailureLimiter {
  private readonly failures = new Map<string, { count: number; until: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number
  ) {}

  check(key: string) {
    const entry = this.failures.get(key);
    if (!entry || entry.until <= Date.now() || entry.count < this.max) return;
    const minutes = Math.ceil((entry.until - Date.now()) / 60_000);
    throw new AppError(
      429,
      'too_many',
      `Too many wrong tries. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`
    );
  }

  fail(key: string) {
    const now = Date.now();
    if (this.failures.size > 10_000) {
      for (const [old, entry] of this.failures) if (entry.until <= now) this.failures.delete(old);
    }
    const entry = this.failures.get(key);
    if (!entry || entry.until <= now) this.failures.set(key, { count: 1, until: now + this.windowMs });
    else entry.count += 1;
  }

  clear(key: string) {
    this.failures.delete(key);
  }
}
