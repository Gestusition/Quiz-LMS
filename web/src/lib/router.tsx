'use client';

import NextLink, { useLinkStatus } from 'next/link';
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams
} from 'next/navigation';
import { useCallback, useEffect, useMemo, useSyncExternalStore, useTransition } from 'react';

/**
 * Moving through the app. Changes of the part after the question mark, such as a filter, stay in the browser. Next.js
 * would ask the server for the page again with every letter that somebody types into a search box.
 */
type How = { replace?: boolean };
const isHere = (to: string) => to.startsWith('?') || to.split('?')[0] === location.pathname;
const write = (to: string, replace?: boolean) => history[replace ? 'replaceState' : 'pushState'](null, '', to);

/** How many pages are on their way. */
let waiting = 0;
const heard = new Set<() => void>();
const count = (change: number) => {
  waiting += change;
  heard.forEach(tell => tell());
};
const listen = (tell: () => void) => {
  heard.add(tell);
  return () => void heard.delete(tell);
};
export const usePending = () =>
  useSyncExternalStore(
    listen,
    () => waiting > 0,
    () => false
  );
const useCount = (pending: boolean) =>
  useEffect(() => {
    if (!pending) return;
    count(1);
    return () => count(-1);
  }, [pending]);
function Status() {
  useCount(useLinkStatus().pending);
  return null;
}

export function Link({
  to,
  children,
  ...props
}: { to: string } & Omit<React.ComponentProps<typeof NextLink>, 'href' | 'prefetch'>) {
  // A page is small and the same for everybody, so it is enough to ask for it when somebody goes there.
  return (
    <NextLink href={to} prefetch={false} {...props}>
      {children}
      <Status />
    </NextLink>
  );
}

export function useNavigate() {
  const router = useRouter();
  const [pending, start] = useTransition();
  useCount(pending);
  return useCallback(
    (to: string, { replace }: How = {}) => {
      if (isHere(to)) write(to, replace);
      else start(() => (replace ? router.replace(to) : router.push(to)));
    },
    [router]
  );
}

export function useSearchParams() {
  const current = useNextSearchParams();
  const params = useMemo(() => new URLSearchParams(current), [current]);
  const setParams = useCallback(
    (next: Record<string, string> | ((old: URLSearchParams) => URLSearchParams), { replace }: How = {}) => {
      const query = `${typeof next === 'function' ? next(new URLSearchParams(location.search)) : new URLSearchParams(next)}`;
      write(query ? `?${query}` : location.pathname, replace);
    },
    []
  );
  return [params, setParams] as const;
}

export const useParams = () => useNextParams<Record<string, string | undefined>>() ?? {};
export const useLocation = () => ({ pathname: usePathname() ?? '/' });

export function Navigate({ to, replace }: { to: string } & How) {
  const navigate = useNavigate();
  useEffect(() => navigate(to, { replace }), [navigate, to, replace]);
  return null;
}
