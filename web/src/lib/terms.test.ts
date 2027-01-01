import { expect, test } from 'vitest';
import { whenOf } from './terms';

test('a course belongs to now, to earlier or to what comes next', () => {
  const today = '2027-01-15';
  expect(whenOf({ current: true, startsOn: '2026-09-28' }, today)).toBe('now');
  expect(whenOf({ current: false, startsOn: '2026-02-09' }, today)).toBe('earlier');
  expect(whenOf({ current: false, startsOn: '2027-02-08' }, today)).toBe('next');
  // The school may start a term before its first day.
  expect(whenOf({ current: true, startsOn: '2027-02-08' }, today)).toBe('now');
});
