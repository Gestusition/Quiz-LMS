import { ADMIN, expect, test, TEACHER } from './school';

test.beforeEach(async ({ as }) => {
  const { api } = await as(ADMIN);
  await api.put('/assistant/keys/school', {
    service: 'compatible',
    endpoint: 'http://localhost:4174/v1',
    model: 'sample',
    secret: 'sample-key-0000'
  });
});

test('the assistant keeps to a plan, names its source, and the questions become a quiz', async ({ as }) => {
  const { page } = await as(TEACHER);
  await page.goto('/courses/1');
  await page
    .getByRole('button', { name: /^Assistant/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Plan questions' }).click();
  await page.getByLabel('About').fill('Newton');
  await page.getByLabel('Multiple choice', { exact: true }).fill('0');
  await page.getByLabel('True or false', { exact: true }).fill('2');
  await page.getByLabel('Level').click();
  await page.getByRole('option', { name: 'Hard' }).click();
  await page.getByLabel('Minutes for the quiz').fill('12');
  await page.getByRole('button', { name: 'Write 2 questions' }).click();
  await expect(page.getByText('Two hard questions.')).toBeVisible();
  // What did not fit the plan was never shown.
  await expect(page.getByText('Only one?')).toHaveCount(0);
  await page.getByRole('button', { name: /Does Newton use a tangent/ }).click();
  await expect(page.getByText('It is so.').first()).toBeVisible();
  await page
    .getByRole('button', { name: /^Week \d+/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toContainText(/\w{20,}|\w+ \w+ \w+/);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /New quiz/i }).click();
  await page.waitForURL(/\/work\/\d+/);
  await expect(page.getByLabel('Minutes').first()).toHaveValue('12');
});

test('the assistant writes the explanation of a question, and the teacher sees it before it counts', async ({
  as,
  newCourse
}) => {
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const { id } = await teacher.api.post(`/courses/${course.id}/questions`, {
    prompt: 'Is $1+1=2$?',
    content: { kind: 'truth', right: true },
    points: 1
  });
  await teacher.page.goto(`/questions/${id}`);
  await teacher.page.getByRole('button', { name: 'Write it for me' }).click();
  await expect(teacher.page.getByLabel('Explanation after the quiz')).toHaveValue('One and one make two.');
});
