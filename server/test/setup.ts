import { tmpdir } from 'node:os';
import path from 'node:path';

// This runs before the configuration is read: every test file has a database and a folder of its own.
const server = process.env.TEST_DATABASE_URL || 'postgres://quiz:quiz@localhost:5432/quiz';
export const adminUrl = server;
export const databaseName = `quiz_test_${crypto.randomUUID().replaceAll('-', '')}`;

const url = new URL(server);
url.pathname = `/${databaseName}`;
process.env.DATABASE_URL = url.href;
process.env.UPLOAD_DIR = path.join(tmpdir(), databaseName);
process.env.TRUST_PROXY = '1';
