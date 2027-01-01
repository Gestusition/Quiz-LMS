import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { settings } from '../db/schema';
import { route, required, text } from '../lib/route';
import { record } from './activity';

const isZone = (zone: string) => {
  try { return Boolean(new Intl.DateTimeFormat('en', { timeZone: zone })); } catch { return false; }
};

const shape = z.object({
  schoolName: required(120),
  /** Lecture times and dates without a time are in this zone. */
  timeZone: z.string().refine(isZone, 'This time zone is not known.'),
  maintenance: z.object({ on: z.boolean(), message: text(300) })
});
export type Settings = z.infer<typeof shape>;

const DEFAULTS: Settings = { schoolName: 'Quiz LMS', timeZone: 'Europe/Istanbul', maintenance: { on: false, message: '' } };

let cached: { value: Settings; until: number } | null = null;
export const forgetSettings = () => { cached = null; };

/** Read on every request, so it is kept for a few seconds. */
export async function getSettings(): Promise<Settings> {
  if (cached && cached.until > Date.now()) return cached.value;
  const rows = await db.select().from(settings);
  const value = { ...DEFAULTS, ...Object.fromEntries(rows.map(row => [row.key, row.value])) } as Settings;
  cached = { value, until: Date.now() + 5_000 };
  return value;
}

export const settingsRoutes = Router()
  .get('/settings', route({ access: 'admin' }, () => getSettings()))
  .patch('/settings', route({ access: 'admin', body: shape.partial() }, async ({ body, user }) => {
    const before = await getSettings();
    await db.transaction(async tx => {
      for (const [key, value] of Object.entries(body)) {
        await tx.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
      }
      await record(tx, user.id, 'changed the settings', 'settings', null, before, { ...before, ...body });
    });
    forgetSettings();
    return getSettings();
  }));
