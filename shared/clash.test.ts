import { expect, test } from 'bun:test';
import { between, ofOneDay, type Slot } from './clash';

const slot = (from: string, to: string, minutes: number | null = null, day = '2027-01-12'): Slot => ({
  opensAt: new Date(`${day}T${from}:00Z`),
  closesAt: new Date(`${day}T${to}:00Z`),
  minutes
});

test('two quizzes clash only when nobody has the time for both', () => {
  const morning = slot('10:00', '11:30', 90);
  expect(between(morning, slot('11:00', '12:00', 60))).toBe('clash');
  expect(between(morning, slot('11:45', '12:45', 60))).toBe(null);
  // One right after the other works, but leaves no break.
  expect(between(morning, slot('11:30', '12:30', 60))).toBe('tight');
  expect(between(slot('10:30', '12:00', 60), slot('10:00', '11:15', 60))).toBe('tight');
  // It is open at the same time, and for long enough to be written before or after.
  expect(between(morning, slot('09:00', '18:00', 60))).toBe(null);
  expect(between(morning, slot('09:30', '12:15', 60))).toBe('clash');
  // Without a limit it takes all the time it is open, but never more than three hours.
  expect(between(morning, slot('11:00', '13:00'))).toBe('clash');
  expect(between(morning, slot('08:00', '20:00'))).toBe(null);
});

test('the order does not matter', () => {
  const [one, two] = [slot('10:00', '12:00', 90), slot('11:00', '12:30', 45)];
  expect(between(one, two)).toBe(between(two, one));
});

test('a quiz that is open for a week belongs to no day', () => {
  expect(ofOneDay(slot('10:00', '12:00'))).toBe(true);
  expect(ofOneDay({ ...slot('10:00', '12:00'), closesAt: new Date('2027-01-19T12:00:00Z') })).toBe(false);
});
