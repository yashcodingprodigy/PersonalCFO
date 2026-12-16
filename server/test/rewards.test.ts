// D-85: Money Quest scratch cards — what's inside each card, golden cards, sample coupons, Pro perk.
import assert from 'assert';
import { drawReward, rand, worldIndex, PER_WORLD, WORLDS } from '../src/services/rewards';
import { featurePlan } from '../src/services/entitlements';

let passed = 0, failed = 0;
const check = (n: string, f: () => void) => { try { f(); passed++; console.log(`  ✓ ${n}`); } catch (e: any) { failed++; console.log(`  ✗ ${n}\n      ${e.message}`); } };

console.log('\nREWARDS (D-85)');
check('rand is deterministic and in 0..1', () => {
  assert.strictEqual(rand('u1:3'), rand('u1:3'));
  for (let i = 0; i < 50; i++) { const r = rand('x' + i); assert.ok(r >= 0 && r <= 1); }
});
check('same user + level always draws the same card (no re-rolls)', () => {
  const a = drawReward(3, 'user-a', { samples: true, proWeekAllowed: true });
  const b = drawReward(3, 'user-a', { samples: true, proWeekAllowed: true });
  assert.deepStrictEqual(a, b);
});
check('every 5th level is a golden card with the world badge', () => {
  for (const lvl of [5, 10, 15, 20, 25]) {
    const d = drawReward(lvl, 'u-gold', { samples: false, proWeekAllowed: true });
    assert.strictEqual(d.tier, 'golden');
    assert.strictEqual(d.value.badge, WORLDS[worldIndex(lvl)].badge);
    assert.ok(['pro_week', 'ai_reads'].includes(d.kind));
  }
});
check('no sample coupons unless allowed', () => {
  for (let i = 1; i < 200; i++) if (i % PER_WORLD) assert.notStrictEqual(drawReward(i, 'u-real', { samples: false, proWeekAllowed: false }).kind, 'coupon');
});
check('no Pro week when not allowed (one a month cap)', () => {
  for (let i = 1; i < 200; i++) assert.notStrictEqual(drawReward(i, 'u-cap', { samples: true, proWeekAllowed: false }).kind, 'pro_week');
});
check('sample coupons are clearly marked and use made-up brands', () => {
  let seen = 0;
  for (let i = 1; i < 300; i++) {
    const d = drawReward(i, 'u-demo', { samples: true, proWeekAllowed: false });
    if (d.kind !== 'coupon') continue;
    seen++;
    assert.strictEqual(d.value.sample, true);
    assert.ok(/^DEMO-[0-9A-F]{6}$/.test(d.value.code));
    assert.ok(/sample/i.test(d.body));
  }
  assert.ok(seen > 20, 'coupons should appear in demo mode');
});
check('perk amounts are sensible', () => {
  for (let i = 1; i < 200; i++) {
    const d = drawReward(i, 'u-amt', { samples: false, proWeekAllowed: true });
    // D-100: small perks only
    if (d.kind === 'ai_reads') assert.ok([1, 2, 3].includes(d.value.amount));
    if (d.kind === 'ai_chats') assert.ok([3, 5].includes(d.value.amount));
    if (d.kind === 'pro_week') assert.ok([1, 3].includes(d.value.days));
  }
});
check('worlds: levels 1–5 Safety Net, 6–10 Protection, beyond 25 stays Financial Freedom', () => {
  assert.deepStrictEqual(WORLDS.map((w) => w.name), ['Safety Net', 'Protection', 'Tax Saver', 'Wealth Builder', 'Financial Freedom']);
  assert.ok(WORLDS.every((w) => /^[a-zA-Z]+$/.test(w.glyph)));
  assert.strictEqual(worldIndex(1), 0); assert.strictEqual(worldIndex(5), 0); assert.strictEqual(worldIndex(6), 1); assert.strictEqual(worldIndex(99), 4);
});
check('Pro perk upgrades features only while active and only for users with access', () => {
  const now = new Date('2026-12-07T10:00:00Z');
  assert.strictEqual(featurePlan({ userPlan: 'plan', reason: 'subscription', paywall: true, proPerkUntil: '2026-12-10T00:00:00Z', now }), 'pro');
  assert.strictEqual(featurePlan({ userPlan: 'plan', reason: 'subscription', paywall: true, proPerkUntil: '2026-12-01T00:00:00Z', now }), 'plan');
  assert.strictEqual(featurePlan({ userPlan: 'plan', reason: 'none', paywall: true, proPerkUntil: '2026-12-10T00:00:00Z', now }), 'plan');
  assert.strictEqual(featurePlan({ userPlan: 'student', reason: 'subscription', paywall: true, proPerkUntil: null, now }), 'student');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
