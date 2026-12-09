// Personal investment advisor — DEMO / PREVIEW (D-92, Dec 2026).
//
// What NeoDreams' Invest page will look like once we are a SEBI-registered Investment Adviser (RIA) and have broker
// partners: the user's real allocation by asset class → a target mix with the maths shown → the gap in rupees → a
// monthly plan in named direct-plan mutual funds → goal-by-goal funding → projections → "buy with your broker".
//
// COMPLIANCE — read before changing:
//  • Until the RIA registration is granted this runs ONLY for demo accounts (+9190000000…) or when
//    INVEST_ADVISOR_DEMO=on (staging / investor demos). Everyone else keeps the education page (investment.ts).
//  • Every response says it is a preview, not advice. Broker names are made up; broker connect + orders are simulated.
//  • Fund names are real direct plans. We never show a NAV, a past return, a rating or a "best fund" claim — the
//    numbers we show are the user's own money and clearly-labelled ASSUMED long-run rates for projections.
//  • D-76: direct plans only, no commissions, no partner payouts.
// All money in paise.

import { ProfileData, liquidReserve, totalMonthlyEmi } from './score';
import { deriveLifePhase, phaseEquityAdj, LifePhase } from './lifestage';
import { inrIN as inr } from '../lib/money';
import { DEMO_MOBILE_PREFIX } from './access';

const n = (x: any) => Number(x) || 0;
const sum = (arr: any[], f: string) => (Array.isArray(arr) ? arr : []).reduce((s, x) => s + n(x?.[f]), 0);
const round100 = (p: number) => Math.round(p / 10000) * 10000;   // nearest ₹100 (in paise)

export type Risk = 'conservative' | 'moderate' | 'aggressive';
export type AssetClass = 'equity' | 'debt' | 'gold' | 'cash' | 'real_estate';

export function advisorEnabled(mobile?: string | null): boolean {
  if (process.env.INVEST_ADVISOR_DEMO === 'off') return false;
  if (process.env.INVEST_ADVISOR_DEMO === 'on') return true;
  return !!mobile && mobile.startsWith(DEMO_MOBILE_PREFIX);
}

// ── Assumptions (shown to the user, never presented as a promise) ──
export const ASSUMED_RETURNS = { equity: 11, hybrid: 9, debt: 7, gold: 7, cash: 3.5, liquid: 6.5 } as const;
export const INFLATION = 6;

// ── The fund shelf: real direct plans, chosen by category rules (low cost, broad, long record) ──
export interface Fund {
  id: string; name: string; amc: string; category: string; sleeve: Sleeve; kind: 'Index fund' | 'Active fund' | 'ETF' | 'Fund of funds' | 'Government scheme';
  plan: string; riskometer: 'Low' | 'Low to Moderate' | 'Moderate' | 'Moderately High' | 'High' | 'Very High';
  lockIn: string; needsDemat: boolean; minSip: number; why: string; note?: string;
}
export type Sleeve = 'large' | 'flexi' | 'mid' | 'intl' | 'elss' | 'hybrid' | 'bond' | 'liquid' | 'gold' | 'ppf' | 'nps';

export const FUNDS: Record<Sleeve, Fund> = {
  large: { id: 'uti-nifty50', name: 'UTI Nifty 50 Index Fund', amc: 'UTI Mutual Fund', category: 'Large-cap index', sleeve: 'large', kind: 'Index fund', plan: 'Direct · Growth', riskometer: 'Very High', lockIn: 'None', needsDemat: false, minSip: 50000,
    why: 'Owns India’s 50 biggest companies at index cost. The steady core: no fund-manager risk, very low expense.' },
  flexi: { id: 'ppfas-flexi', name: 'Parag Parikh Flexi Cap Fund', amc: 'PPFAS Mutual Fund', category: 'Flexi-cap', sleeve: 'flexi', kind: 'Active fund', plan: 'Direct · Growth', riskometer: 'Very High', lockIn: 'None', needsDemat: false, minSip: 100000,
    why: 'One actively managed fund that can move across company sizes (and some global stocks) — adds growth beyond the index.' },
  mid: { id: 'mo-midcap150', name: 'Motilal Oswal Nifty Midcap 150 Index Fund', amc: 'Motilal Oswal Mutual Fund', category: 'Mid-cap index', sleeve: 'mid', kind: 'Index fund', plan: 'Direct · Growth', riskometer: 'Very High', lockIn: 'None', needsDemat: false, minSip: 50000,
    why: 'India’s next 150 companies. More ups and downs than large caps, so it gets a smaller slice and a long horizon.' },
  intl: { id: 'mo-sp500', name: 'Motilal Oswal S&P 500 Index Fund', amc: 'Motilal Oswal Mutual Fund', category: 'International index', sleeve: 'intl', kind: 'Index fund', plan: 'Direct · Growth', riskometer: 'Very High', lockIn: 'None', needsDemat: false, minSip: 50000,
    why: 'Spreads your money beyond India into the 500 largest US companies — protects against a single-country bet and rupee weakness.',
    note: 'Fresh SIPs in international funds are sometimes paused because of overseas investment limits. Check it is open before investing.' },
  elss: { id: 'ppfas-elss', name: 'Parag Parikh ELSS Tax Saver Fund', amc: 'PPFAS Mutual Fund', category: 'ELSS (tax saver)', sleeve: 'elss', kind: 'Active fund', plan: 'Direct · Growth', riskometer: 'Very High', lockIn: '3 years per instalment', needsDemat: false, minSip: 50000,
    why: 'Equity growth that also counts under Section 80C (old regime) — the shortest lock-in of all 80C options.' },
  hybrid: { id: 'icici-baf', name: 'ICICI Prudential Balanced Advantage Fund', amc: 'ICICI Prudential Mutual Fund', category: 'Balanced advantage', sleeve: 'hybrid', kind: 'Active fund', plan: 'Direct · Growth', riskometer: 'Moderately High', lockIn: 'None', needsDemat: false, minSip: 10000,
    why: 'Shifts between shares and bonds by itself — calmer than pure equity, for goals 3–7 years away.' },
  bond: { id: 'hdfc-corpbond', name: 'HDFC Corporate Bond Fund', amc: 'HDFC Mutual Fund', category: 'Corporate bond', sleeve: 'bond', kind: 'Active fund', plan: 'Direct · Growth', riskometer: 'Moderate', lockIn: 'None', needsDemat: false, minSip: 10000,
    why: 'Lends to top-rated companies. Steadier than equity and easier to withdraw than PPF.' },
  liquid: { id: 'ppfas-liquid', name: 'Parag Parikh Liquid Fund', amc: 'PPFAS Mutual Fund', category: 'Liquid', sleeve: 'liquid', kind: 'Active fund', plan: 'Direct · Growth', riskometer: 'Low to Moderate', lockIn: 'None', needsDemat: false, minSip: 100000,
    why: 'Parks money for days to months — your emergency fund and the launch pad for moving idle cash into the plan in steps.' },
  gold: { id: 'nippon-goldbees', name: 'Nippon India ETF Gold BeES', amc: 'Nippon India Mutual Fund', category: 'Gold ETF', sleeve: 'gold', kind: 'ETF', plan: 'Exchange traded', riskometer: 'High', lockIn: 'None', needsDemat: true, minSip: 10000,
    why: 'Paper gold on the stock exchange — no making charges or storage. Gold tends to hold up when shares fall.',
    note: 'Bought through your demat account at the market price. No new Sovereign Gold Bond issues are open right now.' },
  ppf: { id: 'ppf', name: 'Public Provident Fund (PPF)', amc: 'Government of India · via your bank or post office', category: 'Government savings', sleeve: 'ppf', kind: 'Government scheme', plan: 'Account', riskometer: 'Low', lockIn: '15 years (partial withdrawal from year 7)', needsDemat: false, minSip: 50000,
    why: 'Government-backed, tax-free interest and 80C benefit — the safe anchor of the debt side.' },
  nps: { id: 'nps', name: 'NPS Tier I (Active choice)', amc: 'PFRDA · via your bank or the eNPS portal', category: 'Retirement', sleeve: 'nps', kind: 'Government scheme', plan: 'Tier I', riskometer: 'Moderately High', lockIn: 'Until 60', needsDemat: false, minSip: 50000,
    why: 'Extra ₹50,000 deduction under 80CCD(1B) in the old regime, and employer NPS is tax-free in both regimes.' },
};

// ── Made-up demo brokers (real partners replace these after the tie-ups) ──
export const DEMO_BROKERS = [
  { id: 'kuber', name: 'Kuber Securities', tag: 'Mutual funds + stocks + ETFs', color: '#2E6BE6', initials: 'KS', supports: ['mf', 'etf', 'stocks'] },
  { id: 'sparrow', name: 'Sparrow Invest', tag: 'Direct mutual funds', color: '#16A37B', initials: 'SI', supports: ['mf'] },
  { id: 'orbit', name: 'Orbit Broking', tag: 'Stocks, ETFs and funds', color: '#E0582E', initials: 'OB', supports: ['mf', 'etf', 'stocks'] },
  { id: 'lotus', name: 'Lotus Direct', tag: 'Mutual funds + ETFs', color: '#8E5FD0', initials: 'LD', supports: ['mf', 'etf'] },
];

// ── Risk score: a transparent 0–100 from five factors ──
export function riskScore(p: ProfileData): { score: number; risk: Risk; factors: { label: string; points: number; max: number; note: string }[]; explicit: boolean } {
  const age = p.user.age || 30;
  const deps = p.user.dependents_count || 0;
  const emp = p.user.employment_type;
  const exp = p.monthlyExpenses || 0;
  const cushion = exp > 0 ? liquidReserve(p.assets) / exp : 0;
  const emiShare = p.user.monthly_take_home ? totalMonthlyEmi(p.liabilities) / p.user.monthly_take_home : 0;
  const f = [
    { label: 'Age', max: 30, points: Math.max(0, Math.min(30, Math.round((60 - age) * 0.85))), note: `${age} — ${age < 35 ? 'decades for markets to recover from falls' : age < 50 ? 'still a long runway' : 'closer to needing the money'}` },
    { label: 'Income stability', max: 20, points: emp === 'salaried' || emp === 'both' ? 18 : emp === 'self_employed' || emp === 'business' ? 11 : emp === 'student' ? 8 : 12, note: emp === 'salaried' || emp === 'both' ? 'Steady monthly salary' : 'Income can vary month to month' },
    { label: 'Dependents', max: 15, points: deps === 0 ? 15 : deps === 1 ? 11 : deps === 2 ? 7 : 4, note: deps === 0 ? 'No one depends on your income' : `${deps} ${deps === 1 ? 'person depends' : 'people depend'} on you` },
    { label: 'Safety cushion', max: 20, points: Math.round(Math.min(1, cushion / 6) * 20), note: exp > 0 ? `${cushion.toFixed(1)} months of expenses in cash and FDs` : 'Add your expenses to measure this' },
    { label: 'Loan load', max: 15, points: Math.round(Math.max(0, 1 - emiShare / 0.5) * 15), note: emiShare > 0 ? `EMIs take ${Math.round(emiShare * 100)}% of take-home` : 'No EMIs' },
  ];
  const score = f.reduce((s, x) => s + x.points, 0);
  const explicit = !!p.user.risk_appetite;
  const risk: Risk = explicit ? (p.user.risk_appetite as Risk) : score >= 68 ? 'aggressive' : score >= 45 ? 'moderate' : 'conservative';
  return { score, risk, factors: f, explicit };
}

// ── Current holdings, by type and by class ──
export interface HoldingRow { key: string; label: string; cls: AssetClass; value: number; pct: number; note?: string }
export function currentHoldings(p: ProfileData) {
  const a = p.assets || {};
  const rows: Omit<HoldingRow, 'pct'>[] = [
    { key: 'mf', label: 'Mutual funds', cls: 'equity', value: n(a.mutual_funds?.value), note: n(a.mutual_funds?.monthly_sip) ? `SIP ${inr(n(a.mutual_funds.monthly_sip))}/month` : undefined },
    { key: 'stocks', label: 'Indian shares', cls: 'equity', value: n(a.stocks) },
    { key: 'us', label: 'US shares', cls: 'equity', value: n(a.us_stocks) },
    { key: 'epf', label: 'EPF (provident fund)', cls: 'debt', value: n(a.epf) },
    { key: 'ppf', label: 'PPF', cls: 'debt', value: n(a.ppf) },
    { key: 'nps', label: 'NPS', cls: 'debt', value: n(a.nps), note: 'Counted as debt here; NPS can hold some equity' },
    { key: 'fd', label: 'Fixed deposits', cls: 'debt', value: n(a.fd_total) },
    { key: 'gold', label: 'Gold', cls: 'gold', value: n(a.gold) },
    { key: 'savings', label: 'Savings account', cls: 'cash', value: n(a.savings_balance) },
    { key: 'liquid', label: 'Liquid funds', cls: 'cash', value: n(a.liquid_funds) },
    { key: 'property', label: 'Property', cls: 'real_estate', value: n(a.property), note: 'Shown, but kept out of the investable mix' },
  ];
  const invest = rows.filter((r) => r.cls !== 'real_estate').reduce((s, r) => s + r.value, 0);
  const out: HoldingRow[] = rows.filter((r) => r.value > 0).map((r) => ({ ...r, pct: r.cls === 'real_estate' || !invest ? 0 : Math.round((r.value / invest) * 1000) / 10 }));
  const byClass = (['equity', 'debt', 'gold', 'cash'] as AssetClass[]).map((c) => {
    const value = rows.filter((r) => r.cls === c).reduce((s, r) => s + r.value, 0);
    return { cls: c, value, pct: invest ? Math.round((value / invest) * 1000) / 10 : 0 };
  });
  return { rows: out, byClass, investable: invest, property: n(a.property) };
}

// ── Target mix ──
export function targetMix(age: number, risk: Risk, phase: LifePhase) {
  const base = 100 - age;
  const adj = risk === 'aggressive' ? 15 : risk === 'moderate' ? 0 : -15;
  const gold = risk === 'conservative' ? 10 : risk === 'moderate' ? 8 : 6;
  const cash = 5;                                  // working buffer beyond the emergency fund lives in liquid funds
  const equity = Math.max(20, Math.min(80, 100 - gold - cash - 10, Math.round(base + adj + phaseEquityAdj(phase))));   // debt never below 10%
  const debt = Math.max(0, 100 - equity - gold - cash);
  const steps = [
    `Start at 100 − your age = ${base}% in shares.`,
    `${risk === 'aggressive' ? '+15 for an aggressive' : risk === 'moderate' ? '±0 for a moderate' : '−15 for a conservative'} risk profile.`,
    phaseEquityAdj(phase) ? `${phaseEquityAdj(phase) > 0 ? '+' : ''}${phaseEquityAdj(phase)} for your life stage.` : 'No life-stage change at your age.',
    `Capped at 80% shares with at least 10% in debt → ${equity}% shares, ${debt}% debt, ${gold}% gold, ${cash}% cash buffer.`,
  ];
  return { equity, debt, gold, cash, steps };
}

/** Equity sleeves inside the equity share (percent of the whole portfolio). */
export function equitySleeves(equity: number, risk: Risk, wantsElss: boolean) {
  const w = risk === 'aggressive' ? { large: 0.4, flexi: 0.25, mid: 0.2, intl: 0.15 } : risk === 'moderate' ? { large: 0.5, flexi: 0.25, mid: 0.1, intl: 0.15 } : { large: 0.65, flexi: 0.2, mid: 0, intl: 0.15 };
  const s: Partial<Record<Sleeve, number>> = {};
  let elss = wantsElss ? Math.min(Math.round(equity * 0.2), 15) : 0;
  const rest = equity - elss;
  s.large = Math.round(rest * w.large); s.flexi = Math.round(rest * w.flexi); s.mid = Math.round(rest * w.mid);
  s.intl = rest - s.large - s.flexi - s.mid;
  if (elss) s.elss = elss;
  return s;
}

// ── SIP maths ──
export const fv = (monthly: number, years: number, ratePct: number, lump = 0) => {
  const r = ratePct / 100 / 12, m = Math.round(years * 12);
  const sip = r === 0 ? monthly * m : monthly * ((Math.pow(1 + r, m) - 1) / r) * (1 + r);
  return Math.round(sip + lump * Math.pow(1 + r, m));
};
export const sipNeeded = (target: number, years: number, ratePct: number, have = 0) => {
  const r = ratePct / 100 / 12, m = Math.max(1, Math.round(years * 12));
  const remaining = Math.max(0, target - have * Math.pow(1 + r, m));
  if (!remaining) return 0;
  return Math.round(r === 0 ? remaining / m : remaining / (((Math.pow(1 + r, m) - 1) / r) * (1 + r)));
};

export function goalBucket(years: number): { mix: string; sleeves: Sleeve[]; rate: number; why: string } {
  if (years < 3) return { mix: 'Liquid + corporate bond', sleeves: ['liquid', 'bond'], rate: 6.8, why: 'Under 3 years: protect the money — shares can fall 30% in a bad year.' };
  if (years < 7) return { mix: 'Balanced advantage + large-cap index', sleeves: ['hybrid', 'large'], rate: 9.5, why: '3–7 years: some growth, with an automatic brake when markets get expensive.' };
  return { mix: 'Index + flexi-cap equity', sleeves: ['large', 'flexi'], rate: 11, why: '7+ years: time to ride out falls, so equity does the heavy lifting.' };
}

export interface AdvisorGoal { id: string; name: string; target: number; saved: number; targetDate: string | null; monthlyNow?: number }

export function buildAdvisorPlan(p: ProfileData, goals: AdvisorGoal[], now = new Date()) {
  const age = p.user.age || 30;
  const phase = deriveLifePhase(p);
  const rs = riskScore(p);
  const held = currentHoldings(p);
  const target = targetMix(age, rs.risk, phase);
  const takeHome = p.user.monthly_take_home || 0;
  const expenses = p.monthlyExpenses || 0;
  const emi = totalMonthlyEmi(p.liabilities);
  const currentSip = n(p.assets?.mutual_funds?.monthly_sip);
  const free = Math.max(0, takeHome - expenses - (expenses ? 0 : emi));
  const ccDebt = sum(p.liabilities?.credit_cards, 'outstanding');

  // Safety first: emergency fund (6× expenses, 3× for students) and costly debt.
  const efTarget = expenses * (p.user.employment_type === 'student' ? 3 : 6);
  const liquid = liquidReserve(p.assets);
  const efGap = Math.max(0, efTarget - liquid);
  const idleCash = Math.max(0, liquid - efTarget);

  // Monthly amount to invest: 80% of what's free, leaving a buffer. Part goes to the emergency fund until it's full.
  const monthly = round100(Math.max(0, free * 0.8));
  const toEmergency = efGap > 0 ? Math.min(monthly, round100(Math.max(monthly * 0.4, Math.min(monthly, efGap / 6)))) : 0;
  const toCard = ccDebt > 0 ? Math.min(monthly - toEmergency, round100(Math.min(ccDebt, monthly * 0.5))) : 0;
  const toInvest = Math.max(0, monthly - toEmergency - toCard);

  // Target class % → rupee gap on (current investable + 12 months of new money).
  const pool = held.investable + toInvest * 12;
  const tgt: Record<string, number> = { equity: target.equity, debt: target.debt, gold: target.gold, cash: target.cash };
  const gaps = held.byClass.map((c) => {
    const want = Math.round((tgt[c.cls] / 100) * pool);
    return { cls: c.cls, currentPct: c.pct, targetPct: tgt[c.cls], current: c.value, target: want, gap: want - c.value };
  });

  // Goals → horizon bucket → monthly needed at the bucket's assumed rate.
  const goalPlans = goals.filter((g) => g.target > 0).map((g) => {
    const years = g.targetDate ? Math.max(0.25, (new Date(g.targetDate).getTime() - now.getTime()) / (365.25 * 864e5)) : 10;
    const b = goalBucket(years);
    const need = sipNeeded(g.target, years, b.rate, g.saved);
    return { id: g.id, name: g.name, target: g.target, saved: g.saved, years: Math.round(years * 10) / 10, targetDate: g.targetDate, mix: b.mix, funds: b.sleeves.map((s) => FUNDS[s].name), assumedReturn: b.rate, monthlyNeeded: need, why: b.why };
  }).sort((a, b) => a.years - b.years);
  const goalsMonthly = goalPlans.reduce((s, g) => s + g.monthlyNeeded, 0);
  // Fund the nearest goals first, out of the monthly investing budget (each gets what it needs while money lasts).
  let left = toInvest;
  const shortGoals = goalPlans.filter((g) => g.years < 7).map((g) => { const funded = Math.min(left, g.monthlyNeeded); left -= funded; return { ...g, funded }; });
  const shortGoalsMonthly = shortGoals.reduce((s, g) => s + g.funded, 0);

  // Sleeves for new money: tilt towards whatever is under target (no selling — new money fixes the mix, tax-free).
  const wantsElss = age < 58 && (n(p.tax_data?.elss_annual) > 0 || n(p.tax_data?.home_loan_interest_annual) > 0 || (p.user.annual_gross_income || 0) > 150000000);
  const under = gaps.filter((g) => g.gap > 0 && g.cls !== 'cash');
  const underTotal = under.reduce((s, g) => s + g.gap, 0);
  const classShare: Record<string, number> = { equity: 0, debt: 0, gold: 0 };
  if (underTotal > 0) for (const g of under) classShare[g.cls] = g.gap / underTotal;
  else { classShare.equity = target.equity / (100 - target.cash); classShare.debt = target.debt / (100 - target.cash); classShare.gold = target.gold / (100 - target.cash); }
  // Blend 60% gap-driven + 40% target-driven so the plan is stable month to month.
  const tSum = target.equity + target.debt + target.gold;
  const share = (c: 'equity' | 'debt' | 'gold') => 0.6 * classShare[c] + 0.4 * ((c === 'equity' ? target.equity : c === 'debt' ? target.debt : target.gold) / tSum);
  const core = Math.max(0, toInvest - shortGoalsMonthly);
  const eqAmt = core * share('equity'), debtAmt = core * share('debt'), goldAmt = core * share('gold');
  const sl = equitySleeves(100, rs.risk, wantsElss);
  const lines: { fund: Fund; monthly: number; cls: AssetClass; reason: string; goal?: string }[] = [];
  const push = (s: Sleeve, amt: number, cls: AssetClass, reason: string, goal?: string) => {
    const a = round100(amt); if (a < FUNDS[s].minSip) return;
    const same = lines.find((l) => l.fund.id === FUNDS[s].id && l.goal === goal);
    if (same) same.monthly += a; else lines.push({ fund: FUNDS[s], monthly: a, cls, reason, goal });
  };
  // Goals under 7 years get their own money first, in a horizon-matched fund (so a trip isn't riding the stock market).
  for (const g of shortGoals) {
    const b = goalBucket(g.years);
    const amt = Math.min(g.funded, g.monthlyNeeded);
    if (!amt) continue;
    if (b.sleeves.length === 1) push(b.sleeves[0], amt, 'debt', `For “${g.name}” in ${g.years} yrs.`, g.name);
    else { push(b.sleeves[0], amt * 0.6, b.sleeves[0] === 'large' ? 'equity' : 'debt', `For “${g.name}” in ${g.years} yrs.`, g.name); push(b.sleeves[1], amt * 0.4, b.sleeves[1] === 'large' ? 'equity' : 'debt', `For “${g.name}” in ${g.years} yrs.`, g.name); }
  }
  (['large', 'flexi', 'mid', 'intl', 'elss'] as Sleeve[]).forEach((s) => sl[s] && push(s, (eqAmt * (sl[s] as number)) / 100, 'equity',
    s === 'elss' ? `Uses your Section 80C room (old regime).` : `${sl[s]}% of your equity money.`));
  const hasPpf = n(p.assets?.ppf) > 0;
  push('bond', debtAmt * (hasPpf ? 0.6 : 0.5), 'debt', 'Steady, withdrawable debt.');
  push('ppf', debtAmt * (hasPpf ? 0.4 : 0.5), 'debt', hasPpf ? 'Top up the PPF you already have.' : 'Open a PPF for the tax-free anchor.');
  push('gold', goldAmt, 'gold', `Brings gold towards ${target.gold}%.`);
  if (toEmergency) lines.unshift({ fund: FUNDS.liquid, monthly: toEmergency, cls: 'cash', reason: `Builds your emergency fund — ${inr(efGap)} to go.` });
  const sipTotal = lines.reduce((s, l) => s + l.monthly, 0);

  // Idle cash beyond the emergency fund → park in liquid, move in 3 monthly steps (STP) to cut timing risk.
  const lump = round100(Math.min(idleCash, held.investable * 0.5));
  const stp = lump > 0 ? {
    amount: lump, months: 3, perMonth: round100(lump / 3),
    split: [{ fund: FUNDS.large, pct: 50 }, { fund: FUNDS.flexi, pct: 30 }, { fund: FUNDS.bond, pct: 20 }],
    why: `You hold ${inr(idleCash)} more cash than your ${inr(efTarget)} emergency fund needs. Cash loses value to ${INFLATION}% inflation; moving it in 3 steps avoids putting it all in on one bad day.`,
  } : null;


  // Projections: today's path (current SIP) vs this plan, at the blended assumed rate of each mix.
  const blend = (eq: number, debt: number, gold: number, cash: number) => (eq * ASSUMED_RETURNS.equity + debt * ASSUMED_RETURNS.debt + gold * ASSUMED_RETURNS.gold + cash * ASSUMED_RETURNS.cash) / Math.max(1, eq + debt + gold + cash);
  const curRate = held.investable ? blend(held.byClass[0].pct, held.byClass[1].pct, held.byClass[2].pct, held.byClass[3].pct) : ASSUMED_RETURNS.cash;
  const planRate = blend(target.equity, target.debt, target.gold, target.cash);
  const years = [1, 3, 5, 10, 15, 20, 25];
  const projection = years.map((y) => ({
    year: y,
    today: fv(currentSip, y, curRate, held.investable),
    plan: fv(sipTotal + currentSip, y, planRate, held.investable),
    planStepUp: fvStepUp(sipTotal + currentSip, y, planRate, held.investable, 10),
    invested: held.investable + (sipTotal + currentSip) * y * 12,
  }));
  const inTodayMoney = (amt: number, y: number) => Math.round(amt / Math.pow(1 + INFLATION / 100, y));

  // Tax-smart notes.
  const c80 = n(p.tax_data?.elss_annual) + n(p.tax_data?.ppf_annual) + n(p.tax_data?.epf_annual) + n(p.tax_data?.life_insurance_annual) + n(p.tax_data?.home_loan_principal_annual);
  const room80c = Math.max(0, 15000000 - c80);
  const tax = [
    room80c > 0 ? `Old regime only: ${inr(room80c)} of Section 80C room is unused — the ELSS and PPF lines above can fill it.` : 'Your Section 80C limit (₹1,50,000) already looks full.',
    'Equity gains up to ₹1,25,000 a year are tax-free (held over a year). Booking that much gain each year and re-investing resets your cost — "tax harvesting".',
    'Debt fund and liquid fund gains are taxed at your income slab, so PPF and EPF stay the most tax-efficient safe money.',
    'Rebalance with new money instead of selling: selling an overweight fund can trigger capital-gains tax.',
  ];

  const checks = [
    { ok: efGap === 0, label: 'Emergency fund', note: efGap === 0 ? `${inr(liquid)} covers ${expenses ? (liquid / expenses).toFixed(1) : '—'} months` : `${inr(efGap)} short of ${inr(efTarget)} — part of each month goes here first` },
    { ok: ccDebt === 0, label: 'No costly debt', note: ccDebt === 0 ? 'No credit-card balance' : `${inr(ccDebt)} on cards at ~36–42% a year — cleared before growth investing` },
    { ok: free > 0, label: 'Money left each month', note: free > 0 ? `${inr(free)} free after expenses` : 'Expenses use up your take-home' },
  ];

  return {
    demo: true,
    preview: 'Preview of NeoDreams as a SEBI-registered Investment Adviser with broker partners. Not investment advice today — no orders are placed.',
    asOf: now.toISOString().slice(0, 10),
    profile: { age, phase, risk: rs.risk, riskScore: rs.score, riskExplicit: rs.explicit, riskFactors: rs.factors },
    cashflow: { takeHome, expenses, emi, currentSip, free, monthly, toEmergency, toCard, toInvest },
    checks,
    holdings: held,
    target,
    gaps,
    plan: { lines, total: sipTotal, sipDates: [5, 10, 15, 25] },
    stp,
    goals: goalPlans.map((g) => ({ ...g, fundedNow: shortGoals.find((s) => s.id === g.id)?.funded ?? null })),
    goalsMonthly,
    projection,
    projectionNote: `Assumed yearly returns (not promises): equity ${ASSUMED_RETURNS.equity}%, debt ${ASSUMED_RETURNS.debt}%, gold ${ASSUMED_RETURNS.gold}%, savings ${ASSUMED_RETURNS.cash}%. Your current mix ≈ ${curRate.toFixed(1)}%/yr, the plan ≈ ${planRate.toFixed(1)}%/yr. Step-up = SIP raised 10% each year. In today's money, the plan's 20-year value is about ${inr(inTodayMoney(projection[5].plan, 20))} at ${INFLATION}% inflation.`,
    rates: { current: Math.round(curRate * 10) / 10, plan: Math.round(planRate * 10) / 10, inflation: INFLATION },
    tax,
    brokers: DEMO_BROKERS,
    disclaimer: 'Demo of a future feature. NeoDreams is not yet a SEBI-registered Investment Adviser; this is not investment advice or an offer. Broker names are fictional and orders are simulated. Mutual fund investments are subject to market risks — read all scheme-related documents carefully. Projections use assumed returns and are not guaranteed.',
  };
}

export function fvStepUp(monthly: number, years: number, ratePct: number, lump: number, stepPct: number) {
  let total = Math.round(lump * Math.pow(1 + ratePct / 100 / 12, Math.round(years * 12)));
  let m = monthly;
  for (let y = 0; y < Math.floor(years); y++) {
    total += Math.round(fv(m, 1, ratePct) * Math.pow(1 + ratePct / 100 / 12, Math.round((years - y - 1) * 12)));
    m = m * (1 + stepPct / 100);
  }
  return total;
}

/** Simulated order placement: validates the basket and returns order slips. Nothing leaves NeoDreams. */
export function simulateOrders(brokerId: string, basket: { fundId: string; amount: number; type: 'sip' | 'lumpsum'; sipDate?: number }[], now = new Date()) {
  const broker = DEMO_BROKERS.find((b) => b.id === brokerId);
  if (!broker) return { ok: false as const, error: 'unknown_broker' };
  const all = Object.values(FUNDS);
  const slips = basket.map((b, i) => {
    const f = all.find((x) => x.id === b.fundId);
    if (!f) return { fundId: b.fundId, status: 'rejected', reason: 'Unknown fund' };
    if (f.kind === 'Government scheme') return { fundId: f.id, fund: f.name, status: 'handoff', reason: `${f.name} is opened at ${f.amc.split('·').pop()?.trim()} — we will remind you.` };
    if (f.needsDemat && !broker.supports.includes('etf')) return { fundId: f.id, fund: f.name, status: 'rejected', reason: `${broker.name} does not support ETFs. Pick another broker for gold.` };
    if (b.amount < f.minSip) return { fundId: f.id, fund: f.name, status: 'rejected', reason: `Minimum is ${inr(f.minSip)}` };
    const id = `${broker.initials}${now.getTime().toString(36).toUpperCase().slice(-5)}${i}`;
    const nextDate = b.type === 'sip' ? nextSipDate(now, b.sipDate || 5) : null;
    return {
      fundId: f.id, fund: f.name, amount: b.amount, type: b.type, orderId: id,
      status: f.kind === 'ETF' ? 'executed' : b.type === 'sip' ? 'sip_registered' : 'placed',
      timeline: f.kind === 'ETF'
        ? ['Order sent to exchange', 'Executed at market price (simulated)', 'Units in your demat by T+1']
        : b.type === 'sip'
          ? ['SIP mandate created', `First instalment on ${nextDate}`, 'Units allotted at that day’s NAV']
          : ['Order placed with the fund house', 'Units allotted at today’s NAV if paid before cut-off', 'Shows in your portfolio in 1–2 days'],
    };
  });
  return { ok: true as const, broker: broker.name, simulated: true, slips, total: slips.reduce((s, x: any) => s + (x.status !== 'rejected' && x.status !== 'handoff' ? x.amount || 0 : 0), 0) };
}

function nextSipDate(now: Date, day: number) {
  const d = new Date(now.getFullYear(), now.getMonth(), day);
  if (d.getTime() - now.getTime() < 5 * 864e5) d.setMonth(d.getMonth() + 1);   // mandates need ~5 days to register
  return d.toISOString().slice(0, 10);
}
