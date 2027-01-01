import { and, desc, eq, ilike, lt, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../../config';
import { db } from '../../db';
import { activity, users } from '../../db/schema';
import { day, route } from '../../lib/route';
import { getSettings } from './settings';

export { difference, record } from './record';

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  target: z.string().max(40).optional(),
  targetId: z.coerce.number().int().optional(),
  actorId: z.coerce.number().int().optional(),
  /** One day, in the time zone of the school. */
  on: day.optional(),
  before: z.coerce.number().int().optional()
});

const listActivity = async (query: z.infer<typeof listQuery>) => {
  const size = 50;
  const { timeZone } = await getSettings();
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
      query.on ? sql`(${activity.createdAt} at time zone ${timeZone})::date = ${query.on}::date` : undefined,
      query.before ? lt(activity.id, query.before) : undefined
    ))
    .orderBy(desc(activity.id)).limit(size + 1);
  return { items: rows.slice(0, size), more: rows.length > size };
};
export type ActivityPage = Awaited<ReturnType<typeof listActivity>>;

export const activityRoutes = Router()
  .get('/activity', route({ access: 'admin', query: listQuery }, ({ query }) => listActivity(query)));

/** Nobody needs to know for ever who changed what. */
export const tidyLog = () => db.delete(activity).where(lt(activity.createdAt, new Date(Date.now() - config.logDays * 86_400_000)));
