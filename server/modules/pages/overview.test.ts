import { expect, test } from 'bun:test';
import { course, person, signedIn, term } from '../../test/harness';
import { db } from '../../db';
import { courseMembers, work } from '../../db/schema';

interface Row {
  key: string;
  level: string;
}
test('the overview names what is wrong right now, and forgets it when it is repaired', async () => {
  const [admin, teacher] = await Promise.all([signedIn('admin'), signedIn('teacher')]);
  const keys = async () => (await admin.get('/overview')).body.findings.map((row: Row) => row.key) as string[];
  expect(await keys()).toContain('term:none');
  const { id: termId } = await term({ current: true, endsOn: '2099-01-01' });
  const { id } = await course({ students: [await person('student')] }, { termId });
  await db.insert(work).values({ courseId: id, kind: 'quiz', title: 'Nothing in it', publishedAt: new Date() });
  const before = (await admin.get('/overview')).body;
  expect(before.findings.slice(0, 2).every((row: Row) => row.level === 'wrong')).toBe(true);
  expect(await keys()).toEqual(expect.arrayContaining([`course:teacher:${id}`, 'admins:one']));
  expect((await keys()).some(key => key.startsWith('quiz:empty:'))).toBe(true);
  expect(before.days).toHaveLength(28);

  await db.insert(courseMembers).values({ courseId: id, userId: teacher.user.id, role: 'teacher' });
  expect(await keys()).not.toContain(`course:teacher:${id}`);
  await admin.post('/overview/ignore', { key: 'admins:one', ignore: true });
  const after = (await admin.get('/overview')).body;
  expect(after.ignored.map((row: Row) => row.key)).toEqual(['admins:one']);
  expect((await teacher.get('/overview')).status).toBe(403);
});
