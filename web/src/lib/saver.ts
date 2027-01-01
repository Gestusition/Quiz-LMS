import type { AnswerValue } from '../../../shared/questions';
import { ApiError } from './api';

export interface Change {
  answer?: AnswerValue;
  flagged?: boolean;
}
export type SaveState = 'saved' | 'saving' | 'waiting';

interface Options {
  send: (position: number, change: Change) => Promise<unknown>;
  onState: (state: SaveState) => void;
  /** The server takes nothing more from this page: the time is over, the exam was handed in, or nobody is signed in. */
  onClosed: (error: ApiError) => void;
  /** The server does not take this one answer, such as a text that is too long. Null when a new one is on its way. */
  onRefused: (position: number, message: string | null) => void;
  store?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  key: string;
}

/** The attempt is over or gone, so there is nobody left to send to. */
const isOver = (error: ApiError) => error.status === 404 || error.code === 'handed_in' || error.code === 'time_over';
const isRefused = (error: ApiError) => error.status === 400 || error.status === 413 || error.status === 422;
const isShut = (error: ApiError) => error.status === 401 || error.status === 403;

/**
 * Sends answers one after the other, so that an older one never lands on a newer one. Without a connection
 * it keeps trying, and it writes down what is not sent yet, so that even a closed browser loses nothing.
 * Only the end of the attempt removes answers that were not sent.
 */
export class Saver {
  private readonly pending = new Map<number, Change>();
  private readonly refused = new Map<number, Change>();
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private stopped = false;

  constructor(private readonly options: Options) {
    try {
      const old = JSON.parse(options.store?.getItem(options.key) ?? '[]') as [number, Change][];
      for (const [position, change] of old) this.pending.set(position, change);
    } catch {
      /* nothing usable was written down */
    }
    if (this.pending.size) void this.flush();
  }

  /** Changes that the server does not have yet. */
  get unsent(): ReadonlyMap<number, Change> {
    return new Map([...this.refused, ...this.pending]);
  }
  /** The questions whose answers the server does not take as they are. */
  get refusedAt(): number[] {
    return [...this.refused.keys()].filter(position => !this.pending.has(position));
  }

  add(position: number, change: Change, delay = 0) {
    if (this.stopped) return;
    const old = this.refused.get(position);
    if (old) {
      this.refused.delete(position);
      this.options.onRefused(position, null);
    }
    this.pending.set(position, { ...old, ...this.pending.get(position), ...change });
    this.write();
    this.options.onState('saving');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  /** Sends everything now. Resolves when all is sent or when the server cannot be reached. */
  flush = (): Promise<void> => {
    clearTimeout(this.timer);
    this.running ??= this.run().finally(() => {
      this.running = null;
    });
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
        if (error instanceof ApiError && isOver(error)) {
          this.pending.clear();
          this.refused.clear();
          this.write();
          this.stop();
          this.options.onClosed(error);
          return;
        }
        if (error instanceof ApiError && isShut(error)) {
          // What is written down goes out when the same exam is opened again.
          this.stop();
          this.options.onState('waiting');
          this.options.onClosed(error);
          return;
        }
        if (error instanceof ApiError && isRefused(error)) {
          // This one waits for a better answer. The others go on.
          if (this.pending.get(position) === change) {
            this.pending.delete(position);
            this.refused.set(position, change);
            this.options.onRefused(position, error.message);
          }
          this.write();
          continue;
        }
        this.failures += 1;
        this.options.onState('waiting');
        if (!this.stopped)
          this.timer = setTimeout(() => void this.flush(), Math.min(15_000, 1000 * 2 ** (this.failures - 1)));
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
      const unsent = this.unsent;
      if (unsent.size) this.options.store?.setItem(this.options.key, JSON.stringify([...unsent]));
      else this.options.store?.removeItem(this.options.key);
    } catch {
      /* the storage is full or switched off */
    }
  }
}
