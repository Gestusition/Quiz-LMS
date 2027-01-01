import { Zip, ZipPassThrough } from 'fflate';
import { and, asc, count, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../../config';
import { db } from '../../db';
import {
  activity,
  attemptItems,
  attempts,
  blocks,
  chatMessages,
  chats,
  classes,
  courseMembers,
  courses,
  departments,
  files,
  gradeChanges,
  imports,
  knownDevices,
  modelKeys,
  pictures,
  posts,
  presence,
  quizzes,
  sessions,
  sessionsHeld,
  signInCodes,
  submissionFiles,
  submissions,
  threads,
  users,
  work
} from '../../db/schema';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { idParam, route } from '../../lib/route';
import { resultsVisible } from '../assessment';
import { record, removeStored } from '../platform';

/**
 * Everything that Quiz LMS knows about one person. A person who asks for it themselves gets points only where the
 * results are out, and does not read why a teacher checks their quizzes.
 */
async function collect(userId: number, own: boolean) {
  const [[person], member, tries, sheets, set, there, written, talks, devices, blocked, did] = await Promise.all([
    db
      .select({
        name: users.name,
        title: users.title,
        number: users.number,
        email: users.email,
        role: users.role,
        department: departments.name,
        year: classes.year,
        section: classes.section,
        extraMinutes: users.extraMinutes,
        createdAt: users.createdAt,
        lastSeenAt: users.lastSeenAt
      })
      .from(users)
      .leftJoin(classes, eq(classes.id, users.classId))
      .leftJoin(departments, eq(departments.id, sql`coalesce(${classes.departmentId}, ${users.departmentId})`))
      .where(eq(users.id, userId)),
    db
      .select({ course: courses.title, code: courses.code, role: courseMembers.role, leftAt: courseMembers.leftAt })
      .from(courseMembers)
      .innerJoin(courses, eq(courses.id, courseMembers.courseId))
      .where(eq(courseMembers.userId, userId)),
    db
      .select({
        attempt: attempts,
        title: work.title,
        course: courses.title,
        results: quizzes.results,
        releasedAt: quizzes.releasedAt,
        closesAt: work.closesAt
      })
      .from(attempts)
      .innerJoin(work, eq(work.id, attempts.workId))
      .innerJoin(quizzes, eq(quizzes.workId, attempts.workId))
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(eq(attempts.userId, userId))
      .orderBy(asc(attempts.startedAt)),
    db
      .select({ sheet: submissions, title: work.title, course: courses.title })
      .from(submissions)
      .innerJoin(work, eq(work.id, submissions.workId))
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(eq(submissions.userId, userId)),
    db
      .select({
        course: courses.title,
        work: work.title,
        workId: gradeChanges.workId,
        points: gradeChanges.points,
        note: gradeChanges.note,
        at: gradeChanges.createdAt
      })
      .from(gradeChanges)
      .innerJoin(courses, eq(courses.id, gradeChanges.courseId))
      .leftJoin(work, eq(work.id, gradeChanges.workId))
      .where(eq(gradeChanges.userId, userId)),
    db
      .select({ course: courses.title, on: sessionsHeld.heldOn, status: presence.status, note: presence.note })
      .from(presence)
      .innerJoin(sessionsHeld, eq(sessionsHeld.id, presence.sessionId))
      .innerJoin(courses, eq(courses.id, sessionsHeld.courseId))
      .where(eq(presence.userId, userId)),
    db
      .select({ thread: threads.title, text: posts.body, at: posts.createdAt })
      .from(posts)
      .innerJoin(threads, eq(threads.id, posts.threadId))
      .where(and(eq(posts.authorId, userId), isNull(posts.deletedAt)))
      .orderBy(asc(posts.id)),
    db
      .select({
        chat: chats.title,
        fromYou: chatMessages.fromUser,
        parts: chatMessages.parts,
        at: chatMessages.createdAt
      })
      .from(chatMessages)
      .innerJoin(chats, eq(chats.id, chatMessages.chatId))
      .where(eq(chats.userId, userId))
      .orderBy(asc(chatMessages.id)),
    db
      .select({ device: sessions.device, createdAt: sessions.createdAt, lastSeenAt: sessions.lastSeenAt })
      .from(sessions)
      .where(eq(sessions.userId, userId)),
    db
      .select({
        kind: blocks.kind,
        reason: blocks.reason,
        createdAt: blocks.createdAt,
        endsAt: blocks.endsAt,
        liftedAt: blocks.liftedAt
      })
      .from(blocks)
      .where(and(eq(blocks.userId, userId), own ? ne(blocks.kind, 'review') : undefined)),
    db
      .select({ action: activity.action, at: activity.createdAt })
      .from(activity)
      .where(eq(activity.actorId, userId))
      .orderBy(asc(activity.id))
  ]);
  if (!person) throw notFound('This person');
  const out = (row: (typeof tries)[number]) =>
    !own ||
    (row.attempt.submittedAt !== null &&
      row.attempt.heldFor === null &&
      resultsVisible({ results: row.results, releasedAt: row.releasedAt }, row.closesAt));
  const visibleWork = new Set(tries.filter(out).map(row => row.attempt.workId));
  const items = tries.length
    ? await db
        .select({
          attemptId: attemptItems.attemptId,
          position: attemptItems.position,
          question: attemptItems.prompt,
          answer: attemptItems.answer,
          of: attemptItems.points,
          points: attemptItems.given,
          comment: attemptItems.comment
        })
        .from(attemptItems)
        .where(
          inArray(
            attemptItems.attemptId,
            tries.map(row => row.attempt.id)
          )
        )
        .orderBy(asc(attemptItems.attemptId), asc(attemptItems.position))
    : [];
  const handed = await db
    .select({ submissionId: submissionFiles.submissionId, name: files.name, path: files.path })
    .from(submissionFiles)
    .innerJoin(files, eq(files.id, submissionFiles.fileId))
    .innerJoin(submissions, eq(submissions.id, submissionFiles.submissionId))
    .where(eq(submissions.userId, userId));
  const shots = await db
    .select({ key: pictures.key, path: pictures.path, mime: pictures.mime })
    .from(pictures)
    .where(eq(pictures.uploadedBy, userId));
  return {
    data: {
      madeAt: new Date(),
      person,
      courses: member,
      quizzes: tries.map(row => ({
        course: row.course,
        title: row.title,
        try: row.attempt.number,
        startedAt: row.attempt.startedAt,
        submittedAt: row.attempt.submittedAt,
        points: out(row) ? row.attempt.score : null,
        of: row.attempt.maxScore,
        resultsAreOut: out(row),
        answers: items
          .filter(item => item.attemptId === row.attempt.id)
          .map(({ attemptId: _a, points, comment, ...item }) => (out(row) ? { ...item, points, comment } : item))
      })),
      worksheets: sheets.map(({ sheet, ...row }) => ({
        ...row,
        text: sheet.text,
        submittedAt: sheet.submittedAt,
        points: sheet.given,
        comment: sheet.comment,
        files: handed.filter(file => file.submissionId === sheet.id).map(file => file.name)
      })),
      // A grade for a quiz that is not out yet would tell its result.
      gradesSetByHand: set
        .filter(
          row =>
            !own ||
            row.workId === null ||
            visibleWork.has(row.workId) ||
            sheets.some(({ sheet }) => sheet.workId === row.workId)
        )
        .map(({ workId: _w, ...row }) => row),
      attendance: there,
      messages: written,
      assistant: talks,
      devices,
      blocks: blocked,
      changes: did
    },
    files: [
      ...handed.map((file, index) => ({
        name: `worksheets/${index + 1} ${file.name.replace(/[\\/]/g, '_')}`,
        path: file.path
      })),
      ...shots.map(shot => ({ name: `pictures/${shot.key}.${shot.mime.split('/')[1]}`, path: shot.path }))
    ]
  };
}

/** Sends the files one after the other, so that a person with many of them does not fill the memory. */
async function sendZip(res: Response, name: string, { data, files: list }: Awaited<ReturnType<typeof collect>>) {
  res.set({
    'Content-Type': 'application/zip',
    'Content-Disposition': `attachment; filename="${name.replace(/[^\w.-]/g, '_')}.zip"`
  });
  const zip = new Zip((error, chunk, last) => {
    if (error) res.destroy(error);
    else {
      res.write(chunk);
      if (last) res.end();
    }
  });
  const add = async (file: string, parts: AsyncIterable<Uint8Array> | Uint8Array[]) => {
    const entry = new ZipPassThrough(file);
    zip.add(entry);
    for await (const part of parts) {
      entry.push(new Uint8Array(part));
      if (res.writableNeedDrain && !res.destroyed)
        await new Promise<void>(done => {
          const go = () => {
            res.off('drain', go);
            res.off('close', go);
            done();
          };
          res.on('drain', go);
          res.on('close', go);
        });
      if (res.destroyed) return;
    }
    entry.push(new Uint8Array(0), true);
  };
  await add('data.json', [new TextEncoder().encode(JSON.stringify(data, null, 2))]);
  for (const file of list)
    if (!res.destroyed && (await Bun.file(path.join(config.uploadDir, file.path)).exists()))
      await add(file.name, createReadStream(path.join(config.uploadDir, file.path)));
  if (!res.destroyed) zip.end();
}

const eraseBody = z.object({
  /** The number of the person, typed in, so that nobody does this by accident. */ number: z.string().max(60),
  /** What stays: points without a name, or nothing at all. */ keep: z.enum(['points', 'nothing'])
});

/**
 * Takes a person out of Quiz LMS. With `points`, the results stay for the statistics of the courses, under the name
 * "Deleted person", without answers, texts and files. With `nothing`, all of it goes. What teachers made for a course
 * belongs to the course and stays, without their name.
 */
async function erase(id: number, body: z.infer<typeof eraseBody>, actorId: number) {
  const paths = await db.transaction(async tx => {
    const [person] = await tx.select().from(users).where(eq(users.id, id)).for('update');
    if (!person) throw notFound('This person');
    if (person.id === actorId) throw badRequest('You cannot erase yourself. Another admin can.');
    if (body.number.trim().toLowerCase() !== person.number.toLowerCase())
      throw badRequest('This is not the number of the person.', { number: 'This is not the number of the person.' });
    if (
      person.role === 'admin' &&
      (
        await tx
          .select({ count: count() })
          .from(users)
          .where(and(eq(users.role, 'admin'), users.active))
      )[0]!.count < 2
    )
      throw badRequest('There has to be another admin.');
    const tries = await tx
      .select({ id: attempts.id, submittedAt: attempts.submittedAt })
      .from(attempts)
      .where(eq(attempts.userId, id));
    if (tries.some(row => !row.submittedAt)) throw conflict('This person is writing a quiz right now.');
    const student = person.role === 'student';

    const handed = (await tx.select({ id: submissions.id }).from(submissions).where(eq(submissions.userId, id))).map(
      row => row.id
    );
    const sheets = tx.select({ id: submissions.id }).from(submissions).where(eq(submissions.userId, id));
    const links = await tx.delete(submissionFiles).where(inArray(submissionFiles.submissionId, sheets)).returning();
    const gone = links.length
      ? await tx
          .delete(files)
          .where(
            inArray(
              files.id,
              links.map(link => link.fileId)
            )
          )
          .returning({ path: files.path })
      : [];
    // Pictures that a teacher put into a question or a week belong to the course.
    const shots = await tx
      .delete(pictures)
      .where(student ? eq(pictures.uploadedBy, id) : eq(pictures.key, person.picture ?? ''))
      .returning({ path: pictures.path });

    for (const table of [sessions, signInCodes, knownDevices, blocks, chats, modelKeys] as const)
      await tx.delete(table).where(eq(table.userId, id));
    await tx.delete(threads).where(eq(threads.personId, id));
    if (student) {
      await tx.update(threads).set({ title: 'Deleted question', createdBy: null }).where(eq(threads.createdBy, id));
      await tx.update(posts).set({ body: '', authorId: null, deletedAt: new Date() }).where(eq(posts.authorId, id));
    } else {
      await tx.update(threads).set({ createdBy: null }).where(eq(threads.createdBy, id));
      await tx.update(posts).set({ authorId: null }).where(eq(posts.authorId, id));
    }

    // The log names people in its sentences, and holds comments on their work in the values before and after.
    const about = ([target, ids]: [string, number[]]) =>
      ids.length ? and(eq(activity.target, target), inArray(activity.targetId, ids)) : undefined;
    await tx
      .update(activity)
      .set({ before: null, after: null })
      .where(
        or(
          about(['person', [id]]),
          about(['sign-in', [id]]),
          about(['attempt', tries.map(row => row.id)]),
          about(['submission', handed])
        )
      );
    for (const word of [person.name, person.email, person.number].filter((value): value is string =>
      Boolean(value && value.length > 2)
    )) {
      const find = (text: string) => `(^|[^[:alnum:]])${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^[:alnum:]])`;
      // Inside the values a quotation mark or a backslash is written in another way.
      const [plain, json] = [find(word), find(JSON.stringify(word).slice(1, -1))];
      const clean = (column: typeof activity.before | typeof activity.after) =>
        sql`regexp_replace(${column}::text, ${json}, '\\1a deleted person', 'g')::jsonb`;
      // A sentence about the person may come with a note that somebody wrote about them.
      await tx
        .update(activity)
        .set({ before: null, after: null })
        .where(sql`${activity.action} ~ ${plain}`);
      await tx
        .update(activity)
        .set({
          action: sql`regexp_replace(${activity.action}, ${plain}, '\\1a deleted person', 'g')`,
          before: clean(activity.before),
          after: clean(activity.after)
        })
        .where(
          or(
            sql`${activity.action} ~ ${plain}`,
            sql`${activity.before}::text ~ ${json}`,
            sql`${activity.after}::text ~ ${json}`
          )
        );
    }

    // Rows that were not read in hold whatever stood in the table.
    const words = [person.name, person.email, person.number].flatMap(value => (value ? [value.toLowerCase()] : []));
    for (const old of await tx
      .select({ id: imports.id, left: imports.left })
      .from(imports)
      .where(eq(imports.done, false))) {
      const left = old.left.filter(
        row => !Object.values(row.cells).some(cell => words.includes(cell.trim().toLowerCase()))
      );
      if (left.length < old.left.length)
        await tx.update(imports).set({ left, done: !left.length }).where(eq(imports.id, old.id));
    }

    if (body.keep === 'points') {
      // Points that are given stay as they are, also when somebody grades a question again.
      if (tries.length)
        await tx
          .update(attemptItems)
          .set({ answer: null, comment: '', given: sql`coalesce(${attemptItems.given}, 0)`, gradedAt: new Date() })
          .where(
            inArray(
              attemptItems.attemptId,
              tries.map(row => row.id)
            )
          );
      await tx
        .update(attempts)
        .set({
          heldFor: null,
          score: sql`coalesce(${attempts.score}, (select greatest(0, sum(given)) from ${attemptItems} where attempt_id = ${attempts}.id))`
        })
        .where(eq(attempts.userId, id));
      await tx.update(submissions).set({ text: '', comment: '' }).where(eq(submissions.userId, id));
      await tx.update(presence).set({ note: '' }).where(eq(presence.userId, id));
      await tx.update(gradeChanges).set({ note: '' }).where(eq(gradeChanges.userId, id));
      await tx
        .update(users)
        .set({
          name: `Deleted person ${id}`,
          number: `deleted-${id}`,
          title: '',
          email: null,
          picture: null,
          passwordHash: null,
          active: false,
          extraMinutes: 0,
          classId: null,
          departmentId: null,
          lastSeenAt: null
        })
        .where(eq(users.id, id));
    } else {
      await tx.delete(attempts).where(eq(attempts.userId, id));
      await tx.delete(submissions).where(eq(submissions.userId, id));
      await tx.delete(gradeChanges).where(eq(gradeChanges.userId, id));
      await tx.delete(users).where(eq(users.id, id));
    }
    await record(tx, actorId, 'erased a person', 'person', body.keep === 'points' ? id : null, undefined, {
      kept: body.keep
    });
    return [...gone, ...shots].map(row => row.path);
  });
  await Promise.all(paths.map(removeStored));
  return { days: config.backupDir ? config.backupDays : 0 };
}

export const personalRoutes = Router()
  .get(
    '/me/export',
    route({ rate: [3, 0.1] }, async ({ user, res }) =>
      sendZip(res, `quiz-lms ${user.number}`, await collect(user.id, true))
    )
  )
  .get(
    '/people/:id/export',
    route({ access: 'admin', params: idParam, rate: [20, 2] }, async ({ params, user, res }) => {
      const all = await collect(params.id, false);
      await record(db, user.id, 'downloaded the data of a person', 'person', params.id);
      await sendZip(res, `quiz-lms ${all.data.person.number}`, all);
    })
  )
  .post(
    '/people/:id/erase',
    route({ access: 'admin', params: idParam, body: eraseBody, rate: [20, 2] }, ({ params, body, user }) =>
      erase(params.id, body, user.id)
    )
  );
