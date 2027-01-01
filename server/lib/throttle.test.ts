import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { Throttle } from './throttle';

afterEach(() => { setSystemTime(); });
test('after the first tries, each further one waits a little, and more wrong ones do not add up', () => {
  const start = Date.now();
  setSystemTime(new Date(start));
  const throttle = new Throttle(3, 20_000);
  expect([throttle.fail('a'), throttle.fail('a'), throttle.fail('a')]).toEqual([false, false, true]);
  expect(() => throttle.check('a')).toThrow('Try again in 20 seconds.');
  for (let i = 0; i < 50; i++) throttle.fail('a');
  setSystemTime(new Date(start + 20_001));
  expect(() => throttle.check('a')).not.toThrow();
  throttle.fail('a');
  expect(() => throttle.check('a')).toThrow();
  throttle.check('b');
  setSystemTime(new Date(start + 90_000));
  expect(throttle.wait('a')).toBe(0);
});
