import { ADMIN, expect, only, PASSWORD, STUDENT, test } from './school';

test('a wrong password is refused, and the right one opens the school', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Student number or email').fill(STUDENT);
  await page.getByLabel('Password', { exact: true }).fill('not the password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('The number or the password is wrong.')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Show the password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
});

test('somebody new comes in with a code and chooses a password', async ({ as, page }) => {
  const admin = await as(ADMIN);
  const login = `n${only('').trim()}`;
  const { id } = await admin.api.post('/people', { role: 'student', number: login, name: 'Nora New' });
  await admin.page.goto(`/people/${id}`);
  await admin.page.getByRole('button', { name: /code/i }).first().click();
  const code = await admin.page
    .getByRole('dialog')
    .getByText(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/)
    .first()
    .innerText();

  await page.goto('/');
  await page.getByRole('button', { name: /code/i }).first().click();
  await page.getByLabel('Student number or email').fill(login);
  await page.getByLabel('Code').fill(code);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByLabel('New password', { exact: true }).fill('a long new password');
  await page
    .getByRole('button', { name: /password|go on|save/i })
    .last()
    .click();
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
});

test('the picture of the account opens the theme and the way out', async ({ as }) => {
  const { page } = await as(STUDENT, { colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Your account' }).click();
  const html = page.locator('html');
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect(html).toHaveClass(/dark/);
  // The choice is still there after the page is loaded again.
  await page.reload();
  await expect(html).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Your account' }).click();
  await page.getByRole('menuitemradio', { name: 'System' }).click();
  await expect(html).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveClass(/dark/);
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('the drawing at the door always moves, also for somebody who comes back', async ({ page }) => {
  const picture = () =>
    page
      .locator('canvas')
      .first()
      .evaluate(canvas => (canvas as unknown as { toDataURL(): string }).toDataURL());
  await page.goto('/');
  for (const _visit of [1, 2]) {
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.waitForTimeout(2000);
    const first = await picture();
    await page.waitForTimeout(400);
    expect(await picture()).not.toBe(first);
    await page.reload();
  }
});
