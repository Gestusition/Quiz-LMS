import { createApp } from './app';
import { config } from './config';
import { migrateDb, pool } from './db';
import { closeExpired } from './modules/assessment';
import { needsSetup, setupKey } from './modules/identity';
import { sweepPictures } from './modules/platform';

await migrateDb();

const server = createApp().listen(config.port, async () => {
  console.log(`Quiz LMS runs at http://localhost:${config.port}`);
  if (await needsSetup()) console.log(`There is no account yet. Open the page and enter this setup key: ${setupKey}`);
});

// Hands in exams whose time is over, also when nobody is looking.
const timer = setInterval(() => closeExpired().catch(error => console.error('Closing exams failed:', error.message)), 15_000);

// Removes pictures that were added to a text and then taken out of it again.
const sweep = () => sweepPictures().catch(error => console.error('Removing old pictures failed:', error.message));
const sweeper = setInterval(sweep, 24 * 3_600_000);
void sweep();

const stop = () => {
  clearInterval(timer);
  clearInterval(sweeper);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
