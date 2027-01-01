import { and, desc, eq, ilike, lt } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db, type Conn } from '../db';
import { activity, users } from '../db/schema';
import { route } from '../lib/route';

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

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  target: z.string().max(40).optional(),
  targetId: z.coerce.number().int().optional(),
  actorId: z.coerce.number().int().optional(),
  before: z.coerce.number().int().optional()
});

const listActivity = async (query: z.infer<typeof listQuery>) => {
  const size = 50;
  const rows = await db
    .select({
      id: activity.id, action: activity.action, target: activity.target, targetId: activity.targetId,
      before: activity.before, after: activity.after, at: activity.createdAt, actorId: activity.actorId, actor: users.name, picture: users.picture
    })
    .from(activity).leftJoin(users, eq(users.id, activity.actorId))
    .where(and(
      query.q ? ilike(activity.action, `%${query.q.replace(/[\\%_]/g, '\\$&')}%`) : undefined,
      query.target ? eq(activity.target, query.target) : undefined,
      query.targetId ? eq(activity.targetId, query.targetId) : undefined,
      query.actorId ? eq(activity.actorId, query.actorId) : undefined,
      query.before ? lt(activity.id, query.before) : undefined
    ))
    .orderBy(desc(activity.id)).limit(size + 1);
  return { items: rows.slice(0, size), more: rows.length > size };
};
export type ActivityPage = Awaited<ReturnType<typeof listActivity>>;

export const activityRoutes = Router()
  .get('/activity', route({ access: 'admin', query: listQuery }, ({ query }) => listActivity(query)));
