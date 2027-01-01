import type { RequestHandler } from 'express';
import multer from 'multer';
import { mkdirSync } from 'node:fs';
import { statfs, unlink } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../../config';
import { sql } from 'drizzle-orm';
import { db, type Conn } from '../../db';
import { files, pictures } from '../../db/schema';
import { alert } from '../../lib/alerts';
import { AppError, badRequest } from '../../lib/errors';
import { idParam, route } from '../../lib/route';
import type { CurrentUser } from '../identity';

/** The type follows from the ending, because what the browser says about a file cannot be trusted. */
const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  heic: 'image/heic',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  rtf: 'application/rtf',
  zip: 'application/zip',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  py: 'text/plain',
  ipynb: 'application/json',
  java: 'text/plain',
  c: 'text/plain',
  h: 'text/plain',
  cpp: 'text/plain',
  cs: 'text/plain',
  js: 'text/plain',
  ts: 'text/plain',
  sql: 'text/plain',
  m: 'text/plain',
  r: 'text/plain',
  tex: 'text/plain'
};

/** What kind of file a name stands for, as far as it is one that is accepted. */
export const typeOf = (name: string): string | undefined => TYPES[ending(name)];
const ending = (name: string) => path.extname(name).slice(1).toLowerCase();

mkdirSync(config.uploadDir, { recursive: true });
const receive = (maxFiles: number): RequestHandler =>
  multer({
    storage: multer.diskStorage({
      destination: config.uploadDir,
      filename: (_req, _file, done) => done(null, crypto.randomUUID())
    }),
    limits: { fileSize: config.maxUploadBytes, files: maxFiles },
    defParamCharset: 'utf8',
    fileFilter: (_req, file, done) => {
      if (typeOf(file.originalname)) done(null, true);
      else done(badRequest(`Files that end in .${ending(file.originalname)} are not accepted.`));
    }
  }).array('files', maxFiles);

/** How much somebody keeps here, in files and in pictures. */
export async function storageOf(userId: number) {
  const {
    rows: [row]
  } = await db.execute<{ bytes: string }>(
    sql`select (select coalesce(sum(bytes), 0) from ${files} where ${files.uploadedBy} = ${userId}) + (select coalesce(sum(bytes), 0) from ${pictures} where ${pictures.uploadedBy} = ${userId}) as bytes`
  );
  return Number(row!.bytes);
}
export const storageLimit = (user: Pick<CurrentUser, 'role'>) =>
  user.role === 'student' ? config.studentStorage : config.staffStorage;
export const freeSpace = async () => {
  const disk = await statfs(config.uploadDir);
  return { free: disk.bavail * disk.bsize, total: disk.blocks * disk.bsize };
};

/** Refuses a file when the person has used up their share, or when the disk gets full. */
export async function checkRoom(user: CurrentUser, bytes: number) {
  const { free } = await freeSpace();
  if (free - bytes < config.minFreeBytes) {
    void alert('disk', `Only ${Math.round(free / 1e6)} MB are free on the disk, so nobody can upload anything.`);
    throw new AppError(507, 'full', 'There is no room for files right now. The administrators know about it.');
  }
  const limit = storageLimit(user);
  if ((await storageOf(user.id)) + bytes > limit)
    throw new AppError(
      413,
      'quota',
      `You can keep ${Math.round(limit / 1024 / 1024)} MB here, and this would be more. Remove files that you do not need.`
    );
}

/** Removes what arrived when the request fails later on. */
const withCleanup =
  (handler: RequestHandler): RequestHandler =>
  async (req, res, next) => {
    try {
      // What the browser said about the size may be wrong, so the files on the disk are what counts.
      if (req.user)
        await checkRoom(
          req.user,
          ((req.files as Express.Multer.File[]) ?? []).reduce((sum, file) => sum + file.size, 0)
        );
      await handler(req, res, next);
    } catch (error) {
      await Promise.all(((req.files as Express.Multer.File[]) ?? []).map(file => removeStored(file.filename)));
      throw error;
    }
  };

/** Asks for permission before it accepts a single byte. */
export const upload = (
  maxFiles: number,
  allowed: (user: CurrentUser, id: number) => Promise<unknown>,
  handler: RequestHandler
): RequestHandler[] => [
  route(
    { params: idParam, rate: [40, 6] },
    async ({ params, user, req }) => {
      await allowed(user, params.id);
      await checkRoom(user, Number(req.headers['content-length']) || 0);
    },
    'next'
  ),
  receive(maxFiles),
  withCleanup(handler)
];
export const removeStored = (name: string) => unlink(path.join(config.uploadDir, name)).catch(() => undefined);

export async function keepFile(conn: Conn, file: Express.Multer.File, userId: number) {
  const [row] = await conn
    .insert(files)
    .values({
      name: path.basename(file.originalname).slice(0, 200),
      mime: typeOf(file.originalname)!,
      bytes: file.size,
      path: file.filename,
      uploadedBy: userId
    })
    .returning();
  return row!;
}
