import { Browser, course, PASSWORD, person, signedIn, term } from '../../test/harness';
import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db } from '../../db';
import { activity, departments, faculties, users } from '../../db/schema';

const department = async () => {
  const [faculty] = await db
    .insert(faculties)
    .values({ name: `Faculty ${crypto.randomUUID()}` })
    .returning();
  const [row] = await db.insert(departments).values({ facultyId: faculty!.id, name: 'Computer' }).returning();
  return row!;
};

describe('access', () => {
  test('students and teachers cannot list or change people', async () => {
    for (const role of ['student', 'teacher'] as const) {
      const browser = await signedIn(role);
      expect((await browser.get('/people')).status).toBe(403);
      expect((await browser.patch(`/people/${browser.user.id}`, { role: 'admin' })).status).toBe(403);
      expect((await browser.post(`/people/${browser.user.id}/code`)).status).toBe(403);
    }
    expect((await new Browser().get('/people')).status).toBe(401);
  });

  test('no answer ever holds a password hash', async () => {
    const admin = await signedIn('admin');
    const student = await person('student');
    await admin.patch(`/people/${student.id}`, { name: 'New name' });
    for (const path of ['/people', `/people/${student.id}`, '/activity', '/session', '/people-picker']) {
      expect(JSON.stringify((await admin.get(path)).body)).not.toContain('argon2');
    }
  });
});

describe('people', () => {
  test('a number and an email belong to one person, whatever the case', async () => {
    const admin = await signedIn('admin');
    const body = { role: 'student', name: 'Ayşe Koç', number: '2026x', email: 'ayse@uni.example' };
    expect((await admin.post('/people', body)).status).toBe(201);
    const number = await admin.post('/people', { ...body, number: '2026X', email: null });
    expect(number.status).toBe(409);
    expect(number.body.error.fields.number).toBe('Somebody else has this number.');
    expect(
      (await admin.post('/people', { ...body, number: 'other', email: 'AYSE@uni.example' })).body.error.fields.email
    ).toBeString();
    // Two people without an email are fine.
    expect((await admin.post('/people', { ...body, number: 'n1', email: '' })).status).toBe(201);
    expect((await admin.post('/people', { ...body, number: 'n2', email: '' })).status).toBe(201);
  });

  test('a student is placed through the class, and the list can be filtered by it', async () => {
    const admin = await signedIn('admin');
    const { id: departmentId } = await department();
    const room = (await admin.post('/classes', { departmentId, year: 2, section: 'B' })).body;
    const created = await admin.post('/people', {
      role: 'student',
      name: 'Kaan Doğan',
      number: 'kaan',
      classId: room.id
    });
    expect(created.body).toMatchObject({ departmentId, department: 'Computer', year: 2, section: 'B' });
    await admin.post('/people', {
      role: 'teacher',
      name: 'Deniz Karaca',
      number: 'deniz',
      departmentId,
      classId: room.id
    });
    const inDepartment = (await admin.get(`/people?department=${departmentId}`)).body;
    expect(inDepartment.items.map((row: any) => [row.name, row.classId])).toEqual([
      ['Deniz Karaca', null],
      ['Kaan Doğan', room.id]
    ]);
    expect((await admin.get(`/people?class=${room.id}`)).body.total).toBe(1);
  });

  test('searching for a percent sign does not match everybody', async () => {
    const admin = await signedIn('admin');
    expect((await admin.get('/people?q=%25')).body.total).toBe(0);
    await person('student', { name: '100% Real' });
    expect((await admin.get('/people?q=0%25')).body.total).toBe(1);
  });

  test('the list shows who has never come in, who is blocked and who is closed', async () => {
    const admin = await signedIn('admin');
    const [never, blocked, closed] = [await person('student'), await signedIn('student'), await signedIn('student')];
    await admin.post(`/people/${blocked.user.id}/blocks`, { kind: 'account', reason: 'x' });
    await admin.patch(`/people/${closed.user.id}`, { active: false });
    const ids = async (state: string) =>
      (await admin.get(`/people?state=${state}`)).body.items.map((row: any) => row.id);
    expect(await ids('unused')).toContain(never.id);
    expect(await ids('blocked')).toEqual([blocked.user.id]);
    expect(await ids('closed')).toEqual([closed.user.id]);
  });

  test('a change is written down with what was there before', async () => {
    const admin = await signedIn('admin');
    const student = await person('student', { name: 'Old' });
    await admin.patch(`/people/${student.id}`, { name: 'New' });
    await admin.patch(`/people/${student.id}`, { name: 'New' });
    const rows = await db.select().from(activity).where(eq(activity.targetId, student.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorId: admin.user.id, before: { name: 'Old' }, after: { name: 'New' } });
  });

  test('a changed name leaves the other fields alone', async () => {
    const admin = await signedIn('admin');
    const student = await person('student', { email: 'keep@uni.example', extraMinutes: 15 });
    const answer = await admin.patch(`/people/${student.id}`, { name: 'Renamed' });
    expect(answer.body).toMatchObject({ email: 'keep@uni.example', extraMinutes: 15, active: true });
  });

  test('only somebody who never used the system can be deleted', async () => {
    const admin = await signedIn('admin');
    const [fresh, used] = [await person('student'), await signedIn('student')];
    expect((await admin.delete(`/people/${fresh.id}`)).status).toBe(204);
    expect((await admin.delete(`/people/${used.user.id}`)).status).toBe(409);
  });
});

describe('admins', () => {
  test('an admin cannot drop their own access, and one always stays', async () => {
    const admin = await signedIn('admin');
    expect((await admin.patch(`/people/${admin.user.id}`, { active: false })).status).toBe(400);
    expect((await admin.patch(`/people/${admin.user.id}`, { role: 'teacher' })).status).toBe(400);
  });

  test('two admins who close each other at the same moment: one stays', async () => {
    await db.update(users).set({ active: false }).where(eq(users.role, 'admin'));
    const [first, second] = [await signedIn('admin'), await signedIn('admin')];
    await Promise.all([
      first.patch(`/people/${second.user.id}`, { active: false }),
      second.patch(`/people/${first.user.id}`, { active: false })
    ]);
    const left = (await db.select().from(users).where(eq(users.role, 'admin'))).filter(row => row.active);
    expect(left).toHaveLength(1);
  });
});

describe('a block in one course', () => {
  test('closes that course only, until it ends or is lifted', async () => {
    const [admin, student] = [await signedIn('admin'), await signedIn('student')];
    const [closed, open] = [await course({ students: [student.user] }), await course({ students: [student.user] })];
    const block = { kind: 'course', courseId: closed.id, reason: 'Registration on hold' };
    const answer = await admin.post(`/people/${student.user.id}/blocks`, block);
    expect((await admin.post(`/people/${student.user.id}/blocks`, block)).status).toBe(409);
    expect((await student.get(`/courses/${closed.id}`)).body.error.message).toContain('Registration on hold');
    expect((await student.get(`/courses/${open.id}`)).status).toBe(200);
    await admin.delete(`/people/${student.user.id}/blocks/${answer.body.blocks[0].id}`);
    expect((await student.get(`/courses/${closed.id}`)).status).toBe(200);
  });

  test('a time without a time zone is refused', async () => {
    const [admin, student] = [await signedIn('admin'), await person('student')];
    const body = { kind: 'account', reason: 'x' };
    expect((await admin.post(`/people/${student.id}/blocks`, { ...body, endsAt: '2099-01-15T14:00' })).status).toBe(
      400
    );
    const right = await admin.post(`/people/${student.id}/blocks`, { ...body, endsAt: '2099-01-15T14:00:00+03:00' });
    expect(right.body.blocks[0].endsAt).toBe('2099-01-15T11:00:00.000Z');
  });
});

describe('school', () => {
  test('what is in use cannot be deleted, and the rest can', async () => {
    const admin = await signedIn('admin');
    const { id, facultyId } = await department();
    const room = (await admin.post('/classes', { departmentId: id, year: 1, section: 'A' })).body;
    expect((await admin.post('/classes', { departmentId: id, year: 1, section: 'a' })).status).toBe(409);
    expect((await admin.delete(`/faculties/${facultyId}`)).status).toBe(409);
    expect((await admin.delete(`/departments/${id}`)).status).toBe(409);
    for (const path of [`/classes/${room.id}`, `/departments/${id}`, `/faculties/${facultyId}`])
      expect((await admin.delete(path)).status).toBe(204);
  });

  test('exactly one term is the current one', async () => {
    const admin = await signedIn('admin');
    const [a, b] = [await term(), await term()];
    for (const { id } of [a, b]) expect((await admin.post(`/terms/${id}/current`)).status).toBe(204);
    const { terms } = (await admin.get('/school')).body;
    expect(terms.filter((row: any) => row.current).map((row: any) => row.id)).toEqual([b.id]);
    expect(
      (await admin.post('/terms', { name: 'Wrong', startsOn: '2027-02-01', endsOn: '2027-01-01' })).body.error.fields
        .endsOn
    ).toBeString();
  });
});

test('the password that a test person has is a real one', async () => {
  const user = await person('student');
  expect((await new Browser().post('/auth/sign-in', { login: user.number, password: PASSWORD })).status).toBe(204);
});

test('filters count what each choice would show, and several values of one filter add up', async () => {
  const admin = await signedIn('admin');
  const made = await Promise.all([
    person('student', { name: 'Filtertest One' }),
    person('student', { name: 'Filtertest Two', active: false }),
    person('teacher', { name: 'Filtertest Three', passwordHash: null })
  ]);
  const page = (await admin.get('/people?q=filtertest&role=student')).body;
  expect([
    page.total,
    page.counts['role:student'],
    page.counts['role:teacher'],
    page.counts['state:closed'],
    page.counts['state:noway']
  ]).toEqual([2, 2, 1, 1, 0]);
  expect((await admin.get('/people?q=filtertest&state=closed~noway')).body.total).toBe(2);
  expect((await admin.get('/people?q=one+filtertest')).body.items[0].id).toBe(made[0]!.id);
});

test('a change for many people happens for all of them or for nobody', async () => {
  const admin = await signedIn('admin');
  const some = await Promise.all([person('student'), person('student')]);
  const ids = some.map(one => one.id);
  expect((await admin.patch('/people', { ids: [...ids, 999_999], patch: { active: false } })).status).toBe(404);
  expect((await admin.get(`/people/${ids[0]}`)).body.active).toBe(true);
  expect((await admin.patch('/people', { ids: [...ids, admin.user.id], patch: { active: false } })).status).toBe(400);
  expect((await admin.patch('/people', { ids, patch: { extraMinutes: 15 } })).status).toBe(204);
  expect((await admin.get(`/people/${ids[1]}`)).body.extraMinutes).toBe(15);
});

test('a class gets its codes at once, and each code opens one account', async () => {
  const admin = await signedIn('admin');
  const some = await Promise.all([
    person('student', { passwordHash: null }),
    person('student', { passwordHash: null })
  ]);
  const { codes } = (await admin.post('/people/codes', { ids: some.map(one => one.id), days: 7 })).body;
  expect(new Set(codes.map((row: { code: string }) => row.code)).size).toBe(2);
  const [first, second] = codes;
  expect((await new Browser().post('/auth/code', { login: first.number, code: second.code })).status).toBe(401);
  expect((await new Browser().post('/auth/code', { login: first.number, code: first.code })).status).toBe(204);
});

test('everybody sees their own devices and can sign one of them out', async () => {
  const student = await signedIn('student');
  const phone = new Browser();
  await phone.post('/auth/sign-in', { login: student.user.number, password: PASSWORD });
  const { devices } = (await student.get('/me')).body;
  expect(devices.map((device: { here: boolean }) => device.here).sort()).toEqual([false, true]);
  const other = devices.find((device: { here: boolean }) => !device.here);
  const stranger = await signedIn('student');
  expect((await stranger.delete(`/me/devices/${other.id}`)).status).toBe(404);
  await student.delete(`/me/devices/${other.id}`);
  expect((await phone.get('/me')).status).toBe(401);
});

test('the own page knows the faculty, the department and the class of a student', async () => {
  const admin = await signedIn('admin');
  const faculty = (await admin.post('/faculties', { name: 'Faculty of Maps' })).body;
  const department = (await admin.post('/departments', { name: 'Cartography', facultyId: faculty.id })).body;
  const room = (await admin.post('/classes', { departmentId: department.id, year: 3, section: 'B' })).body;
  const student = await signedIn('student', { classId: room.id });
  expect((await student.get('/me')).body).toMatchObject({
    faculty: 'Faculty of Maps',
    department: 'Cartography',
    year: 3,
    section: 'B'
  });
  expect((await admin.get('/me')).body).toMatchObject({ faculty: null, department: null, year: null });
});
