import { constants, existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import { config } from '../config';
import { alert, calm } from './alerts';

/**
 * A backup is a dump of the database and a folder with the uploaded files. Files never change, so each is copied once
 * and shared by all dumps. Everything stays for `keepDays`, also what was deleted since.
 */
type Reason = 'night' | 'update' | 'hand';
interface Last {
  at: string;
  ok: boolean;
  name?: string;
  bytes?: number;
  error?: string;
}
const DAY = 86_400_000;
const NAME = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-(night|update|hand)\.dump$/;

/** The tools of PostgreSQL take the password from the environment, where no list of processes shows it. */
export function pgEnvironment(url = config.databaseUrl) {
  const { hostname, port, username, password, pathname, searchParams } = new URL(url);
  return {
    ...process.env,
    PGHOST: hostname,
    PGPORT: port || '5432',
    PGUSER: decodeURIComponent(username),
    PGPASSWORD: decodeURIComponent(password),
    PGDATABASE: decodeURIComponent(pathname.slice(1)),
    PGCONNECT_TIMEOUT: '10',
    ...(searchParams.get('sslmode') && { PGSSLMODE: searchParams.get('sslmode')! })
  };
}

/**
 * The tool in the version of the database, if the computer has several. What a newer pg_dump writes, an older
 * PostgreSQL does not always understand.
 */
async function toolFor(name: string, url = config.databaseUrl) {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
  await client.connect();
  const major = await client
    .query<{ version: string }>('show server_version_num')
    .then(({ rows }) => Math.floor(Number(Object.values(rows[0]!)[0]) / 10_000))
    .finally(() => client.end());
  const own =
    [`/usr/lib/postgresql/${major}/bin/${name}`, `/usr/libexec/postgresql${major}/${name}`].find(file =>
      existsSync(file)
    ) ?? Bun.which(name);
  if (!own) throw new Error(`${name} is not installed.`);
  return own;
}

export async function run([name, ...rest]: [string, ...string[]], url?: string) {
  const child = Bun.spawn([await toolFor(name, url), ...rest], {
    env: pgEnvironment(url),
    stdout: 'ignore',
    stderr: 'pipe'
  });
  const problem = await new Response(child.stderr).text();
  if (await child.exited)
    throw new Error(`${name} failed: ${problem.trim().split('\n').slice(-3).join(' ').slice(0, 400)}`);
}

const read = async <T>(file: string, otherwise: T): Promise<T> => {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch {
    return otherwise;
  }
};

export async function listBackups(folder = config.backupDir) {
  if (!folder || !existsSync(folder)) return [];
  const names = (await readdir(folder))
    .filter(name => NAME.test(name))
    .sort()
    .reverse();
  return Promise.all(
    names.map(async name => {
      const info = await stat(path.join(folder, name));
      return { name, bytes: info.size, at: info.mtime, reason: NAME.exec(name)![1] as Reason };
    })
  );
}
export const lastBackup = (folder = config.backupDir) =>
  folder ? read<Last | null>(path.join(folder, 'last.json'), null) : Promise.resolve(null);

async function copyFiles(folder: string, keepDays: number) {
  const target = path.join(folder, 'files');
  await mkdir(target, { recursive: true });
  const [here, there] = [
    new Set(
      (await readdir(config.uploadDir, { withFileTypes: true }).catch(() => []))
        .filter(entry => entry.isFile())
        .map(entry => entry.name)
    ),
    new Set(await readdir(target))
  ];
  for (const name of here) {
    if (there.has(name) || name.endsWith('.part')) continue;
    // A copy that stops halfway must not look like a whole file.
    await copyFile(path.join(config.uploadDir, name), path.join(target, `${name}.part`), constants.COPYFILE_FICLONE);
    await rename(path.join(target, `${name}.part`), path.join(target, name));
  }
  // What is gone from the uploads stays as long as a dump may still name it.
  const list = path.join(folder, 'gone.json');
  const gone = await read<Record<string, number>>(list, {});
  for (const name of there) {
    if (here.has(name)) delete gone[name];
    else if (Date.now() - (gone[name] ??= Date.now()) > keepDays * DAY) {
      await rm(path.join(target, name), { force: true });
      delete gone[name];
    }
  }
  await writeFile(list, JSON.stringify(gone));
}

let running: Promise<string> | null = null;
/** Makes a backup and returns its name. Two at the same time become one. */
export const backUp = (reason: Reason, folder = config.backupDir, keepDays = config.backupDays) =>
  (running ??= (async () => {
    if (!folder) throw new Error('BACKUP_DIR is not set.');
    const name = `${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}-${reason}.dump`;
    const file = path.join(folder, name);
    const note = (last: Last) => writeFile(path.join(folder, 'last.json'), JSON.stringify(last)).catch(() => undefined);
    try {
      await mkdir(folder, { recursive: true });
      await run(['pg_dump', '--format=custom', '--no-owner', `--file=${file}.part`]);
      // Reads the list of contents back. A dump that was cut off has none.
      await run(['pg_restore', '--list', `${file}.part`]);
      await copyFiles(folder, keepDays);
      await rename(`${file}.part`, file);
      for (const old of await listBackups(folder))
        if (old.name !== name && Date.now() - old.at.getTime() > keepDays * DAY)
          await rm(path.join(folder, old.name), { force: true });
      await note({ at: new Date().toISOString(), ok: true, name, bytes: (await stat(file)).size });
      calm('backup');
      return name;
    } catch (error) {
      await rm(`${file}.part`, { force: true });
      await note({
        ...(await lastBackup(folder)),
        at: new Date().toISOString(),
        ok: false,
        error: (error as Error).message
      });
      await alert('backup', `The backup failed. ${(error as Error).message}`);
      throw error;
    }
  })().finally(() => {
    running = null;
  }));

/** The last time that it was three at night in the school. */
export function lastNight(timeZone: string, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric'
    })
      .formatToParts(now)
      .map(part => [part.type, Number(part.value)])
  );
  const since = ((parts.hour! - 3 + 24) % 24) * 3_600_000 + parts.minute! * 60_000 + parts.second! * 1000;
  return new Date(now.getTime() - since);
}

/** Makes the backup of the night when it is due. A server that was off at night catches up. */
export async function backUpAtNight(timeZone: string) {
  if (!config.backupDir) return;
  const [newest] = await listBackups();
  const last = await lastBackup();
  // After a failure it tries again an hour later and not every few minutes.
  if (last && !last.ok && Date.now() - Date.parse(last.at) < 3_600_000) return;
  if (!newest || newest.at < lastNight(timeZone)) await backUp('night').catch(() => undefined);
}

/** Puts a backup into the database and brings back files that are missing. Everything in the database now is replaced. */
export async function restore(name: string, folder = config.backupDir, url = config.databaseUrl) {
  if (!folder) throw new Error('BACKUP_DIR is not set.');
  const chosen = name === 'latest' ? (await listBackups(folder))[0]?.name : name;
  if (!chosen || !NAME.test(chosen) || !existsSync(path.join(folder, chosen)))
    throw new Error(`There is no backup ${name} in ${folder}.`);
  await run(
    [
      'pg_restore',
      '--clean',
      '--if-exists',
      '--no-owner',
      '--single-transaction',
      `--dbname=${pgEnvironment(url).PGDATABASE}`,
      path.join(folder, chosen)
    ],
    url
  );
  await mkdir(config.uploadDir, { recursive: true });
  const from = path.join(folder, 'files');
  let files = 0;
  for (const file of existsSync(from) ? await readdir(from) : [])
    if (!file.endsWith('.part') && !existsSync(path.join(config.uploadDir, file))) {
      await copyFile(path.join(from, file), path.join(config.uploadDir, file));
      files += 1;
    }
  return { name: chosen, files };
}
