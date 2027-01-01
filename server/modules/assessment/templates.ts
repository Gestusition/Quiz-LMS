import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { BUILT_IN, type QuizTemplate } from '../../../shared/quiz';
import { db } from '../../db';
import { quizTemplates } from '../../db/schema';
import { notFound } from '../../lib/errors';
import { idParam, required, route, text } from '../../lib/route';
import { courseFor } from '../courses';
import type { CurrentUser } from '../identity';

export const quizSettings = {
  minutes: z.number().int().min(1).max(1440).nullable(),
  tries: z.number().int().min(1).max(50).nullable(),
  mixQuestions: z.boolean(),
  mixOptions: z.boolean(),
  penalty: z.number().min(0).max(1).multipleOf(0.01),
  results: z.enum(['at_once', 'after_close', 'by_hand']),
  showKey: z.boolean(),
  allowed: text(300)
};
const body = z.object({ name: required(80), description: text(200).default(''), settings: z.object(quizSettings) });

/** The ones that come with Quiz LMS, those of the course, and the own ones. */
async function listTemplates(user: CurrentUser, courseId: number): Promise<QuizTemplate[]> {
  await courseFor(user, courseId, 'teach');
  const rows = await db
    .select()
    .from(quizTemplates)
    .where(
      or(
        eq(quizTemplates.courseId, courseId),
        and(isNull(quizTemplates.courseId), eq(quizTemplates.createdBy, user.id))
      )
    )
    .orderBy(asc(sql`lower(${quizTemplates.name})`));
  return [
    ...rows.map(({ createdAt: _at, createdBy: _by, ...row }) => ({ ...row, mine: true })),
    ...BUILT_IN.map(row => ({ ...row, courseId: null, mine: false }))
  ];
}

/** The settings that a new quiz in this course starts with. */
export async function settingsFrom(user: CurrentUser, courseId: number, templateId: number) {
  const found = (await listTemplates(user, courseId)).find(template => template.id === templateId);
  if (!found) throw notFound('This template');
  return found.settings;
}

/** An own template, or one of a course that the person teaches. */
async function own(user: CurrentUser, id: number) {
  const [row] = await db.select().from(quizTemplates).where(eq(quizTemplates.id, id));
  if (!row || (row.courseId === null && row.createdBy !== user.id)) throw notFound('This template');
  if (row.courseId !== null) await courseFor(user, row.courseId, 'teach');
}

const access = ['teacher', 'admin'] as const;
export const templateRoutes = Router()
  .get(
    '/courses/:id/quiz-templates',
    route({ access: [...access], params: idParam }, ({ params, user }) => listTemplates(user, params.id))
  )
  .post(
    '/courses/:id/quiz-templates',
    route(
      {
        access: [...access],
        params: idParam,
        body: body.extend({
          /** For every teacher of the course, or for the own use in all courses. */ forCourse: z
            .boolean()
            .default(false)
        }),
        status: 201
      },
      async ({ params, body: { forCourse, ...values }, user }) => {
        await courseFor(user, params.id, 'teach');
        const [row] = await db
          .insert(quizTemplates)
          .values({ ...values, courseId: forCourse ? params.id : null, createdBy: user.id })
          .returning({ id: quizTemplates.id });
        return { id: row!.id };
      }
    )
  )
  .put(
    '/quiz-templates/:id',
    route({ access: [...access], params: idParam, body }, async ({ params, body: values, user }) => {
      await own(user, params.id);
      await db.update(quizTemplates).set(values).where(eq(quizTemplates.id, params.id));
    })
  )
  .delete(
    '/quiz-templates/:id',
    route({ access: [...access], params: idParam }, async ({ params, user }) => {
      await own(user, params.id);
      await db.delete(quizTemplates).where(eq(quizTemplates.id, params.id));
    })
  );
