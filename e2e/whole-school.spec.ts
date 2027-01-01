import { ADMIN, expect, STUDENT, test, TEACHER } from './school';

/** What everybody in the school feels. These run alone, after all others. */
test.describe.configure({ mode: 'serial' });

test('maintenance keeps everybody out except admins', async ({ as }) => {
  const [admin, student] = [await as(ADMIN), await as(STUDENT)];
  await admin.page.goto('/settings');
  await admin.page.getByLabel('What people read').fill('We are back at 18:00.');
  await admin.page.getByLabel('Quiz LMS is closed').click();
  await admin.page.getByRole('button', { name: 'Save' }).click();
  await expect(admin.page.getByText('Saved').first()).toBeVisible();
  try {
    await student.page.goto('/');
    await expect(student.page.getByText('We are back at 18:00.')).toBeVisible();
    await admin.page.goto('/people');
    await expect(admin.page.getByText('Elif Aydın').first()).toBeVisible();
  } finally {
    await admin.api.patch('/settings', { maintenance: { on: false, message: '' } });
  }
  await student.page.reload();
  await expect(student.page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
});

test('the next term starts, and the courses of this one move to the earlier ones', async ({ as }) => {
  const [admin, teacher] = [await as(ADMIN), await as(TEACHER)];
  const { terms } = await admin.api.get('/school');
  const now = terms.find((term: { current: boolean }) => term.current);
  const next = terms.find((term: { name: string }) => term.name === 'Spring term');
  await admin.api.post(`/terms/${next.id}/current`);
  try {
    await teacher.page.goto('/courses');
    await expect(teacher.page.getByText('No courses in this term')).toBeVisible();
    await teacher.page.getByText('Earlier terms').click();
    await expect(teacher.page.getByRole('link', { name: /Numerical Methods/ }).last()).toBeVisible();
  } finally {
    await admin.api.post(`/terms/${now.id}/current`);
  }
});
