import { and, count, eq, gt, sql } from 'drizzle-orm';
import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../../config';
import { db } from '../../db';
import { attemptItems, courses, pictures, posts, questions, submissions, users, weeks, work } from '../../db/schema';
import { AppError, badRequest, notFound } from '../../lib/errors';
import { route } from '../../lib/route';
import { checkRoom, removeStored } from './storage';

const MAX_BYTES = 10 * 1024 * 1024;
const PER_HOUR = 120;
export const pictureKey = z.string().regex(/^[\w-]{22}$/, 'This picture is not valid.');

/** The first bytes say what a file is. Its name and what the browser says about it do not. */
export function pictureType(data: Buffer) {
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (/^GIF8[79]a/.test(data.toString('latin1', 0, 6))) return 'image/gif';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function ownPicture(key: string, userId: number) {
  const [row] = await db
    .select({ id: pictures.id })
    .from(pictures)
    .where(and(eq(pictures.key, key), eq(pictures.uploadedBy, userId)));
  if (!row) throw notFound('This picture');
}

const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } }).single(
  'picture'
);

/** Counts before it reads, so that nobody fills the disk. */
const mayAdd: RequestHandler = route(
  {},
  async ({ user, req }) => {
    const [row] = await db
      .select({ count: count() })
      .from(pictures)
      .where(and(eq(pictures.uploadedBy, user.id), gt(pictures.createdAt, new Date(Date.now() - 3_600_000))));
    if (row!.count >= PER_HOUR)
      throw new AppError(429, 'too_many', 'You have added many pictures. Try again in an hour.');
    await checkRoom(user, Number(req.headers['content-length']) || 0);
  },
  'next'
);

/** Every column that can hold the address or the key of a picture. */
const PLACES = [
  sql`select ${posts.body} from ${posts} where ${posts.deletedAt} is null`,
  sql`select ${weeks.body} from ${weeks}`,
  sql`select ${work.body} from ${work}`,
  sql`select ${submissions.text} from ${submissions}`,
  sql`select ${submissions.comment} from ${submissions}`,
  sql`select ${attemptItems.comment} from ${attemptItems}`,
  sql`select concat_ws(' ', ${questions.prompt}, ${questions.content}, ${questions.hint}, ${questions.explanation}) from ${questions}`,
  sql`select concat_ws(' ', ${attemptItems.prompt}, ${attemptItems.content}, ${attemptItems.answer}, ${attemptItems.hint}, ${attemptItems.explanation}) from ${attemptItems}`
];

/** Pictures that stand nowhere. A new one gets two days, because its text may not be saved yet. */
export async function sweepPictures(olderThan = new Date(Date.now() - 2 * 86_400_000)) {
  const gone = await db.execute<{ path: string }>(sql`
    with used as (
      select (regexp_matches(body, '/api/pictures/([A-Za-z0-9_-]{22})', 'g'))[1] as key from (${sql.join(PLACES, sql` union all `)}) texts(body) where body like '%/api/pictures/%'
      union select ${users.picture} from ${users} where ${users.picture} is not null union select ${courses.cover} from ${courses} where ${courses.cover} is not null
    )
    delete from ${pictures} where ${pictures.createdAt} < ${olderThan.toISOString()} and not exists (select 1 from used where used.key = ${pictures.key}) returning ${pictures.path} as path`);
  for (const row of gone.rows) await removeStored(row.path);
  return gone.rows.length;
}

export const pictureRoutes = Router()
  .post(
    '/pictures',
    mayAdd,
    receive,
    route({ status: 201 }, async ({ user, req }) => {
      const data = req.file?.buffer;
      if (!data?.length) throw badRequest('Choose a picture.');
      const mime = pictureType(data);
      if (!mime) throw badRequest('Choose a picture that ends in .jpg, .png, .gif or .webp.');
      const name = crypto.randomUUID();
      await writeFile(path.join(config.uploadDir, name), data);
      try {
        const [row] = await db
          .insert(pictures)
          .values({
            key: randomBytes(16).toString('base64url'),
            mime,
            bytes: data.length,
            path: name,
            uploadedBy: user.id
          })
          .returning({ key: pictures.key });
        return row;
      } catch (error) {
        await removeStored(name);
        throw error;
      }
    })
  )
  .get(
    '/pictures/:key',
    route({ params: z.object({ key: pictureKey }) }, async ({ params, res }) => {
      const [picture] = await db.select().from(pictures).where(eq(pictures.key, params.key));
      if (!picture) throw notFound('This picture');
      // The picture behind a key never changes.
      res.set({
        'Content-Type': picture.mime,
        'Content-Disposition': 'inline',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, max-age=31536000, immutable'
      });
      await new Promise<void>((resolve, reject) => {
        res.sendFile(picture.path, { root: config.uploadDir, cacheControl: false }, error => {
          if (error && !res.headersSent) reject(notFound('This picture'));
          else resolve();
        });
      });
    })
  );
