import { QueryClient } from '@tanstack/react-query';
import { sebHeaders } from './seb';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {}
  ) {
    super(message);
  }
}

/** After this long a request counts as lost, so that nobody waits for a server that hangs. */
const TIMEOUT_MS = 30_000;

async function call<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const form = body instanceof FormData;
  const text = body === undefined ? undefined : form ? body : JSON.stringify(body);
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      // A page that closes may still finish small requests. Browsers refuse large ones of this kind.
      method,
      signal: signal ?? (form ? undefined : AbortSignal.timeout(TIMEOUT_MS)),
      keepalive: method === 'PUT' && typeof text === 'string' && text.length < 15_000,
      headers: { ...(body !== undefined && !form && { 'Content-Type': 'application/json' }), ...sebHeaders() },
      body: text
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, 'offline', 'There is no connection. Please try again.');
  }
  const data = await response.json().catch(() => undefined);
  if (response.ok) return data as T;
  const problem = data?.error;
  throw new ApiError(
    response.status,
    problem?.code ?? 'server',
    problem?.message ?? 'Something went wrong. Please try again.',
    problem?.fields
  );
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => call<T>('GET', path, undefined, signal),
  post: <T = void>(path: string, body?: unknown) => call<T>('POST', path, body),
  put: <T = void>(path: string, body?: unknown) => call<T>('PUT', path, body),
  patch: <T = void>(path: string, body?: unknown) => call<T>('PATCH', path, body),
  delete: <T = void>(path: string) => call<T>('DELETE', path)
};

/** Every query key is the path that it reads, so that a change can name what it makes stale. */
export const client = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: ({ queryKey, signal }) => api.get(queryKey[0] as string, signal),
      staleTime: 15_000,
      retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500)
    }
  }
});

/** Reads everything again whose path starts with one of these. */
export const refresh = (...paths: string[]) =>
  client.invalidateQueries({ predicate: ({ queryKey }) => paths.some(path => String(queryKey[0]).startsWith(path)) });

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';
