// Neo the dog — NeoDreams' mascot (D-91), drawn in the glyph style (ink outline + off-register colour body).
// Shared geometry: the SAME file lives at web/src/lib/neoMascot.ts and mobile/src/lib/neoMascot.ts — edit both together.
// 100 x 100 grid, sitting, facing you. Parts are separate so the clients can animate the tail, ears and eyes.

export const NEO_COLORS = {
  fur: '#F2B66D', furDark: '#C98A4B', cream: '#FFF1DC', ink: '#1A2421',
  collar: '#4ECCAE', tag: '#FFB547', tongue: '#FF6B8B', blush: '#FF9C8A',
} as const;

type Part = { d: string; fill: keyof typeof NEO_COLORS; outline?: boolean };

export const NEO_OFFSET = 2;
export const NEO_STROKE = 3;

/** Tail pivots at (66, 82). Drawn as a thick outlined stroke. */
export const NEO_TAIL = { d: 'M66 84C80 84 88 72 89 58', pivot: [66, 84] as const };

export const NEO_BODY: Part[] = [
  { d: 'M31 93C29 74 37 61 50 61C63 61 71 74 69 93Z', fill: 'fur', outline: true },
  { d: 'M41 93C40 81 44 72 50 72C56 72 60 81 59 93Z', fill: 'cream' },
  { d: 'M33 93A7.5 4.5 0 0 1 48 93Z', fill: 'cream', outline: true },
  { d: 'M52 93A7.5 4.5 0 0 1 67 93Z', fill: 'cream', outline: true },
];

/** Ears pivot at their top joint so they can flap on a hop. */
export const NEO_EAR_L = { d: 'M30 24C19 21 12 34 15 49C17 56 25 55 28 46Z', pivot: [29, 25] as const };
export const NEO_EAR_R = { d: 'M70 24C81 21 88 34 85 49C83 56 75 55 72 46Z', pivot: [71, 25] as const };

export const NEO_HEAD: Part[] = [
  { d: 'M50 17C66 17 77 27 77 41C77 56 65 64 50 64C35 64 23 56 23 41C23 27 34 17 50 17Z', fill: 'fur', outline: true },
  { d: 'M50 17C55 17 58 21 58 26C58 30 54 32 50 32C46 32 42 30 42 26C42 21 45 17 50 17Z', fill: 'cream' },
  { d: 'M37 50C37 43 43 40 50 40C57 40 63 43 63 50C63 57 57 60 50 60C43 60 37 57 37 50Z', fill: 'cream', outline: true },
  { d: 'M32 47A3.6 2.3 0 1 0 39.2 47A3.6 2.3 0 1 0 32 47Z', fill: 'blush' },
  { d: 'M60.8 47A3.6 2.3 0 1 0 68 47A3.6 2.3 0 1 0 60.8 47Z', fill: 'blush' },
];

export const NEO_NOSE = 'M44.5 44.5C44.5 41.5 55.5 41.5 55.5 44.5C55.5 47.5 52.5 49.5 50 49.5C47.5 49.5 44.5 47.5 44.5 44.5Z';
export const NEO_MOUTH = 'M50 49.5V52.5M44 52C46 55.5 49 55.5 50 52.5C51 55.5 54 55.5 56 52';
export const NEO_TONGUE = 'M46.8 53.6C46.8 60 53.2 60 53.2 53.6Z';
/** Eyes: centre points; clients draw an ink circle r 3.6 + a white glint, and squash Y to blink. */
export const NEO_EYES = [[40, 36], [60, 36]] as const;
export const NEO_COLLAR = 'M35 61.5C44 66 56 66 65 61.5';
export const NEO_TAG = { cx: 50, cy: 69.5, r: 5 };
/** The brand spark on the collar tag. */
export const NEO_TAG_SPARK = 'M50 65.6L51.1 68.4L53.9 69.5L51.1 70.6L50 73.4L48.9 70.6L46.1 69.5L48.9 68.4Z';

/** Things Neo says when you tap him on the quest map. */
export const NEO_LINES = [
  'Woof! One move at a time.',
  'Every level you clear wins a scratch card.',
  'Small steps, big dreams.',
  'Finish this level and I get a treat!',
  'Your future self says thank you.',
  'Five levels = a golden card.',
];
