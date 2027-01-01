import { and, eq, sql } from 'drizzle-orm';
import { Router } from 'express';
import { config } from '../../config';
import { db } from '../../db';
import {
  attemptItems,
  attempts,
  files,
  materials,
  questions,
  submissionFiles,
  submissions,
  weeks,
  work
} from '../../db/schema';
import { badRequest, notFound } from '../../lib/errors';
import { idParam, route } from '../../lib/route';
import { courseFor } from './access';
import { questionReach } from './shares';
import { keepFile, typeOf, upload } from '../platform';
import type { CurrentUser } from '../identity';

/** These open in the browser. Everything else is downloaded, so that no upload can run as a page of this site. */
const INLINE = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp']);

/** A file can be read by everybody who may see the place where it is used. */
async function mayRead(user: CurrentUser, file: typeof files.$inferSelect) {
  const quietly = (courseId: number) => courseFor(user, courseId, 'view').catch(() => null);

  const [sheet] = await db
    .select({ userId: submissions.userId, submittedAt: submissions.submittedAt, courseId: work.courseId })
    .from(submissionFiles)
    .innerJoin(submissions, eq(submissions.id, submissionFiles.submissionId))
    .innerJoin(work, eq(work.id, submissions.workId))
    .where(eq(submissionFiles.fileId, file.id));
  if (sheet)
    return (
      sheet.userId === user.id || (sheet.submittedAt !== null && Boolean((await quietly(sheet.courseId))?.teaches))
    );

  const used = await db
    .select({ courseId: weeks.courseId, opensAt: weeks.opensAt, from: materials.opensAt, until: materials.closesAt })
    .from(materials)
    .innerJoin(weeks, eq(weeks.id, materials.weekId))
    .where(eq(materials.fileId, file.id));
  const now = new Date();
  for (const { courseId, opensAt, from, until } of used) {
    const course = await quietly(courseId);
    if (
      course?.teaches ||
      (course && opensAt !== null && opensAt <= now && (!from || from <= now) && (!until || until > now))
    )
      return true;
  }

  // A picture in a question: for teachers of the course, and for students who got the question in an attempt.
  const asked = await db
    .select({ id: questions.id, courseId: questions.courseId, topic: questions.topic })
    .from(questions)
    .where(sql`${questions.figure}->>'fileId' = ${String(file.id)}`);
  for (const question of asked) if (await questionReach(user, question)) return true;
  const [item] = await db
    .select({ id: attempts.id })
    .from(attemptItems)
    .innerJoin(attempts, eq(attempts.id, attemptItems.attemptId))
    .where(and(eq(attempts.userId, user.id), sql`${attemptItems.figure}->>'fileId' = ${String(file.id)}`))
    .limit(1);
  return Boolean(item) || (file.uploadedBy === user.id && !used.length && !asked.length);
}

export const fileRoutes = Router()
  /** A picture for a question. */
  .post(
    '/courses/:id/pictures',
    ...upload(
      1,
      (user, id) => courseFor(user, id, 'teach'),
      route({ params: idParam, status: 201 }, async ({ user, req }) => {
        const [received] = (req.files as Express.Multer.File[]) ?? [];
        if (!received || !typeOf(received.originalname)!.startsWith('image/')) throw badRequest('Choose a picture.');
        const file = await keepFile(db, received, user.id);
        return { id: file.id };
      })
    )
  )
  .get(
    '/files/:id',
    route({ params: idParam }, async ({ params, user, req, res }) => {
      const [file] = await db.select().from(files).where(eq(files.id, params.id));
      if (!file || !(await mayRead(user, file))) throw notFound('This file');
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
    })
  );
