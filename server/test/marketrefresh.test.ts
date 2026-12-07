// D-86: Markets daily refresh — when it's due (06:00 IST), merging newer official figures, stale facts.
import assert from 'assert';
import { todaysRefreshPoint, refreshDue, nextRefreshAt, mergeFacts } from '../src/services/marketRefresh';
import { MARKET_FACTS, currentFacts } from '../src/services/marketFacts';
import { buildDeck } from '../src/services/marketDeck';

let passed = 0, failed = 0;
const check = (n: string, f: () => void) => { try { f(); passed++; console.log(`  ✓ ${n}`); } catch (e: any) { failed++; console.log(`  ✗ ${n}\n      ${e.message}`); } };

console.log('\nMARKETS DAILY REFRESH (D-86)');
check('refresh point is 06:00 IST (00:30 UTC) today once it has passed', () => {
  assert.strictEqual(todaysRefreshPoint(new Date('2026-12-07T05:00:00Z')).toISOString(), '2026-12-07T00:30:00.000Z');
});
check('before 06:00 IST the refresh point is yesterday’s', () => {
  assert.strictEqual(todaysRefreshPoint(new Date('2026-12-07T00:10:00Z')).toISOString(), '2026-12-06T00:30:00.000Z');
});
check('due when never refreshed or last refresh was before today’s 6 am', () => {
  const now = new Date('2026-12-07T09:00:00Z');
  assert.strictEqual(refreshDue(null, now), true);
  assert.strictEqual(refreshDue(new Date('2026-12-06T23:00:00Z'), now), true);   // 4:30 am IST today → before 6 am
  assert.strictEqual(refreshDue(new Date('2026-12-07T01:00:00Z'), now), false);  // 6:30 am IST today
});
check('next refresh is tomorrow 06:00 IST', () => {
  assert.strictEqual(nextRefreshAt(new Date('2026-12-07T09:00:00Z')).toISOString(), '2026-12-08T00:30:00.000Z');
});
check('newer stored figure replaces the default; older one is ignored', () => {
  const m = mergeFacts(MARKET_FACTS, [
    { key: 'cpi', data: { value: 5.8, prev: 6.09, asOf: '2026-12-14', period: 'November 2026' } },
    { key: 'repo', data: { value: 5.25, asOf: '2026-01-01' } },
  ]);
  assert.strictEqual(m.find((f) => f.key === 'cpi')!.value, 5.8);
  assert.strictEqual(m.find((f) => f.key === 'cpi')!.period, 'November 2026');
  assert.strictEqual(m.find((f) => f.key === 'repo')!.value, MARKET_FACTS.find((f) => f.key === 'repo')!.value);
});
check('a fact is stale once its next reading date has passed', () => {
  const cpi = currentFacts(new Date('2026-12-20T00:00:00Z')).find((f) => f.key === 'cpi')!;
  assert.strictEqual(cpi.stale, true);
  const repo = currentFacts(new Date('2026-12-20T00:00:00Z')).find((f) => f.key === 'repo')!;
  assert.strictEqual(repo.stale, false);
});
check('deck marks today’s headlines as new and puts them first among news', () => {
  const deck = buildDeck({ facts: [], impacts: [], themeLabels: {}, news: [
    { title: 'Old', link: 'https://a', source: 'PIB', theme: 'tax', themeLabel: 'Tax', forYou: false, whyItMatters: '', isNew: false },
    { title: 'Fresh', link: 'https://b', source: 'PIB', theme: 'tax', themeLabel: 'Tax', forYou: false, whyItMatters: '', isNew: true },
  ] });
  assert.strictEqual(deck[0].headline, 'Fresh'); assert.strictEqual(deck[0].fresh, true); assert.strictEqual(deck[1].fresh, false);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
