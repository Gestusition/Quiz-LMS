/** The drawings that a course can have, each with a name for the one who chooses. */
export const ARTS = {
  roots: 'Roots',
  surface: 'Normal distribution',
  tree: 'Tree',
  tables: 'Tables',
  sphere: 'Planet',
  waves: 'Waves',
  helix: 'Helix',
  attractor: 'Chaos',
  galaxy: 'Galaxy',
  knot: 'Knot',
  field: 'Magnet',
  ridges: 'Ridges',
  strings: 'Strings',
  flow: 'Wind'
} as const;
export type Art = keyof typeof ARTS;
export const ART_NAMES = Object.keys(ARTS) as [Art, ...Art[]];

/** Blue with a red way through it, the greys of a pencil, or the colour of the course. */
export const TONES = { blue: 'Blue', ink: 'Pencil', own: 'Colour of the course' } as const;
export type Tone = keyof typeof TONES;
export const TONE_NAMES = Object.keys(TONES) as [Tone, ...Tone[]];
