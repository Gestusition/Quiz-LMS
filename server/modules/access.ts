import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db';
import { blocks, courseMembers, courses } from '../db/schema';
import { AppError, forbidden, notFound } from '../lib/errors';
import { activeBlock, type CurrentUser } from './session';

/** The course, if the person may see it or teach it. To everybody else it does not exist. */
export async function courseFor(user: CurrentUser, courseId: number, need: 'view' | 'teach') {
  const [row] = await db.select({ course: courses, role: courseMembers.role, starred: courseMembers.starred }).from(courses)
    .leftJoin(courseMembers, and(eq(courseMembers.courseId, courses.id), eq(courseMembers.userId, user.id), isNull(courseMembers.leftAt)))
    .where(eq(courses.id, courseId));
  const teaches = Boolean(row) && (user.role === 'admin' || row!.role === 'teacher');
  const attends = row?.role === 'student' && row.course.published;
  if (!row || (!teaches && !attends)) throw notFound('This course');
  if (need === 'teach' && !teaches) throw forbidden();
  if (attends) {
    const [block] = await db.select({ reason: blocks.reason }).from(blocks).where(activeBlock(user.id, 'course', courseId)).limit(1);
    if (block) throw new AppError(403, 'blocked', `You are blocked in this course: ${block.reason}`);
  }
  return { ...row.course, teaches, starred: row.starred ?? false };
}
