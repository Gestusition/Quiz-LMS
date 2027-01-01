import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useDraft } from './use-draft';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

test('saves once after the last change, and nothing when nothing changed', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const { result } = renderHook(() => useDraft({ title: 'a', body: 'x' }, save, 500));
  await wait(2000);
  expect(save).not.toHaveBeenCalled();
  for (const title of ['ab', 'abc']) act(() => result.current.change({ title }));
  await wait(600);
  expect(save.mock.calls).toEqual([[{ title: 'abc', body: 'x' }]]);
  expect(result.current.status.state).toBe('saved');
});

test('a change during a save is saved right after it', async () => {
  let finish = () => {};
  const save = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<void>(done => {
          finish = done;
        })
    )
    .mockResolvedValue(undefined);
  const { result } = renderHook(() => useDraft({ title: 'a' }, save, 100));
  act(() => result.current.change({ title: 'b' }));
  await wait(150);
  act(() => result.current.change({ title: 'c' }));
  await wait(150);
  expect(save).toHaveBeenCalledTimes(1);
  await act(async () => finish());
  expect(save.mock.calls.map(([draft]) => draft.title)).toEqual(['b', 'c']);
});

test('a refused draft keeps its text, says why, and is tried again with the next change', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error('Mark the right answer.')).mockResolvedValue(undefined);
  const { result } = renderHook(() => useDraft({ title: 'a' }, save, 100));
  act(() => result.current.change({ title: '' }));
  await wait(150);
  expect(result.current.status).toEqual({ state: 'failed', message: 'Mark the right answer.' });
  expect(result.current.draft.title).toBe('');
  act(() => result.current.change({ title: 'b' }));
  await wait(150);
  expect(result.current.status.state).toBe('saved');
});

test('leaving the page saves what is still waiting', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const { result, unmount } = renderHook(() => useDraft({ title: 'a' }, save, 5000));
  act(() => result.current.change({ title: 'b' }));
  unmount();
  await wait(0);
  expect(save).toHaveBeenCalledWith({ title: 'b' });
});
