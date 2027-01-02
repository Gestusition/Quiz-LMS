import AxeBuilder from '@axe-core/playwright';
import { ADMIN, expect, giveQuiz, startQuiz, STUDENT, TEACHER, test, TRUTH } from './school';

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
  const { page } = await as((await newStudent(course.id)).login, { viewport: { width: 390, height: 844 } });
  const main = page.getByRole('main');
  const box = async (what: ReturnType<typeof main.locator>) => (await what.boundingBox())!;

  // On the first page, and on the page before the quiz, the drawing ends above the words.
  // A quiz that has begun is always at the top, at any time of the day.
  await startQuiz(page, quiz.id);
  await page.goto('/');
  const first = main.getByRole('heading', { name: quiz.title });
  await expect(first).toBeVisible();
  const drawing = await box(main.locator('canvas').first());
  expect(drawing.y + drawing.height).toBeLessThanOrEqual((await box(first)).y + 2);

  await page.goto(`/work/${quiz.id}`);
  const title = main.getByRole('heading', { name: quiz.title, exact: true }).last();
  await expect(title).toBeVisible();
  const art = await box(main.locator('canvas').first());
  expect(art.y + art.height).toBeLessThanOrEqual((await box(title)).y + 2);
});

test('the shortcuts carry the name of the key on this computer, and both of them work', async ({ as }) => {
  const { page } = await as(TEACHER);
  for (const [platform, name, key] of [
    ['MacIntel', '⌘', 'Meta+k'],
    ['Win32', 'Ctrl', 'Control+k']
  ] as const) {
    await page.addInitScript(platform => {
      const own = navigator;
      Object.defineProperty(own, 'platform', { get: () => platform, configurable: true });
      Object.defineProperty(own, 'userAgentData', { get: () => undefined, configurable: true });
    }, platform);
    await page.goto('/');
    await expect(page.getByTitle(`${name} K`)).toContainText(`${name}K`);
    await page.keyboard.press(key);
    await expect(page.getByRole('combobox', { name: 'Search' })).toBeVisible();
    await page.keyboard.press('Escape');
  }
});

test('a teacher gets around on a phone', async ({ as }) => {
  const { page } = await as(TEACHER, { viewport: { width: 360, height: 740 }, hasTouch: true });
  await page.goto('/');
  // A finger may hit anywhere on a line, and the button in it still does its own thing.
  const needs = page.getByRole('group', { name: 'What needs you' });
  const line = needs.locator('> div').first();
  await expect(line).toBeVisible();
  // Not where the bar floats over the page.
  await page.evaluate(
    `document.querySelector('[aria-label="What needs you"] > div').scrollIntoView({ block: 'center' })`
  );
  const { x, y, height } = (await line.boundingBox())!;
  await page.touchscreen.tap(x + 3, y + height - 6);
  await expect(page).toHaveURL(/\/(grade|inbox|attempts)\//);

  // The assistant covers the page here, so it does not come back by itself.
  await page.goto('/');
  await page.getByRole('button', { name: 'Assistant' }).click();
  await expect(page.getByRole('dialog', { name: 'Assistant' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Assistant' })).toHaveCount(0);

  await page.goto('/calendar');
  const title = page.getByRole('heading', { level: 1 });
  await expect(page.getByRole('button', { name: 'Today', exact: true })).toHaveCount(0);
  const now = await title.textContent();
  for (let week = 0; week < 5; week++) await page.getByRole('button', { name: 'After' }).click();
  await expect(title).not.toHaveText(now!);
  expect(
    await page.evaluate<number>('(h => h.scrollWidth - h.clientWidth)(document.querySelector("h1"))')
  ).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(title).toHaveText(now!);
});

test('the bar of a phone is pulled to a place, and covers nothing', async ({ as }) => {
  const { page } = await as(STUDENT, { viewport: { width: 393, height: 760 }, hasTouch: true });
  await page.goto('/');
  const bar = page.getByRole('navigation', { name: 'Menu' });
  const middle = async (name: string) => {
    const { x, y, width, height } = (await bar.getByRole('link', { name }).boundingBox())!;
    return [x + width / 2, y + height / 2] as const;
  };
  // The lens comes a little after the page.
  await page.waitForLoadState('networkidle');
  await expect(bar.locator('canvas')).toBeAttached({ timeout: 20_000 });
  // Without WebGL there is no lens, and the bar only takes a tap.
  if (await page.evaluate<boolean>("Boolean(document.createElement('canvas').getContext('webgl2'))")) {
    await page.mouse.move(...(await middle('Home')));
    await page.mouse.down();
    await page.mouse.move(...(await middle('Calendar')), { steps: 12 });
    await expect(page).toHaveURL(/\/$/);
    await page.mouse.up();
  } else await bar.getByRole('link', { name: 'Calendar' }).tap();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(bar.getByRole('link', { name: 'Calendar' })).toHaveAttribute('aria-current', 'page');

  // The last line of a long page can be read above it.
  await page.goto('/courses/1?tab=people');
  const last = page.getByRole('main').getByText('Zeynep Kaya');
  await last.scrollIntoViewIfNeeded();
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 9000);
  await expect.poll(async () => (await last.boundingBox())!.y + 20).toBeLessThan((await bar.boundingBox())!.y);

  // Where a page has something of its own down there, the bar makes room.
  await page.goto('/inbox');
  await page.getByRole('main').locator('a[href^="/inbox/"]').first().click();
  await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
  await expect(bar).toHaveCount(0);
});

test('it can be installed as an app, under the name of the school', async ({ as }) => {
  const { page, api } = await as(STUDENT);
  await page.goto('/');
  const address = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await page.request.get(address!)).json();
  const { schoolName } = await api.get('/session');
  expect(manifest).toMatchObject({ name: schoolName, display: 'standalone', start_url: '/' });
  for (const { src, sizes } of manifest.icons) {
    const picture = await (await page.request.get(src)).body();
    expect(`${picture.readUInt32BE(16)}x${picture.readUInt32BE(20)}`).toBe(sizes);
  }
});
