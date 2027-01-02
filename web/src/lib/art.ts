import { ARTS, type Art, type Tone } from '../../../shared/art';
import { attractor, field, flow, galaxy, helix, knot, ridges, sphere, strings, waves } from './art-motion';
import { normal, roots, tables, tree } from './art-subjects';

export { ARTS, type Art, type Tone };

/**
 * Takes one dot. Lengths are counted in heights of the window in which the drawing stands. A dot with `order` belongs to
 * the way through the drawing, which has a colour of its own and comes up from 0 to 1.
 */
export type Put = (x: number, y: number, alpha: number, size: number, order?: number) => void;

/** A drawing that moves. It is computed anew for every moment, so it never ends and never jumps back. */
export interface Drawing {
  /** Left, top, right and bottom around the middle, for a window that shows all of it. */
  box: [left: number, top: number, right: number, bottom: number];
  /** A large drawing stands further away in such a window. */
  zoom?: number;
  /** How far down its middle stands in a window that is wide and low. */
  down: number;
  /** Gives every dot at a time in seconds. With `step` 2, a small window gets only every second one. */
  at: (time: number, put: Put, step: number) => void;
}

const MAKE: Record<Art, () => Drawing> = {
  roots,
  surface: normal,
  tree,
  tables,
  sphere,
  waves,
  helix,
  attractor,
  galaxy,
  knot,
  field,
  ridges,
  strings,
  flow
};
const made = new Map<Art, Drawing>();
export function drawingOf(art: Art): Drawing {
  let drawing = made.get(art);
  if (!drawing) made.set(art, (drawing = MAKE[art]()));
  return drawing;
}
