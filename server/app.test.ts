import { Browser, signedIn } from './test/harness';
import { expect, test } from 'bun:test';

test('an unknown address of the API answers in JSON and not with the page', async () => {
  const answer = await new Browser().get('/nothing-here');
  expect(answer.status).toBe(404);
  expect(answer.body.error.code).toBe('not_found');
});

test('every answer carries the security headers', async () => {
  const { headers } = await new Browser().get('/health');
  expect(headers.get('content-security-policy')).toContain("default-src 'self'");
  expect(headers.get('content-security-policy')).not.toContain('unsafe-eval');
  expect(headers.get('x-frame-options')).toBe('DENY');
  expect(headers.get('cache-control')).toBe('no-store');
  expect(headers.get('x-powered-by')).toBeNull();
});

test('broken JSON and too large bodies are refused politely', async () => {
  const browser = new Browser();
  expect((await browser.post('/auth/sign-in', { login: 'x'.repeat(3_000_000), password: 'x' })).status).toBe(413);
  expect((await browser.post('/auth/sign-in', {})).status).toBe(400);
});

test('nobody can flood the server, and others at the same address do not notice', async () => {
  const [loud, quiet] = [await signedIn('student'), await signedIn('student')];
  const answers = await Promise.all(Array.from({ length: 400 }, () => loud.get('/settings')));
  const refused = answers.filter(answer => answer.status === 429);
  expect(refused.length).toBeGreaterThan(50);
  expect(refused[0]!.body.error.message).toMatch(/Too many requests/);
  expect((await quiet.get('/courses')).status).toBe(200);
});

test('expensive work has limits of its own', async () => {
  const student = await signedIn('student');
  const answers = [];
  for (let i = 0; i < 12; i++)
    answers.push((await student.post('/auth/password', { current: 'correct horse 42', password: 'short' })).status);
  expect(answers.filter(status => status === 429).length).toBe(2);
});
