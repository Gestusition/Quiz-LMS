import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../../db';
import { blocks, courseMembers, courses } from '../../db/schema';
import { AppError, forbidden, notFound } from '../../lib/errors';
import { activeBlock, type CurrentUser } from '../identity';

/** True for the teachers of the course and for admins. */
export async function teaches(user: { id: number; role: string }, courseId: number) {
  if (user.role === 'admin') return true;
  const [row] = await db
    .select({ id: courseMembers.userId })
    .from(courseMembers)
    .where(
      and(
        eq(courseMembers.courseId, courseId),
        eq(courseMembers.userId, user.id),
        eq(courseMembers.role, 'teacher'),
        isNull(courseMembers.leftAt)
      )
    );
  return Boolean(row);
}

/** The course, if the person may see it or teach it. To everybody else it does not exist. */
export async function courseFor(user: CurrentUser, courseId: number, need: 'view' | 'teach') {
  const [row] = await db
    .select({ course: courses, role: courseMembers.role, starred: courseMembers.starred })
    .from(courses)
    .leftJoin(
      courseMembers,
      and(eq(courseMembers.courseId, courses.id), eq(courseMembers.userId, user.id), isNull(courseMembers.leftAt))
    )
    .where(eq(courses.id, courseId));
  const mayTeach = Boolean(row) && (user.role === 'admin' || row!.role === 'teacher');
  const attends = row?.role === 'student' && row.course.published;
  if (!row || (!mayTeach && !attends)) throw notFound('This course');
  if (need === 'teach' && !mayTeach) throw forbidden();
  if (attends) {
    const [block] = await db
      .select({ reason: blocks.reason })
      .from(blocks)
      .where(activeBlock(user.id, 'course', courseId))
      .limit(1);
    if (block) throw new AppError(403, 'blocked', `You are blocked in this course: ${block.reason}`);
  }
  return { ...row.course, teaches: mayTeach, starred: row.starred ?? false };
}
