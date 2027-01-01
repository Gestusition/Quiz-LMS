const DAY = 86_400_000;
const LOCALE = 'en-GB';

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
/** Whole days from today: 0 is today and 1 is tomorrow. */
export const daysFromNow = (date: Date, now = new Date()) =>
  Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / DAY);
/** Days until the Monday after this week. */
const daysLeftInWeek = (now: Date) => 8 - (now.getDay() || 7);

const part = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat(LOCALE, options);
  return (value: string | Date) => format.format(typeof value === 'string' ? new Date(value) : value);
};
export const clock = part({ hour: '2-digit', minute: '2-digit' });
export const shortDay = part({ day: 'numeric', month: 'short' });
export const weekday = part({ weekday: 'short' });
export const fullDay = part({ day: 'numeric', month: 'long', year: 'numeric' });
export const longDay = part({ weekday: 'long', day: 'numeric', month: 'long' });
export const month = part({ month: 'long', year: 'numeric' });

/** Short and close to how people say it: 17:00, Sun 23:59, 19 Jan. */
export function due(value: string | null, now = new Date()) {
  if (!value) return '';
  const date = new Date(value);
  const days = daysFromNow(date, now);
  if (days === 0) return clock(date);
  if (days === 1) return `Tomorrow ${clock(date)}`;
  if (days > 1 && days < 7) return `${weekday(date)} ${clock(date)}`;
  if (days === -1) return `Yesterday ${clock(date)}`;
  return shortDay(date);
}
export const moment = (value: string) => `${weekday(value)} ${shortDay(value)}, ${clock(value)}`;

/** When something happened, for lists. */
export function ago(value: string, now = new Date()) {
  const days = daysFromNow(new Date(value), now);
  return days === 0 ? clock(value) : days === -1 ? 'Yesterday' : days > -7 ? weekday(value) : shortDay(value);
}

export type Bucket = 'late' | 'today' | 'week' | 'next' | 'later' | 'open';
export function bucket(value: string | null, now = new Date()): Bucket {
  if (!value) return 'open';
  const days = daysFromNow(new Date(value), now);
  if (days < 0 || new Date(value) < now) return 'late';
  if (days === 0) return 'today';
  const left = daysLeftInWeek(now);
  return days < left ? 'week' : days < left + 7 ? 'next' : 'later';
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
export function left(until: string, now = Date.now()) {
  const minutes = Math.max(0, Math.round((Date.parse(until) - now) / 60_000));
  if (minutes < 60) return plural(minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${plural(hours, 'hour')} ${minutes % 60} min` : plural(hours, 'hour');
  return hours % 24
    ? `${plural(Math.floor(hours / 24), 'day')} ${plural(hours % 24, 'hour')}`
    : plural(hours / 24, 'day');
}

/** 1:04:37 for the clock of an exam. */
export function countdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const two = (value: number) => String(value).padStart(2, '0');
  const [hours, minutes, seconds] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  return hours ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
}

/** Days such as 2027-01-08 carry no time zone, so they are read as the local day. */
export const readDay = (day: string) => new Date(`${day}T00:00:00`);
export const writeDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
export const mondayOf = (date: Date) => addDays(date, 1 - (date.getDay() || 7));
export function span(from: string, to: string) {
  const [start, end] = [readDay(from), readDay(to)];
  return start.getMonth() === end.getMonth()
    ? `${start.getDate()} to ${shortDay(end)}`
    : `${shortDay(start)} to ${shortDay(end)}`;
}

/** For the date and time fields of the browser, which know no time zone. They show and take the local time. */
export const toField = (value: string | null) => (value ? `${writeDay(new Date(value))}T${clock(value)}` : '');
export const fromField = (value: string) => (value ? new Date(value).toISOString() : null);
