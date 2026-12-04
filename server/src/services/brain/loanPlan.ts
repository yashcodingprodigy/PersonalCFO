// Save + loan plans for big dreams (D-73). 66% of dreams in our survey cost ₹10 lakh+ (home, higher studies,
// business, vehicle) — saving the full amount is often unrealistic, and a plan that pretends otherwise feels fake.
// For those dreams we show a second path: save the down payment (own share), take a loan for the rest, and check
// the EMI against take-home (incl. existing EMIs). PLANNING ONLY — indicative rates, not a loan offer; Neodreams
// doesn't lend or sell loans (lending is outside the company's objects).
import { monthlyNeeded, rateFor, inr } from './dreams';
import type { MoneyMap } from './cashflow';
import type { Lang } from './i18n';

export type LoanCategory = 'home' | 'education' | 'vehicle' | 'business';

interface Rule { ownShare: number; rate: number; years: number; minPrice: number; label: { en: string; hi: string } }
// Indicative planning assumptions (late 2026 ranges, rounded). Users can't edit yet — they're labelled as estimates.
export const LOAN_RULES: Record<LoanCategory, Rule> = {
  home: { ownShare: 0.2, rate: 8.5, years: 20, minPrice: 10_00_000_00, label: { en: 'home loan', hi: 'होम लोन' } },
  education: { ownShare: 0.3, rate: 10, years: 7, minPrice: 5_00_000_00, label: { en: 'education loan', hi: 'एजुकेशन लोन' } },
  vehicle: { ownShare: 0.2, rate: 9, years: 5, minPrice: 3_00_000_00, label: { en: 'vehicle loan', hi: 'व्हीकल लोन' } },
  business: { ownShare: 0.4, rate: 12, years: 5, minPrice: 5_00_000_00, label: { en: 'business loan', hi: 'बिज़नेस लोन' } },
};

export function loanCategory(goalType: string | null | undefined, name: string): LoanCategory | null {
  const n = (name || '').toLowerCase();
  if (goalType === 'home_purchase' || /\b(home|house|flat|apartment|villa|plot|ghar)\b|घर|मकान|फ्लैट/.test(n)) return 'home';
  if (goalType === 'child_education' || /\b(education|studies|study|masters|mba|ms|college|degree|university|abroad|padhai)\b|पढ़ाई|शिक्षा/.test(n)) return 'education';
  if (goalType === 'car_purchase' || /\b(car|bike|vehicle|scooter|scooty|ev|motorcycle|porsche|bmw|mercedes|royal enfield)\b|गाड़ी|कार|बाइक/.test(n)) return 'vehicle';
  if (/\b(business|cafe|café|shop|startup|franchise|restaurant|store|dhaba)(?![a-z])|दुकान|बिज़नेस|व्यापार/.test(n)) return 'business';
  return null;
}

/** Standard reducing-balance EMI (paise). */
export function emi(principal: number, annualRatePct: number, years: number): number {
  if (principal <= 0) return 0;
  const r = annualRatePct / 1200, n = Math.round(years * 12);
  if (r === 0) return Math.round(principal / n);
  const f = Math.pow(1 + r, n);
  return Math.round((principal * r * f) / (f - 1));
}

export interface LoanMix {
  category: LoanCategory;
  price: number;              // full price of the dream (paise)
  ownShare: number;           // what the user saves (down payment / own contribution)
  loanAmount: number;
  rate: number; years: number;
  emi: number;
  totalInterest: number;
  monthlyToSaveOwnShare: number;   // to have the own share by the target date
  saveOnlyMonthly: number;         // to save the whole price instead (for comparison)
  emiSharePct: number;             // (existing EMIs + this EMI) / take-home
  verdict: 'comfortable' | 'tight' | 'too_high' | 'unknown';
  summary: string;
  note: string;
}

export function loanMix(
  g: { goal_type?: string | null; name: string },
  item: { adjustedTarget: number; months: number; saved: number; need: number },
  map: Pick<MoneyMap, 'takeHome' | 'emi'>,
  lang: Lang = 'en',
): LoanMix | null {
  const cat = loanCategory(g.goal_type, g.name);
  if (!cat) return null;
  const rule = LOAN_RULES[cat];
  // A "home down payment" dream already IS the own share → the home costs ~5× that.
  const isDownPayment = cat === 'home' && /down ?payment|डाउन/.test((g.name || '').toLowerCase());
  const price = isDownPayment ? Math.round(item.adjustedTarget / rule.ownShare) : item.adjustedTarget;
  if (price < rule.minPrice) return null;
  const ownShare = Math.round(price * rule.ownShare);
  const loanAmount = price - ownShare;
  const e = emi(loanAmount, rule.rate, rule.years);
  const months = Math.max(1, item.months);
  const monthlyToSaveOwnShare = Math.max(0, Math.round(monthlyNeeded(ownShare, Math.min(item.saved, ownShare), months, rateFor(months), 0)));
  const saveOnlyMonthly = isDownPayment
    ? Math.max(0, Math.round(monthlyNeeded(price, item.saved, months, rateFor(months), 0)))
    : item.need;
  const pct = map.takeHome > 0 ? Math.round(((map.emi + e) / map.takeHome) * 100) : -1;
  const verdict: LoanMix['verdict'] = pct < 0 ? 'unknown' : pct <= 30 ? 'comfortable' : pct <= 45 ? 'tight' : 'too_high';
  const hi = lang === 'hi';
  const L = rule.label[hi ? 'hi' : 'en'];
  const summary = hi
    ? `${inr(ownShare)} खुद बचाएँ (हर महीने ${inr(monthlyToSaveOwnShare)}), बाकी ${inr(loanAmount)} ${L} से — EMI लगभग ${inr(e)}/महीना, ${rule.years} साल।`
    : `Save ${inr(ownShare)} yourself (${inr(monthlyToSaveOwnShare)}/month), take a ${L} for ${inr(loanAmount)} — EMI about ${inr(e)}/month for ${rule.years} years.`;
  const verdictLine = verdict === 'unknown' ? '' : hi
    ? ` सभी EMI मिलाकर आपकी कमाई का ${pct}% — ${verdict === 'comfortable' ? 'आराम से' : verdict === 'tight' ? 'थोड़ा टाइट' : 'बहुत ज़्यादा'}।`
    : ` All EMIs together would be ${pct}% of take-home — ${verdict === 'comfortable' ? 'comfortable' : verdict === 'tight' ? 'tight' : 'too high'}.`;
  const note = hi
    ? `अनुमानित ${rule.rate}% ब्याज पर प्लानिंग के लिए। असली दर लेंडर और क्रेडिट स्कोर पर निर्भर है — यह लोन ऑफ़र नहीं है।`
    : `Planning estimate at ~${rule.rate}% interest. Real rates depend on the lender and your credit score — this isn't a loan offer.`;
  return {
    category: cat, price, ownShare, loanAmount, rate: rule.rate, years: rule.years, emi: e,
    totalInterest: e * rule.years * 12 - loanAmount, monthlyToSaveOwnShare, saveOnlyMonthly,
    emiSharePct: pct, verdict, summary: summary + verdictLine, note,
  };
}
