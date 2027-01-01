import { readFile } from 'node:fs/promises';
import { ADMIN, expect, only, STUDENT, test } from './school';

test('a table is read in without its wrong row, which is corrected later', async ({ as }) => {
  const { page } = await as(ADMIN);
  const number = `t${only('').trim()}`;
  await page.goto('/import');
  await page.getByText('paste them here').waitFor();
  const table = `Number\tName\tRole\n${number}a\tGood Row\tstudent\n${number}b\tBad Row\tpilot`;
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from(table) });
  await expect(page.getByText('Use student, teacher or admin.')).toBeVisible();
  await page.getByRole('button', { name: 'Read in without the 1 wrong' }).click();
  await page.getByText('1 row left out').first().click();
  await page.getByRole('button', { name: 'Correct them' }).click();
  await page.getByLabel('Row 1, Role').fill('student');
  await page.getByRole('button', { name: 'Read in', exact: true }).click();
  await expect(page.getByText('1 new, 0 changed, 0 known already.', { exact: true })).toBeVisible();
  await page.goto(`/people?q=${number}`);
  await expect(page.getByText('Good Row').first()).toBeVisible();
  await expect(page.getByText('Bad Row').first()).toBeVisible();
});

test('a block keeps somebody out of a course until it is lifted', async ({ as, newStudent }) => {
  const admin = await as(ADMIN);
  const somebody = await newStudent(1);
  const student = await as(somebody.login);
  await student.page.goto('/courses/1');
  await expect(student.page.getByText('Root finding').first()).toBeVisible();
  const { id } = somebody;
  await admin.api.post(`/people/${id}/blocks`, { kind: 'course', courseId: 1, reason: 'Fees are missing' });
  await student.page.reload();
  await expect(student.page.getByText('Root finding')).toHaveCount(0);
  await admin.page.goto(`/people/${id}`);
  await expect(admin.page.getByText('Fees are missing').first()).toBeVisible();
  await admin.page.getByRole('button', { name: /^Lift/ }).first().click();
  await expect(admin.page.getByRole('button', { name: /^Lift/ })).toHaveCount(0);
  await student.page.reload();
  await expect(student.page.getByText('Root finding').first()).toBeVisible();
});

test('somebody is erased only after the number is typed in', async ({ as, newStudent }) => {
  const { page } = await as(ADMIN);
  const { id, login, name } = await newStudent();
  await page.goto(`/people/${id}`);
  await page.getByRole('button', { name: 'Erase', exact: true }).click();
  const erase = page.getByRole('button', { name: 'Erase for good' });
  await expect(erase).toBeDisabled();
  await page.getByLabel(/^Type/).fill(login);
  await erase.click();
  await page.waitForURL(/\/people$/);
  await page.goto(`/people?q=${login}`);
  await expect(page.getByText(name)).toHaveCount(0);
});

test('the log shows failed sign-ins apart from the changes', async ({ as, newStudent, playwright, baseURL }) => {
  const { page } = await as(ADMIN);
  const { login, name } = await newStudent();
  const stranger = await playwright.request.newContext({ baseURL });
  for (let count = 0; count < 2; count += 1)
    expect((await stranger.post('/api/auth/sign-in', { data: { login, password: 'guess' } })).status()).toBe(401);
  await stranger.dispose();
  await page.goto('/activity');
  await expect(page.getByText('added a person').first()).toBeVisible();
  await expect(page.getByText(`A wrong password for ${name}`)).toHaveCount(0);
  await page.getByText('Failed sign-ins').click();
  await expect(page.getByText(`A wrong password for ${name}`)).toBeVisible();
  await expect(page.getByText(/^2 times from/).first()).toBeVisible();
});

test('the own page tells who somebody is, cuts a picture and gives the data out', async ({ as }) => {
  const { page } = await as(STUDENT);
  await page.goto('/account');
  for (const text of ['Engineering', 'Computer Engineering', '2A'])
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  const picture = await page.screenshot();
  await page.locator('input[type=file]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: picture });
  const window = page.getByRole('group', { name: /Move the picture/ });
  await window.focus();
  for (let count = 0; count < 4; count += 1) await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Larger' }).click();
  await page.getByRole('button', { name: 'Use it' }).click();
  await expect(page.getByRole('button', { name: 'Change your picture' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download' }).click();
  const file = await (await download).path();
  expect((await readFile(file)).subarray(0, 2).toString()).toBe('PK');
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Add a picture of yourself' })).toBeVisible();
});
