import { expect, giveQuiz, handIn, startQuiz, TEACHER, test } from './school';
import type { Page } from '@playwright/test';

const OPTIONS = ['One', 'Two', 'Three'].map((text, index) => ({ id: 'abc'[index]!, text, note: '' }));

/** Every kind of question: how it is asked, and how somebody answers it rightly and wrongly on the page. */
const KINDS: Record<
  string,
  { content: object; right: (page: Page) => Promise<void>; wrong: (page: Page) => Promise<void> }
> = {
  'multiple choice': {
    content: { kind: 'choice', options: OPTIONS, right: 'b' },
    right: page => page.getByRole('radio', { name: 'Two' }).click(),
    wrong: page => page.getByRole('radio', { name: 'One' }).click()
  },
  'several right answers': {
    content: { kind: 'choices', options: OPTIONS, right: ['a', 'c'] },
    right: async page => {
      await page.getByRole('checkbox', { name: 'One' }).click();
      await page.getByRole('checkbox', { name: 'Three' }).click();
    },
    wrong: page => page.getByRole('checkbox', { name: 'Two' }).click()
  },
  'true or false': {
    content: { kind: 'truth', right: true },
    right: page => page.getByRole('radio', { name: 'True' }).click(),
    wrong: page => page.getByRole('radio', { name: 'False' }).click()
  },
  'short text': {
    content: { kind: 'text', accept: ['machine epsilon'] },
    right: page => page.getByLabel('Your answer').fill('Machine  Epsilon'),
    wrong: page => page.getByLabel('Your answer').fill('pi')
  },
  number: {
    content: { kind: 'number', value: 1.41, tolerance: 0.01, unit: 'm' },
    right: page => page.getByLabel('Your answer as a number').fill('1,415'),
    wrong: page => page.getByLabel('Your answer as a number').fill('3')
  },
  'put in order': {
    content: { kind: 'order', items: [OPTIONS[0], OPTIONS[1]].map(option => ({ id: option!.id, text: option!.text })) },
    // Two steps always come the wrong way round at first.
    right: page => page.getByRole('button', { name: 'Move step 2 up' }).click(),
    wrong: async page => {
      await page.getByRole('button', { name: 'Move step 2 up' }).click();
      await page.getByRole('button', { name: 'Move step 2 up' }).click();
    }
  },
  table: {
    content: {
      kind: 'table',
      columns: [
        { id: 'n', label: 'n' },
        { id: 'v', label: 'Value' }
      ],
      rows: 1,
      given: { '0:n': '1' },
      blanks: { '0:v': { kind: 'number', value: 2, tolerance: 0 } }
    },
    right: page => page.getByLabel('Value, row 1').fill('2'),
    wrong: page => page.getByLabel('Value, row 1').fill('5')
  },
  'several parts': {
    content: {
      kind: 'parts',
      parts: [{ id: 'a', label: 'The capital of France', blank: { kind: 'text', accept: ['Paris'] }, weight: 1 }]
    },
    right: page => page.locator('main input').fill('paris'),
    wrong: page => page.locator('main input').fill('Rome')
  }
};

test('every kind of question can be answered, and the points are right', async ({ as, newCourse, newStudent }) => {
  test.slow();
  const teacher = await as(TEACHER);
  const course = await newCourse(teacher);
  const kinds = Object.entries(KINDS);
  const quiz = await giveQuiz(
    teacher,
    course.id,
    kinds.map(([name, { content }]) => ({ prompt: `About ${name}`, content })),
    { tries: 2 }
  );
  const { page, api } = await as((await newStudent(course.id)).login);
  for (const way of ['right', 'wrong'] as const) {
    await startQuiz(page, quiz.id);
    for (const [index, [name, kind]] of kinds.entries()) {
      await expect(page.getByText(`About ${name}`)).toBeVisible();
      await kind[way](page);
      await expect(page.getByText(/Saved \d/)).toBeVisible();
      if (index < kinds.length - 1) await page.getByRole('button', { name: 'Next' }).last().click();
    }
    await handIn(page);
    await expect(page.getByText(`About ${kinds[0]![0]}`)).toBeVisible();
    const { items } = await api.get(`/attempts/${page.url().split('/').pop()}`);
    const points = Object.fromEntries(items.map((item: any, at: number) => [kinds[at]![0], item.result.given]));
    expect(points).toEqual(Object.fromEntries(kinds.map(([name]) => [name, way === 'right' ? 4 : 0])));
  }
});

test('a teacher writes a question with a formula and a graph, and sees it as a student does', async ({
  as,
  newCourse
}) => {
  const { page, ...teacher } = await as(TEACHER);
  const course = await newCourse({ page, ...teacher });
  await page.goto(`/courses/${course.id}/questions/new`);
  await page.getByLabel('Question', { exact: true }).fill('Where does $f(x) = x^2 - 2$ meet the axis?');
  await expect(page.getByLabel('How it looks').locator('.katex').first()).toBeVisible();
  await page.getByRole('button', { name: 'Graph' }).click();
  await page.getByRole('textbox', { name: 'f(x)' }).fill('x^2 - 2');
  for (const [letter, text] of [
    ['A', '1.41'],
    ['B', '2'],
    ['C', '0']
  ])
    await page.getByLabel(`Answer ${letter}`, { exact: true }).fill(text!);
  await page.getByRole('button', { name: 'Remove answer D' }).click();
  await page.getByLabel('Answer A is right').click();
  await page.getByText('As a student').first().click();
  await expect(page.getByRole('radio', { name: '1.41' })).toBeVisible();
  await expect(page.locator('main svg').first()).toBeVisible();
  // The right answer is not given away here either.
  await expect(page.getByLabel('Right', { exact: true })).toHaveCount(0);
  await page.getByText('Edit', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.waitForURL(/\/questions\/\d+/);
  await page.goto(`/courses/${course.id}/questions`);
  await expect(page.getByText('meet the axis?').first()).toBeVisible();
});

test('the filter of the question bank counts before it is clicked', async ({ as }) => {
  const { page } = await as(TEACHER);
  await page.goto('/courses/1/questions');
  await page.getByRole('button', { name: /Filter/ }).click();
  await page.getByText('Newton', { exact: true }).last().click();
  await expect(page).toHaveURL(/topic=Newton/i);
  await expect(page.getByText(/^\d+ of \d+$/)).toBeVisible();
  await page.goBack();
  await page.goto('/courses/1/questions');
  await page.getByRole('searchbox').or(page.getByPlaceholder('Search')).first().fill('bisection');
  await expect(page.getByText('Bisection starts on').first()).toBeVisible();
  await expect(page.getByText('Put the steps of Gauss')).toHaveCount(0);
});
