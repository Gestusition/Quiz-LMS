import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db, type Conn, type Tx } from '../../db';
import {
  faculties,
  blocks,
  classes,
  courseMembers,
  courses,
  departments,
  sessions,
  signInCodes,
  users,
  work
} from '../../db/schema';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { hashSecret } from '../../lib/password';
import { like } from '../../lib/like';
import { idParam, moment, required, route, text } from '../../lib/route';
import { newCode } from '../../lib/tokens';
import { record, ownPicture, pictureKey } from '../platform';
import { helpGiven } from './help';
import { forgetDevices, type CurrentUser } from './session';

const CODE_MINUTES = 60;

export const number = required(60).regex(
  /^[\p{L}\d._-]{2,}$/u,
  'Use at least two letters, numbers, dots, hyphens or underscores.'
);
const email = z
  .union([z.literal(''), z.null(), z.email('This is not an email address.').max(200)])
  .transform(value => value || null);
export const personBody = z.object({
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
const personPatch = z
  .object({
    role: z.enum(['student', 'teacher', 'admin']),
    name: required(120),
    title: text(40),
    number,
    email,
    departmentId: z.number().int().nullable(),
    classId: z.number().int().nullable(),
    extraMinutes: z.number().int().min(0).max(600),
    active: z.boolean(),
    /** An admin can only take a picture away. */
    picture: z.null()
  })
  .partial();
export type PersonInput = z.input<typeof personBody>;

const many = <T extends z.ZodType>(item: T) =>
  z
    .preprocess(value => (typeof value === 'string' ? value.split('~').filter(Boolean) : []), z.array(item).max(200))
    .prefault('');
const STATES = ['active', 'blocked', 'unused', 'noway', 'closed'] as const;
const listQuery = z.object({
  q: z.string().trim().max(100).default(''),
  // Several values are separated by ~, as in the address of the page.
  role: many(z.enum(['student', 'teacher', 'admin'])),
  department: many(z.coerce.number().int()),
  class: many(z.coerce.number().int()),
  state: many(z.enum(STATES)),
  page: z.coerce.number().int().min(1).default(1)
});

const blockedNow = sql<boolean>`exists (select 1 from ${blocks} b where b.user_id = ${users}.id and b.kind <> 'review' and b.lifted_at is null and (b.ends_at is null or b.ends_at > now()))`;

const columns = {
  id: users.id,
  role: users.role,
  name: users.name,
  title: users.title,
  picture: users.picture,
  number: users.number,
  email: users.email,
  active: users.active,
  lastSeenAt: users.lastSeenAt,
  extraMinutes: users.extraMinutes,
  classId: users.classId,
  departmentId: sql<number | null>`coalesce(${classes.departmentId}, ${users.departmentId})`.mapWith(Number),
  department: departments.name,
  year: classes.year,
  section: classes.section,
  blocked: blockedNow
};

const people = (conn: Conn) =>
  conn
    .select(columns)
    .from(users)
    .leftJoin(classes, eq(classes.id, users.classId))
    .leftJoin(departments, eq(departments.id, sql`coalesce(${classes.departmentId}, ${users.departmentId})`));

const stateIs: Record<(typeof STATES)[number], SQL> = {
  active: sql`${users.active} and ${users.lastSeenAt} is not null`,
  blocked: blockedNow,
  unused: sql`${users.active} and ${users.lastSeenAt} is null`,
  // Neither a password nor a code that still works.
  noway: sql`${users.active} and ${users.passwordHash} is null and not exists (select 1 from ${signInCodes} c where c.user_id = ${users}.id and c.used_at is null and c.expires_at > now())`,
  closed: sql`not ${users.active}`
};
const departmentOf = sql<number | null>`coalesce(${classes.departmentId}, ${users.departmentId})`;

/** One page of people, and for each filter how many rows it would show together with the others. */
async function listPeople({ q, role, department, class: rooms, state, page }: z.infer<typeof listQuery>) {
  const size = 50;
  const search = q
    ? and(
        ...q
          .split(/\s+/)
          .map(word =>
            or(ilike(users.name, like(word)), ilike(users.number, like(word)), ilike(users.email, like(word)))
          )
      )
    : undefined;
  const filters = {
    role: role.length ? inArray(users.role, role) : undefined,
    department: department.length ? inArray(departmentOf, department) : undefined,
    class: rooms.length ? inArray(users.classId, rooms) : undefined,
    state: state.length ? or(...state.map(name => stateIs[name])) : undefined
  };
  const where = (without?: keyof typeof filters) =>
    and(
      search,
      ...(Object.keys(filters) as (keyof typeof filters)[]).filter(name => name !== without).map(name => filters[name])
    );
  const group = (name: 'role' | 'department' | 'class', column: SQL | typeof users.role | typeof users.classId) =>
    db
      .select({ value: sql<string | null>`${column}::text`, count: count() })
      .from(users)
      .leftJoin(classes, eq(classes.id, users.classId))
      .where(where(name))
      .groupBy(column);
  const [items, [total], roles, departmentCounts, classCounts, [states]] = await Promise.all([
    people(db)
      .where(where())
      .orderBy(asc(users.name), asc(users.id))
      .limit(size)
      .offset((page - 1) * size),
    db.select({ count: count() }).from(users).leftJoin(classes, eq(classes.id, users.classId)).where(where()),
    group('role', users.role),
    group('department', departmentOf),
    group('class', users.classId),
    db
      .select(
        Object.fromEntries(
          STATES.map(name => [name, sql<number>`count(*) filter (where ${stateIs[name]})`.mapWith(Number)])
        ) as Record<(typeof STATES)[number], SQL<number>>
      )
      .from(users)
      .leftJoin(classes, eq(classes.id, users.classId))
      .where(where('state'))
  ]);
  const counts = Object.fromEntries([
    ...roles.map(row => [`role:${row.value}`, row.count] as const),
    ...departmentCounts.map(row => [`department:${row.value}`, row.count] as const),
    ...classCounts.map(row => [`class:${row.value}`, row.count] as const),
    ...STATES.map(name => [`state:${name}`, states![name]] as const)
  ]);
  return { items, total: total!.count, page, pages: Math.max(1, Math.ceil(total!.count / size)), counts };
}
export type PeoplePage = Awaited<ReturnType<typeof listPeople>>;

async function getPerson(id: number, conn: Conn = db) {
  const [person] = await people(conn).where(eq(users.id, id));
  if (!person) throw notFound('This person');
  const [theirCourses, theirBlocks, devices] = await Promise.all([
    conn
      .select({
        id: courses.id,
        code: courses.code,
        title: courses.title,
        icon: courses.icon,
        color: courses.color,
        role: courseMembers.role
      })
      .from(courseMembers)
      .innerJoin(courses, eq(courses.id, courseMembers.courseId))
      .where(and(eq(courseMembers.userId, id), isNull(courseMembers.leftAt)))
      .orderBy(asc(courses.title)),
    conn
      .select({
        id: blocks.id,
        kind: blocks.kind,
        courseId: blocks.courseId,
        course: courses.title,
        workId: blocks.workId,
        work: work.title,
        reason: blocks.reason,
        createdAt: blocks.createdAt,
        endsAt: blocks.endsAt,
        createdBy: blocks.createdBy
      })
      .from(blocks)
      .leftJoin(courses, eq(courses.id, blocks.courseId))
      .leftJoin(work, eq(work.id, blocks.workId))
      .where(
        and(eq(blocks.userId, id), isNull(blocks.liftedAt), or(isNull(blocks.endsAt), gt(blocks.endsAt, new Date())))
      )
      .orderBy(desc(blocks.id)),
    conn
      .select({
        id: sessions.id,
        device: sessions.device,
        createdAt: sessions.createdAt,
        lastSeenAt: sessions.lastSeenAt
      })
      .from(sessions)
      .where(and(eq(sessions.userId, id), gt(sessions.expiresAt, new Date())))
      .orderBy(desc(sessions.lastSeenAt))
  ]);
  return { ...person, courses: theirCourses, blocks: theirBlocks, devices };
}
export type Person = Awaited<ReturnType<typeof getPerson>>;

const plain = ({
  role,
  name,
  title,
  picture,
  number: no,
  email: mail,
  departmentId,
  classId,
  extraMinutes,
  active
}: typeof users.$inferSelect) => ({
  role,
  name,
  title,
  picture,
  number: no,
  email: mail,
  departmentId,
  classId,
  extraMinutes,
  active
});

/** A student belongs to a class, and the class says which department. Others belong to a department. */
const placed = <T extends { role?: string; departmentId?: number | null; classId?: number | null }>(person: T) =>
  person.role === 'student'
    ? { ...person, departmentId: person.classId ? null : person.departmentId }
    : { ...person, classId: null };

export async function createPerson(conn: Conn, input: z.infer<typeof personBody>, actorId: number) {
  const [created] = await conn.insert(users).values(placed(input)).returning();
  await record(conn, actorId, 'added a person', 'person', created!.id, undefined, plain(created!));
  return created!;
}

const changePerson = async (id: number, patch: z.infer<typeof personPatch>, actor: CurrentUser) => {
  await db.transaction(tx => applyChange(tx, id, patch, actor));
  return getPerson(id);
};

async function applyChange(tx: Tx, id: number, patch: z.infer<typeof personPatch>, actor: CurrentUser) {
  // Two admins who close each other at the same moment must not both succeed.
  await tx.select({ id: users.id }).from(users).where(eq(users.role, 'admin')).for('update');
  const [before] = await tx.select().from(users).where(eq(users.id, id)).for('update');
  if (!before) throw notFound('This person');
  const next = placed({ ...plain(before), ...patch });
  const losesAdmin = before.role === 'admin' && before.active && (next.role !== 'admin' || !next.active);
  if (losesAdmin && actor.id === id) throw badRequest('You cannot take your own admin access away.');
  if (losesAdmin) {
    const [others] = await tx
      .select({ count: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.active, true)));
    if (others!.count < 2) throw badRequest('Quiz LMS needs at least one admin.');
  }
  if (next.role !== before.role) {
    const [membership] = await tx
      .select({ id: courseMembers.courseId })
      .from(courseMembers)
      .where(and(eq(courseMembers.userId, id), isNull(courseMembers.leftAt)))
      .limit(1);
    if (membership) throw conflict('Take this person out of their courses before you change the role.');
  }
  const [after] = await tx.update(users).set(next).where(eq(users.id, id)).returning();
  if (!after!.active || after!.role !== before.role) await tx.delete(sessions).where(eq(sessions.userId, id));
  await record(tx, actor.id, 'changed a person', 'person', id, plain(before), plain(after!));
}

/** A code that works once. The person reads it from a screen or from paper, and then chooses a password. */
async function giveCodes(ids: number[], minutes: number, actorId: number) {
  const list = await db
    .select({
      id: users.id,
      name: users.name,
      number: users.number,
      active: users.active,
      year: classes.year,
      section: classes.section
    })
    .from(users)
    .leftJoin(classes, eq(classes.id, users.classId))
    .where(inArray(users.id, ids))
    .orderBy(asc(users.name));
  if (!list.length) throw notFound('This person');
  const expiresAt = new Date(Date.now() + minutes * 60_000);
  const codes: (Omit<(typeof list)[number], 'active'> & { code: string; codeHash: string })[] = [];
  for (const { active, ...person } of list) {
    if (!active) throw conflict(`The account of ${person.name} is closed.`);
    const code = newCode();
    codes.push({ ...person, code, codeHash: await hashSecret(code) });
  }
  await db.transaction(async tx => {
    await tx.delete(signInCodes).where(inArray(signInCodes.userId, ids));
    await tx
      .insert(signInCodes)
      .values(codes.map(({ id, codeHash }) => ({ userId: id, codeHash, createdBy: actorId, expiresAt })));
    for (const { id } of codes) {
      await helpGiven(tx, id);
      await record(tx, actorId, 'made a sign-in code', 'person', id);
    }
  });
  return { expiresAt, codes: codes.map(({ codeHash: _hash, ...person }) => person) };
}
export type SignInCodes = Awaited<ReturnType<typeof giveCodes>>;

async function giveCode(id: number, actorId: number) {
  const { codes, expiresAt } = await giveCodes([id], CODE_MINUTES, actorId);
  return { code: codes[0]!.code, expiresAt };
}
export type SignInCode = Awaited<ReturnType<typeof giveCode>>;

const blockBody = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('account'), reason: required(300), endsAt: moment.nullable().default(null) }),
  z.object({
    kind: z.literal('course'),
    courseId: z.number().int(),
    reason: required(300),
    endsAt: moment.nullable().default(null)
  }),
  z.object({
    kind: z.enum(['quizzes', 'worksheets', 'messages', 'review']),
    courseId: z.number().int().nullable().default(null),
    /** One quiz or worksheet alone. */ workId: z.number().int().nullable().default(null),
    reason: required(300),
    endsAt: moment.nullable().default(null)
  })
]);

async function addBlock(id: number, body: z.infer<typeof blockBody>, actor: CurrentUser) {
  const workId = 'workId' in body ? body.workId : null;
  const [only] =
    workId === null
      ? []
      : await db.select({ courseId: work.courseId, kind: work.kind }).from(work).where(eq(work.id, workId));
  if (
    workId !== null &&
    only?.kind !==
      (body.kind === 'quizzes' || body.kind === 'review' ? 'quiz' : body.kind === 'worksheets' ? 'worksheet' : null)
  )
    throw badRequest('Choose a quiz or a worksheet that fits.');
  const courseId = body.kind === 'account' ? null : (only?.courseId ?? body.courseId);
  if (body.endsAt && body.endsAt <= new Date())
    throw badRequest('Choose an end in the future.', { endsAt: 'Choose an end in the future.' });
  await db.transaction(async tx => {
    const [person] = await tx.select().from(users).where(eq(users.id, id)).for('update');
    if (!person) throw notFound('This person');
    if (person.role === 'admin') throw badRequest('An admin cannot be blocked. Change the role first.');
    const [old] = await tx
      .select({ id: blocks.id })
      .from(blocks)
      .where(
        and(
          eq(blocks.userId, id),
          eq(blocks.kind, body.kind),
          isNull(blocks.liftedAt),
          or(isNull(blocks.endsAt), gt(blocks.endsAt, new Date())),
          courseId === null ? isNull(blocks.courseId) : eq(blocks.courseId, courseId),
          workId === null ? isNull(blocks.workId) : eq(blocks.workId, workId)
        )
      );
    if (body.kind === 'review' && person.role !== 'student') throw badRequest('Only students take quizzes.');
    if (old) throw conflict(body.kind === 'review' ? 'These quizzes are checked already.' : 'This is blocked already.');
    await tx.insert(blocks).values({
      userId: id,
      kind: body.kind,
      courseId,
      workId,
      reason: body.reason,
      endsAt: body.endsAt,
      createdBy: actor.id
    });
    if (body.kind === 'account') await tx.delete(sessions).where(eq(sessions.userId, id));
    await record(
      tx,
      actor.id,
      body.kind === 'review' ? 'asked to check quizzes by hand' : 'blocked a person',
      'person',
      id,
      undefined,
      { kind: body.kind, courseId, workId, reason: body.reason, endsAt: body.endsAt }
    );
  });
  return getPerson(id);
}

const manyIds = z.array(z.number().int()).min(1, 'Choose somebody.').max(300, 'Choose at most 300 people at once.');

export const peopleRoutes = Router()
  .get(
    '/people',
    route({ access: 'admin', query: listQuery }, ({ query }) => listPeople(query))
  )
  .post(
    '/people',
    route({ access: 'admin', body: personBody, status: 201 }, async ({ body, user }) => {
      const created = await db.transaction(tx => createPerson(tx, body, user.id));
      return getPerson(created.id);
    })
  )
  /** The same change for many, or for nobody if one of them cannot take it. */
  .patch(
    '/people',
    route(
      {
        access: 'admin',
        body: z.object({
          ids: manyIds,
          patch: personPatch.pick({ active: true, classId: true, departmentId: true, extraMinutes: true })
        })
      },
      async ({ body, user }) => {
        await db.transaction(async tx => {
          for (const id of [...new Set(body.ids)].sort((a, b) => a - b)) await applyChange(tx, id, body.patch, user);
        });
      }
    )
  )
  .post(
    '/people/codes',
    route(
      {
        rate: [20, 10],
        access: 'admin',
        body: z.object({ ids: manyIds, days: z.number().int().min(1).max(30) }),
        status: 201
      },
      ({ body, user }) => giveCodes([...new Set(body.ids)], body.days * 1440, user.id)
    )
  )
  .get(
    '/people/:id',
    route({ access: 'admin', params: idParam }, ({ params }) => getPerson(params.id))
  )
  .patch(
    '/people/:id',
    route({ access: 'admin', params: idParam, body: personPatch }, ({ params, body, user }) =>
      changePerson(params.id, body, user)
    )
  )
  .delete(
    '/people/:id',
    route({ access: 'admin', params: idParam }, async ({ params, user }) => {
      await db.transaction(async tx => {
        const [person] = await tx.select().from(users).where(eq(users.id, params.id)).for('update');
        if (!person) throw notFound('This person');
        const [membership] = await tx
          .select({ id: courseMembers.courseId })
          .from(courseMembers)
          .where(eq(courseMembers.userId, person.id))
          .limit(1);
        if (person.lastSeenAt || membership)
          throw conflict('This person has used Quiz LMS. Close the account instead, so that their work stays.');
        await tx.delete(users).where(eq(users.id, person.id));
        await record(tx, user.id, 'deleted a person', 'person', person.id, plain(person), undefined);
      });
    })
  )
  .post(
    '/people/:id/code',
    route({ rate: [60, 20], access: 'admin', params: idParam, status: 201 }, ({ params, user }) =>
      giveCode(params.id, user.id)
    )
  )
  .post(
    '/people/:id/blocks',
    route({ access: 'admin', params: idParam, body: blockBody, status: 201 }, ({ params, body, user }) =>
      addBlock(params.id, body, user)
    )
  )
  .delete(
    '/people/:id/blocks/:blockId',
    route(
      { access: 'admin', params: idParam.extend({ blockId: z.coerce.number().int() }) },
      async ({ params, user }) => {
        await db.transaction(async tx => {
          const [lifted] = await tx
            .update(blocks)
            .set({ liftedAt: new Date() })
            .where(and(eq(blocks.id, params.blockId), eq(blocks.userId, params.id), isNull(blocks.liftedAt)))
            .returning();
          if (!lifted) throw notFound('This block');
          await record(tx, user.id, 'lifted a block', 'person', params.id, {
            kind: lifted.kind,
            courseId: lifted.courseId,
            reason: lifted.reason
          });
        });
        return getPerson(params.id);
      }
    )
  )
  .delete(
    '/people/:id/devices',
    route({ access: 'admin', params: idParam }, async ({ params, user }) => {
      await db.delete(sessions).where(eq(sessions.userId, params.id));
      await forgetDevices(db, params.id);
      await record(db, user.id, 'signed a person out everywhere', 'person', params.id);
    })
  )
  .get(
    '/me',
    route({}, async ({ user }) => {
      const [[row], devices] = await Promise.all([
        people(db).where(eq(users.id, user.id)),
        db
          .select({
            id: sessions.id,
            device: sessions.device,
            createdAt: sessions.createdAt,
            lastSeenAt: sessions.lastSeenAt
          })
          .from(sessions)
          .where(and(eq(sessions.userId, user.id), gt(sessions.expiresAt, new Date())))
          .orderBy(desc(sessions.lastSeenAt))
      ]);
      const { name, title, picture, number, email, role, department, year, section, extraMinutes } = row!;
      const [place] = await db
        .select({ faculty: faculties.name, since: users.createdAt })
        .from(users)
        .leftJoin(classes, eq(classes.id, users.classId))
        .leftJoin(departments, eq(departments.id, sql`coalesce(${classes.departmentId}, ${users.departmentId})`))
        .leftJoin(faculties, eq(faculties.id, departments.facultyId))
        .where(eq(users.id, user.id));
      return {
        name,
        title,
        picture,
        number,
        email,
        role,
        ...place!,
        department,
        year,
        section,
        extraMinutes,
        devices: devices.map(device => ({ ...device, here: device.id === user.sessionId }))
      };
    })
  )
  .delete(
    '/me/devices/:id',
    route({ params: idParam }, async ({ params, user }) => {
      const gone = await db
        .delete(sessions)
        .where(and(eq(sessions.id, params.id), eq(sessions.userId, user.id)))
        .returning({ id: sessions.id });
      if (!gone.length) throw notFound('This device');
    })
  )
  .patch(
    '/me',
    route({ body: z.object({ email, picture: pictureKey.nullable() }).partial() }, async ({ body, user }) => {
      if (body.picture) await ownPicture(body.picture, user.id);
      await db.update(users).set(body).where(eq(users.id, user.id));
    })
  );

/** Names for a picker, such as the one that adds students to a course. */
export const pickerRoutes = Router().get(
  '/people-picker',
  route(
    {
      access: ['teacher', 'admin'],
      query: z.object({
        q: text(100).default(''),
        role: z.enum(['student', 'teacher']).default('student'),
        classId: z.coerce.number().int().optional()
      })
    },
    ({ query }) =>
      db
        .select({ id: users.id, name: users.name, picture: users.picture, number: users.number, role: users.role })
        .from(users)
        .where(
          and(
            eq(users.active, true),
            inArray(users.role, [query.role]),
            query.classId ? eq(users.classId, query.classId) : undefined,
            query.q ? or(ilike(users.name, like(query.q)), ilike(users.number, like(query.q))) : undefined
          )
        )
        .orderBy(asc(users.name))
        .limit(query.classId ? 500 : 20)
  )
);
