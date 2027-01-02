import { ADMIN, expect, giveQuiz, startQuiz, STUDENT, TEACHER, test, TRUTH } from './school';

/** The first page of everybody. */

test('the figures of the school change the drawing, and a day can be read with the keys', async ({ as }) => {
  const { page } = await as(ADMIN);
  await page.goto('/');
  const figures = page.getByRole('tablist', { name: 'Figures of the school' });
  await expect(figures.getByRole('tab')).toHaveCount(4);
  const days = page.getByRole('slider');
  await expect(days).toHaveAccessibleName('Handed in, day by day');
  await figures.getByRole('tab', { name: 'There in lectures' }).click();
  await expect(days).toHaveAccessibleName('There in lectures, day by day');
  await days.focus();
  const before = await days.getAttribute('aria-valuetext');
  await page.keyboard.press('ArrowLeft');
  await expect(days).not.toHaveAttribute('aria-valuetext', before!);
  await page.getByRole('tab', { name: 'Term' }).click();
  await expect(figures.getByText(/^since /).first()).toBeVisible();
});

test('an admin hides what is fine, and brings it back', async ({ as }) => {
  const { page } = await as(ADMIN);
  await page.goto('/');
  const needs = page.getByRole('group', { name: 'What needs you' });
  await expect(needs.getByRole('link', { name: 'There is only one admin', exact: true })).toBeVisible();
  await needs.getByRole('button', { name: 'Hide: There is only one admin' }).click({ force: true });
  await expect(needs.getByRole('link', { name: 'There is only one admin', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show 1 hidden' }).click();
  await needs.getByRole('button', { name: 'Show again: There is only one admin' }).click({ force: true });
  await expect(page.getByRole('button', { name: /hidden/ })).toHaveCount(0);
});

test('many things that need somebody scroll inside their frame', async ({ as }) => {
  const { page } = await as(TEACHER);
  await page.route(/\/api\/to-grade$/, async route => {
    const [first] = await (await route.fetch()).json();
    await route.fulfill({ json: Array.from({ length: 12 }, (_, index) => ({ ...first, questionId: 9000 + index })) });
  });
  await page.goto('/');
  const needs = page.getByRole('group', { name: 'What needs you' });
  const buttons = needs.getByRole('link', { name: /^Grade / });
  await expect(buttons).toHaveCount(12);
  expect((await needs.boundingBox())!.height).toBeLessThan(260);
  await expect(buttons.last()).not.toBeInViewport();
  await buttons.last().scrollIntoViewIfNeeded();
  await expect(buttons.last()).toBeInViewport();
});

test('a teacher sees on the first page how far a student is, and the student goes on from there', async ({
  as,
  newCourse,
  newStudent
}) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher, 'Course for the first page');
  const quiz = await giveQuiz(teacher, course.id, [TRUTH, { ...TRUTH, prompt: 'Is $2 > 1$?' }]);
  const student = await newStudent(course.id);
  const { page } = await as(student.login);
  await startQuiz(page, quiz.id);
  await page.getByRole('radio', { name: 'True' }).first().click();
  await expect(page.getByText(/Saved \d/)).toBeVisible();

  await teacher.page.goto('/');
  // The demo has a quiz that runs as well, so there is one to choose.
  await teacher.page.getByRole('tab', { name: quiz.title }).click();
  await expect(teacher.page.getByRole('heading', { name: quiz.title })).toBeVisible();
  await expect(teacher.page.getByRole('img', { name: 'Answers of 1 people to 2 questions' })).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('heading', { name: quiz.title })).toBeVisible();
  await page.getByRole('button', { name: 'Go on' }).click();
  await page.waitForURL(/\/exam\//);
});

test('a student finds the week, the courses and the results on the first page', async ({ as }) => {
  const { page } = await as(STUDENT);
  await page.goto('/');
  const week = page.getByRole('region', { name: 'The next seven days' });
  await expect(week.getByRole('listitem')).toHaveCount(7);
  await expect(page.getByRole('group', { name: 'Your courses' }).getByRole('link')).toHaveCount(4);
  await page
    .getByRole('group', { name: 'New results' })
    .getByRole('link', { name: /Root finding worksheet/ })
    .click();
  await expect(page.getByText('8.5', { exact: false }).first()).toBeVisible();
  await page.getByRole('link', { name: 'My work' }).first().click();
  await expect(page.getByRole('tab', { name: /To do/ })).toBeVisible();
});

test('the first pages fit into a screen of 1920 x 1080 at 125 percent', async ({ as }) => {
  // What is left of it under the bars of the browser and the system.
  const viewport = { width: 1536, height: 730 };
  for (const login of [ADMIN, TEACHER, STUDENT]) {
    const { page } = await as(login, { viewport });
    await page.goto('/');
    await expect(page.getByRole('main').getByRole('group').first()).toBeVisible();
    await page.waitForTimeout(300);
    const [all, seen] = await page
      .getByRole('main')
      .locator('> :last-child')
      .evaluate(body => {
        const { scrollHeight, clientHeight } = body as unknown as Record<'scrollHeight' | 'clientHeight', number>;
        return [scrollHeight, clientHeight];
      });
    expect(all, login).toBeLessThanOrEqual(seen!);
  }
});

test('a student with several quizzes on one day can choose between them', async ({ as, newCourse, newStudent }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const [one, two] = [
    await giveQuiz(teacher, course.id, [TRUTH]),
    await giveQuiz(teacher, course.id, [TRUTH, { ...TRUTH, prompt: 'Is $2 > 1$?' }])
  ];
  const { page } = await as((await newStudent(course.id)).login);
  // Both have begun, so both belong to today at any time of the day.
  await startQuiz(page, one.id);
  await startQuiz(page, two.id);
  await page.goto('/');
  const choice = page.getByRole('tablist', { name: 'Quizzes of today' });
  await expect(choice.getByRole('tab')).toHaveCount(2);
  for (const quiz of [two, one]) {
    await choice.getByRole('tab', { name: quiz.title }).click();
    await expect(page.getByRole('heading', { name: quiz.title })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Go on' }).click();
  await page.waitForURL(/\/exam\//);
});
