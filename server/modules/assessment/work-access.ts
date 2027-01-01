import { eq } from 'drizzle-orm';
import { db } from '../../db';
import { quizzes, work, worksheets } from '../../db/schema';
import { notFound } from '../../lib/errors';
import { courseFor } from '../courses';
import type { CurrentUser } from '../identity';

/** The work with its course, if the person may see it. Drafts exist for teachers only. */
export async function workFor(user: CurrentUser, id: number, need: 'view' | 'teach') {
  const [row] = await db
    .select({ item: work, quiz: quizzes, worksheet: worksheets })
    .from(work)
    .leftJoin(quizzes, eq(quizzes.workId, work.id))
    .leftJoin(worksheets, eq(worksheets.workId, work.id))
    .where(eq(work.id, id));
  if (!row) throw notFound('This work');
  const course = await courseFor(user, row.item.courseId, need);
  if (!course.teaches && !row.item.publishedAt) throw notFound('This work');
  return { ...row, course };
}
