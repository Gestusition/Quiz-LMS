import { expect, test, type Browser, type Page } from '@playwright/test';

const PASSWORD = 'demo school 2027';
async function signedIn(browser: Browser, login: string, options: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('close', () => expect(problems).toEqual([]));
  await page.goto('/');
  await page.getByLabel('Student number or email').fill(login);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
  return page;
}

test('a teacher makes a quiz, a student takes it, and the grade comes back', async ({ browser }) => {
  const title = `Browser quiz ${Date.now() % 1e6}`;
  const teacher = await signedIn(browser, 'deniz.karaca');
  await teacher.goto('/courses/1?tab=work');
  await teacher.getByRole('button', { name: 'Quiz, worksheet or reading' }).click();
  await teacher.getByRole('dialog').getByLabel('Title').fill(title);
  await teacher.getByRole('button', { name: 'Make a draft' }).click();
  await teacher.waitForURL(/\/work\/\d+/);
  const work = new URL(teacher.url()).pathname;

  await teacher.getByRole('link', { name: 'Write a question' }).first().click();
  await teacher.getByLabel('Question', { exact: true }).fill('What is $1/2 + 1/4$?');
  await teacher.getByLabel('Kind of question').click();
  await teacher.getByRole('option', { name: 'Number' }).click();
  await teacher.getByLabel('Right answer', { exact: true }).fill('0.75');
  await teacher.getByRole('button', { name: 'Add to the quiz' }).click();
  await teacher.waitForURL(/\?question/);
  await teacher.getByRole('link', { name: 'Write a question' }).first().click();
  await teacher.getByLabel('Question', { exact: true }).fill('Why can nobody divide by zero?');
  await teacher.getByLabel('Kind of question').click();
  await teacher.getByRole('option', { name: 'Essay' }).click();
  await teacher.getByRole('button', { name: 'Add to the quiz' }).click();
  await teacher.waitForURL(/\?question/);
  await teacher.getByLabel('Results come').click();
  await teacher.getByRole('option', { name: 'Right after handing in' }).click();
  await expect(teacher.getByText('Saved').first()).toBeVisible();
  await teacher.getByRole('button', { name: 'Publish' }).click();
  await expect(teacher.getByText('Published. Students see it now.')).toBeVisible();

  const student = await signedIn(browser, '20260114');
  await student.goto(work);
  await student.getByRole('button', { name: /^(Start|Go on)$/ }).click();
  await student.waitForURL(/\/exam\//);
  const essay = student.getByLabel('Your answer').and(student.locator('textarea'));
  const number = student.locator('main input');
  await expect(essay.or(number)).toBeVisible();
  const fill = { essay: () => essay.fill('No number times zero gives anything but zero.'), number: () => number.fill('3/4') };
  // The questions come in a different order for everybody.
  const order = await essay.isVisible() ? ['essay', 'number'] as const : ['number', 'essay'] as const;
  await fill[order[0]]();
  await expect(student.getByText(/Saved \d/)).toBeVisible();
  await student.getByRole('button', { name: 'Next' }).last().click();
  await expect(order[1] === 'essay' ? essay : number).toBeVisible();
  await fill[order[1]]();
  // Both answers are still there after the browser loads the page again.
  await student.reload();
  await expect(essay.or(number)).toHaveValue(/3\/4|No number/);
  await student.getByRole('button', { name: 'Next' }).last().click();
  await expect(essay.or(number)).toHaveValue(/3\/4|No number/);
  await student.getByRole('button', { name: 'Hand in' }).last().click();
  await student.getByRole('alertdialog').getByRole('button', { name: 'Hand in' }).click();
  await student.waitForURL(/\/attempts\//);
  await expect(student.getByText('One answer waits for your teacher.')).toBeVisible();

  await teacher.goto('/to-grade');
  await teacher.getByRole('link', { name: title }).click();
  await expect(teacher.getByText('No number times zero')).toBeVisible();
  await teacher.getByRole('textbox', { name: 'Points' }).fill('4');
  await teacher.getByLabel('Comment for the student').fill('Well put.');
  await teacher.keyboard.press('Control+Enter');
  await expect(teacher.getByText('Everything here is graded.')).toBeVisible();
  await student.reload();
  await expect(student.getByText('Well put.')).toBeVisible();
  await teacher.close();
  await student.close();
});

test('the exam keeps answers that are given without a connection', async ({ browser }) => {
  const student = await signedIn(browser, '20260114');
  await student.goto('/work/3');
  await student.getByRole('button', { name: /^(Start|Go on)$/ }).click();
  await student.waitForURL(/\/exam\//);
  const first = student.getByRole('radio').or(student.getByRole('checkbox')).or(student.locator('main input, main textarea')).first();
  const next = student.getByRole('button', { name: 'Next' }).last();
  await expect(next).toBeVisible();
  // Steps to put in order have no such field, so that question is passed over.
  while (!(await first.isVisible())) await next.click();
  await student.context().setOffline(true);
  if (await first.getAttribute('role')) await first.click(); else await first.fill('12');
  await expect(student.getByText(/not saved yet|no connection/i).first()).toBeVisible({ timeout: 15_000 });
  await student.context().setOffline(false);
  await expect(student.getByText('Saved')).toBeVisible({ timeout: 20_000 });

  // Somebody else ends the session in the middle of the exam. The answer waits in the browser and goes out afterwards.
  const { items } = await (await student.request.get(`/api/attempts/${student.url().split('/').pop()}`)).json() as { items: { position: number; content: { kind: string } }[] };
  const { position } = items.find(item => item.content.kind === 'text')!;
  await student.getByRole('button', { name: new RegExp(`Question ${position}\\b`) }).click();
  await expect(student.getByText(`Question ${position} of`)).toBeVisible();
  // The question before fades out first.
  const text = student.getByRole('textbox', { name: 'Your answer', exact: true });
  await expect(student.locator('main').getByRole('textbox')).toHaveCount(1);
  await expect(text).toBeVisible();
  await student.context().clearCookies();
  const words = `kept in the browser ${Date.now()}`;
  await text.fill(words);
  await expect(student.getByRole('heading', { name: 'Sign in' })).toBeVisible({ timeout: 15_000 });
  await student.getByLabel('Student number or email').fill('20260114');
  await student.getByLabel('Password', { exact: true }).fill('demo school 2027');
  const sent = student.waitForResponse(response => response.request().method() === 'PUT' && response.request().postData()?.includes(words) === true && response.ok());
  await student.getByRole('button', { name: 'Sign in', exact: true }).click();
  await sent;
});

test('the window for search finds a week by keyboard, and the menu works on a phone', async ({ browser }) => {
  const teacher = await signedIn(browser, 'deniz.karaca');
  await teacher.keyboard.press('Control+k');
  await teacher.getByRole('combobox', { name: 'Search' }).fill('root finding');
  await expect(teacher.getByRole('option', { name: /Root finding.*week 13/ })).toBeVisible();
  await teacher.keyboard.press('Enter');
  await expect(teacher).toHaveURL(/\/(work|weeks)\/\d+/);
  const phone = await signedIn(browser, '20260114', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  for (const name of ['Calendar', 'Grades', 'Courses', 'Inbox']) {
    const link = phone.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: new RegExp(name) });
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(phone.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await phone.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth')).toBe(true);
  }
});
