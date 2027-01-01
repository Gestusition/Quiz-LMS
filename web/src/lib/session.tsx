import { useQuery } from '@tanstack/react-query';
import { client } from './api';
import type { Session, User } from './types';

export const useSession = () => useQuery<Session>({ queryKey: ['/session'], staleTime: 60_000 });
export function useUser(): User {
  const { data } = useSession();
  if (!data?.user) throw new Error('Nobody is signed in.');
  return data.user;
}
/** After signing in or out, nothing of the person before may stay in memory. */
export async function restart() {
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== '/session' });
  await client.invalidateQueries({ queryKey: ['/session'] });
}
