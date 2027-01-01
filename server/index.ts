import { createApp } from './app';
import { config } from './config';
import { limitQueries, migrateDb, needsUpdate, pool } from './db';
import { alert, calm, report } from './lib/alerts';
import { backUp, backUpAtNight } from './lib/backup';
import { preparePages } from './pages';
import { closeExpired } from './modules/assessment';
import { needsSetup, setupKey, tidyPeople } from './modules/identity';
import { freeSpace, getSettings, sweepPictures, tidyLog } from './modules/platform';

// One broken request must not take the exams of everybody else with it.
process.on('unhandledRejection', error => {
  report('a task in the background', error);
});
process.on('uncaughtException', error => {
  report('the server', error);
  setTimeout(() => process.exit(1), 2_000);
});

if (await needsUpdate()) {
  if (config.backupDir && process.env.SKIP_BACKUP !== 'true') {
    console.log('This version changes the database. Making a backup first.');
    console.log(`Made ${await backUp('update')}.`);
  } else console.log('This version changes the database, and there is no backup of it. Set BACKUP_DIR to get one.');
}
await migrateDb();
limitQueries();

const server = createApp(await preparePages()).listen(config.port, async () => {
  console.log(`Quiz LMS runs at http://localhost:${config.port}`);
  if (await needsSetup()) console.log(`There is no account yet. Open the page and enter this setup key: ${setupKey}`);
});

const [MINUTE, HOUR] = [60_000, 3_600_000];
/** Runs a task now and then again and again. When it fails, somebody hears about it, and the next round tries again. */
const every = (ms: number, name: string, task: () => Promise<unknown>) => {
  let busy = false;
  const round = async () => {
    if (busy) return;
    busy = true;
    await task().catch(error => report(name, error));
    busy = false;
  };
  void round();
  return setInterval(round, ms);
};
const timers = [
  // Hands in exams whose time is over, also when nobody is looking.
  every(15_000, 'closing exams', () => closeExpired()),
  every(10 * MINUTE, 'the backup', async () => backUpAtNight((await getSettings()).timeZone)),
  every(HOUR, 'looking at the disk', async () => {
    const { free } = await freeSpace();
    if (free < config.minFreeBytes * 3) await alert('disk', `Only ${Math.round(free / 1e6)} MB are free on the disk.`);
    else calm('disk');
  }),
  // Pictures that were taken out of their text again, sessions that are over, and very old entries of the log.
  every(24 * HOUR, 'cleaning up', () => Promise.all([sweepPictures(), tidyPeople(), tidyLog()]))
];

const stop = () => {
  timers.forEach(clearInterval);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
