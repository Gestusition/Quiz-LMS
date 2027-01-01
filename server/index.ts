import { createApp } from './app';
import { config } from './config';
import { migrateDb, pool } from './db';
import { needsSetup, setupKey } from './modules/auth';

await migrateDb();

const server = createApp().listen(config.port, async () => {
  console.log(`Quiz LMS runs at http://localhost:${config.port}`);
  if (await needsSetup()) console.log(`There is no account yet. Open the page and enter this setup key: ${setupKey}`);
});

const stop = () => {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
