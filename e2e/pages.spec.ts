import AxeBuilder from '@axe-core/playwright';
import { ADMIN, expect, giveQuiz, STUDENT, TEACHER, test, TRUTH } from './school';

/** Every page for everybody who may see it. Nothing may go wrong behind it, and everybody has to be able to use it. */
const PAGES: Record<string, string[]> = {
  [STUDENT]: [
    '/',
    '/inbox',
    '/calendar',
    '/grades',
    '/courses',
    '/courses/1',
    '/courses/1?tab=grades',
    '/weeks/13',
    '/work/1',
    '/account'
  ],
  [TEACHER]: [
    '/',
    '/to-grade',
    '/calendar',
    '/courses/1',
    '/courses/1?tab=work',
    '/courses/1?tab=grades',
    '/courses/1?tab=attendance',
    '/courses/1/questions',
    '/courses/1/questions/new',
    '/questions/1',
    '/work/1',
    '/work/1/results',
    '/work/3/live',
    '/shared',
    '/import',
    '/developers'
  ],
  [ADMIN]: ['/', '/people', '/people/5', '/school', '/activity', '/settings', '/import']
};
const LOOKS = {
  'light on a desk': { colorScheme: 'light', viewport: { width: 1280, height: 800 } },
  'dark on a phone': { colorScheme: 'dark', viewport: { width: 390, height: 844 }, hasTouch: true }
} as const;

for (const [login, pages] of Object.entries(PAGES))
  for (const [look, options] of Object.entries(LOOKS))
    test(`${login} can use every page, ${look}`, async ({ as }) => {
      test.slow();
      const { page } = await as(login, { ...options, reducedMotion: 'reduce' });
      for (const address of pages) {
        await test.step(address, async () => {
          await page.goto(address);
          await page.waitForLoadState('networkidle');
          await expect(page).toHaveTitle(/.+ \| Quiz LMS$/);
          await expect(page).not.toHaveTitle(/Not found/);
          await expect(page.getByText('This page broke')).toHaveCount(0);
          // Nothing may stick out at the side.
          expect(await page.evaluate<number>('document.documentElement.scrollWidth - innerWidth')).toBeLessThanOrEqual(
            0
          );
          const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
          expect
            .soft(
              violations.map(({ id, nodes }) => `${id}: ${nodes.map(node => node.target.join(' ')).join(' | ')}`),
              address
            )
            .toEqual([]);
        });
      }
    });

test('nobody gets to the pages of others', async ({ as }) => {
  const { page } = await as(STUDENT);
  for (const address of ['/people', '/settings', '/to-grade', '/courses/1/questions', '/no/such/page']) {
    await page.goto(address);
    await expect(page.getByText('This page does not exist')).toBeVisible();
  }
});

test('a slow connection shows the shape of what comes, from the first moment on', async ({ as }) => {
  const { page } = await as(STUDENT);
  // What the server sends, before any script has run.
  expect(await (await page.request.get('/courses')).text()).toContain('aria-label="Loading"');
  let open = () => {};
  const gate = new Promise<void>(done => (open = done));
  await page.route(/\/api\/(courses|session)$/, async route => {
    await gate;
    await route.continue();
  });
  await page.goto('/courses');
  await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible();
  open();
  await expect(page.getByRole('main').getByRole('link', { name: /Numerical Methods/ })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0);
});

test('somebody who is not signed in does not see the frame of the school', async ({ page }) => {
  expect(await (await page.request.get('/')).text()).not.toContain('aria-label="Loading"');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('the grades do not jump when they arrive', async ({ as }) => {
  const { page } = await as(STUDENT);
  let open = () => {};
  const gate = new Promise<void>(done => (open = done));
  await page.route(/\/api\/courses\/1\/grades$/, async route => {
    await gate;
    await route.continue();
  });
  await page.goto('/courses/1?tab=grades');
  const waiting = page.getByRole('main').getByRole('status', { name: 'Loading' }).locator('.rounded-xl.bg-card');
  await expect(waiting).toHaveCount(2);
  const before = await waiting.first().boundingBox();
  open();
  const exams = page.getByRole('main').locator('section').filter({ hasText: 'Root finding' }).first();
  await expect(exams).toBeVisible();
  const [left, right] = [
    await exams.boundingBox(),
    await page.getByRole('main').locator('section').nth(1).boundingBox()
  ];
  expect(Math.abs(before!.y - left!.y)).toBeLessThanOrEqual(3);
  expect(Math.abs(before!.height - left!.height)).toBeLessThanOrEqual(3);
  // Both boxes stand side by side and are as tall as each other.
  expect(right!.y).toBe(left!.y);
  expect(right!.height).toBe(left!.height);
});

test('on a phone a name can always be read in front of a drawing', async ({ as, newCourse, newStudent }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const quiz = await giveQuiz(teacher, course.id, [TRUTH]);
  // Only what ends today gets the card.
  const closesAt = new Date(new Date().setHours(23, 59, 59)).toISOString();
  await teacher.api.patch(`/work/${quiz.id}`, { closesAt });
  const { page } = await as((await newStudent(course.id)).login, { viewport: { width: 390, height: 844 } });
  const main = page.getByRole('main');
  const box = async (what: ReturnType<typeof main.locator>) => (await what.boundingBox())!;

  // On the card the words and the button stand on one line, on frosted glass.
  await page.goto('/');
  const card = main.locator('section').filter({ has: page.getByRole('button', { name: 'Start' }) });
  await expect(card.getByRole('heading', { name: quiz.title })).toBeVisible();
  const [words, button] = [
    await box(card.getByRole('heading').locator('..')),
    await box(card.getByRole('button', { name: 'Start' }))
  ];
  expect(Math.abs(words.y + words.height / 2 - button.y - button.height / 2)).toBeLessThanOrEqual(2);
  const glass = await box(card.locator('.backdrop-blur-\\[10px\\]'));
  expect(glass.y).toBeLessThan(words.y);

  // On the page before the quiz the drawing ends above the words.
  await page.goto(`/work/${quiz.id}`);
  const title = main.getByRole('heading', { name: quiz.title, exact: true }).last();
  await expect(title).toBeVisible();
  const art = await box(main.locator('canvas').first());
  expect(art.y + art.height).toBeLessThanOrEqual((await box(title)).y + 2);
});
