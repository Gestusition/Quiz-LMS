import type { Conn } from '../../db';
import { activity } from '../../db/schema';

type Values = Record<string, unknown>;

/** Keeps only what is different, so that the list reads as "before" and "after". */
export function difference(before: Values, after: Values) {
  const keys = Object.keys(after).filter(key => key in before && JSON.stringify(before[key]) !== JSON.stringify(after[key]));
  const pick = (source: Values) => Object.fromEntries(keys.map(key => [key, source[key]]));
  return keys.length ? { before: pick(before), after: pick(after) } : null;
}

/** Writes down what somebody did. With both states given, nothing is written if they are the same. */
export async function record(
  conn: Conn, actorId: number, action: string, target: string, targetId: number | null, before?: Values, after?: Values
) {
  const change = before && after ? difference(before, after) : { before: before ?? null, after: after ?? null };
  if (change) await conn.insert(activity).values({ actorId, action, target, targetId, ...change });
}
