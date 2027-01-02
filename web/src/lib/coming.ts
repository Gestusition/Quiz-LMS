import { due } from './time';
import type { StudentHome, TeacherToday, WorkItem } from './types';

type Lecture = StudentHome['lectures'][number];

/** In the middle of a sentence a day is written small: "opens tomorrow 14:00". */
export const at = (value: string) =>
  due(value)
    .replace(/^T(omorrow)/, 't$1')
    .replace(/^Y(esterday)/, 'y$1');
export const startOf = (lecture: Pick<Lecture, 'date' | 'startsAt'>) => `${lecture.date}T${lecture.startsAt}`;
/** Lectures that are not over yet. */
export const ahead = <T extends Pick<Lecture, 'date' | 'endsAt'>>(lectures: T[], now = Date.now()) =>
  lectures.filter(lecture => Date.parse(`${lecture.date}T${lecture.endsAt}`) > now);
/** Work opens first, and then it ends. This is whichever comes next. */
export const nextMoment = (
  item: Pick<WorkItem | TeacherToday['next'][number], 'opensAt' | 'closesAt'>,
  now = Date.now()
) => (item.opensAt && Date.parse(item.opensAt) > now ? item.opensAt : item.closesAt);
