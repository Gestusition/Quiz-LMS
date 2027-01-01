import { and, asc, desc, eq, exists, ilike, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import { courseMembers, courses, questions, terms, users, weeks, work } from '../../db/schema';
import { required, route } from '../../lib/route';
import { findThreads } from '../messages';
import { like } from '../../lib/like';
import type { CurrentUser } from '../identity';

const EACH = 6;
/** Every word has to appear somewhere in one of the columns. */
const words = (q: string, ...columns: Parameters<typeof ilike>[0][]) =>
  and(
    ...q
      .split(/\s+/)
      .slice(0, 6)
      .map(word => or(...columns.map(column => ilike(column, like(word)))))
  );

/** Looks through everything that this person may open, for the window that comes with Ctrl and K. */
async function searchAll(user: CurrentUser, q: string) {
  const admin = user.role === 'admin';
  const member = (role?: 'teacher') =>
    admin
      ? undefined
      : exists(
          db
            .select({ one: sql`1` })
            .from(courseMembers)
            .where(
              and(
                eq(courseMembers.courseId, courses.id),
                eq(courseMembers.userId, user.id),
                isNull(courseMembers.leftAt),
                role ? eq(courseMembers.role, role) : undefined
              )
            )
        );
  const seen = user.role === 'student' ? eq(courses.published, true) : undefined;
  const course = { id: courses.id, title: courses.title, icon: courses.icon, color: courses.color };
  const [courseRows, weekRows, workRows, questionRows, people, messages] = await Promise.all([
    db
      .select({ ...course, code: courses.code, term: terms.name })
      .from(courses)
      .innerJoin(terms, eq(terms.id, courses.termId))
      .where(and(member(), seen, words(q, courses.title, courses.code)))
      .orderBy(desc(terms.current), asc(courses.title))
      .limit(EACH),
    db
      .select({ id: weeks.id, number: weeks.number, title: weeks.title, course })
      .from(weeks)
      .innerJoin(courses, eq(courses.id, weeks.courseId))
      .where(
        and(
          member(),
          seen,
          user.role === 'student' ? and(isNotNull(weeks.opensAt), lte(weeks.opensAt, new Date())) : undefined,
          words(q, weeks.title, weeks.summary)
        )
      )
      .orderBy(desc(weeks.startsOn))
      .limit(EACH),
    db
      .select({ id: work.id, kind: work.kind, title: work.title, closesAt: work.closesAt, course })
      .from(work)
      .innerJoin(courses, eq(courses.id, work.courseId))
      .where(
        and(member(), seen, user.role === 'student' ? isNotNull(work.publishedAt) : undefined, words(q, work.title))
      )
      .orderBy(desc(work.id))
      .limit(EACH),
    user.role === 'student'
      ? []
      : db
          .select({ id: questions.id, prompt: questions.prompt, topic: questions.topic, course })
          .from(questions)
          .innerJoin(courses, eq(courses.id, questions.courseId))
          .where(and(member('teacher'), isNull(questions.archivedAt), words(q, questions.prompt, questions.topic)))
          .orderBy(desc(questions.updatedAt))
          .limit(EACH),
    !admin
      ? []
      : db
          .select({ id: users.id, name: users.name, number: users.number, role: users.role, picture: users.picture })
          .from(users)
          .where(words(q, users.name, users.number, users.email))
          .orderBy(asc(users.name))
          .limit(EACH),
    findThreads(user, q, EACH)
  ]);
  return { courses: courseRows, weeks: weekRows, work: workRows, questions: questionRows, people, messages };
}
export type Found = Awaited<ReturnType<typeof searchAll>>;

export const searchRoutes = Router().get(
  '/search',
  route({ rate: [60, 90], query: z.object({ q: required(100) }) }, ({ query, user }) => searchAll(user, query.q))
);
