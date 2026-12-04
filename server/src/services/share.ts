// Share a dream plan on WhatsApp (D-73). 47% of people ask family about money — sharing a plan with a parent,
// partner or friend fits how decisions are already made, and every share invites the reader to plan their own.
// Privacy: the shared snapshot holds ONLY first name + the dream's name, amount, date, monthly amount and progress.
// No income, no balances. A link can be revoked any time.
import crypto from 'crypto';
import { query, one } from '../db';
import { config } from '../config';
import { runBrain } from './brain';
import { inrIN } from '../lib/money';
import { track } from './analytics';

export const BRAND = 'Neodreams'; // one place to change when the product is renamed

export interface ShareSnapshot {
  firstName: string; dream: string; target: number; date: string | null; monthly: number;
  progressPct: number; status: string; createdAt: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_HI = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
export function prettyMonth(ym: string | null, lang: 'en' | 'hi' = 'en'): string {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  return `${(lang === 'hi' ? MONTHS_HI : MONTHS)[(m || 1) - 1]} ${y}`;
}

export function shareUrl(token: string): string { return `${config.appUrl.replace(/\/$/, '')}/share?t=${token}`; }

/** The pre-drafted WhatsApp message (sender's voice) + an invite for the reader to get the app. */
export function shareText(s: ShareSnapshot, url: string, lang: 'en' | 'hi' = 'en'): string {
  const when = prettyMonth(s.date, lang);
  if (lang === 'hi') {
    return `🎯 मैं अपने सपने "${s.dream}" की प्लानिंग कर रहा/रही हूँ: ${inrIN(s.target)}${when ? `, ${when} तक` : ''}। हर महीने ${inrIN(s.monthly)} अलग रख रहा/रही हूँ — अभी ${s.progressPct}% पूरा!\n\nमेरा प्लान देखें: ${url}\n\nआप भी 2 मिनट में अपने सपने का प्लान बनाइए — ${BRAND} डाउनलोड करें 👉 ${config.appUrl}`;
  }
  return `🎯 I'm planning my ${s.dream}: ${inrIN(s.target)}${when ? ` by ${when}` : ''}, putting aside ${inrIN(s.monthly)} a month — ${s.progressPct}% there already!\n\nSee my plan: ${url}\n\nPlan your own dream in 2 minutes — get ${BRAND} 👉 ${config.appUrl}`;
}

export function whatsappUrl(text: string): string { return `https://wa.me/?text=${encodeURIComponent(text)}`; }

export async function createShare(userId: string, goalId: string, lang: 'en' | 'hi' = 'en') {
  const brain = await runBrain(userId, lang);
  const it = brain?.plan.items.find((x) => x.id === goalId && !x.virtual);
  if (!it) { const e: any = new Error('Dream not found.'); e.code = 'not_found'; throw e; }
  const u = await one<{ name: string | null }>(`SELECT name FROM users WHERE user_id = $1`, [userId]);
  const snap: ShareSnapshot = {
    firstName: (u?.name || '').trim().split(/\s+/)[0] || 'A friend',
    dream: it.name, target: it.adjustedTarget, date: it.targetDate || it.projectedDate,
    monthly: it.allocated || it.need,
    progressPct: it.adjustedTarget > 0 ? Math.min(100, Math.round((it.saved / it.adjustedTarget) * 100)) : 0,
    status: it.status, createdAt: new Date().toISOString(),
  };
  const token = crypto.randomBytes(9).toString('base64url');
  await query(`INSERT INTO plan_shares (token, user_id, goal_id, snapshot) VALUES ($1, $2, $3, $4)`, [token, userId, goalId, JSON.stringify(snap)]);
  const url = shareUrl(token);
  const text = shareText(snap, url, lang);
  track(userId, 'plan_shared', { goal_id: goalId });
  return { token, url, text, whatsappUrl: whatsappUrl(text), snapshot: snap };
}

export async function getPublicShare(token: string): Promise<(ShareSnapshot & { brand: string; appUrl: string }) | null> {
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(token)) return null;
  const row = await one<{ snapshot: ShareSnapshot }>(
    `UPDATE plan_shares SET views = views + 1 WHERE token = $1 AND revoked_at IS NULL RETURNING snapshot`, [token]);
  return row ? { ...row.snapshot, brand: BRAND, appUrl: config.appUrl } : null;
}

export async function listShares(userId: string) {
  return query(`SELECT token, goal_id, snapshot, views, created_at FROM plan_shares WHERE user_id = $1 AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 50`, [userId]);
}
export async function revokeShare(userId: string, token: string) {
  await query(`UPDATE plan_shares SET revoked_at = now() WHERE token = $1 AND user_id = $2`, [token, userId]);
}
