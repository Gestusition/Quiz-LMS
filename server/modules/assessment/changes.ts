import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db, type Conn } from '../../db';
import { gradeChanges } from '../../db/schema';

/** Grades that a teacher set by hand, for one piece of work or for a whole course. They stand above what was added up. */
export const changesIn = (courseIds: number[], userId?: number) =>
  courseIds.length
    ? db
        .select({
          courseId: gradeChanges.courseId,
          workId: gradeChanges.workId,
          userId: gradeChanges.userId,
          points: gradeChanges.points,
          note: gradeChanges.note,
          changedAt: gradeChanges.createdAt
        })
        .from(gradeChanges)
        .where(
          and(
            inArray(gradeChanges.courseId, courseIds),
            userId === undefined ? undefined : eq(gradeChanges.userId, userId)
          )
        )
    : Promise.resolve([]);

export async function setGrade(
  conn: Conn,
  key: { courseId: number; workId: number | null; userId: number },
  value: { points: number; note: string; changedBy: number } | null
) {
  await conn
    .delete(gradeChanges)
    .where(
      and(
        eq(gradeChanges.courseId, key.courseId),
        eq(gradeChanges.userId, key.userId),
        key.workId === null ? isNull(gradeChanges.workId) : eq(gradeChanges.workId, key.workId)
      )
    );
  if (value) await conn.insert(gradeChanges).values({ ...key, ...value });
}
