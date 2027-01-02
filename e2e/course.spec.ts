import { expect, only, test, TEACHER } from './school';

test('a week is written, and students see it', async ({ as, newCourse, newStudent }) => {
  const { page, api } = await as(TEACHER);
  const course = await newCourse({ page, api });
  await page.goto(`/courses/${course.id}`);
  await page.getByRole('button', { name: 'Add a week' }).click();
  await page.waitForURL(/\/weeks\/\d+/);
  const title = only('Splines');
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('In one sentence').fill('Smooth curves through many points');
  const text = page.getByLabel('Text', { exact: true });
  if (!(await text.isVisible())) await page.getByRole('button', { name: 'Edit the text' }).click();
  await text.fill('## What it is\n\nPieces that fit: $S_i(x_i) = S_{i-1}(x_i)$');
  await expect(page.getByText('Saved').first()).toBeVisible();
  const student = await as((await newStudent(course.id)).login);
  await student.page.goto(`/courses/${course.id}`);
  // Until the teacher shows it, students read only its title.
  await expect(async () => {
    await student.page.reload();
    await expect(student.page.getByText(title).first()).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await expect(student.page.getByRole('link', { name: title })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show now' }).click();
  const week = student.page.getByRole('link', { name: title }).last();
  await expect(async () => {
    await student.page.reload();
    await expect(week).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await week.click();
  await expect(student.page.getByRole('heading', { name: 'What it is' })).toBeVisible();
  await expect(student.page.locator('.katex').first()).toBeVisible();
});

test('students check in with the code from the screen', async ({ as, newCourse, newStudent }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const student = await as((await newStudent(course.id)).login);
  await teacher.page.goto(`/courses/${course.id}?tab=attendance`);
  await teacher.page.getByRole('button', { name: "Today's lecture" }).click();
  await teacher.page.getByRole('button', { name: 'Code' }).first().click();
  const code = await teacher.page
    .getByText(/^[A-Z0-9]{4}$/)
    .first()
    .innerText();
  await student.page.goto(`/courses/${course.id}?tab=attendance`);
  await student.page.getByLabel(/Type the code/).fill(code);
  await student.page.getByRole('button', { name: 'I am here' }).click();
  await expect(student.page.getByText('You are marked as here.')).toBeVisible();
});

test('a question of a student is answered, and then the talk is closed', async ({ as, newCourse, newStudent }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const student = await as((await newStudent(course.id)).login);
  const title = only('Why');
  const { id } = await student.api.post('/threads', {
    kind: 'question',
    courseId: course.id,
    title,
    body: 'Does it stop?'
  });
  await teacher.page.goto('/inbox');
  await teacher.page.getByRole('link', { name: title }).first().click();
  await teacher.page.waitForURL(new RegExp(`/inbox/${id}$`));
  await expect(teacher.page.getByText('Does it stop?').last()).toBeVisible();
  await teacher.page.getByRole('textbox').last().fill('When the slope is zero.');
  await teacher.page
    .getByRole('button', { name: /Send|Answer/ })
    .last()
    .click();
  await student.page.goto(`/inbox/${id}`);
  await expect(student.page.getByText('When the slope is zero.').last()).toBeVisible();
  await teacher.api.patch(`/threads/${id}`, { open: false });
  await student.page.reload();
  await expect(student.page.getByText('When the slope is zero.').last()).toBeVisible();
  await expect(student.page.getByRole('button', { name: 'Send' })).toHaveCount(0);
});

test('courses of an earlier term stand on their own and can still be read', async ({ as, newStudent }) => {
  const admin = await as('pelin.oz');
  const teacher = await as(TEACHER);
  const name = only('Spring 2026');
  const term = await admin.api.post('/terms', { name, startsOn: '2026-02-09', endsOn: '2026-05-29' });
  const course = await teacher.api.post('/courses/1/copy', { termId: term.id });
  await teacher.api.patch(`/courses/${course.id}`, { published: true });
  const { login } = await newStudent(course.id);
  const { page } = await as(login);
  await page.goto('/');
  await page.getByRole('link', { name: /All courses/ }).click();
  await expect(page.getByText(name)).toHaveCount(0);
  await page.getByText('Earlier terms').click();
  await expect(page.getByText(name)).toBeVisible();
  await page
    .getByRole('link', { name: /Numerical Methods/ })
    .last()
    .click();
  await expect(page.getByText('Root finding').first()).toBeVisible();
});

test('a teacher chooses a sign for the course, and students see it', async ({ as, newCourse, newStudent }) => {
  const { page, api } = await as(TEACHER);
  const course = await newCourse({ page, api });
  await page.goto(`/courses/${course.id}?tab=settings`);
  for (const sign of ['stethoscope', 'volleyball', 'chef hat']) {
    const button = page.getByRole('radio', { name: sign, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-checked', 'true');
  }
  await expect.poll(async () => (await api.get(`/courses/${course.id}`)).icon).toBe('chef-hat');
  const student = await as((await newStudent(course.id)).login);
  await student.page.goto('/courses');
  await expect(student.page.locator('main .lucide-chef-hat')).toBeVisible();
});

test('a course shows its drawing everywhere, and a grade that was set by hand says so', async ({
  as,
  newCourse,
  newStudent
}) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const somebody = await newStudent(course.id);
  await teacher.api.put(`/courses/${course.id}/grades/${somebody.id}`, {
    workId: null,
    points: 91,
    note: 'A very good project'
  });
  const { page } = await as(somebody.login);
  await page.goto('/courses');
  const card = page.getByRole('main').getByRole('link', { name: new RegExp(course.title) });
  await expect(card.locator('canvas')).toBeVisible();
  await expect(card).toContainText('91 AA');
  await card.click();
  await page.waitForURL(/\/courses\/\d+$/);
  for (const tab of ['Grades', 'Attendance', 'Work']) {
    await page
      .getByRole('tab', { name: tab })
      .or(page.getByRole('radio', { name: tab }))
      .click();
    await expect(page.getByRole('main').locator('canvas').first()).toBeVisible();
  }
  await page.goto(`/courses/${course.id}?tab=grades`);
  await expect(page.getByText('91', { exact: true })).toBeVisible();
  await expect(page.getByText('Your teacher set this grade by hand.')).toBeVisible();
  await expect(page.getByText('A very good project')).toBeVisible();
});

test('a teacher chooses a drawing, and it moves unless somebody does not want that', async ({
  as,
  newCourse,
  newStudent
}) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  await teacher.page.goto(`/courses/${course.id}?tab=settings`);
  const drawings = teacher.page.getByRole('radiogroup', { name: 'Drawing' });
  await expect(drawings.getByRole('radio')).toHaveCount(14);
  await drawings.getByRole('radio', { name: 'Helix' }).click();
  await teacher.page.getByRole('tab', { name: 'Pencil' }).click();
  await expect
    .poll(async () => {
      const { art, tone } = await teacher.api.get(`/courses/${course.id}`);
      return `${art} ${tone}`;
    })
    .toBe('helix ink');

  const { login } = await newStudent(course.id);
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const { page } = await as(login, { reducedMotion });
    await page.goto('/courses');
    const picture = () =>
      page
        .getByRole('main')
        .locator('canvas')
        .first()
        .evaluate(canvas => (canvas as unknown as { toDataURL(): string }).toDataURL());
    await expect.poll(async () => (await picture()).length).toBeGreaterThan(4000);
    await page.waitForTimeout(400);
    const first = await picture();
    await page.waitForTimeout(400);
    expect((await picture()) === first).toBe(reducedMotion === 'reduce');
  }
});

test('a drawing moves on the card of a course, and stands still in the course until somebody points at it', async ({
  as,
  newCourse,
  newStudent
}) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  await teacher.api.patch(`/courses/${course.id}`, { art: 'helix' });
  const { page } = await as((await newStudent(course.id)).login);
  const art = page.getByRole('main').locator('canvas').first();
  const moves = async () => {
    const picture = () => art.evaluate(canvas => (canvas as unknown as { toDataURL(): string }).toDataURL());
    const first = await picture();
    await page.waitForTimeout(400);
    return (await picture()) !== first;
  };
  await page.goto('/courses');
  await expect(art).toBeVisible();
  await expect.poll(moves).toBe(true);

  // The same drawing at the top of the course stands still.
  await page.getByRole('main').getByRole('link', { name: course.title }).click();
  await expect(page.getByRole('heading', { name: course.title }).first()).toBeVisible();
  await page.mouse.move(5, 5);
  await expect.poll(moves).toBe(false);
  await art.hover({ force: true });
  await expect.poll(moves).toBe(true);
  await page.mouse.move(5, 5);
  await expect.poll(moves).toBe(false);
  // Back on the card it moves again.
  await page.goBack();
  await expect(page.getByRole('main').getByRole('link', { name: course.title })).toBeVisible();
  await expect.poll(moves).toBe(true);
});
