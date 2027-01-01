import { and, asc, count, desc, eq, ne, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db';
import { classes, courses, departments, faculties, terms, users } from '../../db/schema';
import { conflict, notFound } from '../../lib/errors';
import { day, idParam, required, route } from '../../lib/route';
import { record } from './activity';

async function getSchool() {
  const [facultyRows, departmentRows, classRows, termRows] = await Promise.all([
    db.select().from(faculties).orderBy(asc(faculties.name)),
    db
      .select({
        id: departments.id,
        facultyId: departments.facultyId,
        name: departments.name,
        students:
          sql<number>`(select count(*) from ${users} u left join ${classes} c on c.id = u.class_id where u.role = 'student' and coalesce(c.department_id, u.department_id) = ${departments}.id)`.mapWith(
            Number
          ),
        teachers:
          sql<number>`(select count(*) from ${users} u where u.role = 'teacher' and u.department_id = ${departments}.id)`.mapWith(
            Number
          ),
        courses:
          sql<number>`(select count(*) from ${courses} k join ${terms} t on t.id = k.term_id and t.current where k.department_id = ${departments}.id)`.mapWith(
            Number
          ),
        people:
          sql<number>`(select count(*) from ${users} u left join ${classes} c on c.id = u.class_id where coalesce(c.department_id, u.department_id) = ${departments}.id)`.mapWith(
            Number
          )
      })
      .from(departments)
      .orderBy(asc(departments.name)),
    db
      .select({
        id: classes.id,
        departmentId: classes.departmentId,
        year: classes.year,
        section: classes.section,
        students: count(users.id)
      })
      .from(classes)
      .leftJoin(users, eq(users.classId, classes.id))
      .groupBy(classes.id)
      .orderBy(asc(classes.year), asc(classes.section)),
    db
      .select({
        id: terms.id,
        name: terms.name,
        startsOn: terms.startsOn,
        endsOn: terms.endsOn,
        current: terms.current,
        courses: count(courses.id)
      })
      .from(terms)
      .leftJoin(courses, eq(courses.termId, terms.id))
      .groupBy(terms.id)
      .orderBy(desc(terms.startsOn))
  ]);
  return {
    faculties: facultyRows.map(faculty => ({
      ...faculty,
      departments: departmentRows
        .filter(row => row.facultyId === faculty.id)
        .map(department => ({ ...department, classes: classRows.filter(row => row.departmentId === department.id) }))
    })),
    terms: termRows
  };
}
export type School = Awaited<ReturnType<typeof getSchool>>;

const named = z.object({ name: required(120) });
const classBody = z.object({ year: z.number().int().min(1).max(10), section: required(20) });
const termBody = z.object({ name: required(60), startsOn: day, endsOn: day });
const order = {
  check: (term: { startsOn: string; endsOn: string }) => term.endsOn > term.startsOn,
  message: { path: ['endsOn'], error: 'The end comes after the start.' }
};

const tables = { faculties, departments, classes, terms } as const;
const WHAT = { faculties: 'faculty', departments: 'department', classes: 'class', terms: 'term' } as const;

const remove = (name: keyof typeof tables) =>
  route({ access: 'admin', params: idParam }, async ({ params, user }) => {
    const table = tables[name];
    await db.transaction(async tx => {
      const [gone] = await tx
        .delete(table)
        .where(eq(table.id, params.id))
        .returning()
        .catch(error => {
          if ((error?.cause ?? error)?.code === '23503')
            throw conflict(`This ${WHAT[name]} is still in use. Move what belongs to it first.`);
          throw error;
        });
      if (!gone) throw notFound(`This ${WHAT[name]}`);
      await record(tx, user.id, `deleted a ${WHAT[name]}`, WHAT[name], params.id, gone);
    });
  });

export const schoolRoutes = Router()
  .get('/school', route({ access: ['teacher', 'admin'] }, getSchool))

  .post(
    '/faculties',
    route({ access: 'admin', body: named, status: 201 }, async ({ body, user }) => {
      const [row] = await db.insert(faculties).values(body).returning();
      await record(db, user.id, 'added a faculty', 'faculty', row!.id, undefined, row);
      return row;
    })
  )
  .patch(
    '/faculties/:id',
    route({ access: 'admin', params: idParam, body: named }, async ({ params, body }) => {
      const [row] = await db.update(faculties).set(body).where(eq(faculties.id, params.id)).returning();
      if (!row) throw notFound('This faculty');
      return row;
    })
  )
  .delete('/faculties/:id', remove('faculties'))

  .post(
    '/departments',
    route(
      { access: 'admin', body: named.extend({ facultyId: z.number().int() }), status: 201 },
      async ({ body, user }) => {
        const [row] = await db.insert(departments).values(body).returning();
        await record(db, user.id, 'added a department', 'department', row!.id, undefined, row);
        return row;
      }
    )
  )
  .patch(
    '/departments/:id',
    route({ access: 'admin', params: idParam, body: named }, async ({ params, body }) => {
      const [row] = await db.update(departments).set(body).where(eq(departments.id, params.id)).returning();
      if (!row) throw notFound('This department');
      return row;
    })
  )
  .delete('/departments/:id', remove('departments'))

  .post(
    '/classes',
    route(
      { access: 'admin', body: classBody.extend({ departmentId: z.number().int() }), status: 201 },
      async ({ body, user }) => {
        const [row] = await db.insert(classes).values(body).returning();
        await record(db, user.id, 'added a class', 'class', row!.id, undefined, row);
        return row;
      }
    )
  )
  .patch(
    '/classes/:id',
    route({ access: 'admin', params: idParam, body: classBody }, async ({ params, body }) => {
      const [row] = await db.update(classes).set(body).where(eq(classes.id, params.id)).returning();
      if (!row) throw notFound('This class');
      return row;
    })
  )
  .delete('/classes/:id', remove('classes'))

  .post(
    '/terms',
    route(
      { access: 'admin', body: termBody.refine(order.check, order.message), status: 201 },
      async ({ body, user }) => {
        return db.transaction(async tx => {
          const [first] = await tx.select({ id: terms.id }).from(terms).limit(1);
          const [row] = await tx
            .insert(terms)
            .values({ ...body, current: !first })
            .returning();
          await record(tx, user.id, 'added a term', 'term', row!.id, undefined, row);
          return row;
        });
      }
    )
  )
  .patch(
    '/terms/:id',
    route(
      { access: 'admin', params: idParam, body: termBody.refine(order.check, order.message) },
      async ({ params, body }) => {
        const [row] = await db.update(terms).set(body).where(eq(terms.id, params.id)).returning();
        if (!row) throw notFound('This term');
        return row;
      }
    )
  )
  .post(
    '/terms/:id/current',
    route({ access: 'admin', params: idParam }, async ({ params, user }) => {
      await db.transaction(async tx => {
        await tx
          .update(terms)
          .set({ current: false })
          .where(and(eq(terms.current, true), ne(terms.id, params.id)));
        const [row] = await tx.update(terms).set({ current: true }).where(eq(terms.id, params.id)).returning();
        if (!row) throw notFound('This term');
        await record(tx, user.id, 'started a term', 'term', row.id);
      });
    })
  )
  .delete('/terms/:id', remove('terms'));
