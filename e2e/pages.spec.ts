import AxeBuilder from '@axe-core/playwright';
import { ADMIN, expect, STUDENT, TEACHER, test } from './school';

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
