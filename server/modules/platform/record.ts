import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import type { Conn } from '../../db';
import { activity } from '../../db/schema';

type Values = Record<string, unknown>;

/** Keeps only what is different, so that the list reads as "before" and "after". */
export function difference(before: Values, after: Values) {
  const keys = Object.keys(after).filter(
    key => key in before && JSON.stringify(before[key]) !== JSON.stringify(after[key])
  );
  const pick = (source: Values) => Object.fromEntries(keys.map(key => [key, source[key]]));
  return keys.length ? { before: pick(before), after: pick(after) } : null;
}

/** Writes down what somebody did. With both states given, nothing is written if they are the same. */
export async function record(
  conn: Conn,
  actorId: number | null,
  action: string,
  target: string,
  targetId: number | null,
  before?: Values,
  after?: Values
) {
  const change = before && after ? difference(before, after) : { before: before ?? null, after: after ?? null };
  if (change) await conn.insert(activity).values({ actorId, action, target, targetId, ...change });
}

/** What goes on all day. The list of changes leaves it out, and it goes after three months. */
export const DAILY = ['sign-in', 'student'];

const AGAIN_MS = 10 * 60_000;
/** Notes a sign-in that failed. Many tries on one account from one place become one entry with a count. */
export async function recordFailedSignIn(
  conn: Conn,
  person: { id: number; name: string } | undefined,
  address: string
) {
  const action = person ? `A wrong password for ${person.name}` : 'A sign-in for an account that does not exist';
  const target = and(
    eq(activity.target, 'sign-in'),
    person ? eq(activity.targetId, person.id) : isNull(activity.targetId)
  );
  const [again] = await conn
    .update(activity)
    .set({ after: sql`jsonb_set(${activity.after}, '{tries}', to_jsonb((${activity.after}->>'tries')::int + 1))` })
    .where(
      and(
        target,
        gt(activity.createdAt, new Date(Date.now() - AGAIN_MS)),
        sql`${activity.after}->>'address' = ${address}`
      )
    )
    .returning({ id: activity.id });
  if (!again)
    await conn
      .insert(activity)
      .values({ actorId: null, action, target: 'sign-in', targetId: person?.id ?? null, after: { address, tries: 1 } });
}
