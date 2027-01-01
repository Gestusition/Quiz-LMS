export type When = 'now' | 'earlier' | 'next';

/** Whether a course runs in the current term, in one that is over, or in one that has not begun. Days as 2027-01-15. */
export const whenOf = (course: { current: boolean; startsOn: string }, today: string): When =>
  course.current ? 'now' : course.startsOn > today ? 'next' : 'earlier';
