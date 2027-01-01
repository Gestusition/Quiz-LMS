import { useCallback, useEffect, useState } from 'react';

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
};

/** State that this browser remembers, such as whether a panel is open. All parts of the page see the same value. */
export function useStored<T extends string | number | boolean>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => read(key, fallback));
  useEffect(() => {
    const onChange = (event: Event) => {
      if ((event as CustomEvent<{ key: string; value: T }>).detail.key === key)
        setValue((event as CustomEvent<{ value: T }>).detail.value);
    };
    addEventListener('stored', onChange);
    return () => removeEventListener('stored', onChange);
  }, [key]);
  const store = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* private window */
      }
      dispatchEvent(new CustomEvent('stored', { detail: { key, value: next } }));
    },
    [key]
  );
  return [value, store] as const;
}
