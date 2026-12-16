// What each plan gets (pricing v2, D-80) and the monthly usage counters behind the caps.
//   • Plan    — the full money brain; a taste of voice (10 replies/month, D-100); capped AI chats + AI document reads
//   • Pro     — Plan + voice assistant (EN/HI) + effectively unlimited AI (fair-use caps)
//   • Student — Plan features with lower caps; needs a verified college email
// Who gets which features:
//   demo personas → Pro (investor/mentor demos show everything) · PAYWALL=off → Pro (dev / testing)
//   employer-sponsored seats and granted pilots → Plan · paying users → the plan they bought
import { one, query } from '../db';
import { PLANS, PlanKey, asPlanKey } from '../config';
import { accessFor, paywallEnabled } from './access';

export type UsageKind = 'chat' | 'doc' | 'voice';
const LIMIT_KEY: Record<UsageKind, 'qaLimit' | 'docLimit' | 'voiceLimit'> = { chat: 'qaLimit', doc: 'docLimit', voice: 'voiceLimit' };

/** Pure: which plan's features apply (tested). */
export function featurePlan(input: { userPlan?: string | null; reason: 'subscription' | 'sponsored' | 'granted' | 'demo' | 'none'; paywall: boolean; proPerkUntil?: Date | string | null; now?: Date }): PlanKey {
  if (!input.paywall || input.reason === 'demo') return 'pro';
  // "Pro for 7 days" won from a Money Quest scratch card (D-85) — only for people who already have access.
  if (input.reason !== 'none' && input.proPerkUntil && new Date(input.proPerkUntil).getTime() > (input.now || new Date()).getTime()) return 'pro';
  if (input.reason === 'sponsored' || input.reason === 'granted') return 'plan';
  return asPlanKey(input.userPlan);
}

export function limitFor(plan: PlanKey, kind: UsageKind): number {
  return PLANS[plan][LIMIT_KEY[kind]];
}

export const period = (d = new Date()) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

export async function planFor(userId: string): Promise<PlanKey> {
  const [a, u] = await Promise.all([accessFor(userId), one<{ plan: string; pro_perk_until: Date | null }>(`SELECT plan, pro_perk_until FROM users WHERE user_id = $1`, [userId])]);
  return featurePlan({ userPlan: u?.plan, reason: a.reason, paywall: paywallEnabled(), proPerkUntil: u?.pro_perk_until });
}

export async function hasVoice(userId: string): Promise<boolean> {
  return PLANS[await planFor(userId)].voice;
}

/** Voice replies used / allowed this month (D-100: Plan has 10, Pro 200). `left` null = no cap. */
export async function voiceUsage(userId: string): Promise<{ plan: PlanKey; used: number; limit: number | null; left: number | null }> {
  const plan = await planFor(userId);
  const l = limitFor(plan, 'voice');
  const row = await one<{ count: number; bonus: number }>(`SELECT count, bonus FROM usage_counters WHERE user_id = $1 AND period = $2 AND kind = 'voice'`, [userId, period()]);
  const used = row?.count ?? 0;
  if (l === Infinity) return { plan, used, limit: null, left: null };
  const limit = l > 0 ? l + (row?.bonus ?? 0) : 0;
  return { plan, used, limit, left: Math.max(0, limit - used) };
}

export interface QuotaResult { ok: boolean; plan: PlanKey; used: number; limit: number }

/** Count one use if the user is under this month's cap. Atomic: never goes over the limit. */
export async function useQuota(userId: string, kind: UsageKind): Promise<QuotaResult> {
  const plan = await planFor(userId);
  const limit = limitFor(plan, kind);
  if (limit <= 0) return { ok: false, plan, used: 0, limit };
  const p = period();
  if (limit === Infinity) {
    const r = await one<{ count: number }>(
      `INSERT INTO usage_counters (user_id, period, kind, count) VALUES ($1,$2,$3,1)
       ON CONFLICT (user_id, period, kind) DO UPDATE SET count = usage_counters.count + 1 RETURNING count`, [userId, p, kind]);
    return { ok: true, plan, used: r?.count ?? 1, limit };
  }
  const r = await one<{ count: number }>(
    `INSERT INTO usage_counters (user_id, period, kind, count) VALUES ($1,$2,$3,1)
     ON CONFLICT (user_id, period, kind) DO UPDATE SET count = usage_counters.count + 1
       WHERE usage_counters.count < $4 + usage_counters.bonus
     RETURNING count, bonus`, [userId, p, kind, limit]);
  if (r) return { ok: true, plan, used: r.count, limit: limit + ((r as any).bonus || 0) };
  return { ok: false, plan, used: limit, limit };
}

/** Give a use back (e.g. the AI call failed, so it shouldn't count). */
/** Add extra uses to this month's cap (scratch-card perk). */
export async function addQuotaBonus(userId: string, kind: UsageKind, amount: number): Promise<void> {
  await query(
    `INSERT INTO usage_counters (user_id, period, kind, count, bonus) VALUES ($1,$2,$3,0,$4)
     ON CONFLICT (user_id, period, kind) DO UPDATE SET bonus = usage_counters.bonus + $4`, [userId, period(), kind, amount]);
}

export async function refundQuota(userId: string, kind: UsageKind): Promise<void> {
  await query(`UPDATE usage_counters SET count = GREATEST(count - 1, 0) WHERE user_id = $1 AND period = $2 AND kind = $3`, [userId, period(), kind]);
}

export async function usageSummary(userId: string) {
  const plan = await planFor(userId);
  const rows = await query<{ kind: UsageKind; count: number; bonus: number }>(`SELECT kind, count, bonus FROM usage_counters WHERE user_id = $1 AND period = $2`, [userId, period()]);
  const used = (k: UsageKind) => rows.find((r) => r.kind === k)?.count ?? 0;
  const bonus = (k: UsageKind) => rows.find((r) => r.kind === k)?.bonus ?? 0;
  const cap = (k: UsageKind) => { const l = limitFor(plan, k); return l === Infinity ? null : l + (l > 0 ? bonus(k) : 0); };
  return {
    plan, name: PLANS[plan].name, voiceAllowed: PLANS[plan].voice, period: period(),
    chat: { used: used('chat'), limit: cap('chat') },
    doc: { used: used('doc'), limit: cap('doc') },
    voice: { used: used('voice'), limit: cap('voice') },
  };
}

/** Friendly limit messages (EN/HI). */
export function limitMessage(kind: UsageKind, plan: PlanKey, limit: number, lang: 'en' | 'hi' = 'en'): string {
  const name = PLANS[plan].name;
  if (kind === 'voice' && limit <= 0) {
    return lang === 'hi'
      ? 'वॉइस असिस्टेंट Pro प्लान में मिलता है। आप टाइप करके Neo से पूछ सकते हैं, या Pro पर अपग्रेड करें।'
      : 'The voice assistant comes with Plan (10 replies a month) and Pro (200). You can keep typing to Neo.';
  }
  if (kind === 'voice' && plan !== 'pro') {
    return lang === 'hi'
      ? `आपने इस महीने के ${limit} वॉइस जवाब इस्तेमाल कर लिए। Pro में हर महीने 200 वॉइस जवाब, 1,000 सवाल और 100 AI डॉक्यूमेंट रीड मिलते हैं — या टाइप करके Neo से बात करते रहें।`
      : `You've used your ${limit} voice replies for this month. Pro gives you 200 voice replies, 1,000 questions and 100 AI document reads a month — or keep typing to Neo for free.`;
  }
  const what = kind === 'chat' ? (lang === 'hi' ? 'सवाल' : 'questions to Neo') : kind === 'doc' ? (lang === 'hi' ? 'AI डॉक्यूमेंट रीड' : 'AI document reads') : (lang === 'hi' ? 'वॉइस जवाब' : 'voice replies');
  return lang === 'hi'
    ? `आप इस महीने ${name} प्लान के सभी ${limit} ${what} इस्तेमाल कर चुके हैं। अगले महीने फिर मिलेंगे, या ज़्यादा के लिए Pro लें।`
    : `You've used all ${limit} ${what} on ${name} this month. They reset on the 1st — or upgrade to Pro for more.`;
}
