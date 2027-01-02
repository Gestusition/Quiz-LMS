import { Browser, course, person, signedIn, term } from '../../test/harness';
import { describe, expect, test } from 'bun:test';
import { readdir } from 'node:fs/promises';
import { config } from '../../config';

const PAST = '2026-01-05T09:00:00+03:00';
const FUTURE = '2099-01-05T09:00:00+03:00';
const WEEK = {
  title: 'Root finding',
  summary: 'Where is zero?',
  body: 'Secret text',
  startsOn: '2026-12-28',
  endsOn: '2026-12-31'
};
const stored = () => readdir(config.uploadDir).then(list => list.length);

const setUp = async () => {
  const [teacher, student] = [await signedIn('teacher'), await signedIn('student')];
  const made = await course({ teacher: teacher.user, students: [student.user] });
  return { teacher, student, course: made, path: `/courses/${made.id}` };
};
const file = (name: string, content = 'hello', type = 'text/html') => {
  const form = new FormData();
  form.append('files', new File([content], name, { type }));
  return form;
};

describe('who sees a course', () => {
  test('members only, and students not before it is published', async () => {
    const { teacher, student, path } = await setUp();
    const stranger = await signedIn('teacher');
    expect((await stranger.get(path)).status).toBe(404);
    expect((await stranger.patch(path, { title: 'Mine' })).status).toBe(404);
    expect((await student.patch(path, { title: 'Mine' })).status).toBe(403);
    await teacher.patch(path, { published: false });
    expect((await student.get(path)).status).toBe(404);
    expect((await student.get('/courses')).body).toEqual([]);
  });

  test('somebody who was taken out loses access, and adding them again brings it back', async () => {
    const { teacher, student, path } = await setUp();
    expect((await teacher.delete(`${path}/people/${student.user.id}`)).status).toBe(204);
    expect((await student.get(path)).status).toBe(404);
    expect((await teacher.post(`${path}/people`, { userIds: [student.user.id] })).body).toEqual({ added: 1 });
    expect((await teacher.post(`${path}/people`, { userIds: [student.user.id] })).body).toEqual({ added: 0 });
    expect((await student.get(path)).status).toBe(200);
  });

  test('a course keeps a teacher, and a student cannot be added as one', async () => {
    const { teacher, student, path } = await setUp();
    expect((await teacher.delete(`${path}/people/${teacher.user.id}`)).status).toBe(400);
    expect((await teacher.post(`${path}/people`, { userIds: [student.user.id], role: 'teacher' })).status).toBe(400);
  });

  test('classmates see names but no numbers or emails', async () => {
    const { teacher, student, path } = await setUp();
    const other = await person('student', { email: 'private@uni.example' });
    await teacher.post(`${path}/people`, { userIds: [other.id] });
    const seen = (await student.get(`${path}/people`)).body.find((row: any) => row.id === other.id);
    expect(seen).toMatchObject({ name: other.name, number: null, email: null, lastSeenAt: null });
    expect(JSON.stringify((await teacher.get(`${path}/people`)).body)).toContain('private@uni.example');
  });
});

describe('weeks', () => {
  test('before a week opens, students see its title and nothing else', async () => {
    const { teacher, student, path } = await setUp();
    const { id } = (await teacher.post(`${path}/weeks`, { ...WEEK, opensAt: FUTURE })).body;
    const [listed] = (await student.get(path)).body.weeks;
    expect(listed).toMatchObject({ title: WEEK.title, open: false, summary: '' });
    expect((await student.get(`/weeks/${id}`)).status).toBe(404);
    await teacher.patch(`/weeks/${id}`, { opensAt: PAST });
    expect((await student.get(`/weeks/${id}`)).body.body).toBe('Secret text');
    expect((await student.patch(`/weeks/${id}`, { title: 'x' })).status).toBe(403);
  });

  test('deleting one moves the later weeks up', async () => {
    const { teacher, path } = await setUp();
    const ids = [];
    for (const title of ['One', 'Two', 'Three', 'Four'])
      ids.push((await teacher.post(`${path}/weeks`, { ...WEEK, title })).body.id);
    expect((await teacher.delete(`/weeks/${ids[1]}`)).status).toBe(204);
    const { weeks } = (await teacher.get(path)).body;
    expect(weeks.map((week: any) => [week.number, week.title])).toEqual([
      [1, 'One'],
      [2, 'Three'],
      [3, 'Four']
    ]);
  });

  test('two weeks added at the same moment get different numbers', async () => {
    const { teacher, path } = await setUp();
    const answers = await Promise.all(Array.from({ length: 5 }, () => teacher.post(`${path}/weeks`, WEEK)));
    expect(answers.map(answer => answer.body.number).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  test('a change that leaves the end before the start is refused', async () => {
    const { teacher, path } = await setUp();
    const { id } = (await teacher.post(`${path}/weeks`, WEEK)).body;
    expect((await teacher.patch(`/weeks/${id}`, { endsOn: '2026-01-01' })).status).toBe(400);
  });
});

describe('materials', () => {
  test('a file reaches students only when its week is open', async () => {
    const { teacher, student, path } = await setUp();
    const { id } = (await teacher.post(`${path}/weeks`, { ...WEEK, opensAt: FUTURE })).body;
    const week = await teacher.post(`/weeks/${id}/files`, file('Ders notu ş.pdf', '%PDF-1.7', 'application/pdf'));
    expect(week.status).toBe(201);
    const [material] = week.body.materials;
    expect(material).toMatchObject({ title: 'Ders notu ş', mime: 'application/pdf' });
    expect((await student.get(`/files/${material.fileId}`)).status).toBe(404);
    expect((await new Browser().get(`/files/${material.fileId}`)).status).toBe(401);
    await teacher.patch(`/weeks/${id}`, { opensAt: PAST });
    const got = await student.get(`/files/${material.fileId}`);
    expect(got.body).toBe('%PDF-1.7');
    expect(got.headers.get('content-disposition')).toContain(encodeURIComponent('Ders notu ş.pdf'));
  });

  test('an uploaded text that pretends to be a web page is downloaded, never shown', async () => {
    const { teacher, path } = await setUp();
    const { id } = (await teacher.post(`${path}/weeks`, WEEK)).body;
    const [material] = (await teacher.post(`/weeks/${id}/files`, file('notes.txt', '<script>alert(1)</script>'))).body
      .materials;
    const { headers } = await teacher.get(`/files/${material.fileId}`);
    expect(headers.get('content-type')).toStartWith('text/plain');
    expect(headers.get('content-disposition')).toStartWith('attachment');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect((await teacher.post(`/weeks/${id}/files`, file('page.html'))).status).toBe(400);
  });

  test('a student cannot upload, and nothing stays on the disk', async () => {
    const { teacher, student, path } = await setUp();
    const { id } = (await teacher.post(`${path}/weeks`, { ...WEEK, opensAt: PAST })).body;
    const before = await stored();
    expect((await student.post(`/weeks/${id}/files`, file('x.pdf'))).status).toBe(403);
    expect(await stored()).toBe(before);
  });

  test('links must be web addresses', async () => {
    const { teacher, path } = await setUp();
    const { id } = (await teacher.post(`${path}/weeks`, WEEK)).body;
    expect((await teacher.post(`/weeks/${id}/links`, { title: 'x', url: 'javascript:alert(1)' })).status).toBe(400);
    expect((await teacher.post(`/weeks/${id}/links`, { title: 'x', url: 'https://example.com' })).status).toBe(201);
  });

  test('marking something as read is personal', async () => {
    const { teacher, student, path } = await setUp();
    const { id } = (await teacher.post(`${path}/weeks`, { ...WEEK, opensAt: PAST })).body;
    const [material] = (await teacher.post(`/weeks/${id}/links`, { title: 'x', url: 'https://example.com' })).body
      .materials;
    expect((await student.put(`/materials/${material.id}/done`, { done: true })).status).toBe(204);
    expect((await student.get(path)).body.weeks[0]).toMatchObject({ materials: 1, done: 1 });
    expect((await teacher.get(path)).body.weeks[0]).toMatchObject({ materials: 1, done: 0 });
  });
});

describe('copying a course', () => {
  test('moves the dates by whole weeks, hides the weeks and shares the files', async () => {
    const { teacher, student, course: source, path } = await setUp();
    const { id } = (
      await teacher.post(`${path}/weeks`, { ...WEEK, startsOn: '2026-12-28', endsOn: '2027-01-01', opensAt: PAST })
    ).body;
    const [material] = (await teacher.post(`/weeks/${id}/files`, file('a.pdf', 'shared'))).body.materials;
    const next = await term({ startsOn: '2027-02-08', endsOn: '2027-06-04' });
    const copy = await teacher.post(`${path}/copy`, { termId: next.id });
    expect(copy.status).toBe(201);
    const { body } = await teacher.get(`/courses/${copy.body.id}`);
    expect(body).toMatchObject({ code: source.code, published: false, students: 0 });
    expect(body.weeks[0]).toMatchObject({ startsOn: '2027-05-03', endsOn: '2027-05-07', opensAt: null });
    expect((await student.get(`/courses/${copy.body.id}`)).status).toBe(404);

    // The file stays as long as one of the two courses needs it.
    const before = await stored();
    await teacher.delete(`/materials/${material.id}`);
    expect((await teacher.get(`/files/${material.fileId}`)).body).toBe('shared');
    const [other] = (await teacher.get(`/weeks/${body.weeks[0].id}`)).body.materials;
    await teacher.delete(`/materials/${other.id}`);
    expect(await stored()).toBe(before - 1);
    expect((await teacher.post(`${path}/copy`, { termId: next.id })).status).toBe(409);
  });
});

test('a course takes no more students than it has places, also when two people add at once', async () => {
  const { teacher, path } = await setUp();
  await teacher.patch(path, { capacity: 3 });
  const more = await Promise.all(Array.from({ length: 4 }, () => person('student')));
  const both = await Promise.all(
    [
      [0, 1],
      [2, 3]
    ].map(pair => teacher.post(`${path}/people`, { userIds: pair.map(index => more[index]!.id) }))
  );
  expect(both.map(answer => answer.status).sort()).toEqual([201, 409]);
  expect((await teacher.get(path)).body.students).toBe(3);
});

test('a course can have letter grades of its own', async () => {
  const { teacher, path } = await setUp();
  expect((await teacher.patch(path, { letters: [{ letter: 'Pass', from: 50 }] })).status).toBe(400);
  expect(
    (
      await teacher.patch(path, {
        letters: [
          { letter: 'Pass', from: 50 },
          { letter: 'Fail', from: 0 }
        ]
      })
    ).status
  ).toBe(200);
  expect((await teacher.get(`${path}/gradebook`)).body.letters[0].letter).toBe('Pass');
});

test('a course without a wish for its drawing gets any of them, and a teacher can choose another one', async () => {
  const teacher = await signedIn('teacher');
  const { id: termId } = await term();
  const make = async (index: number, wish = {}) => {
    const made = await teacher.post('/courses', { code: `LOOK${index}`, title: 'Look', termId, ...wish });
    expect(made.status).toBe(201);
    return (await teacher.get(`/courses/${made.body.id}`)).body;
  };
  const courses = await Promise.all(Array.from({ length: 24 }, (_, index) => make(index)));
  expect(new Set(courses.map(course => course.art)).size).toBeGreaterThan(3);
  expect(new Set(courses.map(course => course.tone)).size).toBeGreaterThan(1);

  const chosen = await make(99, { art: 'helix', tone: 'ink' });
  expect(chosen).toMatchObject({ art: 'helix', tone: 'ink' });
  await teacher.patch(`/courses/${chosen.id}`, { art: 'galaxy', tone: 'own' });
  expect((await teacher.get(`/courses/${chosen.id}`)).body).toMatchObject({ art: 'galaxy', tone: 'own' });
  expect((await teacher.patch(`/courses/${chosen.id}`, { art: 'unicorn' })).status).toBe(400);
});
