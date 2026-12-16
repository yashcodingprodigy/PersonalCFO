// Money Quest worlds (D-91). Same names/badges as server/src/services/rewards.ts WORLDS.
// The SAME file lives at web/src/lib/questWorlds.ts and mobile/src/lib/questWorlds.ts — edit both together.
import type { GlyphName } from './glyphs';

export interface QuestWorld {
  key: string; name: string; badge: string; blurb: string; glyph: GlyphName;
  sky: [string, string];            // top → bottom of the scene
  hills: [string, string, string];  // far → near
  ink: string;                      // label colour on this world
  node: [string, string, string];   // current-level button: light, mid, shadow
  props: GlyphName[];               // scenery glyphs floating at the sides
}

export const PER_WORLD = 5;

export const QUEST_WORLDS: QuestWorld[] = [
  { key: 'safety', name: 'Safety Net', badge: 'Safety Net Builder', blurb: 'Emergency fund and the basics', glyph: 'lifebuoy',
    sky: ['#BFE3FF', '#E9F6FF'], hills: ['#9CD3FF', '#6FBCF7', '#3E9BE6'], ink: '#14507F', node: ['#A9DAFF', '#3E9BE6', '#1D5F99'],
    props: ['lifebuoy', 'umbrella', 'piggy', 'shield', 'cash', 'heart'] },
  { key: 'protect', name: 'Protection', badge: 'Fully Covered', blurb: 'Health and life cover sorted', glyph: 'shield',
    sky: ['#DCD2FF', '#F4F0FF'], hills: ['#C6B6FF', '#A58BFF', '#7E5FE8'], ink: '#4B2FA8', node: ['#D3C6FF', '#8D6BFF', '#4B2FA8'],
    props: ['shield', 'health', 'heart', 'umbrella', 'fort', 'lock'] },
  { key: 'tax', name: 'Tax Saver', badge: 'Tax Smart', blurb: 'Keep more of what you earn', glyph: 'receipt',
    sky: ['#FFE0A8', '#FFF5DE'], hills: ['#FFD27E', '#FFB547', '#E8912A'], ink: '#8A4D07', node: ['#FFE2A6', '#FFAA2B', '#A8600B'],
    props: ['receipt', 'calculator', 'coin', 'doc', 'scissors', 'calendar'] },
  { key: 'wealth', name: 'Wealth Builder', badge: 'Wealth Builder', blurb: 'Investing on autopilot', glyph: 'chartUp',
    sky: ['#C4F0E0', '#EDFBF5'], hills: ['#9BE5C9', '#4ECCAE', '#22A383'], ink: '#0E5C49', node: ['#B6F0DC', '#2FBC9B', '#0E6B55'],
    props: ['chartUp', 'sprout', 'coin', 'gold', 'pie', 'bars'] },
  { key: 'freedom', name: 'Financial Freedom', badge: 'Financially Free', blurb: 'Dreams funded, future secure', glyph: 'peak',
    sky: ['#FFC9B8', '#FFEDE5'], hills: ['#FFAD95', '#FF7A5C', '#E2553A'], ink: '#8E2D17', node: ['#FFC7B6', '#FF6B4A', '#9C3018'],
    props: ['plane', 'home', 'sunrise', 'crown', 'star', 'rocket'] },
];

export const worldIndexOf = (level: number) => Math.min(QUEST_WORLDS.length - 1, Math.floor((Math.max(1, level) - 1) / PER_WORLD));
export const worldOf = (level: number) => QUEST_WORLDS[worldIndexOf(level)];
export const worldByKey = (key?: string) => QUEST_WORLDS.find((w) => w.key === key);

/** Done actions first (oldest completion = level 1), then open ones in the order you should do them — a move that is
 *  part done (D-100: invested less than its target) comes first among the open ones, so it is the current level. */
export interface Level { id: string; title: string; done: boolean; points: number; n: number; progress: number }
export function buildLevels(actions: any[]): Level[] {
  const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const pct = (a: any) => (a.status === 'done' ? 100 : Math.max(0, Math.min(99, Number(a.progress_pct) || 0)));
  const done = actions.filter((a) => a.status === 'done')
    .sort((a, b) => String(a.completed_at || '').localeCompare(String(b.completed_at || '')));
  const open = actions.filter((a) => ['pending', 'in_progress', 'deferred'].includes(a.status))
    .sort((a, b) => (Number(pct(b) > 0) - Number(pct(a) > 0)) || (rank[a.priority || 'medium'] - rank[b.priority || 'medium']) || (b.impact_score - a.impact_score));
  return [...done, ...open].map((a, i) => ({ id: a.action_id, title: a.title, done: a.status === 'done', points: Number(a.impact_score) || 0, n: i + 1, progress: pct(a) / 100 }));
}
