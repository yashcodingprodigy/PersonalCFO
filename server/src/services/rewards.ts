// Money Quest rewards (D-85). Every level you clear on the action map (= one finished action) earns a scratch card;
// every 5th level (the end of a world) earns a golden card. What's inside is decided when the card is earned but stays
// hidden until the user scratches it.
//
// What a card can hold — NeoDreams' own perks only, plus clearly-marked SAMPLE brand coupons for demos:
//   • ai_reads  — extra AI document reads this month        • ai_chats — extra Ask Neo questions this month
//   • pro_week  — Pro free for 1 day (golden card: 3 days)       • badge    — a collectible world badge (golden cards)
//   • coupon    — SAMPLE coupon from a made-up brand, shown only to demo accounts or when REWARD_SAMPLE_COUPONS=on.
// Never cash, cashback or anything from a financial company (D-76: no commissions, no product inducements).
// Cards are free — there is no stake — so this is a reward, not a game of chance with money (not legal advice).
import crypto from 'crypto';
import { one, query } from '../db';
import { addQuotaBonus } from './entitlements';
import { DEMO_MOBILE_PREFIX, bustAccess } from './access';

export const PER_WORLD = 5;
// Worlds = the five stages of a money journey (D-91). `glyph` = a NeoDreams Glyph name (no OS emoji).
export const WORLDS = [
  { key: 'safety', name: 'Safety Net', glyph: 'lifebuoy', badge: 'Safety Net Builder', blurb: 'Emergency fund and the basics' },
  { key: 'protect', name: 'Protection', glyph: 'shield', badge: 'Fully Covered', blurb: 'Health and life cover sorted' },
  { key: 'tax', name: 'Tax Saver', glyph: 'receipt', badge: 'Tax Smart', blurb: 'Keep more of what you earn' },
  { key: 'wealth', name: 'Wealth Builder', glyph: 'chartUp', badge: 'Wealth Builder', blurb: 'Investing on autopilot' },
  { key: 'freedom', name: 'Financial Freedom', glyph: 'peak', badge: 'Financially Free', blurb: 'Dreams funded, future secure' },
];
export const worldIndex = (level: number) => Math.min(WORLDS.length - 1, Math.floor((Math.max(1, level) - 1) / PER_WORLD));

export type RewardKind = 'ai_reads' | 'ai_chats' | 'pro_week' | 'badge' | 'coupon';
export interface RewardDraft {
  tier: 'level' | 'golden'; kind: RewardKind; title: string; body: string;
  value: Record<string, any>; expiresInDays: number | null;
}

// Made-up brands — not real companies — so sample coupons can never be mistaken for a real offer.
const SAMPLE_COUPONS = [
  { brand: 'BrewBox Café', glyph: 'coffee', color: '#9A6B12', offer: 'Buy 1 get 1 on any coffee' },
  { brand: 'TrailMate Trips', glyph: 'suitcase', color: '#1F6F86', offer: '₹500 off your next weekend trip' },
  { brand: 'PageTurn Books', glyph: 'books', color: '#5B3A8E', offer: '20% off any book' },
  { brand: 'FitNest Gym', glyph: 'bolt', color: '#B23A2E', offer: '7-day free pass' },
  { brand: 'SnackSquad', glyph: 'smile', color: '#C08A1E', offer: '₹100 off orders above ₹399' },
  { brand: 'GadgetGully', glyph: 'headphones', color: '#21618C', offer: '10% off earphones' },
];

/** Deterministic 0..1 from a seed (same user + level → same card, so retries never re-roll). */
export function rand(seed: string): number {
  const h = crypto.createHash('sha256').update(seed).digest();
  return h.readUInt32BE(0) / 0xffffffff;
}

/** Pure: what goes inside the card for this level (tested). */
export function drawReward(level: number, seed: string, opts: { samples: boolean; proWeekAllowed: boolean }): RewardDraft {
  const r = rand(`${seed}:${level}`);
  if (level % PER_WORLD === 0) {
    const w = WORLDS[worldIndex(level)];
    if (opts.proWeekAllowed && r < 0.5) {
      return { tier: 'golden', kind: 'pro_week', title: 'Pro free for 3 days', body: `You cleared ${w.name}! Talk to Neo by voice as much as you like for 3 days.`, value: { days: 3, badge: w.badge, world: w.key, glyph: 'mic' }, expiresInDays: 30 };
    }
    return { tier: 'golden', kind: 'ai_reads', title: '+3 AI document reads', body: `You cleared ${w.name}! 3 extra AI document reads this month.`, value: { amount: 3, badge: w.badge, world: w.key, glyph: 'doc' }, expiresInDays: 30 };
  }
  const pool: { kind: RewardKind; w: number }[] = [
    { kind: 'ai_reads', w: 35 }, { kind: 'ai_chats', w: 35 },
    ...(opts.proWeekAllowed ? [{ kind: 'pro_week' as RewardKind, w: 5 }] : []),
    ...(opts.samples ? [{ kind: 'coupon' as RewardKind, w: 30 }] : []),
  ];
  const total = pool.reduce((s, p) => s + p.w, 0);
  let x = r * total, kind: RewardKind = pool[0].kind;
  for (const p of pool) { if (x < p.w) { kind = p.kind; break; } x -= p.w; }
  const r2 = rand(`${seed}:${level}:amt`);
  // D-100: small perks — a level is a nudge, not a free plan upgrade.
  if (kind === 'ai_reads') { const a = r2 < 0.75 ? 1 : 2; return { tier: 'level', kind, title: `+${a} AI document read${a > 1 ? 's' : ''}`, body: `${a} extra AI document read${a > 1 ? 's' : ''} this month: a payslip, Form 16 or policy.`, value: { amount: a, glyph: 'doc' }, expiresInDays: 30 }; }
  if (kind === 'ai_chats') { const a = r2 < 0.75 ? 3 : 5; return { tier: 'level', kind, title: `+${a} Ask Neo questions`, body: `${a} extra questions to Neo this month.`, value: { amount: a, glyph: 'chat' }, expiresInDays: 30 }; }
  if (kind === 'pro_week') return { tier: 'level', kind, title: 'Pro free for 1 day', body: 'Unlimited voice chats with Neo in English and Hindi for a day.', value: { days: 1, glyph: 'mic' }, expiresInDays: 30 };
  const c = SAMPLE_COUPONS[Math.floor(r2 * SAMPLE_COUPONS.length) % SAMPLE_COUPONS.length];
  const code = 'DEMO-' + crypto.createHash('sha1').update(`${seed}:${level}:code`).digest('hex').slice(0, 6).toUpperCase();
  return { tier: 'level', kind: 'coupon', title: c.offer, body: `${c.brand} · sample coupon for the demo. Not a real offer.`, value: { brand: c.brand, glyph: c.glyph, color: c.color, code, sample: true }, expiresInDays: 30 };
}

const show = (row: any) => {
  const base = { id: row.reward_id, level: row.level, tier: row.tier, status: row.status, created_at: row.created_at, expires_at: row.expires_at };
  if (row.status === 'new') return { ...base, world: WORLDS[worldIndex(row.level)] };           // still covered
  return { ...base, world: WORLDS[worldIndex(row.level)], kind: row.kind, title: row.title, body: row.body, value: row.value, scratched_at: row.scratched_at, used_at: row.used_at };
};

/** Make sure every level the user has cleared has its card. Returns the cards created now. */
export async function syncRewards(userId: string): Promise<any[]> {
  const u = await one<{ mobile: string | null; done: number; pro_cards: number }>(
    `SELECT u.mobile,
            (SELECT count(*)::int FROM actions a WHERE a.user_id = u.user_id AND a.status = 'done') AS done,
            (SELECT count(*)::int FROM rewards r WHERE r.user_id = u.user_id AND r.kind = 'pro_week' AND r.created_at > now() - interval '30 days') AS pro_cards
       FROM users u WHERE u.user_id = $1`, [userId]);
  if (!u || !u.done) return [];
  const have = new Set((await query<{ level: number }>(`SELECT level FROM rewards WHERE user_id = $1`, [userId])).map((r) => r.level));
  const samples = process.env.REWARD_SAMPLE_COUPONS === 'on' || (!!u.mobile && u.mobile.startsWith(DEMO_MOBILE_PREFIX));
  let proCards = u.pro_cards;
  const created: any[] = [];
  for (let level = 1; level <= Math.min(u.done, 100); level++) {
    if (have.has(level)) continue;
    const d = drawReward(level, userId, { samples, proWeekAllowed: proCards < 1 });   // at most one Pro week a month
    if (d.kind === 'pro_week') proCards++;
    const row = await one(
      `INSERT INTO rewards (user_id, level, tier, kind, title, body, value, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb, CASE WHEN $8::int IS NULL THEN NULL ELSE now() + make_interval(days => $8::int) END)
       ON CONFLICT (user_id, level) DO NOTHING RETURNING *`,
      [userId, level, d.tier, d.kind, d.title, d.body, JSON.stringify(d.value), d.expiresInDays]);
    if (row) created.push(show(row));
  }
  return created;
}

export async function listRewards(userId: string) {
  await syncRewards(userId);
  const rows = await query(`SELECT * FROM rewards WHERE user_id = $1 ORDER BY (status = 'new') DESC, level DESC`, [userId]);
  const done = rows.length;
  const badges = rows.filter((r: any) => r.tier === 'golden' && r.status !== 'new').map((r: any) => { const w = WORLDS[worldIndex(r.level)]; return { name: w.badge, world: w.key, glyph: w.glyph }; });
  return {
    rewards: rows.map(show),
    unscratched: rows.filter((r: any) => r.status === 'new').length,
    levelsCleared: done,
    nextGoldenAt: (Math.floor(done / PER_WORLD) + 1) * PER_WORLD,
    badges,
  };
}

/** Scratch: reveal what's inside. Badges are kept on reveal; perks wait for "Use". */
export async function scratchReward(userId: string, id: string) {
  const row = await one(
    `UPDATE rewards SET status = CASE WHEN kind = 'badge' THEN 'used' ELSE 'revealed' END, scratched_at = now()
      WHERE reward_id = $1 AND user_id = $2 AND status = 'new' RETURNING *`, [id, userId])
    || await one(`SELECT * FROM rewards WHERE reward_id = $1 AND user_id = $2`, [id, userId]);
  return row ? show(row) : null;
}

/** Use a revealed perk. Coupons just get marked used (samples can't be redeemed anywhere). */
export async function useReward(userId: string, id: string): Promise<{ ok: boolean; reward?: any; error?: string }> {
  const row = await one(`SELECT * FROM rewards WHERE reward_id = $1 AND user_id = $2`, [id, userId]);
  if (!row) return { ok: false, error: 'not_found' };
  if (row.status === 'new') return { ok: false, error: 'scratch_first' };
  if (row.status === 'used') return { ok: false, error: 'already_used' };
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) return { ok: false, error: 'expired' };
  const amount = Number(row.value?.amount) || 0;
  if (row.kind === 'ai_reads') await addQuotaBonus(userId, 'doc', amount);
  else if (row.kind === 'ai_chats') await addQuotaBonus(userId, 'chat', amount);
  else if (row.kind === 'pro_week') {
    const days = Number(row.value?.days) || 1;
    await query(`UPDATE users SET pro_perk_until = GREATEST(COALESCE(pro_perk_until, now()), now()) + make_interval(days => $2::int) WHERE user_id = $1`, [userId, days]);
    bustAccess(userId);
  }
  const used = await one(`UPDATE rewards SET status = 'used', used_at = now() WHERE reward_id = $1 RETURNING *`, [id]);
  return { ok: true, reward: show(used) };
}
