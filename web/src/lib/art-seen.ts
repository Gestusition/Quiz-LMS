import type { Art } from './art';

/**
 * A drawing plays once for everybody. Where the same one turns up again it stands still, until somebody points at it or
 * touches it. This lasts as long as the tab is open.
 */
const KEY = 'quiz.drawings';
const read = (): Art[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as Art[];
  } catch {
    return [];
  }
};
const played = new Set<Art>();
const playing = new Map<Art, object>();
let asked = false;

/** Says whether this one may play by itself. Of two that are the same on one page, only the first may. */
export function mayPlay(art: Art, who: object) {
  if (!asked) {
    asked = true;
    for (const name of read()) played.add(name);
  }
  if (played.has(art) || (playing.has(art) && playing.get(art) !== who)) return false;
  playing.set(art, who);
  return true;
}
export function hasPlayed(art: Art) {
  if (played.has(art)) return;
  played.add(art);
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...played]));
  } catch {
    // A browser may forbid it. Then it is kept only until the page is loaded again.
  }
}
/** Somebody left before it had really begun, so that another one may still play. */
export function stopPlaying(art: Art, who: object) {
  if (playing.get(art) === who) playing.delete(art);
}
