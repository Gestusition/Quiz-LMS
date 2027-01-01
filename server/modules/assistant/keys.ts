import { eq, isNull, or, sql } from 'drizzle-orm';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../../config';
import { db } from '../../db';
import { modelKeys } from '../../db/schema';
import { AppError, badRequest } from '../../lib/errors';
import { required, text } from '../../lib/route';
import type { CurrentUser } from '../identity';

export interface ModelAccess {
  service: 'azure' | 'compatible';
  endpoint: string;
  model: string;
  embeddingModel: string;
  apiVersion: string;
  secret: string;
}

/** The key that encrypts the others comes from the environment, or from a file next to the uploads. It is never in the database. */
let master: Buffer | undefined;
function masterKey() {
  if (master) return master;
  let source: string | Buffer | undefined = process.env.AI_CREDENTIALS_ENCRYPTION_KEY;
  if (!source) {
    const file = path.join(config.uploadDir, '..', '.model-keys');
    if (!existsSync(file)) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, randomBytes(32), { mode: 0o600 });
    }
    source = readFileSync(file);
  }
  master = createHash('sha256').update(source).digest();
  return master;
}
export function encrypt(secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', masterKey(), iv);
  const data = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map(part => part.toString('base64')).join('.');
}
export function decrypt(value: string) {
  const [iv, tag, data] = value.split('.').map(part => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', masterKey(), iv!);
  decipher.setAuthTag(tag!);
  return Buffer.concat([decipher.update(data!), decipher.final()]).toString('utf8');
}

export const keyBody = z
  .object({
    service: z.enum(['azure', 'compatible']),
    endpoint: z.url('Give the address that starts with https.').max(300),
    model: required(120),
    embeddingModel: text(120).default(''),
    apiVersion: text(40).default(''),
    /** Left out when only something else changes. */
    secret: text(400).optional()
  })
  .refine(body => body.service !== 'azure' || body.apiVersion, {
    path: ['apiVersion'],
    error: 'Azure needs the version of the API, such as 2024-10-21.'
  });
export type KeyInput = z.infer<typeof keyBody>;

// The server itself calls this address. A teacher must not be able to point it at a machine inside the network of the school.
const KNOWN = [
  /\.openai\.azure\.com$/,
  /\.cognitiveservices\.azure\.com$/,
  /\.services\.ai\.azure\.com$/,
  /^api\.openai\.com$/,
  /^openrouter\.ai$/,
  /^api\.mistral\.ai$/,
  /^api\.groq\.com$/,
  /^generativelanguage\.googleapis\.com$/,
  /^api\.anthropic\.com$/,
  /^api\.deepseek\.com$/
];
function checkEndpoint(value: string, user: CurrentUser) {
  const url = new URL(value);
  const refuse = (message: string) => badRequest(message, { endpoint: message });
  if (url.username || url.password || url.search || url.hash)
    throw refuse('Give only the address, without a key or a question mark.');
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && user.role === 'admin'))
    throw refuse('Give an address that starts with https.');
  if (user.role !== 'admin' && !KNOWN.some(host => host.test(url.hostname)))
    throw refuse('Only an admin can add this service.');
  return url.href.replace(/\/+$/, '');
}

const whose = (owner: number | null) => (owner === null ? isNull(modelKeys.userId) : eq(modelKeys.userId, owner));

/** Takes a new secret, or the saved one if the address stays the same. A saved key is never sent to a new address. */
export async function readInput(owner: number | null, body: KeyInput, user: CurrentUser): Promise<ModelAccess> {
  const endpoint = checkEndpoint(body.endpoint, user);
  let { secret } = body;
  if (!secret) {
    const [old] = await db.select().from(modelKeys).where(whose(owner));
    if (!old || old.endpoint !== endpoint)
      throw badRequest('Enter the key.', {
        secret: old ? 'The address is new, so enter the key again.' : 'Enter the key.'
      });
    secret = decrypt(old.secret);
  }
  return { ...body, endpoint, secret };
}

export async function saveKey(owner: number | null, access: ModelAccess) {
  const values = { ...access, secret: encrypt(access.secret), hint: access.secret.slice(-4), updatedAt: new Date() };
  await db.transaction(async tx => {
    // Two admins who save at the same moment would leave two keys behind.
    await tx.execute(sql`select pg_advisory_xact_lock(7423, ${owner ?? 0})`);
    await tx.delete(modelKeys).where(whose(owner));
    await tx.insert(modelKeys).values({ ...values, userId: owner });
  });
}
export const dropKey = (owner: number | null) => db.delete(modelKeys).where(whose(owner));

const enabled = () => (process.env.AI_QUIZ_ENABLED || 'true').toLowerCase() !== 'false';
const set = (value: string | undefined) => (value && !/^your_/i.test(value) ? value : '');
function fromEnvironment(): ModelAccess | null {
  const env = process.env;
  const access = {
    service: 'azure' as const,
    endpoint: set(env.AZURE_OPENAI_ENDPOINT).replace(/\/+$/, ''),
    secret: set(env.AZURE_OPENAI_API_KEY),
    model: set(env.AZURE_OPENAI_CHAT_DEPLOYMENT),
    embeddingModel: set(env.AZURE_OPENAI_EMBEDDING_DEPLOYMENT),
    apiVersion: set(env.AZURE_OPENAI_API_VERSION)
  };
  return access.endpoint && access.secret && access.model && access.apiVersion ? access : null;
}

/** The own key of the person comes first, then the one of the school, then the one of the server. */
async function find(userId: number): Promise<{ access: ModelAccess; from: 'own' | 'school' | 'server' } | null> {
  if (!enabled()) return null;
  const [row] = await db
    .select()
    .from(modelKeys)
    .where(or(eq(modelKeys.userId, userId), isNull(modelKeys.userId)))
    .orderBy(sql`${modelKeys.userId} is null`)
    .limit(1);
  if (row) {
    const { service, endpoint, model, embeddingModel, apiVersion } = row;
    try {
      return {
        access: { service, endpoint, model, embeddingModel, apiVersion, secret: decrypt(row.secret) },
        from: row.userId === null ? 'school' : 'own'
      };
    } catch {
      return null;
    }
  }
  const access = fromEnvironment();
  return access && { access, from: 'server' };
}

export async function accessFor(userId: number) {
  const found = await find(userId);
  if (!found) throw new AppError(409, 'no_model', 'The assistant is not connected to a language model yet.');
  return found.access;
}

/** What a page may know. The key itself never leaves the server. */
export async function keyState(user: CurrentUser) {
  const [found, rows] = await Promise.all([
    find(user.id),
    db
      .select()
      .from(modelKeys)
      .where(or(eq(modelKeys.userId, user.id), isNull(modelKeys.userId)))
  ]);
  const show = (row: typeof modelKeys.$inferSelect | undefined) =>
    row
      ? {
          service: row.service,
          endpoint: row.endpoint,
          model: row.model,
          embeddingModel: row.embeddingModel,
          apiVersion: row.apiVersion,
          hint: row.hint
        }
      : null;
  return {
    enabled: enabled(),
    ready: Boolean(found),
    from: found?.from ?? null,
    model: found?.access.model ?? null,
    own: show(rows.find(row => row.userId === user.id)),
    school: user.role === 'admin' ? show(rows.find(row => row.userId === null)) : null
  };
}
export type KeyState = Awaited<ReturnType<typeof keyState>>;
