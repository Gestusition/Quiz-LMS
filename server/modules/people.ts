import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db, type Conn } from '../db';
import { blocks, classes, courseMembers, courses, departments, sessions, signInCodes, users } from '../db/schema';
import { badRequest, conflict, notFound } from '../lib/errors';
import { hashSecret } from '../lib/password';
import { idParam, moment, required, route, text } from '../lib/route';
import { newCode } from '../lib/tokens';
import { record } from './activity';
import { activeBlock, type CurrentUser } from './session';

const CODE_MINUTES = 60;

export const number = required(60).regex(/^[\p{L}\d._-]{2,}$/u, 'Use at least two letters, numbers, dots, hyphens or underscores.');
const email = z.union([z.literal(''), z.null(), z.email('This is not an email address.').max(200)]).transform(value => value || null);
const personBody = z.object({
  role: z.enum(['student', 'teacher', 'admin']),
  name: required(120),
  title: text(40).default(''),
  number,
  email: email.default(null),
  departmentId: z.number().int().nullable().default(null),
  classId: z.number().int().nullable().default(null),
  extraMinutes: z.number().int().min(0).max(600).default(0),
  active: z.boolean().default(true)
});
// A default would overwrite what a change leaves out, so the fields are listed again without one.
const personPatch = z.object({
  role: z.enum(['student', 'teacher', 'admin']), name: required(120), title: text(40), number, email,
  departmentId: z.number().int().nullable(), classId: z.number().int().nullable(),
  extraMinutes: z.number().int().min(0).max(600), active: z.boolean()
}).partial();
export type PersonInput = z.input<typeof personBody>;

const listQuery = z.object({
  q: z.string().trim().max(100).default(''),
  role: z.enum(['student', 'teacher', 'admin']).optional(),
  departmentId: z.coerce.number().int().optional(),
  classId: z.coerce.number().int().optional(),
  state: z.enum(['blocked', 'closed', 'unused']).optional(),
  page: z.coerce.number().int().min(1).default(1)
});

export const like = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;

const blockedNow = sql<boolean>`exists (select 1 from ${blocks} b where b.user_id = ${users}.id and b.lifted_at is null and (b.ends_at is null or b.ends_at > now()))`;

const columns = {
  id: users.id, role: users.role, name: users.name, title: users.title, number: users.number, email: users.email, active: users.active,
  lastSeenAt: users.lastSeenAt, extraMinutes: users.extraMinutes, classId: users.classId,
  departmentId: sql<number | null>`coalesce(${classes.departmentId}, ${users.departmentId})`.mapWith(Number),
  department: departments.name, year: classes.year, section: classes.section, blocked: blockedNow
};

const people = (conn: Conn) => conn.select(columns).from(users)
  .leftJoin(classes, eq(classes.id, users.classId))
  .leftJoin(departments, eq(departments.id, sql`coalesce(${classes.departmentId}, ${users.departmentId})`));

async function listPeople({ q, role, departmentId, classId, state, page }: z.infer<typeof listQuery>) {
  const size = 50;
  const where: (SQL | undefined)[] = [
    q ? or(ilike(users.name, like(q)), ilike(users.number, like(q)), ilike(users.email, like(q))) : undefined,
    role ? eq(users.role, role) : undefined,
    classId ? eq(users.classId, classId) : undefined,
    departmentId ? eq(departments.id, departmentId) : undefined,
    state === 'blocked' ? blockedNow : undefined,
    state === 'closed' ? eq(users.active, false) : undefined,
    state === 'unused' ? isNull(users.lastSeenAt) : undefined
  ];
  const [items, [total]] = await Promise.all([
    people(db).where(and(...where)).orderBy(asc(users.name), asc(users.id)).limit(size).offset((page - 1) * size),
    db.select({ count: count() }).from(users)
      .leftJoin(classes, eq(classes.id, users.classId))
      .leftJoin(departments, eq(departments.id, sql`coalesce(${classes.departmentId}, ${users.departmentId})`))
      .where(and(...where))
  ]);
  return { items, total: total!.count, page, pages: Math.max(1, Math.ceil(total!.count / size)) };
}
export type PeoplePage = Awaited<ReturnType<typeof listPeople>>;

async function getPerson(id: number, conn: Conn = db) {
  const [person] = await people(conn).where(eq(users.id, id));
  if (!person) throw notFound('This person');
  const [theirCourses, theirBlocks, devices] = await Promise.all([
    conn.select({ id: courses.id, code: courses.code, title: courses.title, icon: courses.icon, color: courses.color, role: courseMembers.role })
      .from(courseMembers).innerJoin(courses, eq(courses.id, courseMembers.courseId))
      .where(and(eq(courseMembers.userId, id), isNull(courseMembers.leftAt))).orderBy(asc(courses.title)),
    conn.select({
      id: blocks.id, kind: blocks.kind, courseId: blocks.courseId, course: courses.title, reason: blocks.reason,
      createdAt: blocks.createdAt, endsAt: blocks.endsAt, createdBy: blocks.createdBy
    }).from(blocks).leftJoin(courses, eq(courses.id, blocks.courseId))
      .where(and(eq(blocks.userId, id), isNull(blocks.liftedAt), or(isNull(blocks.endsAt), gt(blocks.endsAt, new Date()))))
      .orderBy(desc(blocks.id)),
    conn.select({ id: sessions.id, device: sessions.device, createdAt: sessions.createdAt, lastSeenAt: sessions.lastSeenAt })
      .from(sessions).where(and(eq(sessions.userId, id), gt(sessions.expiresAt, new Date()))).orderBy(desc(sessions.lastSeenAt))
  ]);
  return { ...person, courses: theirCourses, blocks: theirBlocks, devices };
}
export type Person = Awaited<ReturnType<typeof getPerson>>;

const plain = ({ role, name, title, number: no, email: mail, departmentId, classId, extraMinutes, active }: typeof users.$inferSelect) =>
  ({ role, name, title, number: no, email: mail, departmentId, classId, extraMinutes, active });

/** A student belongs to a class, and the class says which department. Others belong to a department. */
const placed = <T extends { role?: string; departmentId?: number | null; classId?: number | null }>(person: T) =>
  person.role === 'student' ? { ...person, departmentId: person.classId ? null : person.departmentId } : { ...person, classId: null };

export async function createPerson(conn: Conn, input: z.infer<typeof personBody>, actorId: number) {
  const [created] = await conn.insert(users).values(placed(input)).returning();
  await record(conn, actorId, 'added a person', 'person', created!.id, undefined, plain(created!));
  return created!;
}

async function changePerson(id: number, patch: z.infer<typeof personPatch>, actor: CurrentUser) {
  await db.transaction(async tx => {
    // Two admins who close each other at the same moment must not both succeed.
    await tx.select({ id: users.id }).from(users).where(eq(users.role, 'admin')).for('update');
    const [before] = await tx.select().from(users).where(eq(users.id, id)).for('update');
    if (!before) throw notFound('This person');
    const next = placed({ ...plain(before), ...patch });
    const losesAdmin = before.role === 'admin' && before.active && (next.role !== 'admin' || !next.active);
    if (losesAdmin && actor.id === id) throw badRequest('You cannot take your own admin access away.');
    if (losesAdmin) {
      const [others] = await tx.select({ count: count() }).from(users).where(and(eq(users.role, 'admin'), eq(users.active, true)));
      if (others!.count < 2) throw badRequest('Quiz LMS needs at least one admin.');
    }
    if (next.role !== before.role) {
      const [membership] = await tx.select({ id: courseMembers.courseId }).from(courseMembers)
        .where(and(eq(courseMembers.userId, id), isNull(courseMembers.leftAt))).limit(1);
      if (membership) throw conflict('Take this person out of their courses before you change the role.');
    }
    const [after] = await tx.update(users).set(next).where(eq(users.id, id)).returning();
    if (!after!.active || after!.role !== before.role) await tx.delete(sessions).where(eq(sessions.userId, id));
    await record(tx, actor.id, 'changed a person', 'person', id, plain(before), plain(after!));
  });
  return getPerson(id);
}

/** A code that works once. The person reads it from a screen or hears it, and then chooses a password. */
async function giveCode(id: number, actorId: number) {
  const code = newCode();
  const codeHash = await hashSecret(code);
  const expiresAt = new Date(Date.now() + CODE_MINUTES * 60_000);
  await db.transaction(async tx => {
    const [person] = await tx.select({ id: users.id }).from(users).where(eq(users.id, id));
    if (!person) throw notFound('This person');
    await tx.delete(signInCodes).where(eq(signInCodes.userId, id));
    await tx.insert(signInCodes).values({ userId: id, codeHash, createdBy: actorId, expiresAt });
    await record(tx, actorId, 'made a sign-in code', 'person', id);
  });
  return { code, expiresAt };
}
export type SignInCode = Awaited<ReturnType<typeof giveCode>>;

const blockBody = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('account'), reason: required(300), endsAt: moment.nullable().default(null) }),
  z.object({ kind: z.literal('course'), courseId: z.number().int(), reason: required(300), endsAt: moment.nullable().default(null) })
]);

async function addBlock(id: number, body: z.infer<typeof blockBody>, actor: CurrentUser) {
  const courseId = body.kind === 'course' ? body.courseId : null;
  if (body.endsAt && body.endsAt <= new Date()) throw badRequest('Choose an end in the future.', { endsAt: 'Choose an end in the future.' });
  await db.transaction(async tx => {
    const [person] = await tx.select().from(users).where(eq(users.id, id)).for('update');
    if (!person) throw notFound('This person');
    if (person.role === 'admin') throw badRequest('An admin cannot be blocked. Change the role first.');
    const [old] = await tx.select({ id: blocks.id }).from(blocks).where(activeBlock(id, body.kind, courseId ?? undefined));
    if (old) throw conflict('This is blocked already.');
    await tx.insert(blocks).values({ userId: id, kind: body.kind, courseId, reason: body.reason, endsAt: body.endsAt, createdBy: actor.id });
    if (body.kind === 'account') await tx.delete(sessions).where(eq(sessions.userId, id));
    await record(tx, actor.id, 'blocked a person', 'person', id, undefined, { kind: body.kind, courseId, reason: body.reason, endsAt: body.endsAt });
  });
  return getPerson(id);
}

export const peopleRoutes = Router()
  .get('/people', route({ access: 'admin', query: listQuery }, ({ query }) => listPeople(query)))
  .post('/people', route({ access: 'admin', body: personBody, status: 201 }, async ({ body, user }) => {
    const created = await db.transaction(tx => createPerson(tx, body, user.id));
    return getPerson(created.id);
  }))
  .get('/people/:id', route({ access: 'admin', params: idParam }, ({ params }) => getPerson(params.id)))
  .patch('/people/:id', route({ access: 'admin', params: idParam, body: personPatch }, ({ params, body, user }) => changePerson(params.id, body, user)))
  .delete('/people/:id', route({ access: 'admin', params: idParam }, async ({ params, user }) => {
    await db.transaction(async tx => {
      const [person] = await tx.select().from(users).where(eq(users.id, params.id)).for('update');
      if (!person) throw notFound('This person');
      const [membership] = await tx.select({ id: courseMembers.courseId }).from(courseMembers).where(eq(courseMembers.userId, person.id)).limit(1);
      if (person.lastSeenAt || membership) throw conflict('This person has used Quiz LMS. Close the account instead, so that their work stays.');
      await tx.delete(users).where(eq(users.id, person.id));
      await record(tx, user.id, 'deleted a person', 'person', person.id, plain(person), undefined);
    });
  }))
  .post('/people/:id/code', route({ access: 'admin', params: idParam, status: 201 }, ({ params, user }) => giveCode(params.id, user.id)))
  .post('/people/:id/blocks', route({ access: 'admin', params: idParam, body: blockBody, status: 201 }, ({ params, body, user }) => addBlock(params.id, body, user)))
  .delete('/people/:id/blocks/:blockId', route({ access: 'admin', params: idParam.extend({ blockId: z.coerce.number().int() }) }, async ({ params, user }) => {
    await db.transaction(async tx => {
      const [lifted] = await tx.update(blocks).set({ liftedAt: new Date() })
        .where(and(eq(blocks.id, params.blockId), eq(blocks.userId, params.id), isNull(blocks.liftedAt))).returning();
      if (!lifted) throw notFound('This block');
      await record(tx, user.id, 'lifted a block', 'person', params.id, { kind: lifted.kind, courseId: lifted.courseId, reason: lifted.reason });
    });
    return getPerson(params.id);
  }))
  .delete('/people/:id/devices', route({ access: 'admin', params: idParam }, async ({ params, user }) => {
    await db.delete(sessions).where(eq(sessions.userId, params.id));
    await record(db, user.id, 'signed a person out everywhere', 'person', params.id);
  }))
  .patch('/me', route({ body: z.object({ email }) }, async ({ body, user }) => {
    await db.update(users).set(body).where(eq(users.id, user.id));
  }));

/** Names for a picker, such as the one that adds students to a course. */
export const pickerRoutes = Router()
  .get('/people-picker', route({
    access: ['teacher', 'admin'],
    query: z.object({ q: text(100).default(''), role: z.enum(['student', 'teacher']).default('student'), classId: z.coerce.number().int().optional() })
  }, ({ query }) => db
    .select({ id: users.id, name: users.name, number: users.number, role: users.role }).from(users)
    .where(and(
      eq(users.active, true), inArray(users.role, [query.role]),
      query.classId ? eq(users.classId, query.classId) : undefined,
      query.q ? or(ilike(users.name, like(query.q)), ilike(users.number, like(query.q))) : undefined
    )).orderBy(asc(users.name)).limit(query.classId ? 500 : 20)));
