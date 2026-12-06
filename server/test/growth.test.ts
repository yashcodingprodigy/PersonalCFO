// D-73: segments, save+loan plans, weekly check-in streaks, paid access, employer pricing, WhatsApp share text.
import assert from 'assert';
import { segmentFor, segmentPush, orderPicks } from '../src/services/segment';
import { loanCategory, loanMix, emi } from '../src/services/brain/loanPlan';
import { weekStart, prevWeek, computeStreak, bestStreak, weeklyFromMonthly } from '../src/services/checkin';
import { decideAccess, priceFor, workDomain } from '../src/services/access';
import { shareText, prettyMonth } from '../src/services/share';

let passed = 0, failed = 0;
const check = (n: string, f: () => void) => { try { f(); passed++; console.log(`  ✓ ${n}`); } catch (e: any) { failed++; console.log(`  ✗ ${n}\n      ${e.message}`); } };
const L = 100_000_00; // ₹1 lakh in paise

console.log('\nGROWTH (D-73)');
check('segments: student / early (≤30) / established (31+)', () => {
  assert.strictEqual(segmentFor({ employment_type: 'student', age: 35 }), 'student');
  assert.strictEqual(segmentFor({ employment_type: 'salaried', age: 26 }), 'early');
  assert.strictEqual(segmentFor({ employment_type: 'salaried', age: 31 }), 'established');
  assert.strictEqual(segmentFor({}), 'early');
  assert.strictEqual(segmentPush({ age: 40, employment_type: 'salaried' }).filing, 'ca');
  assert.strictEqual(segmentPush({ age: 24, employment_type: 'salaried' }).filing, 'self');
});
check('quick-picks are re-ordered by segment, nothing dropped', () => {
  const picks = ['trip', 'home', 'kids_edu', 'retire', 'zzz'].map((key) => ({ key }));
  const o = orderPicks(picks, segmentPush({ age: 45 }).dreamOrder).map((p) => p.key);
  assert.deepStrictEqual(o.slice(0, 2), ['kids_edu', 'retire']);
  assert.strictEqual(o.length, 5);
  assert.strictEqual(o[4], 'zzz');
});
check('loan categories from goal type and dream name (EN + HI)', () => {
  assert.strictEqual(loanCategory('home_purchase', 'x'), 'home');
  assert.strictEqual(loanCategory('custom', 'MBA abroad'), 'education');
  assert.strictEqual(loanCategory('custom', 'मेरा घर'), 'home');
  assert.strictEqual(loanCategory('custom', 'Royal Enfield'), 'vehicle');
  assert.strictEqual(loanCategory('custom', 'My own café'), 'business');
  assert.strictEqual(loanCategory('custom', 'Bali trip'), null);
});
check('EMI formula matches the standard reducing-balance result', () => {
  // ₹10L at 10% for 10 years ≈ ₹13,215/month
  const e = emi(10 * L, 10, 10) / 100;
  assert.ok(Math.abs(e - 13215) < 2, String(e));
  assert.strictEqual(emi(0, 10, 5), 0);
});
check('home dream: 20% own share, 80% loan, EMI share + verdict', () => {
  const m = loanMix({ goal_type: 'custom', name: 'Flat in Pune' }, { adjustedTarget: 60 * L, months: 36, saved: 2 * L, need: 150000_00 }, { takeHome: 1_20_000_00, emi: 0 })!;
  assert.strictEqual(m.category, 'home');
  assert.strictEqual(m.ownShare, 12 * L);
  assert.strictEqual(m.loanAmount, 48 * L);
  assert.ok(m.emi > 40000_00 && m.emi < 43000_00, String(m.emi));   // ~₹41.6k at 8.5%/20y
  assert.ok(m.monthlyToSaveOwnShare < m.saveOnlyMonthly);
  assert.strictEqual(m.verdict, 'tight');                            // ~35% of ₹1.2L
  assert.ok(/isn't a loan offer/.test(m.note));
});
check('"home down payment" target is treated as the 20% own share', () => {
  const m = loanMix({ goal_type: 'home_purchase', name: 'Home down payment' }, { adjustedTarget: 10 * L, months: 24, saved: 0, need: 40000_00 }, { takeHome: 1_00_000_00, emi: 0 })!;
  assert.strictEqual(m.price, 50 * L);
  assert.strictEqual(m.ownShare, 10 * L);
});
check('small or non-loan dreams get no loan path', () => {
  assert.strictEqual(loanMix({ goal_type: 'car_purchase', name: 'Scooter' }, { adjustedTarget: 1 * L, months: 12, saved: 0, need: 8000_00 }, { takeHome: 50000_00, emi: 0 }), null);
  assert.strictEqual(loanMix({ goal_type: 'custom', name: 'Europe trip' }, { adjustedTarget: 5 * L, months: 12, saved: 0, need: 40000_00 }, { takeHome: 1_00_000_00, emi: 0 }), null);
});
check('Hindi loan summary', () => {
  const m = loanMix({ goal_type: 'custom', name: 'घर' }, { adjustedTarget: 50 * L, months: 60, saved: 0, need: 70000_00 }, { takeHome: 2_00_000_00, emi: 0 }, 'hi')!;
  assert.ok(/होम लोन/.test(m.summary) && /लोन ऑफ़र नहीं/.test(m.note));
});
check('week starts on Monday in India time', () => {
  assert.strictEqual(weekStart(new Date('2026-12-03T10:00:00Z')), '2026-11-30'); // Thu → Mon
  assert.strictEqual(weekStart(new Date('2026-11-29T20:00:00Z')), '2026-11-30'); // Sun 20:00 UTC = Mon 01:30 IST
  assert.strictEqual(prevWeek('2026-11-30'), '2026-11-23');
});
check('streak counts consecutive "yes" weeks; this week unanswered does not break it', () => {
  const cur = '2026-11-30';
  const rows = [{ week: '2026-11-23', saved: true }, { week: '2026-11-16', saved: true }, { week: '2026-11-09', saved: false }, { week: '2026-11-02', saved: true }];
  assert.strictEqual(computeStreak(rows, cur), 2);
  assert.strictEqual(computeStreak([{ week: cur, saved: true }, ...rows], cur), 3);
  assert.strictEqual(computeStreak([{ week: cur, saved: false }, ...rows], cur), 0);
  assert.strictEqual(computeStreak([{ week: '2026-11-16', saved: true }], cur), 0); // missed last week
  assert.strictEqual(bestStreak([{ week: cur, saved: true }, ...rows]), 3);
});
check('weekly amount from a monthly plan (rounded to ₹10)', () => {
  assert.strictEqual(weeklyFromMonthly(10000_00), 2310_00); // ₹10,000 × 12 / 52 = ₹2,307.7 → ₹2,310
});
check('access: demo, subscription, cancelled-but-paid, sponsored seat, none', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  assert.strictEqual(decideAccess({ mobile: '+919000000001' }, now).reason, 'demo');
  assert.strictEqual(decideAccess({ plan_status: 'cancelled', paid_until: '2026-12-20' }, now).active, true);
  assert.strictEqual(decideAccess({ plan_status: 'active', paid_until: '2026-11-20' }, now).active, false);
  assert.strictEqual(decideAccess({ access_until: '2027-06-01', employer_sponsored: true }, now).reason, 'sponsored');
  assert.strictEqual(decideAccess({ access_until: '2027-06-01' }, now).reason, 'granted');
  assert.strictEqual(decideAccess({ plan_status: 'trial' }, now).active, false);
});
check('employer discount pricing and work-email rules', () => {
  assert.strictEqual(priceFor('starter', 'annual'), 79900);
  assert.strictEqual(priceFor('starter', 'annual', 25), 59900);   // ₹799 × 0.75 = ₹599.25 → ₹599
  assert.strictEqual(priceFor('cfo', 'monthly', 100), 0);
  assert.strictEqual(workDomain('Riya@Acme.co.in'), 'acme.co.in');
  assert.strictEqual(workDomain('riya@gmail.com'), null);
  assert.strictEqual(workDomain('nope'), null);
});
check('WhatsApp text: dream, amount, date, link and the invite to get the app', () => {
  const s = { firstName: 'Riya', dream: 'Bali trip', target: 1_50_000_00, date: '2027-03', monthly: 12_500_00, progressPct: 20, status: 'on_track', createdAt: '' };
  const t = shareText(s, 'https://neodreams.in/share?t=abc', 'en');
  assert.ok(t.includes('Bali trip') && t.includes('₹1,50,000') && t.includes('Mar 2027') && t.includes('₹12,500'));
  assert.ok(t.includes('https://neodreams.in/share?t=abc') && /get NeoDreams/.test(t));
  assert.ok(!/income|salary/i.test(t));
  assert.ok(/डाउनलोड/.test(shareText(s, 'u', 'hi')));
  assert.strictEqual(prettyMonth('2027-03', 'hi'), 'मार्च 2027');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
