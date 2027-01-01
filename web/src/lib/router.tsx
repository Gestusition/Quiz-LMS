'use client';

import NextLink from 'next/link';
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams
} from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

/**
 * Moving through the app. Changes of the part after the question mark, such as a filter, stay in the browser. Next.js
 * would ask the server for the page again with every letter that somebody types into a search box.
 */
type How = { replace?: boolean };
const isHere = (to: string) => to.startsWith('?') || to.split('?')[0] === location.pathname;
const write = (to: string, replace?: boolean) => history[replace ? 'replaceState' : 'pushState'](null, '', to);

export function Link({
  to,
  ...props
}: { to: string } & Omit<React.ComponentProps<typeof NextLink>, 'href' | 'prefetch'>) {
  // A page is small and the same for everybody, so it is enough to ask for it when somebody goes there.
  return <NextLink href={to} prefetch={false} {...props} />;
}

export function useNavigate() {
  const router = useRouter();
  return useCallback(
    (to: string, { replace }: How = {}) => {
      if (isHere(to)) write(to, replace);
      else if (replace) router.replace(to);
      else router.push(to);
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
