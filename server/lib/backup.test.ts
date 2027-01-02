import { Browser, person, signedIn } from '../test/harness';
import { expect, test } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from 'pg';
import { config } from '../config';
import { db } from '../db';
import { users } from '../db/schema';
import { adminUrl, databaseName } from '../test/setup';
import { report } from './alerts';
import { backUp, lastBackup, lastNight, listBackups, restore } from './backup';

const folder = () => mkdtemp(path.join(tmpdir(), 'backup-'));

test('a backup brings back people and files that are gone', async () => {
  const to = await folder();
  const ada = await person('student', { name: 'Ada' });
  const file = path.join(config.uploadDir, crypto.randomUUID());
  await writeFile(file, 'hello');
  const name = await backUp('hand', to, 14);
  expect(await lastBackup(to)).toMatchObject({ ok: true, name });

  await db.update(users).set({ name: 'Somebody else' }).where(eq(users.id, ada.id));
  await rm(file);
  // Into a second database, because this one is in use.
  const other = `${databaseName}_restored`;
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`create database ${other}`);
  const url = config.databaseUrl.replace(databaseName, other);
  try {
    expect(await restore('latest', to, url)).toEqual({ name, files: 1 });
    const client = new Client({ connectionString: url });
    await client.connect();
    expect((await client.query('select name from users where id = $1', [ada.id])).rows).toEqual([{ name: 'Ada' }]);
    await client.end();
    expect(await Bun.file(file).text()).toBe('hello');
    // It can go over a database that is full already.
    expect((await restore(name, to, url)).files).toBe(0);
  } finally {
    await admin.query(`drop database ${other} with (force)`);
    await admin.end();
  }
  // It makes a backup and puts it back twice, each with programs of their own.
}, 30_000);

test('old backups go, and a file that was deleted stays as long as they do', async () => {
  const to = await folder();
  const file = path.join(config.uploadDir, crypto.randomUUID());
  await writeFile(file, 'x');
  const first = await backUp('night', to, 14);
  await rm(file);
  const old = new Date(Date.now() - 15 * 86_400_000);
  await utimes(path.join(to, first), old, old);
  await Bun.sleep(1100);
  const second = await backUp('night', to, 14);
  expect((await listBackups(to)).map(row => row.name)).toEqual([second]);
  expect(await readdir(path.join(to, 'files'))).toContain(path.basename(file));
  await writeFile(path.join(to, 'gone.json'), JSON.stringify({ [path.basename(file)]: old.getTime() }));
  await Bun.sleep(1100);
  await backUp('night', to, 14);
  expect(await readdir(path.join(to, 'files'))).not.toContain(path.basename(file));
});

test('a backup that fails leaves nothing behind that looks like one', async () => {
  const to = await folder();
  const { databaseUrl } = config;
  try {
    config.databaseUrl = databaseUrl.replace(databaseName, 'not_there');
    await expect(backUp('night', to, 14)).rejects.toThrow('not_there');
  } finally {
    config.databaseUrl = databaseUrl;
  }
  expect([await listBackups(to), (await lastBackup(to))!.ok]).toEqual([[], false]);
  const admin = await signedIn('admin');
  expect((await admin.get('/overview')).body.findings.map((row: { title: string }) => row.title)).toContain(
    'There are no backups'
  );
});

test('the night is counted in the time of the school', () => {
  const at = (now: string) => lastNight('Europe/Istanbul', new Date(now)).toISOString();
  expect(at('2027-01-05T09:30:00Z')).toBe('2027-01-05T00:00:00.000Z');
  expect(at('2027-01-04T23:59:00Z')).toBe('2027-01-04T00:00:00.000Z');
});

test('an error that nobody expected gets a number, and its log holds no personal data', async () => {
  const lines: string[] = [];
  const old = console.error;
  console.error = line => {
    lines.push(String(line));
  };
  try {
    await db.execute(sql`alter table terms rename to terms_away`);
    const admin = await signedIn('admin', { name: 'Secret Name' });
    const answer = await admin.get('/school');
    expect(answer.status).toBe(500);
    const reference = /: ([0-9A-F]{8})/.exec(answer.body.error.message)![1]!;
    const line = JSON.parse(lines.find(text => text.includes(reference) && text.includes('"error"'))!);
    expect(line).toMatchObject({ level: 'error', where: 'GET /school', message: 'relation "terms" does not exist' });
    // The values of a query, such as a name or an answer, stand in the error of the database library.
    const error = await db
      .insert(users)
      .values({ role: 'student', name: 'Secret Name', number: admin.user.number })
      .then(
        () => null,
        (problem: Error) => problem
      );
    expect(error!.message).toContain('Secret Name');
    report('a test', error);
  } finally {
    await db.execute(sql`alter table terms_away rename to terms`);
    console.error = old;
  }
  expect(lines.join()).not.toContain('Secret Name');
  expect((await new Browser().get('/health')).status).toBe(200);
});
