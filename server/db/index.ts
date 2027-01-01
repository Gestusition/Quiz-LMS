import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import { Pool } from 'pg';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { config } from '../config';
import { alert } from '../lib/alerts';
import * as schema from './schema';

export const pool = new Pool({ connectionString: config.databaseUrl, max: 20 });
// A connection that breaks while it is idle must not stop the server. The pool replaces it.
pool.on('error', error => void alert('database', `A connection to the database broke: ${error.message}`));

/** For the server, where somebody waits for the answer. Moving old data and updates may take as long as they need. */
export const limitQueries = () =>
  Object.assign(pool.options, {
    connectionTimeoutMillis: 5_000,
    statement_timeout: 15_000,
    query_timeout: 20_000,
    idle_in_transaction_session_timeout: 30_000,
    keepAlive: true
  });

export const db = drizzle(pool, { schema, casing: 'snake_case' });
export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
/** Functions that take this run inside or outside a transaction. */
export type Conn = Db | Tx;

const migrationsFolder = path.join(import.meta.dir, 'migrations');
export const migrateDb = () => migrate(db, { migrationsFolder });

/** True when this version changes the database, and there is something in it that could get lost. */
export async function needsUpdate() {
  const {
    rows: [found]
  } = await pool.query<{ done: string | null }>(`select to_regclass('drizzle.__drizzle_migrations') done`);
  if (!found?.done) return false;
  const {
    rows: [count]
  } = await pool.query<{ count: number }>('select count(*)::int count from drizzle.__drizzle_migrations');
  return count!.count < readMigrationFiles({ migrationsFolder }).length;
}
