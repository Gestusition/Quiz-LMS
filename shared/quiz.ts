/** What a template sets. Times, questions and the key of Safe Exam Browser belong to one quiz alone. */
export interface QuizSettings {
  minutes: number | null;
  tries: number | null;
  mixQuestions: boolean;
  mixOptions: boolean;
  penalty: number;
  results: 'at_once' | 'after_close' | 'by_hand';
  showKey: boolean;
  allowed: string;
}
export interface QuizTemplate {
  id: number;
  name: string;
  description: string;
  settings: QuizSettings;
  courseId: number | null;
  mine: boolean;
}

const base: QuizSettings = {
  minutes: null,
  tries: 1,
  mixQuestions: true,
  mixOptions: true,
  penalty: 0,
  results: 'after_close',
  showKey: true,
  allowed: ''
};
/** These come with Quiz LMS. Their numbers are negative, so that they never meet those of the database. */
export const BUILT_IN: Omit<QuizTemplate, 'courseId' | 'mine'>[] = [
  {
    id: -1,
    name: 'Practice',
    description: 'Three tries, and the result at once',
    settings: { ...base, minutes: 30, tries: 3, results: 'at_once' }
  },
  {
    id: -2,
    name: 'Homework',
    description: 'Two tries, and the result after the end',
    settings: { ...base, minutes: 45, tries: 2, mixOptions: false }
  },
  {
    id: -3,
    name: 'Midterm',
    description: '90 minutes, one try, and the result after the end',
    settings: { ...base, minutes: 90 }
  },
  {
    id: -4,
    name: 'Final exam',
    description: 'Two hours, one try, and you give the results out',
    settings: { ...base, minutes: 120, results: 'by_hand', showKey: false }
  },
  {
    id: -5,
    name: 'Safe Exam Browser',
    description: '90 minutes, and you add the key of the browser before you publish',
    settings: { ...base, minutes: 90, results: 'by_hand', allowed: 'Only Safe Exam Browser' }
  }
];

/**
 * Spreads points over questions so that they make `total`, in the shares that they have now. What rounding leaves over
 * goes to the last ones, so that the sum is exact.
 */
export function spread(points: number[], total: number): number[] {
  const sum = points.reduce((all, one) => all + one, 0);
  if (!points.length || sum <= 0 || total * 100 < points.length) return points;
  const exact = points.map(one => (one / sum) * total * 100);
  const whole = exact.map(one => Math.max(1, Math.floor(one)));
  let left = Math.round(total * 100) - whole.reduce((all, one) => all + one, 0);
  const order = exact
    .map((one, index) => [one - Math.floor(one), index] as const)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .map(([, index]) => index);
  for (let at = 0; left !== 0; at = (at + 1) % order.length) {
    const index = order[at]!;
    if (left > 0) {
      whole[index]! += 1;
      left -= 1;
    } else if (whole[index]! > 1) {
      whole[index]! -= 1;
      left += 1;
    }
  }
  return whole.map(one => one / 100);
}
