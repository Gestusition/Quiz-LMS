import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import { Pool } from 'pg';
import { config } from '../config';
import * as schema from './schema';

export const pool = new Pool({ connectionString: config.databaseUrl, max: 20 });
// A connection that breaks while it is idle must not stop the server. The pool replaces it.
pool.on('error', error => console.error('Database connection lost:', error.message));

export const db = drizzle(pool, { schema, casing: 'snake_case' });
export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
/** Functions that take this run inside or outside a transaction. */
export type Conn = Db | Tx;

export const migrateDb = () => migrate(db, { migrationsFolder: path.join(import.meta.dir, 'migrations') });
