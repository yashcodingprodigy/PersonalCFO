// Segments (D-73, Nov 2026 survey). Every option stays available to everyone; we only change what we PUSH first.
//   student      → free-time learner: gamified, course/gadget/trip dreams, self-file (rarely needs to file at all)
//   early        → working 18–30 (our first customer): trip / higher studies / home / business, self-file guide
//   established  → 31+: children's education, retirement, home; 63% file via a CA → CA path pushed
export type Segment = 'student' | 'early' | 'established';

export interface SegmentPush {
  segment: Segment;
  label: string;
  filing: 'self' | 'ca';            // which ITR path the File page highlights
  plan: 'plan' | 'student';          // which plan the Plans page highlights (D-80: we steer to Plan yearly; Pro is the anchor)
  cycle: 'monthly' | 'annual';
  dreamOrder: string[];             // quick-pick keys, most relevant first
}

export function segmentFor(u: { age?: number | null; employment_type?: string | null }): Segment {
  if (u.employment_type === 'student') return 'student';
  if (u.age != null && Number(u.age) >= 31) return 'established';
  return 'early';
}

const PUSH: Record<Segment, Omit<SegmentPush, 'segment'>> = {
  student: {
    label: 'Student', filing: 'self', plan: 'student', cycle: 'annual',
    dreamOrder: ['course', 'gadget', 'trip', 'emergency', 'vehicle', 'business', 'parents', 'home', 'wedding', 'kids_edu', 'retire', 'other'],
  },
  early: {
    label: 'Early earner', filing: 'self', plan: 'plan', cycle: 'annual',
    dreamOrder: ['trip', 'course', 'home', 'business', 'emergency', 'vehicle', 'wedding', 'parents', 'gadget', 'kids_edu', 'retire', 'other'],
  },
  established: {
    label: 'Family & future', filing: 'ca', plan: 'plan', cycle: 'annual',
    dreamOrder: ['kids_edu', 'retire', 'home', 'parents', 'emergency', 'wedding', 'vehicle', 'business', 'trip', 'course', 'gadget', 'other'],
  },
};

export function segmentPush(u: { age?: number | null; employment_type?: string | null }): SegmentPush {
  const segment = segmentFor(u);
  return { segment, ...PUSH[segment] };
}

/** Sorts quick-pick items (anything with a `key`) by the segment's order; unknown keys keep their place at the end. */
export function orderPicks<T extends { key: string }>(picks: T[], order: string[]): T[] {
  const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? 999 : i; };
  return [...picks].sort((a, b) => rank(a.key) - rank(b.key));
}
