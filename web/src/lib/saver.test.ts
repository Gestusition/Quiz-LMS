import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ApiError } from './api';
import { Saver, type Change } from './saver';

const memory = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key)
  };
};
const make = (send: (position: number, change: Change) => Promise<unknown>, store = memory()) => {
  const states: string[] = [];
  const closed: ApiError[] = [];
  const refused: [number, string | null][] = [];
  return {
    saver: new Saver({
      send,
      store,
      key: 'a',
      onState: state => states.push(state),
      onClosed: error => closed.push(error),
      onRefused: (...row) => refused.push(row)
    }),
    states,
    closed,
    refused,
    store
  };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Saver', () => {
  test('typing sends only the last text', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const { saver, states } = make(send);
    for (const answer of ['1', '1.', '1.5']) saver.add(3, { answer }, 600);
    await vi.advanceTimersByTimeAsync(700);
    expect(send.mock.calls).toEqual([[3, { answer: '1.5' }]]);
    expect(states.at(-1)).toBe('saved');
  });

  test('a newer answer that arrives while the older one is on its way is sent after it', async () => {
    const order: unknown[] = [];
    let finish = () => {};
    const { saver } = make((_position, change) => {
      order.push(change.answer);
      return order.length === 1
        ? new Promise<void>(done => {
            finish = done;
          })
        : Promise.resolve();
    });
    saver.add(1, { answer: 'a' });
    await vi.advanceTimersByTimeAsync(1);
    saver.add(1, { answer: 'b' });
    await vi.advanceTimersByTimeAsync(1);
    expect(order).toEqual(['a']);
    finish();
    await vi.advanceTimersByTimeAsync(1);
    expect(order).toEqual(['a', 'b']);
  });

  test('without a connection it waits, tries again and then sends everything', async () => {
    let online = false;
    const sent: unknown[] = [];
    const { saver, states } = make(async (position, change) => {
      if (!online) throw new ApiError(0, 'offline', 'x');
      sent.push([position, change.answer]);
    });
    saver.add(1, { answer: 'a' });
    saver.add(2, { answer: 'b' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(states.at(-1)).toBe('waiting');
    online = true;
    await vi.advanceTimersByTimeAsync(15_000);
    expect(sent).toEqual([
      [1, 'a'],
      [2, 'b']
    ]);
    expect(states.at(-1)).toBe('saved');
  });

  test('answers that were not sent survive a closed browser', async () => {
    const store = memory();
    make(() => Promise.reject(new ApiError(0, 'offline', 'x')), store).saver.add(2, { answer: 'kept', flagged: true });
    await vi.advanceTimersByTimeAsync(10);
    const send = vi.fn().mockResolvedValue(undefined);
    const next = make(send, store);
    expect([...next.saver.unsent]).toEqual([[2, { answer: 'kept', flagged: true }]]);
    await vi.advanceTimersByTimeAsync(10);
    expect(send).toHaveBeenCalledWith(2, { answer: 'kept', flagged: true });
    expect(store.getItem('a')).toBeNull();
  });

  test('when the time is over it stops and says so', async () => {
    const { saver, closed, store } = make(() => Promise.reject(new ApiError(409, 'time_over', 'x')));
    saver.add(1, { answer: 'a' });
    await vi.advanceTimersByTimeAsync(10);
    expect(closed[0]!.code).toBe('time_over');
    expect(store.getItem('a')).toBeNull();
  });

  test('one answer that the server refuses does not hold up the others, and stays until a better one comes', async () => {
    const sent: unknown[] = [];
    const { saver, refused, closed, states, store } = make(async (position, change) => {
      if (change.answer === 'too long') throw new ApiError(400, 'invalid', 'Too long.');
      sent.push([position, change]);
    });
    saver.add(1, { answer: 'too long', flagged: true });
    saver.add(2, { answer: 'b' });
    await vi.advanceTimersByTimeAsync(10);
    expect([sent, refused, closed, states.at(-1)]).toEqual([[[2, { answer: 'b' }]], [[1, 'Too long.']], [], 'saved']);
    expect([saver.refusedAt, [...saver.unsent.keys()], store.getItem('a')]).toEqual([
      [1],
      [1],
      expect.stringContaining('too long')
    ]);
    saver.add(1, { answer: 'short' });
    await vi.advanceTimersByTimeAsync(10);
    expect([sent.at(-1), refused.at(-1), saver.refusedAt, store.getItem('a')]).toEqual([
      [1, { answer: 'short', flagged: true }],
      [1, null],
      [],
      null
    ]);
  });

  test('somebody who is signed out loses nothing: the answers go out after signing in again', async () => {
    const store = memory();
    const first = make(() => Promise.reject(new ApiError(401, 'signed_out', 'x')), store);
    first.saver.add(1, { answer: 'a' });
    first.saver.add(2, { answer: 'b' });
    await vi.advanceTimersByTimeAsync(10);
    expect([first.closed[0]!.status, first.states.at(-1)]).toEqual([401, 'waiting']);
    const send = vi.fn().mockResolvedValue(undefined);
    make(send, store);
    await vi.advanceTimersByTimeAsync(10);
    expect(send.mock.calls).toEqual([
      [1, { answer: 'a' }],
      [2, { answer: 'b' }]
    ]);
  });
});
