import { adminUrl, databaseName } from './setup';
import { afterAll, beforeAll } from 'bun:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { rm } from 'node:fs/promises';
import { Client } from 'pg';
import { createApp } from '../app';
import { config } from '../config';
import { db, migrateDb, pool } from '../db';
import { courseMembers, courses, terms, users } from '../db/schema';
import { hashSecret } from '../lib/password';

// A test that reads the database before this file would write into the one of the developer.
if (!config.databaseUrl.endsWith(databaseName)) throw new Error('Import the harness before anything from the server.');

const onServer = async (statement: string) => {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
};

let server: Server;
let base = '';

beforeAll(async () => {
  await onServer(`create database ${databaseName}`);
  await migrateDb();
  await new Promise<void>(ready => {
    server = createApp().listen(0, () => ready());
  });
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server?.close();
  await pool.end();
  await onServer(`drop database if exists ${databaseName} with (force)`);
  await rm(config.uploadDir, { recursive: true, force: true });
});

interface Answer {
  status: number;
  body: any;
  headers: Headers;
}

/** Talks to the real server over http and keeps its cookie, as a browser does. */
export class Browser {
  cookie = '';
  get base() {
    return base;
  }
  /** What says that somebody has signed in with this browser before. Only tests about it send it. */
  device = '';
  constructor(private readonly address = `10.0.0.${Math.ceil(Math.random() * 250)}`) {}

  async send(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
    signal?: AbortSignal
  ): Promise<Answer> {
    const form = body instanceof FormData;
    const response = await fetch(`${base}/api${path}`, {
      method,
      signal,
      headers: {
        'X-Forwarded-For': this.address,
        ...(this.cookie && { Cookie: this.cookie }),
        ...(body !== undefined && !form && { 'Content-Type': 'application/json' }),
        ...headers
      },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body)
    });
    for (const set of response.headers.getSetCookie()) {
      if (set.startsWith('quiz_device=')) this.device = set.split(';')[0]!;
      else this.cookie = /=;|Expires=Thu, 01 Jan 1970/.test(set) ? '' : set.split(';')[0]!;
    }
    const raw = await response.text();
    let parsed: unknown = raw;
    try {
      parsed = raw ? JSON.parse(raw) : undefined;
    } catch {
      /* a file */
    }
    return { status: response.status, body: parsed, headers: response.headers };
  }

  get = (path: string) => this.send('GET', path);
  post = (path: string, body?: unknown) => this.send('POST', path, body);
  patch = (path: string, body?: unknown) => this.send('PATCH', path, body);
  put = (path: string, body?: unknown) => this.send('PUT', path, body);
  delete = (path: string) => this.send('DELETE', path);
}

export const PASSWORD = 'correct horse 42';
let passwordHash: Promise<string> | undefined;
let counter = 0;

export async function person(role: 'student' | 'teacher' | 'admin', values: Partial<typeof users.$inferInsert> = {}) {
  passwordHash ??= hashSecret(PASSWORD);
  counter += 1;
  const [row] = await db
    .insert(users)
    .values({
      role,
      name: `${role} ${counter}`,
      number: `${role[0]}${1000 + counter}`,
      passwordHash: await passwordHash,
      ...values
    })
    .returning();
  return row!;
}

export async function signedIn(role: 'student' | 'teacher' | 'admin', values: Partial<typeof users.$inferInsert> = {}) {
  const user = await person(role, values);
  const browser = new Browser();
  const answer = await browser.post('/auth/sign-in', { login: user.number, password: PASSWORD });
  if (answer.status !== 204) throw new Error(`Sign-in failed: ${JSON.stringify(answer.body)}`);
  return Object.assign(browser, { user });
}

export async function term(values: Partial<typeof terms.$inferInsert> = {}) {
  counter += 1;
  const [row] = await db
    .insert(terms)
    .values({ name: `Term ${counter}`, startsOn: '2026-10-05', endsOn: '2027-01-29', ...values })
    .returning();
  return row!;
}

export async function course(
  members: { teacher?: { id: number }; students?: { id: number }[] } = {},
  values: Partial<typeof courses.$inferInsert> = {}
) {
  counter += 1;
  const termId = values.termId ?? (await term()).id;
  const [row] = await db
    .insert(courses)
    .values({ code: `C${counter}`, title: `Course ${counter}`, published: true, ...values, termId })
    .returning();
  const list = [
    ...(members.teacher ? [{ userId: members.teacher.id, role: 'teacher' as const }] : []),
    ...(members.students ?? []).map(({ id }) => ({ userId: id, role: 'student' as const }))
  ];
  if (list.length) await db.insert(courseMembers).values(list.map(member => ({ ...member, courseId: row!.id })));
  return row!;
}
