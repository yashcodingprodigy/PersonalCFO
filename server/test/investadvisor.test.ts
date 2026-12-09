// D-92: personal investment advisor PREVIEW — gating, risk score, target mix, plan maths, goals, simulated orders.
import assert from 'assert';
import {
  advisorEnabled, riskScore, currentHoldings, targetMix, equitySleeves, fv, sipNeeded, goalBucket, buildAdvisorPlan, simulateOrders, FUNDS, fvStepUp,
} from '../src/services/investAdvisor';

let passed = 0, failed = 0;
const check = (n: string, f: () => void) => { try { f(); passed++; console.log(`  ✓ ${n}`); } catch (e: any) { failed++; console.log(`  ✗ ${n}\n      ${e.message}`); } };
const L = (r: number) => r * 100;   // rupees → paise

const riya: any = {
  user: { annual_gross_income: L(900000), monthly_take_home: L(62000), dependents_count: 0, age: 25, employment_type: 'salaried', risk_appetite: null },
  assets: { savings_balance: L(180000), fd_total: L(50000), mutual_funds: { value: L(60000), monthly_sip: L(3000) }, epf: L(90000), gold: 0 },
  liabilities: {}, insurance: {}, tax_data: {}, monthlyExpenses: L(32000),
};

console.log('\nINVEST ADVISOR PREVIEW (D-92)');
check('only demo accounts or the env flag get the preview', () => {
  const prev = process.env.INVEST_ADVISOR_DEMO; delete process.env.INVEST_ADVISOR_DEMO;
  assert.strictEqual(advisorEnabled('+919000000016'), true);
  assert.strictEqual(advisorEnabled('+919812345678'), false);
  assert.strictEqual(advisorEnabled(null), false);
  process.env.INVEST_ADVISOR_DEMO = 'on'; assert.strictEqual(advisorEnabled('+919812345678'), true);
  process.env.INVEST_ADVISOR_DEMO = 'off'; assert.strictEqual(advisorEnabled('+919000000016'), false);
  if (prev === undefined) delete process.env.INVEST_ADVISOR_DEMO; else process.env.INVEST_ADVISOR_DEMO = prev;
});
check('risk score is 0–100 and a young salaried saver lands aggressive/moderate', () => {
  const r = riskScore(riya);
  assert.ok(r.score >= 0 && r.score <= 100);
  assert.strictEqual(r.factors.reduce((s, f) => s + f.max, 0), 100);
  assert.ok(['aggressive', 'moderate'].includes(r.risk));
  const old = riskScore({ ...riya, user: { ...riya.user, age: 58, dependents_count: 3, employment_type: 'self_employed' }, assets: {} });
  assert.strictEqual(old.risk, 'conservative');
});
check('explicit risk choice wins', () => assert.strictEqual(riskScore({ ...riya, user: { ...riya.user, risk_appetite: 'conservative' } }).risk, 'conservative'));
check('holdings: class % add to ~100, property kept out', () => {
  const h = currentHoldings({ ...riya, assets: { ...riya.assets, property: L(5000000) } });
  const t = h.byClass.reduce((s, c) => s + c.pct, 0);
  assert.ok(Math.abs(t - 100) < 0.5, String(t));
  assert.strictEqual(h.property, L(5000000));
  assert.ok(!h.byClass.some((c) => (c.cls as string) === 'real_estate'));
});
check('target mix adds to 100 and stays in bounds', () => {
  for (const age of [18, 25, 40, 60, 80]) for (const risk of ['conservative', 'moderate', 'aggressive'] as const) {
    const t = targetMix(age, risk, 'accumulation');
    assert.strictEqual(t.equity + t.debt + t.gold + t.cash, 100);
    assert.ok(t.equity >= 20 && t.equity <= 85 && t.debt >= 0);
  }
});
check('equity sleeves add up to the equity share', () => {
  for (const r of ['conservative', 'moderate', 'aggressive'] as const) for (const e of [true, false]) {
    const s = equitySleeves(70, r, e); assert.strictEqual(Object.values(s).reduce((a, b) => a + (b || 0), 0), 70);
  }
});
check('SIP maths: fv and sipNeeded are inverses; zero rate is plain sum', () => {
  assert.strictEqual(fv(L(1000), 1, 0), L(12000));
  const need = sipNeeded(L(1000000), 10, 11);
  const got = fv(need, 10, 11);
  assert.ok(Math.abs(got - L(1000000)) < L(100), String(got));
  assert.strictEqual(sipNeeded(L(1000), 5, 10, L(5000)), 0);   // already enough
  assert.ok(fvStepUp(L(5000), 10, 11, 0, 10) > fv(L(5000), 10, 11));
});
check('goal buckets by horizon', () => {
  assert.ok(goalBucket(1).sleeves.includes('liquid'));
  assert.ok(goalBucket(5).sleeves.includes('hybrid'));
  assert.ok(goalBucket(12).sleeves.includes('large'));
});
check('plan: lines ≤ monthly budget, each ≥ fund minimum, no NaN', () => {
  const plan = buildAdvisorPlan(riya, [{ id: 'g1', name: 'Goa trip', target: L(80000), saved: L(10000), targetDate: '2027-10-01' }, { id: 'g2', name: 'Home', target: L(2500000), saved: 0, targetDate: '2034-01-01' }], new Date('2026-12-09'));
  assert.ok(plan.plan.total <= plan.cashflow.monthly + 1, `${plan.plan.total} > ${plan.cashflow.monthly}`);
  for (const l of plan.plan.lines) assert.ok(l.monthly >= l.fund.minSip, l.fund.name);
  assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(plan)));
  assert.strictEqual(plan.goals[0].name, 'Goa trip');
  assert.ok(plan.goals[0].funds.some((f) => /Liquid|Bond/.test(f)));
  assert.ok(plan.projection.every((p, i, a) => i === 0 || p.plan >= a[i - 1].plan));
  assert.ok(/not investment advice/i.test(plan.disclaimer));
});
check('emergency fund gap routes money to the liquid fund first', () => {
  const thin = { ...riya, assets: { ...riya.assets, savings_balance: L(20000), fd_total: 0 } };
  const plan = buildAdvisorPlan(thin, []);
  assert.ok(plan.cashflow.toEmergency > 0);
  assert.strictEqual(plan.plan.lines[0].fund.sleeve, 'liquid');
  assert.strictEqual(plan.stp, null);
});
check('idle cash beyond the emergency fund becomes a 3-step STP', () => {
  const rich = { ...riya, assets: { ...riya.assets, savings_balance: L(900000) } };
  const plan = buildAdvisorPlan(rich, []);
  assert.ok(plan.stp && plan.stp.months === 3 && plan.stp.amount > 0);
});
check('zero income: no crash, no plan lines', () => {
  const z = buildAdvisorPlan({ ...riya, user: { ...riya.user, monthly_take_home: 0, annual_gross_income: 0 }, monthlyExpenses: 0, assets: {} }, []);
  assert.strictEqual(z.plan.total, 0);
  assert.ok(!/NaN|Infinity/.test(JSON.stringify(z)));
});
check('fund shelf: direct plans, no returns/NAV fields', () => {
  for (const f of Object.values(FUNDS)) {
    assert.ok(!('nav' in f) && !('returns' in f));
    if (f.kind !== 'Government scheme' && f.kind !== 'ETF') assert.ok(/Direct/.test(f.plan), f.name);
  }
});
check('simulated orders: SIP registered, ETF executed, govt scheme handed off, min enforced, ETF blocked on MF-only broker', () => {
  const r = simulateOrders('kuber', [
    { fundId: 'uti-nifty50', amount: L(5000), type: 'sip', sipDate: 5 },
    { fundId: 'nippon-goldbees', amount: L(1000), type: 'lumpsum' },
    { fundId: 'ppf', amount: L(2000), type: 'sip' },
    { fundId: 'ppfas-flexi', amount: L(10), type: 'sip' },
  ], new Date('2026-12-09'));
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepStrictEqual(r.slips.map((s: any) => s.status), ['sip_registered', 'executed', 'handoff', 'rejected']);
  assert.strictEqual(r.total, L(6000));
  const s = simulateOrders('sparrow', [{ fundId: 'nippon-goldbees', amount: L(1000), type: 'lumpsum' }]);
  assert.ok(s.ok && (s.slips[0] as any).status === 'rejected');
  assert.strictEqual(simulateOrders('nope', []).ok, false);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
