// D-100: moves with a rupee target fill partly until the reported total reaches the target.
import assert from 'assert';
import { applyProgress } from '../src/services/actions';

let passed = 0, failed = 0;
const check = (n: string, f: () => void) => { try { f(); passed++; console.log(`  ✓ ${n}`); } catch (e: any) { failed++; console.log(`  ✗ ${n}\n      ${e.message}`); } };
const L = (r: number) => r * 100 * 100000;   // lakh → paise

console.log('\nACTION PROGRESS (D-100)');
check('₹20,000 of a ₹1,00,000 move = 20%, not done, ₹80,000 to go', () => {
  const p = applyProgress(L(1), 0, L(0.2));
  assert.strictEqual(p.done, false); assert.strictEqual(p.pct, 20); assert.strictEqual(p.remaining, L(0.8));
});
check('topping up later adds to what was already reported', () => {
  const p = applyProgress(L(1), L(0.2), L(0.5));
  assert.strictEqual(p.done, false); assert.strictEqual(p.pct, 70); assert.strictEqual(p.progress, L(0.7));
});
check('reaching the target (or within 2%) clears the level', () => {
  assert.strictEqual(applyProgress(L(1), L(0.7), L(0.3)).done, true);
  assert.strictEqual(applyProgress(L(1), 0, L(0.99)).done, true);
  assert.strictEqual(applyProgress(L(1), 0, L(1.5)).pct, 100);
});
check('a move with no target is done on any report', () => {
  assert.strictEqual(applyProgress(null, 0, 500).done, true);
  assert.strictEqual(applyProgress(0, 0, 0).done, true);
});
check('a partly done move never shows 100%', () => {
  for (const r of [0.5, 0.9, 0.97]) assert.ok(applyProgress(L(10), 0, L(10 * r)).pct <= 99);
});
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
