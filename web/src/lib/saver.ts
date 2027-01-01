import type { AnswerValue } from '../../../shared/questions';
import { ApiError } from './api';

export interface Change { answer?: AnswerValue; flagged?: boolean }
export type SaveState = 'saved' | 'saving' | 'waiting';

interface Options {
  send: (position: number, change: Change) => Promise<unknown>;
  onState: (state: SaveState) => void;
  /** The server does not take answers any more, because the time is over or the exam was handed in. */
  onRefused: (error: ApiError) => void;
  store?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  key: string;
}

/**
 * Sends answers one after the other, so that an older one never lands on a newer one. Without a connection
 * it keeps trying, and it writes down what is not sent yet, so that even a closed browser loses nothing.
 */
export class Saver {
  private readonly pending = new Map<number, Change>();
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private stopped = false;

  constructor(private readonly options: Options) {
    try {
      const old = JSON.parse(options.store?.getItem(options.key) ?? '[]') as [number, Change][];
      for (const [position, change] of old) this.pending.set(position, change);
    } catch { /* nothing usable was written down */ }
    if (this.pending.size) void this.flush();
  }

  /** Changes that the server does not have yet. */
  get unsent(): ReadonlyMap<number, Change> { return this.pending; }

  add(position: number, change: Change, delay = 0) {
    if (this.stopped) return;
    this.pending.set(position, { ...this.pending.get(position), ...change });
    this.write();
    this.options.onState('saving');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  /** Sends everything now. Resolves when all is sent or when the server cannot be reached. */
  flush = (): Promise<void> => {
    clearTimeout(this.timer);
    this.running ??= this.run().finally(() => { this.running = null; });
    return this.running;
  };

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private async run() {
    while (this.pending.size && !this.stopped) {
      const [position, change] = this.pending.entries().next().value!;
      try {
        await this.options.send(position, change);
      } catch (error) {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429) {
          this.pending.clear();
          this.write();
          this.stop();
          this.options.onRefused(error);
          return;
        }
        this.failures += 1;
        this.options.onState('waiting');
        if (!this.stopped) this.timer = setTimeout(() => void this.flush(), Math.min(15_000, 1000 * 2 ** (this.failures - 1)));
        return;
      }
      this.failures = 0;
      // Something typed while this was on its way stays for the next round.
      if (this.pending.get(position) === change) this.pending.delete(position);
      this.write();
    }
    if (!this.stopped) this.options.onState('saved');
  }

  private write() {
    try {
      if (this.pending.size) this.options.store?.setItem(this.options.key, JSON.stringify([...this.pending]));
      else this.options.store?.removeItem(this.options.key);
    } catch { /* the storage is full or switched off */ }
  }
}
