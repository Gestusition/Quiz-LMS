import { clock, fullDay, moment, readDay, shortDay } from './time';

type Values = Record<string, unknown>;
interface Field {
  name: string;
  /** What stands there when there is no value. */
  none?: string;
  show?: (value: never) => string;
  /** Too long to read in a list, or of no use there. It only says that it is another one now. */
  quiet?: boolean;
}

const minutes = (value: number) => `${value} ${value === 1 ? 'minute' : 'minutes'}`;
const LETTERS = (steps: { letter: string; from: number }[]) =>
  steps.map(step => `${step.letter} from ${step.from}`).join(', ');
const RESULTS: Record<string, string> = {
  at_once: 'right after handing in',
  after_close: 'when it closes',
  by_hand: 'when the teacher gives them out'
};

/** The names of fields as people say them, and not as the database does. */
const FIELDS: Record<string, Field> = {
  number: { name: 'number' },
  active: { name: 'account', show: (open: boolean) => (open ? 'open' : 'closed') },
  extraMinutes: { name: 'extra time', show: minutes },
  picture: { name: 'picture', quiet: true },
  cover: { name: 'picture', quiet: true },
  class: { name: 'class', none: 'none' },
  department: { name: 'department', none: 'none' },
  week: { name: 'week', none: 'none' },

  art: { name: 'drawing' },
  tone: { name: 'look of the drawing' },
  icon: { name: 'sign' },
  description: { name: 'about this course', quiet: true },
  officeHours: { name: 'office hours' },
  capacity: { name: 'places', none: 'no limit' },
  published: { name: 'students can see it' },
  letters: { name: 'letter grades', none: 'those of the school', show: LETTERS },

  body: { name: 'text', quiet: true },
  opensAt: { name: 'opens', none: 'no time' },
  closesAt: { name: 'closes', none: 'no time' },
  endsAt: { name: 'end', none: 'no time' },
  startsOn: { name: 'first day' },
  endsOn: { name: 'last day' },
  minutes: { name: 'time', none: 'no limit', show: minutes },
  tries: { name: 'tries', none: 'no limit' },
  mixQuestions: { name: 'questions in mixed order' },
  mixOptions: { name: 'answers in mixed order' },
  penalty: {
    name: 'a wrong guess costs',
    show: (share: number) => (share ? `${Math.round(share * 100)}% of the points` : 'nothing')
  },
  results: { name: 'results come', show: (when: string) => RESULTS[when] ?? when },
  showKey: { name: 'right answers are shown' },
  allowed: { name: 'allowed' },
  sebKey: { name: 'key for Safe Exam Browser', none: 'none' },
  latePenalty: { name: 'points off for each day late', none: 'nothing is taken in late' },
  helpful: { name: 'helpful pages', quiet: true },
  'counts towards': { name: 'counts towards' },

  given: { name: 'points', none: 'none' },
  points: { name: 'points', none: 'none' },
  comment: { name: 'comment', none: 'none' },
  note: { name: 'note', none: 'none' },

  schoolName: { name: 'school name' },
  timeZone: { name: 'time zone' },
  maintenance: {
    name: 'maintenance',
    show: ({ on, message }: { on: boolean; message: string }) =>
      on ? ['on', message].filter(Boolean).join(', ') : 'off'
  }
};

const MOMENT = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/;
const DAY = /^\d{4}-\d\d-\d\d$/;
const LONGEST = 120;
const cut = (text: string) => (text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text);
/** `somethingLikeThis` in words, for a field that nobody has named yet. */
const words = (key: string) => key.replace(/([A-Z])/g, ' $1').toLowerCase();

const show = (value: unknown, field?: Field): string => {
  if (value === null || value === undefined || value === '') return field?.none ?? 'nothing';
  if (field?.show) return cut(field.show(value as never));
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'string' && MOMENT.test(value))
    return new Date(value).getFullYear() === new Date().getFullYear()
      ? moment(value)
      : `${fullDay(value)}, ${clock(value)}`;
  if (typeof value === 'string' && DAY.test(value)) return fullDay(readDay(value));
  return cut(typeof value === 'object' ? JSON.stringify(value).replace(/["{}[\]]/g, '') : String(value));
};

export interface Line {
  name: string;
  /** Left out when it only says that something is different now. */
  values?: [before: string, after: string];
}
/** What was before and what is now, field by field. Empty when the log has only one of the two. */
export function changesIn(before: unknown, after: unknown): Line[] {
  const [old, now] = [(before ?? {}) as Values, (after ?? {}) as Values];
  if (!Object.keys(old).length) return [];
  return Object.keys(now).map(key => {
    const field = FIELDS[key];
    const name = field?.name ?? words(key);
    const values: [string, string] = [show(old[key], field), show(now[key], field)];
    // Cut, or shown in a few words, two values can look the same.
    return field?.quiet || values[0] === values[1] ? { name } : { name, values };
  });
}

const nameIn = (side: unknown) => {
  const { name, title, code } = (side ?? {}) as Values;
  const found = name ?? title ?? code;
  return typeof found === 'string' ? found : '';
};
/** What somebody did, and with what: "changed a quiz: Midterm". */
export function sentence(row: { action: string; about: string; before: unknown; after: unknown }) {
  const action = row.action.replace(/\d{4}-\d\d-\d\d/, day => shortDay(readDay(day)));
  const about = nameIn(row.after) || nameIn(row.before) || row.about;
  if (!about || action.includes(about)) return action;
  return `${action}${action.includes(': ') ? ', ' : ': '}${about}`;
}
