/** When a quiz can be written, and how long it takes. */
export interface Slot {
  opensAt: Date;
  closesAt: Date;
  /** Null is no limit. */
  minutes: number | null;
}

/** Without a limit, nobody needs longer than this. A quiz that is open for a whole week then leaves room for another. */
const LONGEST = 3 * 60;
const MINUTE = 60_000;
const needs = ({ opensAt, closesAt, minutes }: Slot) =>
  Math.min(closesAt.getTime() - opensAt.getTime(), (minutes ?? LONGEST) * MINUTE);

/** So many minutes somebody needs between two quizzes, to breathe and to find the other room. */
const BREAK = 15;
/** Whether there is time for all of the first one, and then for all of the second. */
const inTurn = (first: Slot, second: Slot, pause: number) => {
  const done = first.opensAt.getTime() + needs(first) + pause * MINUTE;
  return Math.max(done, second.opensAt.getTime()) + needs(second) <= second.closesAt.getTime();
};
const fits = (one: Slot, other: Slot, pause: number) => inTurn(one, other, pause) || inTurn(other, one, pause);
/** `clash`: nobody can write both in full, in neither order. `tight`: it works, but without a break. */
export const between = (one: Slot, other: Slot) =>
  !fits(one, other, 0) ? ('clash' as const) : !fits(one, other, BREAK) ? ('tight' as const) : null;

/** A quiz for a certain day, and not one that is open for longer. */
export const ofOneDay = ({ opensAt, closesAt }: Slot) => closesAt.getTime() - opensAt.getTime() <= 24 * 60 * MINUTE;
