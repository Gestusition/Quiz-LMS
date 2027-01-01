import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { ChatEvent } from '../../../shared/chat';
import { db } from '../../db';
import { chatMessages, passages, sources } from '../../db/schema';
import { badRequest, notFound } from '../../lib/errors';
import { idParam, required, route, text } from '../../lib/route';
import { courseFor } from '../courses';
import { record } from '../platform';
import { deleteChat, getChat, listChats, say, sayBody } from './chat';
import { explain, explainBody } from './explain';
import { dropKey, keyBody, keyState, readInput, saveKey } from './keys';
import { tryOut } from './model';
import { canRead, readFileText } from './read';
import { addSource, getPassage, listSources, refreshSources } from './sources';

const staff = ['teacher', 'admin'] as const;
const owner = z.object({ owner: z.enum(['own', 'school']) });
const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  defParamCharset: 'utf8'
}).single('file');
const ownerOf = (params: { owner: string }, user: { id: number; role: string }) => {
  if (params.owner === 'own') return user.id;
  if (user.role !== 'admin') throw notFound('This address');
  return null;
};

export const assistantRoutes = Router()
  .get(
    '/assistant',
    route({ access: [...staff] }, ({ user }) => keyState(user))
  )
  .put(
    '/assistant/keys/:owner',
    route({ rate: [10, 1], access: [...staff], params: owner, body: keyBody }, async ({ params, body, user }) => {
      const who = ownerOf(params, user);
      const access = await readInput(who, body, user);
      await tryOut(access);
      await saveKey(who, access);
      if (who === null)
        await record(db, user.id, 'connected a language model', 'settings', null, undefined, {
          endpoint: access.endpoint,
          model: access.model
        });
      return keyState(user);
    })
  )
  .delete(
    '/assistant/keys/:owner',
    route({ access: [...staff], params: owner }, async ({ params, user }) => {
      await dropKey(ownerOf(params, user));
      return keyState(user);
    })
  )
  /** How much the whole school used in the last 30 days. */
  .get(
    '/assistant/use',
    route({ access: 'admin' }, async () => {
      const [row] = await db
        .select({
          tokens: sql<number>`coalesce(sum(${chatMessages.tokens}), 0)`.mapWith(Number),
          answers: sql<number>`count(*) filter (where not ${chatMessages.fromUser})`.mapWith(Number)
        })
        .from(chatMessages)
        .where(gt(chatMessages.createdAt, new Date(Date.now() - 30 * 86_400_000)));
      return row;
    })
  )

  .get(
    '/chats',
    route({ access: [...staff], query: z.object({ q: text(100).default('') }) }, ({ query, user }) =>
      listChats(user, query.q)
    )
  )
  .get(
    '/chats/:id',
    route({ access: [...staff], params: idParam }, ({ params, user }) => getChat(user, params.id))
  )
  .delete(
    '/chats/:id',
    route({ access: [...staff], params: idParam }, ({ params, user }) => deleteChat(user, params.id))
  )
  .post(
    '/chats/say',
    route({ access: [...staff], body: sayBody }, async ({ body, user, res }) => {
      const controller = new AbortController();
      res.on('close', () => controller.abort());
      let open = false;
      const send = (event: ChatEvent) => {
        if (res.destroyed) return;
        if (!open) {
          open = true;
          res.set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'X-Accel-Buffering': 'no' });
        }
        res.write(`${JSON.stringify(event)}\n`);
      };
      await say(user, body, send, controller.signal);
      res.end();
    })
  )

  .post(
    '/assistant/explanation',
    route({ rate: [15, 5], access: [...staff], body: explainBody }, ({ body, user, res }) => {
      const gone = new AbortController();
      res.on('close', () => {
        if (!res.writableFinished) gone.abort();
      });
      return explain(user, body, gone.signal);
    })
  )

  .get(
    '/courses/:id/sources',
    route({ access: [...staff], params: idParam }, async ({ params, user }) => {
      await courseFor(user, params.id, 'teach');
      await refreshSources(params.id);
      return listSources(params.id);
    })
  )
  .post(
    '/courses/:id/sources',
    route(
      {
        rate: [30, 3],
        access: [...staff],
        params: idParam,
        body: z.object({ title: required(160), text: required(200_000) }),
        status: 201
      },
      async ({ params, body, user }) => {
        await courseFor(user, params.id, 'teach');
        await addSource(params.id, body.title, 'text', [{ place: '', text: body.text }], user.id);
        return listSources(params.id);
      }
    )
  )
  .post(
    '/courses/:id/sources/file',
    route(
      { rate: [30, 3], access: [...staff], params: idParam },
      async ({ params, user }) => {
        await courseFor(user, params.id, 'teach');
      },
      'next'
    ),
    receive,
    route({ access: [...staff], params: idParam, status: 201 }, async ({ params, user, req }) => {
      const { file } = req;
      if (!file || !canRead(file.originalname)) throw badRequest('Choose a PDF, a Word or PowerPoint file, or a text.');
      const pieces = await readFileText(file.originalname, new Uint8Array(file.buffer)).catch((error: Error) => {
        throw badRequest(error.message);
      });
      await addSource(params.id, file.originalname.replace(/\.[^.]+$/, '').slice(0, 160), 'file', pieces, user.id);
      return listSources(params.id);
    })
  )
  .delete(
    '/sources/:id',
    route({ access: [...staff], params: idParam }, async ({ params, user }) => {
      const [source] = await db
        .select()
        .from(sources)
        .where(and(eq(sources.id, params.id), isNull(sources.weekId)));
      if (!source) throw notFound('This document');
      await courseFor(user, source.courseId, 'teach');
      await db.delete(sources).where(eq(sources.id, source.id));
    })
  )
  /** A passage with what stands before and after it. */
  .get(
    '/passages/:id',
    route({ access: [...staff], params: idParam }, async ({ params, user }) => {
      const passage = await getPassage(params.id);
      if (!passage) throw notFound('This passage');
      await courseFor(user, passage.courseId, 'teach');
      const around = await db
        .select({ position: passages.position, content: passages.content })
        .from(passages)
        .where(and(eq(passages.sourceId, passage.sourceId), sql`abs(${passages.position} - ${passage.position}) = 1`));
      return {
        ...passage,
        before: around.find(row => row.position < passage.position)?.content ?? '',
        after: around.find(row => row.position > passage.position)?.content ?? ''
      };
    })
  );
