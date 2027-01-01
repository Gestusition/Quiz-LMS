import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { useSyncExternalStore } from 'react';

afterEach(cleanup);

// jsdom has no window size that media queries could read, so every test runs as on a wide screen.
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  addListener: () => undefined,
  removeListener: () => undefined,
  dispatchEvent: () => false
})) as typeof window.matchMedia;

/** Next.js moves with the address of the browser. In a test there is no Next.js, so this does the same. */
const moved = new EventTarget();
for (const name of ['pushState', 'replaceState'] as const) {
  const original = history[name].bind(history);
  history[name] = (...args) => {
    original(...args);
    moved.dispatchEvent(new Event('moved'));
  };
}
const useAddress = <T>(read: () => T) =>
  useSyncExternalStore(heard => {
    moved.addEventListener('moved', heard);
    return () => moved.removeEventListener('moved', heard);
  }, read);
vi.mock('next/navigation', () => ({
  useParams: () => ({}),
  usePathname: () => useAddress(() => location.pathname),
  useSearchParams: () => new URLSearchParams(useAddress(() => location.search)),
  useRouter: () => ({
    push: (to: string) => history.pushState(null, '', to),
    replace: (to: string) => history.replaceState(null, '', to)
  })
}));
afterEach(() => history.replaceState(null, '', '/'));
