import { describe, expect, test } from 'vitest';
import { bucket, countdown, due, left, span } from './time';

// A Friday, 11:20 local time.
const now = new Date(2027, 0, 8, 11, 20);
const at = (day: number, hour = 12, minute = 0) => new Date(2027, 0, day, hour, minute).toISOString();

describe('due', () => {
  test.each([
    [at(8, 17), '17:00'],
    [at(9, 9), 'Tomorrow 09:00'],
    [at(10, 23, 59), 'Sun 23:59'],
    [at(19), '19 Jan'],
    [at(7, 8), 'Yesterday 08:00']
  ])('%s', (value, text) => {
    expect(due(value, now)).toBe(text);
  });
});

describe('bucket', () => {
  test.each([
    [at(8, 17), 'today'],
    [at(8, 9), 'late'],
    [at(10, 23, 59), 'week'],
    [at(11, 0), 'next'],
    [at(17, 23), 'next'],
    [at(18), 'later'],
    [null, 'open']
  ])('%s', (value, name) => {
    expect(bucket(value, now)).toBe(name);
  });
});

test('countdown and the time that is left', () => {
  expect(countdown(3_877_000)).toBe('1:04:37');
  expect(countdown(59_001)).toBe('1:00');
  expect(countdown(-5)).toBe('0:00');
  expect(left(at(10, 23, 59), now.getTime())).toBe('2 days 12 hours');
  expect(span('2027-01-04', '2027-01-08')).toBe('4 to 8 Jan');
  expect(span('2026-12-28', '2027-01-01')).toBe('28 Dec to 1 Jan');
});
