import { choose, COLLEAGUE, expect, giveQuiz, handIn, only, startQuiz, TEACHER, test, TRUTH } from './school';

test('a worksheet is handed in with a file, goes back once, and is graded', async ({ as, newCourse, newStudent }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const title = only('Worksheet');
  const { id } = await teacher.api.post(`/courses/${course.id}/work`, { kind: 'worksheet', title });
  await teacher.api.post(`/work/${id}/publish`);
  const student = await as((await newStudent(course.id)).login);

  await student.page.goto('/');
  await expect(student.page.getByRole('heading', { name: title })).toBeVisible();
  await student.page.goto(`/work/${id}`);
  await student.page
    .locator('input[type=file][multiple]:not([accept])')
    .setInputFiles({ name: 'steps.txt', mimeType: 'text/plain', buffer: Buffer.from('x = 1') });
  await expect(student.page.getByText('steps.txt')).toBeVisible();
  await student.page.getByLabel('Your text').fill('See the file.');
  await student.page
    .getByRole('button', { name: /^Hand in/ })
    .last()
    .click();
  await expect(student.page.getByRole('button', { name: 'Take back and change' })).toBeVisible();

  await teacher.page.goto('/to-grade');
  await teacher.page.getByRole('link', { name: title }).click();
  await teacher.page.getByLabel('Comment for the student').fill('Show the second step too.');
  await teacher.page.getByRole('button', { name: 'Give back' }).click();
  await student.page.reload();
  await expect(student.page.getByText('Show the second step too.')).toBeVisible();
  await student.page.getByLabel('Your text').fill('Now with both steps.');
  await student.page
    .getByRole('button', { name: /^Hand in/ })
    .last()
    .click();
  await expect(student.page.getByRole('button', { name: 'Take back and change' })).toBeVisible();

  await teacher.page.goto(`/grade/${id}`);
  await expect(teacher.page.getByText('Now with both steps.')).toBeVisible();
  await teacher.page.getByRole('textbox', { name: 'Points' }).fill('9');
  await teacher.page.keyboard.press('Control+Enter');
  await expect(teacher.page.getByText('Everything here is graded.')).toBeVisible();
  await student.page.reload();
  await expect(student.page.getByText(/9 of 10|^9$/).first()).toBeVisible();
});

test('results stay hidden until the teacher gives them out', async ({ as, newCourse, newStudent }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const quiz = await giveQuiz(teacher, course.id, [{ ...TRUTH, prompt: 'A secret key?' }], { results: 'by_hand' });
  const { page } = await as((await newStudent(course.id)).login);
  await startQuiz(page, quiz.id);
  await page.getByRole('radio', { name: 'False' }).click();
  await handIn(page);
  await expect(page.getByText(/4 of 4|0 of 4/)).toHaveCount(0);
  await expect(page.getByLabel('Wrong')).toHaveCount(0);
  await teacher.api.post(`/work/${quiz.id}/release`, { released: true });
  await page.reload();
  await expect(page.getByLabel('Wrong').first()).toBeVisible();
});

test('a teacher watches a quiz and gives more time', async ({ as, newCourse, newStudent }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const quiz = await giveQuiz(teacher, course.id, [TRUTH], { minutes: 30 });
  const somebody = await newStudent(course.id);
  const { page } = await as(somebody.login);
  await startQuiz(page, quiz.id);
  await expect(page.getByRole('timer', { name: 'Time left' })).toContainText(/29:|30:00/);
  await teacher.page.goto(`/work/${quiz.id}/live`);
  await expect(teacher.page.getByText(somebody.name)).toBeVisible();
  await teacher.page.getByRole('button', { name: 'More time' }).click();
  await teacher.page.getByLabel('Minutes').fill('20');
  await teacher.page.getByRole('button', { name: 'Give more time' }).click();
  await page.reload();
  await expect(page.getByRole('timer', { name: 'Time left' })).toContainText(/49:|50:00/);
});

test('a grade is set by hand, and the calculated one comes back', async ({ as, newCourse, newStudent }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const quiz = await giveQuiz(teacher, course.id, [TRUTH]);
  const { page } = await as((await newStudent(course.id)).login);
  await startQuiz(page, quiz.id);
  await page.getByRole('radio', { name: 'True' }).click();
  await handIn(page);
  await teacher.page.goto(`/courses/${course.id}?tab=grades`);
  await teacher.page
    .getByRole('button', { name: /Set the grade/ })
    .first()
    .click();
  const dialog = teacher.page.getByRole('dialog');
  await dialog.getByLabel(/Points|Percent/).fill('2');
  await dialog.getByLabel('Why').fill('Handed in late');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.goto(`/courses/${course.id}?tab=grades`);
  await expect(page.getByText('2 / 4')).toBeVisible();
  await teacher.page
    .getByRole('button', { name: /Set the grade/ })
    .first()
    .click();
  await teacher.page.getByRole('button', { name: 'Use the calculated one' }).click();
  await expect(teacher.page.getByText('The calculated grade is back.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('4 / 4')).toBeVisible();
});

test('a topic is shared to edit, and only that topic', async ({ as, newCourse }) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher, 'Shared');
  for (const topic of ['Open', 'Closed'])
    await teacher.api.post(`/courses/${course.id}/questions`, { ...TRUTH, prompt: `About ${topic}`, topic, points: 1 });
  await teacher.page.goto(`/courses/${course.id}/questions`);
  await teacher.page.getByRole('button', { name: 'Share', exact: true }).first().click();
  await choose(teacher.page, 'What', 'Open');
  await teacher.page.getByLabel('Number or email').fill(COLLEAGUE);
  await choose(teacher.page, 'They', /edit/i);
  await teacher.page.getByRole('dialog').getByRole('button', { name: 'Share', exact: true }).click();
  await expect(teacher.page.getByRole('button', { name: /Take it back from/ })).toBeVisible();

  const guest = await as(COLLEAGUE);
  await guest.page.goto('/shared');
  await guest.page.getByRole('link', { name: 'Open' }).filter({ visible: true }).first().click();
  await guest.page.waitForURL(/\/shared\/\d+/);
  await expect(guest.page.getByText('About Open').first()).toBeVisible();
  await expect(guest.page.getByText('About Closed')).toHaveCount(0);
  await guest.page.goto(`/courses/${course.id}`);
  await expect(guest.page.getByText('This course was not found.')).toBeVisible();
  await expect(guest.page.getByText('Weeks', { exact: true })).toHaveCount(0);
});

test('a teacher is warned when the same students have another quiz at that time', async ({
  as,
  newCourse,
  newStudent
}) => {
  const [teacher, colleague] = [await as(TEACHER), await as(COLLEAGUE)];
  const [mine, other] = [await newCourse(teacher), await newCourse(colleague)];
  const student = await newStudent(mine.id);
  await colleague.api.post(`/courses/${other.id}/people`, { userIds: [student.id] });
  const at = (hours: number) => new Date(Date.now() + (72 + hours) * 3_600_000).toISOString();
  const theirs = await giveQuiz(colleague, other.id, [TRUTH], { minutes: 60 });
  await colleague.api.patch(`/work/${theirs.id}`, { opensAt: at(0), closesAt: at(1) });

  const title = only('Mine');
  const { id } = await teacher.api.post(`/courses/${mine.id}/work`, { kind: 'quiz', title });
  const question = await teacher.api.post(`/courses/${mine.id}/questions`, { points: 4, ...TRUTH });
  await teacher.api.put(`/work/${id}/questions`, { questions: [{ id: question.id, points: 4 }] });
  await teacher.api.patch(`/work/${id}`, { opensAt: at(0), closesAt: at(1), quiz: { minutes: 60 } });

  const { page } = teacher;
  await page.goto(`/work/${id}`);
  await expect(page.getByText(`1 student cannot write this and ${theirs.title}`)).toBeVisible();
  await page.getByRole('button', { name: 'Publish' }).click();
  const warning = page.getByRole('alertdialog');
  await expect(warning.getByText(theirs.title)).toBeVisible();
  await warning.getByRole('button', { name: 'Change the time' }).click();
  await expect(warning).toHaveCount(0);
  expect((await teacher.api.get(`/work/${id}`)).publishedAt).toBeNull();
  await page.getByRole('button', { name: 'Publish' }).click();
  await warning.getByRole('button', { name: 'Publish anyway' }).click();
  await expect(page.getByText(/^Published\. Students/)).toBeVisible();
});
