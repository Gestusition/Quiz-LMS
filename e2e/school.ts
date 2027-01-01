import { expect, test as base, type APIRequestContext, type Browser, type Page } from '@playwright/test';

/** What every test needs: people who are signed in, a way to prepare things fast, and courses of their own. */

export const PASSWORD = 'demo school 2027';
export const TEACHER = 'deniz.karaca';
export const COLLEAGUE = 'levent.ay';
export const STUDENT = '20260114';
export const ADMIN = 'pelin.oz';

let counter = 0;
/** Tests run at the same time in one school, so each one gives its things names that nobody else has. */
export const only = (name: string) =>
  `${name} ${(Date.now() % 1e7).toString(36)}${test.info().workerIndex}${counter++}`;

/** Asks the server without the pages. Tests use this for what they need, and the pages for what they look at. */
export class Api {
  constructor(private readonly request: APIRequestContext) {}

  async ask<T = any>(method: string, path: string, data?: unknown): Promise<T> {
    const response = await this.request.fetch(`/api${path}`, { method, ...(data !== undefined && { data }) });
    const text = await response.text();
    if (!response.ok()) throw new Error(`${method} ${path} answered ${response.status()}: ${text.slice(0, 300)}`);
    return (text ? JSON.parse(text) : null) as T;
  }
  get = (path: string) => this.ask('GET', path);
  post = (path: string, data?: unknown) => this.ask('POST', path, data);
  put = (path: string, data: unknown) => this.ask('PUT', path, data);
  patch = (path: string, data: unknown) => this.ask('PATCH', path, data);
}

export interface Somebody {
  page: Page;
  api: Api;
}
type Options = Parameters<Browser['newContext']>[0];

interface School {
  /** Somebody of the demo, or somebody that the test has made, in a browser of their own. */
  as: (login: string, options?: Options, password?: string) => Promise<Somebody>;
  /** A student whom no other test knows, and who is in this course. */
  newStudent: (courseId?: number) => Promise<{ login: string; name: string; id: number }>;
  /** A course of a teacher with nobody in it. */
  newCourse: (teacher: Somebody, title?: string) => Promise<{ id: number; title: string }>;
}

// Firefox and WebKit speak of requests that ended because the page was left.
// WebKit also names a setting of the page that it does not know, and has words of its own for a lost connection.
const HARMLESS =
  /NetworkError|ERR_INTERNET_DISCONNECTED|interactive-widget|WebKit encountered an internal error|Load failed|Failed to fetch|due to access control checks|aborted|status of (4\d\d|503)/i;

export const test = base.extend<School>({
  as: async ({ browser }, use) => {
    const open: { page: Page; problems: string[] }[] = [];
    await use(async (login, options, password = PASSWORD) => {
      const context = await browser.newContext(options);
      const signIn = await context.request.post('/api/auth/sign-in', { data: { login, password } });
      expect(signIn.ok(), `${login} can sign in`).toBe(true);
      const page = await context.newPage();
      const problems: string[] = [];
      page.on('pageerror', error => problems.push(error.message));
      page.on('console', message => message.type() === 'error' && problems.push(message.text()));
      open.push({ page, problems });
      return { page, api: new Api(context.request) };
    });
    for (const { page, problems } of open) {
      await page.context().close();
      expect(
        problems.filter(text => !HARMLESS.test(text)),
        'nothing went wrong behind the page'
      ).toEqual([]);
    }
  },

  newStudent: async ({ as, playwright, baseURL }, use) => {
    await use(async courseId => {
      const { api } = await as(ADMIN);
      const [login, name] = [`s${only('').trim()}`, only('Ada')];
      const { id } = await api.post('/people', { role: 'student', number: login, name });
      const { code } = await api.post(`/people/${id}/code`);
      // The first time somebody comes in with a code and chooses a password.
      const fresh = await playwright.request.newContext({ baseURL });
      const first = new Api(fresh);
      await first.post('/auth/code', { login, code });
      await first.post('/auth/password', { password: PASSWORD });
      await fresh.dispose();
      if (courseId) await api.post(`/courses/${courseId}/people`, { userIds: [id] });
      return { login, name, id };
    });
  },

  newCourse: async ({}, use) => {
    await use(async ({ api }, name = 'Course') => {
      const title = only(name);
      const { terms } = await api.get('/school');
      const { id } = await api.post('/courses', {
        code: `T${(Date.now() % 1e6).toString(36)}${counter++}`.toUpperCase().slice(0, 12),
        title,
        termId: terms.find((term: { current: boolean }) => term.current).id
      });
      await api.patch(`/courses/${id}`, { published: true });
      return { id, title };
    });
  }
});
export { expect };

/** A quiz that is out, with these questions in this order. */
export async function giveQuiz(
  { api }: Somebody,
  courseId: number,
  questions: { prompt: string; content: object; points?: number }[],
  settings: object = {}
) {
  const title = only('Quiz');
  const { id } = await api.post(`/courses/${courseId}/work`, { kind: 'quiz', title });
  const ids = [];
  for (const question of questions) {
    const made = await api.post(`/courses/${courseId}/questions`, { points: 4, ...question });
    ids.push({ id: made.id as number, points: question.points ?? 4 });
  }
  await api.put(`/work/${id}/questions`, { questions: ids });
  await api.patch(`/work/${id}`, { quiz: { results: 'at_once', mixQuestions: false, mixOptions: false, ...settings } });
  await api.post(`/work/${id}/publish`);
  return { id: id as number, title, questions: ids };
}
export const TRUTH = { prompt: 'Is $1 + 1 = 2$?', content: { kind: 'truth', right: true } };

export async function startQuiz(page: Page, id: number) {
  await page.goto(`/work/${id}`);
  await page.getByRole('button', { name: /^(Start|Go on|Try again)$/ }).click();
  await page.waitForURL(/\/exam\//);
}
export async function handIn(page: Page) {
  await expect(page.getByText(/Saved \d/)).toBeVisible();
  await page.getByRole('button', { name: 'Hand in' }).last().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Hand in' }).click();
  await page.waitForURL(/\/attempts\//);
}
/** Chooses one entry of a list that opens. */
export async function choose(page: Page, label: string | RegExp, option: string | RegExp) {
  await page.getByLabel(label).first().click();
  await page.getByRole('option', { name: option }).first().click();
}
