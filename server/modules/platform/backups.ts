import { Router } from 'express';
import { config } from '../../config';
import { db } from '../../db';
import { AppError, badRequest } from '../../lib/errors';
import { backUp, lastBackup, listBackups } from '../../lib/backup';
import { route } from '../../lib/route';
import { record } from './record';
import { freeSpace } from './storage';

async function backupState() {
  const [list, last, disk] = await Promise.all([listBackups(), lastBackup(), freeSpace()]);
  return {
    on: config.backupDir !== null,
    days: config.backupDays,
    list: list.slice(0, 30),
    failed: last && !last.ok ? { at: last.at, error: last.error ?? '' } : null,
    disk
  };
}
export type Backups = Awaited<ReturnType<typeof backupState>>;

/** What an admin has to know about the backups, in one sentence, or nothing. */
export async function backupTrouble(): Promise<{ title: string; detail: string } | null> {
  const { on, list, failed } = await backupState();
  if (!on)
    return {
      title: 'There are no backups',
      detail: 'When the disk breaks, every grade is gone. Set BACKUP_DIR on the server.'
    };
  if (failed) return { title: 'The last backup failed', detail: failed.error };
  if (list[0] && Date.now() - list[0].at.getTime() > 2 * 86_400_000)
    return {
      title: 'The last backup is more than two days old',
      detail: 'There should be one every night. Look at the log of the server.'
    };
  return null;
}

export const backupRoutes = Router()
  .get('/backups', route({ access: 'admin' }, backupState))
  .post(
    '/backups',
    route({ access: 'admin', rate: [3, 0.2], status: 201 }, async ({ user }) => {
      if (!config.backupDir) throw badRequest('Set BACKUP_DIR on the server first.');
      const name = await backUp('hand').catch((error: Error) => {
        throw new AppError(500, 'backup', error.message);
      });
      await record(db, user.id, 'made a backup', 'settings', null, undefined, { name });
      return backupState();
    })
  );
