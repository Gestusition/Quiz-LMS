import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { RateLimit, Throttle } from './throttle';

const start = new Date('2027-01-04T09:00:00Z').getTime();
const at = (ms: number) => setSystemTime(new Date(start + ms));
afterEach(() => {
  setSystemTime();
});

test('after the first tries each further one waits, and another key does not', () => {
  at(0);
  const throttle = new Throttle([
    [3, 20_000],
    [5, 300_000]
  ]);
  expect([throttle.fail('a'), throttle.fail('a'), throttle.fail('a')]).toEqual([false, false, true]);
  expect(() => throttle.check('a')).toThrow('Try again in 20 seconds.');
  throttle.check('b');
  at(20_001);
  throttle.check('a');
  throttle.fail('a');
  throttle.fail('a');
  expect(() => throttle.check('a')).toThrow('Try again in 5 minutes.');
  throttle.clear('a');
  throttle.check('a');
});

test('somebody who hammers all day gets a few hundred tries and not forty thousand', () => {
  const throttle = new Throttle([
    [10, 20_000],
    [30, 60_000],
    [100, 300_000]
  ]);
  let tries = 0;
  for (let second = 0; second < 86_400; second++) {
    at(second * 1000);
    while (!throttle.wait('a')) {
      throttle.fail('a');
      tries += 1;
    }
  }
  expect(tries).toBeLessThan(400);
  // The next day starts again.
  at(86_400_001);
  expect(throttle.wait('a')).toBe(0);
});

test('a rate limit lets a burst through, and then as many as come back each second', () => {
  at(0);
  const limit = new RateLimit(5, 2);
  for (let i = 0; i < 5; i++) limit.take('a');
  expect(() => limit.take('a')).toThrow('Too many requests. Try again in 1 second.');
  limit.take('b');
  at(1000);
  limit.take('a');
  limit.take('a');
  expect(() => limit.take('a')).toThrow();
});
