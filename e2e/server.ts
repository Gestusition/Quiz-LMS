import { Client } from 'pg';
import { startModel } from './model';

/** Empties the database for the browser tests, fills it with the demo and starts the server. */
const url = new URL(process.env.DATABASE_URL!);
const name = url.pathname.slice(1);
if (!/^[a-z_]*e2e$/.test(name))
  throw new Error('The browser tests need a database whose name ends in e2e, because they empty it.');
url.pathname = '/postgres';
const client = new Client({ connectionString: url.href });
await client.connect();
await client.query(`drop database if exists ${name} with (force)`);
await client.query(`create database ${name}`);
await client.end();

const demo = Bun.spawnSync(['bun', 'server/demo.ts'], { stdout: 'inherit', stderr: 'inherit' });
if (demo.exitCode) process.exit(demo.exitCode);
await import('../server/index');
startModel(4174);
