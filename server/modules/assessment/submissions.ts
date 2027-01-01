import { and, eq, isNull } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db, type Tx } from '../../db';
import { files, submissionFiles, submissions } from '../../db/schema';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { idParam, route, text } from '../../lib/route';
import { keepFile, removeStored, upload, record } from '../platform';
import { refuseBlocked, type CurrentUser } from '../identity';
import { getSubmission } from './work';
import { workFor } from './work-access';

const MAX_FILES = 20;

/** True when the teacher gave it back with a comment, so that the student can change it, also after the end. */
export const wasReturned = (row: { submittedAt: Date | null; comment: string } | null | undefined) =>
  Boolean(row && !row.submittedAt && row.comment);

/** The worksheet, if this student may still change what they hand in. */
async function openWorksheet(user: CurrentUser, workId: number) {
  const { item, worksheet, course } = await workFor(user, workId, 'view');
  if (!worksheet || course.teaches) throw notFound('This worksheet');
  const now = new Date();
  if (item.opensAt && item.opensAt > now) throw conflict('This worksheet is not open yet.');
  const [own] = await db
    .select()
    .from(submissions)
    .where(and(eq(submissions.workId, workId), eq(submissions.userId, user.id)));
  if (item.closesAt && item.closesAt <= now && worksheet.latePenalty === null && !wasReturned(own))
    throw conflict('This worksheet is closed.');
  await refuseBlocked(db, user.id, 'worksheets', item.courseId, item.id);
  return { item, worksheet };
}

/** Locks the hand-in, or starts one. */
async function draft(tx: Tx, workId: number, userId: number) {
  await tx.insert(submissions).values({ workId, userId }).onConflictDoNothing();
  const [row] = await tx
    .select()
    .from(submissions)
    .where(and(eq(submissions.workId, workId), eq(submissions.userId, userId)))
    .for('update');
  if (row!.gradedAt) throw conflict('Your teacher has graded this already.');
  return row!;
}

const lateBy = (closesAt: Date | null, now: Date) =>
  closesAt && now > closesAt ? Math.ceil((now.getTime() - closesAt.getTime()) / 86_400_000) : 0;

export const submissionRoutes = Router()
  .put(
    '/work/:id/submission',
    route(
      { access: 'student', params: idParam, body: z.object({ text: text(50_000) }) },
      async ({ params, body, user }) => {
        await openWorksheet(user, params.id);
        await db.transaction(async tx => {
          const row = await draft(tx, params.id, user.id);
          await tx.update(submissions).set(body).where(eq(submissions.id, row.id));
        });
        return getSubmission(user.id, params.id);
      }
    )
  )
  .post(
    '/work/:id/submission/files',
    ...upload(
      10,
      openWorksheet,
      route({ access: 'student', params: idParam, status: 201 }, async ({ params, user, req }) => {
        const received = (req.files as Express.Multer.File[]) ?? [];
        if (!received.length) throw badRequest('Choose a file.');
        await db.transaction(async tx => {
          const row = await draft(tx, params.id, user.id);
          const old = await tx
            .select({ id: submissionFiles.fileId })
            .from(submissionFiles)
            .where(eq(submissionFiles.submissionId, row.id));
          if (old.length + received.length > MAX_FILES) throw badRequest(`Hand in at most ${MAX_FILES} files.`);
          for (const item of received) {
            const file = await keepFile(tx, item, user.id);
            await tx.insert(submissionFiles).values({ submissionId: row.id, fileId: file.id });
          }
        });
        return getSubmission(user.id, params.id);
      })
    )
  )
  .delete(
    '/work/:id/submission/files/:fileId',
    route(
      { access: 'student', params: idParam.extend({ fileId: z.coerce.number().int() }) },
      async ({ params, user }) => {
        await openWorksheet(user, params.id);
        const path = await db.transaction(async tx => {
          const row = await draft(tx, params.id, user.id);
          const [link] = await tx
            .delete(submissionFiles)
            .where(and(eq(submissionFiles.submissionId, row.id), eq(submissionFiles.fileId, params.fileId)))
            .returning();
          if (!link) throw notFound('This file');
          const [file] = await tx.delete(files).where(eq(files.id, params.fileId)).returning();
          return file!.path;
        });
        await removeStored(path);
        return getSubmission(user.id, params.id);
      }
    )
  )
  .post(
    '/work/:id/submission/hand-in',
    route({ access: 'student', params: idParam }, async ({ params, user }) => {
      const { item } = await openWorksheet(user, params.id);
      await db.transaction(async tx => {
        const row = await draft(tx, params.id, user.id);
        const [file] = await tx
          .select({ id: submissionFiles.fileId })
          .from(submissionFiles)
          .where(eq(submissionFiles.submissionId, row.id))
          .limit(1);
        if (!file && !row.text) throw badRequest('Add a file or write something first.');
        const now = new Date();
        await tx
          .update(submissions)
          .set({ submittedAt: now, daysLate: wasReturned(row) ? row.daysLate : lateBy(item.closesAt, now) })
          .where(eq(submissions.id, row.id));
        await record(tx, user.id, `handed in ${item.title}`, 'student', params.id);
      });
      return getSubmission(user.id, params.id);
    })
  )
  .delete(
    '/work/:id/submission/hand-in',
    route({ access: 'student', params: idParam }, async ({ params, user }) => {
      const { item } = await openWorksheet(user, params.id);
      // After the end, taking it back would only make it later.
      if (item.closesAt && item.closesAt <= new Date())
        throw conflict('The time is over, so you cannot take this back.');
      const [row] = await db
        .update(submissions)
        .set({ submittedAt: null })
        .where(and(eq(submissions.workId, params.id), eq(submissions.userId, user.id), isNull(submissions.gradedAt)))
        .returning();
      if (!row) throw conflict('There is nothing to take back.');
      return getSubmission(user.id, params.id);
    })
  );
