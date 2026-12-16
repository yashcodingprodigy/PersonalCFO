// D-100: CA workspace — tax calendar, what-if computation, nudge cooldown, stages.
import assert from 'assert';
import { upcomingDeadlines, applyWhatIf, whatIfReturn, whatIfSummary, nudgeAllowed, isStage, NUDGE_TOPICS, WHATIF_FIELDS } from '../src/services/caWorkspace';
import { FilingInputs } from '../src/services/taxFiling';

let passed = 0, failed = 0;
const check = (n: string, f: () => void) => { try { f(); passed++; console.log(`  ✓ ${n}`); } catch (e: any) { failed++; console.log(`  ✗ ${n}\n      ${e.message}`); } };
const L = (lakh: number) => Math.round(lakh * 1e5 * 100);
const base: FilingInputs = {
  grossSalary: L(15), interestIncome: L(0.4), housePropertyIncome: 0, otherIncome: 0, businessIncome: 0, stcgEquity: 0, ltcgEquity: 0, otherCapitalGains: 0,
  ded80C: L(0.5), ded80CCD1B: 0, ded80D: 0, ded24b: 0, ded80G: 0, ded80TTA: 0, ded80E: 0, hraExempt: 0, employerNps: 0,
  tdsSalary: L(1), tdsOther: 0, advanceTax: 0,
};

console.log('\nCA WORKSPACE (D-100)');
check('deadlines: mid-December shows the 3rd advance-tax instalment and the belated-ITR date first', () => {
  const d = upcomingDeadlines(new Date('2026-12-10T06:00:00Z'), 3);
  assert.strictEqual(d[0].date, '2026-12-15'); assert.strictEqual(d[0].daysLeft, 5); assert.ok(/3rd/.test(d[0].label));
  assert.ok(d.some((x) => x.date === '2026-12-31'));
});
check('deadlines roll into next year and stay sorted', () => {
  const d = upcomingDeadlines(new Date('2026-08-05T06:00:00Z'), 10);
  for (let i = 1; i < d.length; i++) assert.ok(d[i].daysLeft >= d[i - 1].daysLeft);
  assert.ok(d.find((x) => /ITR due date \(non-audit\)/.test(x.label))!.date.startsWith('2027-07-31'));
});
check('what-if: only known fields change; amounts are clamped; HP can be negative', () => {
  const r = applyWhatIf(base, { ded80C: L(1.5), evil: 5, housePropertyIncome: -L(2), grossSalary: -100 } as any);
  assert.strictEqual(r.ded80C, L(1.5)); assert.strictEqual((r as any).evil, undefined);
  assert.strictEqual(r.housePropertyIncome, -L(2)); assert.strictEqual(r.grossSalary, 0);
});
check('what-if: more 80C lowers old-regime tax and reports what changed', () => {
  const r = whatIfReturn(base, { ded80C: L(1.5), ded80D: L(0.25) }, '2025-26');
  assert.strictEqual(r.changed.length, 2);
  assert.ok(r.after.old.totalTax < whatIfReturn(base, {}, '2025-26').after.old.totalTax);
  assert.ok(r.deltaTax <= 0);
});
check('what-if with no overrides changes nothing', () => {
  const r = whatIfReturn(base, {}, '2025-26');
  assert.strictEqual(r.changed.length, 0); assert.strictEqual(r.deltaTax, 0);
});
check('the summary a CA can send is plain and names the regime and refund/payable', () => {
  const t = whatIfSummary(whatIfReturn(base, { ded80C: L(1.5) }, '2025-26'));
  assert.ok(/Best regime: (Old|New)/.test(t)); assert.ok(/Refund due|Tax still to pay/.test(t)); assert.ok(/80C/.test(t));
});
check('nudge cooldown: 10 minutes per client', () => {
  const now = new Date('2026-12-15T10:00:00Z');
  assert.strictEqual(nudgeAllowed(null, now).ok, true);
  assert.deepStrictEqual(nudgeAllowed(new Date('2026-12-15T09:56:00Z'), now), { ok: false, waitMin: 6 });
  assert.strictEqual(nudgeAllowed(new Date('2026-12-15T09:49:00Z'), now).ok, true);
});
check('stages and nudge topics are well-formed', () => {
  assert.ok(isStage('documents') && isStage('verified') && !isStage('nope'));
  assert.ok(NUDGE_TOPICS.every((t) => t.href.startsWith('/') && t.href.length < 60));
  assert.ok(WHATIF_FIELDS.length >= 20);
});
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
