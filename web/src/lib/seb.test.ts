import { afterEach, expect, test } from 'vitest';
import { askSeb, sebHeaders } from './seb';

afterEach(() => {
  delete window.SafeExamBrowser;
});
test('the page passes on what Safe Exam Browser gives it, and nothing in another browser', async () => {
  expect(sebHeaders()).toEqual({});
  const security: { configKey?: string; updateKeys: (done: () => void) => void } = {
    updateKeys: done => {
      security.configKey = 'abc';
      done();
    }
  };
  window.SafeExamBrowser = { security };
  await askSeb();
  history.pushState(null, '', '/exam/3#top');
  expect(sebHeaders()).toEqual({ 'X-Seb-Page': 'http://localhost:3000/', 'X-Seb-Hash': 'abc' });
});
