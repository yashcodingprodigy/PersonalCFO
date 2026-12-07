// Paid from day 1 (D-73): no free tier, no free trial. A user has access when ONE of these is true:
//   • a paid subscription is running (active, or cancelled but still inside the paid period)
//   • their employer sponsors seats (company-paid joiner benefit) → users.access_until
//   • access granted by us for a company pilot (cron-key admin) → users.access_until
//   • it's a demo persona (+9190000000…) used for mentor / investor demos
// Recognised employers can also give a DISCOUNT instead of a sponsored seat (users verify a work email).
import { one } from '../db';
import { PLANS, PlanKey } from '../config';

export const DEMO_MOBILE_PREFIX = '+9190000000';
const FREE_MAIL = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'me.com', 'rediffmail.com', 'proton.me', 'protonmail.com', 'aol.com', 'zoho.com', 'yandex.com', 'gmx.com']);

export interface Employer { employer_id: string; name: string; discount_pct: number; sponsored: boolean }
export interface Access {
  active: boolean;
  reason: 'subscription' | 'sponsored' | 'granted' | 'demo' | 'none';
  until: string | null;
  employer: Employer | null;
  paywallEnabled: boolean;
}

export const paywallEnabled = () => process.env.PAYWALL !== 'off';

/** Pure decision (tested). */
export function decideAccess(u: {
  mobile?: string | null; plan_status?: string | null; paid_until?: Date | string | null;
  access_until?: Date | string | null; employer_sponsored?: boolean | null;
}, now = new Date()): Pick<Access, 'active' | 'reason' | 'until'> {
  const t = (v: any) => (v ? new Date(v).getTime() : 0);
  if (u.mobile && u.mobile.startsWith(DEMO_MOBILE_PREFIX)) return { active: true, reason: 'demo', until: null };
  if (t(u.paid_until) > now.getTime()) return { active: true, reason: 'subscription', until: new Date(u.paid_until as any).toISOString() };
  if (u.plan_status === 'active' && !u.paid_until) return { active: true, reason: 'subscription', until: null };
  if (t(u.access_until) > now.getTime()) {
    return { active: true, reason: u.employer_sponsored ? 'sponsored' : 'granted', until: new Date(u.access_until as any).toISOString() };
  }
  return { active: false, reason: 'none', until: null };
}

// Tiny cache so the paywall check doesn't hit the DB on every request (busted on any billing change).
const cache = new Map<string, { at: number; v: Access }>();
export function bustAccess(userId: string) { cache.delete(userId); }

export async function accessFor(userId: string): Promise<Access> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < 20_000) return hit.v;
  const r = await one<any>(
    `SELECT u.mobile, u.plan_status, u.access_until, e.employer_id, e.name AS employer_name, e.discount_pct, e.sponsored,
            (SELECT max(s.current_period_end) FROM subscriptions s
              WHERE s.user_id = u.user_id AND s.status IN ('active','cancelled')) AS paid_until
       FROM users u LEFT JOIN employers e ON e.employer_id = u.employer_id AND e.active
      WHERE u.user_id = $1`, [userId]);
  const d = decideAccess({ mobile: r?.mobile, plan_status: r?.plan_status, paid_until: r?.paid_until, access_until: r?.access_until, employer_sponsored: r?.sponsored });
  const v: Access = {
    ...d,
    employer: r?.employer_id ? { employer_id: r.employer_id, name: r.employer_name, discount_pct: Number(r.discount_pct) || 0, sponsored: !!r.sponsored } : null,
    paywallEnabled: paywallEnabled(),
  };
  cache.set(userId, { at: Date.now(), v });
  return v;
}

export function workDomain(email: string): string | null {
  const m = /^[^@\s]+@([^@\s]+\.[^@\s]+)$/.exec(email.trim().toLowerCase());
  if (!m) return null;
  return FREE_MAIL.has(m[1]) ? null : m[1];
}

/** Price after an employer discount (paise, GST-inclusive). */
export function priceFor(plan: PlanKey, cycle: 'monthly' | 'annual', discountPct = 0): number {
  const base = cycle === 'annual' ? PLANS[plan].annual : PLANS[plan].monthly;
  const d = Math.max(0, Math.min(100, Math.round(discountPct)));
  return Math.round((base * (100 - d)) / 100 / 100) * 100; // round to whole rupees
}

// ── Student plan (D-80): a college email proves you're a student ────────────
// Indian academic domains end in .ac.in / .edu.in; many private universities use their own .edu or .in domain,
// so we also keep a list of well-known ones (extend as students ask).
const KNOWN_COLLEGE = new Set([
  'manipal.edu', 'learner.manipal.edu', 'mahe.edu', 'nmims.edu', 'nmims.in', 'amity.edu', 'christuniversity.in',
  'srmist.edu.in', 'vitstudent.ac.in', 'vit.ac.in', 'lpu.in', 'lpu.co.in', 'thapar.edu', 'jainuniversity.ac.in',
  'symbiosis.ac.in', 'sitpune.edu.in', 'bennett.edu.in', 'snu.edu.in', 'ashoka.edu.in', 'flame.edu.in', 'upes.ac.in',
  'chitkara.edu.in', 'kiit.ac.in', 'pes.edu', 'rvce.edu.in', 'msrit.edu', 'bmsce.ac.in', 'dtu.ac.in', 'nsut.ac.in',
]);
export function collegeDomain(email: string): string | null {
  const m = /^[^@\s]+@([^@\s]+\.[^@\s]+)$/.exec(email.trim().toLowerCase());
  if (!m) return null;
  const d = m[1];
  if (KNOWN_COLLEGE.has(d)) return d;
  if (/\.(ac|edu)\.[a-z]{2}$/.test(d) || /\.edu$/.test(d)) return d;
  return null;
}
export const studentVerified = (until: Date | string | null | undefined, now = new Date()) => !!until && new Date(until).getTime() > now.getTime();
