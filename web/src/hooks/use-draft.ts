import { useCallback, useEffect, useRef, useState } from 'react';
import { messageOf } from '@/lib/api';

export type DraftStatus = { state: 'saved' | 'saving' } | { state: 'failed'; message: string };

/**
 * A form that saves itself a moment after the last change. Saves run one after the other, and when one is refused,
 * the text stays as it is and the reason is shown, until the next change.
 */
export function useDraft<T extends object>(initial: T, save: (draft: T) => Promise<unknown>, delay = 700) {
  const [draft, setDraft] = useState(initial);
  const [status, setStatus] = useState<DraftStatus>({ state: 'saved' });
  const box = useRef({
    latest: initial,
    saved: JSON.stringify(initial),
    running: false,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    save
  });
  useEffect(() => {
    box.current.save = save;
  });

  const flush = useCallback(async () => {
    const own = box.current;
    clearTimeout(own.timer);
    if (own.running) return;
    own.running = true;
    try {
      while (JSON.stringify(own.latest) !== own.saved) {
        const text = JSON.stringify(own.latest);
        setStatus({ state: 'saving' });
        await own.save(own.latest);
        own.saved = text;
      }
      setStatus({ state: 'saved' });
    } catch (error) {
      setStatus({ state: 'failed', message: messageOf(error) });
    } finally {
      own.running = false;
    }
  }, []);

  const change = useCallback(
    (patch: Partial<T>) => {
      const own = box.current;
      own.latest = { ...own.latest, ...patch };
      setDraft(own.latest);
      clearTimeout(own.timer);
      own.timer = setTimeout(() => void flush(), delay);
    },
    [delay, flush]
  );

  useEffect(() => {
    const own = box.current;
    const warn = (event: BeforeUnloadEvent) => {
      if (JSON.stringify(own.latest) !== own.saved) {
        void flush();
        event.preventDefault();
      }
    };
    addEventListener('beforeunload', warn);
    // Somebody who leaves the page right after typing has not lost the last words.
    return () => {
      removeEventListener('beforeunload', warn);
      void flush();
    };
  }, [flush]);

  return { draft, change, status, flush };
}
