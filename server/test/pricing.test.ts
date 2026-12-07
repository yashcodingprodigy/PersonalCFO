// D-80: pricing v2 — plans, decoy maths, which plan's features apply, college-email check, legacy keys.
import assert from 'assert';
import { PLANS, asPlanKey } from '../src/config';
import { featurePlan, limitFor, limitMessage, period } from '../src/services/entitlements';
import { collegeDomain, studentVerified } from '../src/services/access';
import { segmentPush } from '../src/services/segment';

let passed = 0, failed = 0;
const check = (n: string, f: () => void) => { try { f(); passed++; console.log(`  ✓ ${n}`); } catch (e: any) { failed++; console.log(`  ✗ ${n}\n      ${e.message}`); } };

console.log('\nPRICING v2 (D-80)');
check('prices: Plan ₹249/₹1,999 · Pro ₹399/₹3,499 · Student ₹100/₹799 (paise, GST-incl.)', () => {
  assert.deepStrictEqual([PLANS.plan.monthly, PLANS.plan.annual], [24900, 199900]);
  assert.deepStrictEqual([PLANS.pro.monthly, PLANS.pro.annual], [39900, 349900]);
  assert.deepStrictEqual([PLANS.student.monthly, PLANS.student.annual], [10000, 79900]);
});
check('decoy: yearly Plan saves ~4 months vs paying monthly', () => {
  const saving = PLANS.plan.monthly * 12 - PLANS.plan.annual;            // ₹989
  assert.strictEqual(saving, 98900);
  assert.ok(saving / PLANS.plan.monthly >= 3.9);                         // ≈ 4 months free
  assert.ok(PLANS.pro.annual > PLANS.plan.annual * 1.5);                 // Pro sits well above as the anchor
});
check('only Pro has voice; Plan/Student have no voice replies', () => {
  assert.strictEqual(PLANS.pro.voice, true);
  assert.strictEqual(PLANS.plan.voice, false);
  assert.strictEqual(limitFor('plan', 'voice'), 0);
  assert.strictEqual(limitFor('student', 'voice'), 0);
  assert.ok(limitFor('pro', 'voice') >= 100);
});
check('caps rise Student < Plan < Pro', () => {
  for (const k of ['chat', 'doc'] as const) assert.ok(limitFor('student', k) < limitFor('plan', k) && limitFor('plan', k) < limitFor('pro', k));
  assert.strictEqual(PLANS.student.goalLimit, 5);
  assert.strictEqual(PLANS.plan.goalLimit, Infinity);
});
check('feature plan: demo/paywall-off → Pro, company seats → Plan, buyers → their plan', () => {
  assert.strictEqual(featurePlan({ userPlan: 'plan', reason: 'demo', paywall: true }), 'pro');
  assert.strictEqual(featurePlan({ userPlan: 'student', reason: 'subscription', paywall: false }), 'pro');
  assert.strictEqual(featurePlan({ userPlan: 'pro', reason: 'sponsored', paywall: true }), 'plan');
  assert.strictEqual(featurePlan({ userPlan: 'pro', reason: 'granted', paywall: true }), 'plan');
  assert.strictEqual(featurePlan({ userPlan: 'student', reason: 'subscription', paywall: true }), 'student');
  assert.strictEqual(featurePlan({ userPlan: 'cfo', reason: 'subscription', paywall: true }), 'pro');   // legacy key
});
check('legacy keys map: starter → plan, cfo/family → pro, junk → plan', () => {
  assert.strictEqual(asPlanKey('starter'), 'plan');
  assert.strictEqual(asPlanKey('cfo'), 'pro');
  assert.strictEqual(asPlanKey('family'), 'pro');
  assert.strictEqual(asPlanKey(null), 'plan');
  assert.strictEqual(asPlanKey('student'), 'student');
});
check('college emails: .ac.in / .edu.in / .edu / known list pass; Gmail and company mail fail', () => {
  assert.strictEqual(collegeDomain('riya@iitb.ac.in'), 'iitb.ac.in');
  assert.strictEqual(collegeDomain('a.b@learner.manipal.edu'), 'learner.manipal.edu');
  assert.strictEqual(collegeDomain('x@srmist.edu.in'), 'srmist.edu.in');
  assert.strictEqual(collegeDomain('x@stanford.edu'), 'stanford.edu');
  assert.strictEqual(collegeDomain('x@christuniversity.in'), 'christuniversity.in');
  assert.strictEqual(collegeDomain('x@gmail.com'), null);
  assert.strictEqual(collegeDomain('x@infosys.com'), null);
  assert.strictEqual(collegeDomain('not-an-email'), null);
});
check('student verification lasts until the stored date', () => {
  const now = new Date('2027-01-10T00:00:00Z');
  assert.strictEqual(studentVerified('2027-06-01T00:00:00Z', now), true);
  assert.strictEqual(studentVerified('2026-12-31T00:00:00Z', now), false);
  assert.strictEqual(studentVerified(null, now), false);
});
check('segments steer to Plan (students → Student), never to Pro', () => {
  assert.strictEqual(segmentPush({ age: 24, employment_type: 'salaried' }).plan, 'plan');
  assert.strictEqual(segmentPush({ age: 42, employment_type: 'salaried' }).plan, 'plan');
  assert.strictEqual(segmentPush({ age: 20, employment_type: 'student' }).plan, 'student');
  assert.strictEqual(segmentPush({ age: 24 }).cycle, 'annual');
});
check('limit messages name the plan and offer Pro; Hindi too', () => {
  assert.ok(/Pro/.test(limitMessage('voice', 'plan', 0)));
  assert.ok(/60/.test(limitMessage('chat', 'plan', 60)) && /Plan/.test(limitMessage('chat', 'plan', 60)));
  assert.ok(/[ऀ-ॿ]/.test(limitMessage('doc', 'student', 5, 'hi')));
});
check('usage period is YYYY-MM', () => {
  assert.strictEqual(period(new Date('2027-03-15T10:00:00Z')), '2027-03');
});

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed) process.exit(1);
