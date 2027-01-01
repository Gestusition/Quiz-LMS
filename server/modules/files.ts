import { eq } from 'drizzle-orm';
import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { mkdirSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';
import { db, type Conn } from '../db';
import { files, materials, weeks } from '../db/schema';
import { badRequest, notFound } from '../lib/errors';
import { idParam, route } from '../lib/route';
import { courseFor } from './access';
import type { CurrentUser } from './session';

/** The type follows from the ending, because what the browser says about a file cannot be trusted. */
const TYPES: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  heic: 'image/heic', txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', rtf: 'application/rtf', zip: 'application/zip',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  py: 'text/plain', ipynb: 'application/json', java: 'text/plain', c: 'text/plain', h: 'text/plain', cpp: 'text/plain',
  cs: 'text/plain', js: 'text/plain', ts: 'text/plain', sql: 'text/plain', m: 'text/plain', r: 'text/plain', tex: 'text/plain'
};
/** These open in the browser. Everything else is downloaded, so that no upload can run as a page of this site. */
const INLINE = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp']);

const ending = (name: string) => path.extname(name).slice(1).toLowerCase();

mkdirSync(config.uploadDir, { recursive: true });
const receive = (maxFiles: number): RequestHandler => multer({
  storage: multer.diskStorage({ destination: config.uploadDir, filename: (_req, _file, done) => done(null, crypto.randomUUID()) }),
  limits: { fileSize: config.maxUploadBytes, files: maxFiles },
  defParamCharset: 'utf8',
  fileFilter: (_req, file, done) => {
    if (TYPES[ending(file.originalname)]) done(null, true);
    else done(badRequest(`Files that end in .${ending(file.originalname)} are not accepted.`));
  }
}).array('files', maxFiles);

/** Removes what arrived when the request fails later on. */
const withCleanup = (handler: RequestHandler): RequestHandler => async (req, res, next) => {
  try {
    await handler(req, res, next);
  } catch (error) {
    await Promise.all(((req.files as Express.Multer.File[]) ?? []).map(file => removeStored(file.filename)));
    throw error;
  }
};

/** Asks for permission before it accepts a single byte. */
export const upload = (maxFiles: number, allowed: (user: CurrentUser, id: number) => Promise<unknown>, handler: RequestHandler): RequestHandler[] => [
  route({ params: idParam }, async ({ params, user }) => { await allowed(user, params.id); }, 'next'),
  receive(maxFiles), withCleanup(handler)
];
export const removeStored = (name: string) => unlink(path.join(config.uploadDir, name)).catch(() => undefined);

export async function keepFile(conn: Conn, file: Express.Multer.File, userId: number) {
  const [row] = await conn.insert(files).values({
    name: path.basename(file.originalname).slice(0, 200), mime: TYPES[ending(file.originalname)]!, bytes: file.size, path: file.filename, uploadedBy: userId
  }).returning();
  return row!;
}

async function mayRead(user: CurrentUser, fileId: number) {
  const [material] = await db.select({ courseId: weeks.courseId, opensAt: weeks.opensAt }).from(materials)
    .innerJoin(weeks, eq(weeks.id, materials.weekId)).where(eq(materials.fileId, fileId)).limit(1);
  if (!material) return false;
  const course = await courseFor(user, material.courseId, 'view');
  return course.teaches || (material.opensAt !== null && material.opensAt <= new Date());
}

export const fileRoutes = Router()
  .get('/files/:id', route({ params: idParam }, async ({ params, user, req, res }) => {
    const [file] = await db.select().from(files).where(eq(files.id, params.id));
    if (!file || !(await mayRead(user, file.id))) throw notFound('This file');
    const inline = INLINE.has(file.mime) && req.query.download === undefined;
    res.set({
      'Content-Type': file.mime,
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'Cache-Control': 'private, max-age=3600'
    });
    await new Promise<void>((resolve, reject) => {
      res.sendFile(file.path, { root: config.uploadDir, cacheControl: false }, error => {
        if (error && !res.headersSent) reject(notFound('This file'));
        else resolve();
      });
    });
  }));
