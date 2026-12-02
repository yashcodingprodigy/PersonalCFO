// Dream quick-picks shared by onboarding and the Dreams page. Order is pushed by segment (server /user/me →
// segment.dreamOrder, D-73) — every pick stays available, the most relevant come first.
export interface DreamPick { key: string; emoji: string; label: string; goal_type: string; kind: string; name: string }
export const PICKS: DreamPick[] = [
  { key: 'trip', emoji: '✈️', label: 'A trip', goal_type: 'custom', kind: 'experience', name: 'Trip' },
  { key: 'gadget', emoji: '📱', label: 'A gadget', goal_type: 'custom', kind: 'purchase', name: 'New gadget' },
  { key: 'parents', emoji: '💚', label: 'Parents’ health cover', goal_type: 'custom', kind: 'family', name: 'Parents’ health cover' },
  { key: 'course', emoji: '🎓', label: 'Higher studies / a course', goal_type: 'custom', kind: 'purchase', name: 'Higher studies' },
  { key: 'emergency', emoji: '🛟', label: 'Emergency fund', goal_type: 'emergency_fund', kind: 'safety', name: 'Emergency fund' },
  { key: 'vehicle', emoji: '🛵', label: 'A vehicle', goal_type: 'car_purchase', kind: 'purchase', name: 'Vehicle' },
  { key: 'home', emoji: '🏡', label: 'A home', goal_type: 'home_purchase', kind: 'purchase', name: 'My home' },
  { key: 'wedding', emoji: '💍', label: 'A wedding', goal_type: 'custom', kind: 'family', name: 'Wedding' },
  { key: 'business', emoji: '☕', label: 'My own business', goal_type: 'custom', kind: 'milestone', name: 'My own business' },
  { key: 'kids_edu', emoji: '🎒', label: 'Children’s education', goal_type: 'child_education', kind: 'family', name: 'Children’s education' },
  { key: 'retire', emoji: '🌅', label: 'Retirement', goal_type: 'retirement', kind: 'growth', name: 'Retirement' },
  { key: 'other', emoji: '✨', label: 'Something else', goal_type: 'custom', kind: 'experience', name: '' },
];
export function orderedPicks(order?: string[] | null): DreamPick[] {
  if (!order?.length) return PICKS;
  const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? 999 : i; };
  return [...PICKS].sort((a, b) => rank(a.key) - rank(b.key));
}
