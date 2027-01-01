import { Browser } from './test/harness';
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
