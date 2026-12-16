// End-to-end API check across every demo persona + edge-case accounts (Dec 2026).
// Needs a running API and its database:
//   DATABASE_URL=postgres://… CRON_SECRET=test-cron npx tsx scripts/e2e.ts   (API at E2E_API, default http://localhost:4000/v1)
// It re-seeds the demo personas, creates edge accounts (zero income, overspender, ultra-rich, unpaid newcomer,
// past-dated dreams, bare student, Hindi user), hits every user endpoint, and checks the answers make sense:
// no NaN/undefined/Infinity in any text, plan maths adds up, tax story adds up, check-in/share/paywall/employer
// flows behave, and the demo login really resets. Exit code 1 on any failure.
import jwt from 'jsonwebtoken';
import { query, one, pool } from '../src/db';
import { config } from '../src/config';
import { PERSONAS, L, R, Cr, ONBOARDING_DONE } from '../src/db/personas.data';
import { upsertPersona } from '../src/db/personaSeed';

const API = process.env.E2E_API || 'http://localhost:4000/v1';
const CRON = process.env.CRON_SECRET || '';
let pass = 0; const fails: string[] = [];
const ok = (cond: any, msg: string) => { if (cond) pass++; else fails.push(msg); };
const tok = (userId: string) => jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: '1h' } as any);

async function call(method: string, path: string, token?: string, body?: any, headers: Record<string, string> = {}) {
  const r = await fetch(`${API}${path}`, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json().catch(() => null) : Buffer.from(await r.arrayBuffer());
  return { status: r.status, data };
}

/** Scans every string in a JSON value for broken output. */
function badText(v: any, path = '$', out: string[] = []): string[] {
  if (v == null) return out;
  if (typeof v === 'string') {
    if (/\bNaN\b|\bundefined\b|Infinity|\[object Object\]|₹-|null%|₹null/.test(v)) out.push(`${path}: "${v.slice(0, 120)}"`);
  } else if (typeof v === 'number') { if (!Number.isFinite(v)) out.push(`${path}: ${v}`); }
  else if (Array.isArray(v)) v.forEach((x, i) => badText(x, `${path}[${i}]`, out));
  else if (typeof v === 'object' && !Buffer.isBuffer(v)) for (const k of Object.keys(v)) badText(v[k], `${path}.${k}`, out);
  return out;
}

const GETS = [
  '/user/me', '/user/profile/full', '/score', '/score/history', '/brain', '/brain/activity', '/brain/readiness', '/goals', '/goals/types',
  '/actions', '/actions/stats/summary', '/alerts', '/alerts/count', '/alerts/briefing', '/networth', '/tax', '/tax/story', '/tax/full',
  '/tax/filing/prefill', '/insurance', '/insurance/policies', '/insurance/market/categories', '/insurance/market/plans?category=health',
  '/insurance/market/plans?category=term_life', '/insurance/applications', '/invest', '/transactions', '/spend/summary', '/context',
  '/context/suggestions', '/records/types', '/records', '/documents/slots', '/documents', '/reports/current', '/checkin', '/share',
  '/billing/plans', '/billing/subscription', '/billing/employer', '/user/ca', '/qa/disclaimer', '/qa/conversations', '/data/export',
  '/consents', '/voice/status', '/i18n/status', '/aa/status',
];

async function sweep(label: string, userId: string) {
  const t = tok(userId);
  for (const p of GETS) {
    const r = await call('GET', p, t);
    ok(r.status === 200, `${label} GET ${p} → ${r.status} ${JSON.stringify(r.data)?.slice(0, 160)}`);
    if (r.status === 200) { const b = badText(r.data); ok(!b.length, `${label} GET ${p} bad text: ${b.slice(0, 3).join(' | ')}`); }
  }
  // Brain maths
  const b = (await call('GET', '/brain', t)).data;
  if (b?.plan) {
    const items = b.plan.items || [];
    for (const it of items) {
      ok(it.need >= 0 && it.allocated >= 0, `${label} brain ${it.name}: negative need/allocated (${it.need}/${it.allocated})`);
      ok(!it.projectedDate || /^\d{4}-\d{2}$/.test(it.projectedDate), `${label} brain ${it.name}: projectedDate ${it.projectedDate}`);
      if (it.loanMix) ok(it.loanMix.ownShare + it.loanMix.loanAmount === it.loanMix.price && it.loanMix.emi > 0, `${label} loanMix ${it.name} doesn't add up`);
    }
    const alloc = items.reduce((s: number, i: any) => s + (i.allocated || 0), 0);
    if (b.plan.free > 0) ok(alloc <= b.plan.free + 100, `${label} brain allocates ${alloc} > free ${b.plan.free}`);
    ok(typeof b.plan.summary === 'string' && b.plan.summary.length > 10, `${label} brain summary empty`);
  }
  // Tax story adds up
  const ts = (await call('GET', '/tax/story', t)).data;
  if (ts?.headline) {
    const total = ts.steps?.find((s: any) => s.key === 'total');
    if (total) ok(Math.abs(total.amount - ts.headline.totalTax) <= 100, `${label} tax story total ${total.amount} ≠ headline ${ts.headline.totalTax}`);
    ok(ts.headline.totalTax >= 0, `${label} negative tax`);
    ok(['estimate', 'partly_verified', 'verified'].includes(ts.confidence?.level), `${label} tax confidence ${ts.confidence?.level}`);
  }
  const sc = (await call('GET', '/score', t)).data;
  if (process.env.E2E_REPORT) {
    const it0 = (b?.plan?.items || []).filter((i: any) => !i.virtual);
    const fmt = (p: number) => '₹' + Math.round((p || 0) / 100).toLocaleString('en-IN');
    console.log(`\n■ ${label}: score ${sc?.score} · free ${fmt(b?.plan?.free)}/mo · tax ${fmt(ts?.headline?.totalTax)} (${ts?.regime}, ${ts?.headline?.status})`);
    console.log(`  plan: ${b?.plan?.summary}`);
    for (const i of it0) console.log(`  · ${i.name}: ${fmt(i.adjustedTarget)} → ${i.status}, alloc ${fmt(i.allocated)}/need ${fmt(i.need)}, done ${i.projectedDate}${i.loanMix ? ` | loan: EMI ${fmt(i.loanMix.emi)} (${i.loanMix.emiSharePct}% ${i.loanMix.verdict})` : ''}`);
    console.log(`  top move: ${b?.moves?.[0]?.title || '—'}`);
    console.log(`  tax: ${ts?.headline?.sentence}`);
  }
  if (sc && typeof sc.score === 'number') ok(sc.score >= 0 && sc.score <= 100, `${label} score ${sc.score} out of range`);
  // Writes
  const posts: [string, any][] = [
    ['/brain/afford', { amount: L(2), months: 6, label: 'Goa trip' }], ['/brain/price-guide', { text: 'Porsche 911' }],
    ['/brain/capture', { text: 'I want to go to Goa next December' }], ['/score/recalculate', {}], ['/alerts/run', {}],
  ];
  for (const [p, body] of posts) {
    const r = await call('POST', p, t, body);
    ok(r.status === 200 || r.status === 201, `${label} POST ${p} → ${r.status} ${JSON.stringify(r.data)?.slice(0, 160)}`);
    if (r.status < 300) { const bt = badText(r.data); ok(!bt.length, `${label} POST ${p} bad text: ${bt.slice(0, 2).join(' | ')}`); }
  }
  // Ask Neo (rules engine when no AI key)
  for (const q of ['Can I afford a ₹2 lakh trip in 6 months?', 'How much tax will I pay this year?', 'send my CA what he asked for', 'मेरा टैक्स कितना है?']) {
    const r = await call('POST', '/qa/conversations', t, { content: q, lang: 'en' });
    const ok2 = r.status === 200 || r.status === 201;
    ok(ok2, `${label} ask "${q}" → ${r.status} ${JSON.stringify(r.data)?.slice(0, 160)}`);
    if (ok2) { const bt = badText(r.data); ok(!bt.length, `${label} ask "${q}" bad text: ${bt.slice(0, 2).join(' | ')}`); }
  }
  // ITR pack zip
  const z = await call('GET', '/user/itr-pack', t);
  ok(z.status === 200 && Buffer.isBuffer(z.data) && z.data.slice(0, 2).toString() === 'PK', `${label} ITR pack not a zip (${z.status})`);
}

async function checkinAndShare(label: string, userId: string) {
  const t = tok(userId);
  const s = (await call('GET', '/checkin', t)).data;
  if (!s?.goals?.length) { ok(true, ''); return; }
  const g = s.goals[0];
  const before = Number((await one<any>(`SELECT current_amount FROM goals WHERE goal_id = $1`, [g.id]))!.current_amount);
  const r1 = await call('POST', '/checkin', t, { saved: true, amount: R(2000), goal_id: g.id });
  ok(r1.status === 200 && r1.data.done?.saved === true, `${label} check-in yes failed ${r1.status}`);
  const mid = Number((await one<any>(`SELECT current_amount FROM goals WHERE goal_id = $1`, [g.id]))!.current_amount);
  ok(mid === before + R(2000), `${label} check-in didn't add ₹2,000 (${before} → ${mid})`);
  const r2 = await call('POST', '/checkin', t, { saved: true, amount: R(3000), goal_id: g.id });   // edit same week
  const after = Number((await one<any>(`SELECT current_amount FROM goals WHERE goal_id = $1`, [g.id]))!.current_amount);
  ok(r2.status === 200 && after === before + R(3000), `${label} check-in edit double-counted (${before} → ${after})`);
  ok(r2.data.streak >= 1, `${label} streak not counted (${r2.data.streak})`);
  // Share
  const sh = await call('POST', '/share/plan', t, { goal_id: g.id, lang: 'en' });
  ok(sh.status === 200 && /wa\.me/.test(sh.data?.whatsappUrl) && /share\?t=/.test(sh.data?.url), `${label} share failed ${sh.status} ${JSON.stringify(sh.data)?.slice(0, 120)}`);
  if (sh.status === 200) {
    const pub = await call('GET', `/public/share/${sh.data.token}`);
    ok(pub.status === 200 && pub.data.dream && !('takeHome' in pub.data) && !('income' in pub.data), `${label} public share wrong ${pub.status}`);
    ok(!/income|salary|take-home/i.test(sh.data.text), `${label} share text leaks income`);
    await call('DELETE', `/share/${sh.data.token}`, t);
    ok((await call('GET', `/public/share/${sh.data.token}`)).status === 404, `${label} revoked share still public`);
  }
}

async function edgeUser(mobile: string, name: string, u: any, profile: any, goals: any[] = [], opts: { paid?: boolean; onboarded?: boolean; lang?: string } = {}) {
  const row = await one<{ user_id: string }>(
    `INSERT INTO users (mobile, name, email, email_verified, age, employment_type, annual_gross_income, monthly_take_home, dependents_count, plan, plan_status, onboarding_status, language, access_until)
     VALUES ($1,$2,$3,true,$4,$5,$6,$7,$8,'plan','trial',$9::jsonb,$10,$11)
     ON CONFLICT (mobile) DO UPDATE SET name=EXCLUDED.name, age=EXCLUDED.age, employment_type=EXCLUDED.employment_type,
       annual_gross_income=EXCLUDED.annual_gross_income, monthly_take_home=EXCLUDED.monthly_take_home, dependents_count=EXCLUDED.dependents_count,
       plan_status='trial', onboarding_status=EXCLUDED.onboarding_status, language=EXCLUDED.language, access_until=EXCLUDED.access_until,
       employer_id=NULL, work_email=NULL, work_email_verified=false
     RETURNING user_id`,
    [mobile, name, `${mobile.slice(1)}@e2e.test`, u.age ?? null, u.employment_type ?? null, u.gross ?? null, u.takeHome ?? null, u.deps ?? 0,
      opts.onboarded === false ? JSON.stringify({ session_1: 'pending', session_2: 'pending', session_3: 'pending' }) : ONBOARDING_DONE,
      opts.lang || 'en', opts.paid === false ? null : new Date(Date.now() + 86400000)]);
  const id = row!.user_id;
  for (const t of ['goals', 'weekly_checkins', 'subscriptions', 'invoices', 'plan_shares', 'transactions', 'notifications', 'usage_counters']) await query(`DELETE FROM ${t} WHERE user_id = $1`, [id]);
  await query(`INSERT INTO profiles (user_id, assets, liabilities, insurance, tax_data) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (user_id) DO UPDATE SET assets=EXCLUDED.assets, liabilities=EXCLUDED.liabilities, insurance=EXCLUDED.insurance, tax_data=EXCLUDED.tax_data`,
    [id, JSON.stringify(profile.assets || {}), JSON.stringify(profile.liabilities || {}), JSON.stringify(profile.insurance || {}), JSON.stringify(profile.tax_data || {})]);
  for (const g of goals) {
    await query(`INSERT INTO goals (user_id, goal_type, name, target_amount, target_date, current_amount, meta) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, g.goal_type || 'custom', g.name, g.target, g.date, g.saved || 0, JSON.stringify({ kind: g.kind || 'experience', priority: g.priority || 2 })]);
  }
  return id;
}

async function main() {
  const health = await fetch(`${API}/health`).then((r) => r.ok).catch(() => false);
  if (!health) { console.error(`API not reachable at ${API}`); process.exit(2); }
  console.log('Seeding personas…');
  const ids: Record<string, string> = {};
  for (const p of PERSONAS) ids[p.name] = (await upsertPersona(p)).userId;

  // Demo login: default → Riya, picker → Aarav, and a re-login wipes edits.
  const d1 = await call('POST', '/auth/demo', undefined, {});
  ok(d1.status === 200, `demo login failed ${d1.status}`);
  const me1 = (await call('GET', '/user/me', d1.data.access_token)).data;
  ok(me1.name === 'Riya Kapoor', `default demo is ${me1.name}, expected Riya`);
  ok(me1.access?.active && me1.access.reason === 'demo', `demo access ${JSON.stringify(me1.access)}`);
  const g1 = (await call('GET', '/goals', d1.data.access_token)).data.length;
  await call('POST', '/goals', d1.data.access_token, { goal_type: 'custom', name: 'Leftover from last visitor', target_amount: L(1), meta: { kind: 'experience' } });
  await call('POST', '/qa/conversations', d1.data.access_token, { content: 'hello' });
  const d2 = await call('POST', '/auth/demo', undefined, {});
  const g2 = (await call('GET', '/goals', d2.data.access_token)).data;
  ok(g2.length === g1 && !g2.some((g: any) => g.name.startsWith('Leftover')), `demo not reset: ${g1} → ${g2.length} goals`);
  ok(((await call('GET', '/qa/conversations', d2.data.access_token)).data || []).length === 0, 'demo chats not wiped');
  const ck = (await call('GET', '/checkin', d2.data.access_token)).data;
  ok(ck.streak === 3 && !ck.done, `Riya streak ${ck.streak}, done ${!!ck.done}`);
  const a = await call('POST', '/auth/demo', undefined, { persona: 'aarav' });
  ok((await call('GET', '/user/me', a.data.access_token)).data.name === 'Aarav Sharma', 'demo picker aarav failed');
  const list = (await call('GET', '/auth/demo/personas')).data;
  ok(Array.isArray(list) && list.length >= 5 && list.find((x: any) => x.default)?.key === 'riya', 'demo persona list wrong');

  // Every persona
  for (const p of PERSONAS) { await sweep(p.name, ids[p.name]); await checkinAndShare(p.name, ids[p.name]); }

  // Edge accounts (granted access so features open)
  const future = (m: number) => { const d = new Date(); d.setMonth(d.getMonth() + m); return d.toISOString().slice(0, 10); };
  const edges: [string, string][] = [];
  edges.push(['Edge: zero income', await edgeUser('+919999000001', 'Zero Income', { age: 27, employment_type: 'salaried', gross: 0, takeHome: 0 }, {})]);
  edges.push(['Edge: overspender', await edgeUser('+919999000002', 'Over Spender', { age: 29, employment_type: 'salaried', gross: L(6), takeHome: R(40000) },
    { assets: { savings_balance: R(5000), monthly_expenses: R(55000) }, liabilities: { credit_cards: [{ outstanding: L(2.5), limit: L(3) }], personal_loans: [{ outstanding: L(4), emi: R(12000), rate: 14 }] } },
    [{ name: 'Bike', goal_type: 'car_purchase', kind: 'purchase', target: L(5), date: future(6) }])]);
  edges.push(['Edge: ultra rich', await edgeUser('+919999000003', 'Ultra Rich', { age: 44, employment_type: 'business', gross: Cr(8), takeHome: L(50), deps: 4 },
    { assets: { savings_balance: Cr(2), property: Cr(20), stocks: Cr(10), mutual_funds: { value: Cr(5), monthly_sip: L(5) }, monthly_expenses: L(15) },
      tax_data: { regime: 'old', stcg_equity: L(40), ltcg_equity: L(90) } },
    [{ name: 'Porsche 911', goal_type: 'car_purchase', kind: 'purchase', target: Cr(2.5), date: future(12) }, { name: 'Villa in Goa', goal_type: 'home_purchase', kind: 'purchase', target: Cr(12), date: future(48) }])]);
  edges.push(['Edge: past-dated & done dreams', await edgeUser('+919999000004', 'Past Dates', { age: 33, employment_type: 'salaried', gross: L(15), takeHome: R(95000) },
    { assets: { savings_balance: L(3), monthly_expenses: R(60000) } },
    [{ name: 'Old trip', target: L(1), date: '2025-01-01' }, { name: 'Already saved phone', kind: 'purchase', target: R(50000), saved: R(80000), date: future(3) }, { name: 'Tiny', target: R(1), date: future(1) }, { name: 'No date', target: L(2), date: null }])]);
  edges.push(['Edge: bare student', await edgeUser('+919999000005', 'Bare Student', { age: 19, employment_type: 'student', gross: R(96000), takeHome: R(8000) }, {})]);
  edges.push(['Edge: Hindi user', await edgeUser('+919999000006', 'हिंदी यूज़र', { age: 35, employment_type: 'self_employed', gross: L(12), takeHome: R(80000), deps: 2 },
    { assets: { savings_balance: L(1), monthly_expenses: R(50000) } }, [{ name: 'बच्चों की पढ़ाई', goal_type: 'child_education', kind: 'family', target: L(20), date: future(96) }], { lang: 'hi' })]);
  for (const [label, id] of edges) { await sweep(label, id); await checkinAndShare(label, id); }

  // Paywall + quick onboarding + employer package (unpaid newcomer)
  const nid = await edgeUser('+919999000007', 'New Comer', {}, {}, [], { paid: false, onboarded: false });
  const nt = tok(nid);
  const me = (await call('GET', '/user/me', nt)).data;
  ok(me.access && me.access.active === false, `newcomer should be unpaid: ${JSON.stringify(me.access)}`);
  ok((await call('GET', '/score', nt)).status === 402, 'unpaid /score should be 402');
  ok((await call('GET', '/checkin', nt)).status === 402, 'unpaid /checkin should be 402');
  ok((await call('PATCH', '/user/me', nt, { name: 'New Comer', age: 24, employment_type: 'salaried', monthly_take_home: R(50000), annual_gross_income: L(7.5) })).status === 200, 'onboarding PATCH /user/me blocked');
  ok((await call('PATCH', '/user/profile/assets', nt, { monthly_expenses: R(30000) })).status === 200, 'onboarding PATCH assets blocked');
  const ng = await call('POST', '/goals', nt, { goal_type: 'custom', name: 'Bali trip', target_amount: L(1.2), target_date: future(12), meta: { kind: 'experience', priority: 1 } });
  ok(ng.status === 201, `onboarding POST /goals blocked ${ng.status}`);
  const nb = await call('GET', '/brain', nt);
  ok(nb.status === 200 && nb.data.plan.items.some((i: any) => i.name === 'Bali trip'), `onboarding plan preview failed ${nb.status}`);
  const seg = (await call('GET', '/user/me', nt)).data.segment;
  ok(seg?.segment === 'early' && seg.filing === 'self' && seg.dreamOrder[0] === 'trip', `segment wrong ${JSON.stringify(seg)}`);
  const plans = (await call('GET', '/billing/plans', nt)).data;
  ok(plans.plans?.length === 3 && plans.plans.find((p: any) => p.key === 'plan').annual_price === 226800 && plans.recommended.plan === 'plan' && plans.recommended.cycle === 'annual', `plans wrong ${JSON.stringify(plans).slice(0, 200)}`);
  ok(plans.plans.find((p: any) => p.key === 'plan').annual_saving === 132000 && plans.plans.find((p: any) => p.key === 'pro').voice === true && plans.guarantee_days === 30, 'plan details wrong');
  ok((await call('POST', '/billing/subscribe', nt, { plan: 'student', cycle: 'annual' })).status === 403, 'student plan bought without verification');
  ok((await call('POST', '/billing/student-email/send', nt, { email: 'x@gmail.com' })).status === 400, 'gmail accepted as college email');
  if (CRON) {
    const emp = await call('POST', '/cron/employers', undefined, { name: 'E2E Corp', domains: ['e2ecorp.com'], sponsored: true, seats: 5 }, { 'x-cron-key': CRON });
    ok(emp.status === 200, `create employer ${emp.status}`);
    await call('POST', '/cron/employers', undefined, { name: 'Disc Ltd', domains: ['discltd.in'], discount_pct: 25 }, { 'x-cron-key': CRON });
    ok((await call('POST', '/billing/work-email/send', nt, { email: 'x@gmail.com' })).status === 400, 'gmail accepted as work email');
    ok((await call('POST', '/billing/work-email/send', nt, { email: 'x@unknown-co.com' })).status === 404, 'unknown company accepted');
    const s1 = await call('POST', '/billing/work-email/send', nt, { email: 'new@e2ecorp.com' });
    ok(s1.status === 200, `work email send ${s1.status} ${JSON.stringify(s1.data)}`);
    const v1 = await call('POST', '/billing/work-email/verify', nt, { email: 'new@e2ecorp.com', otp: '424242' });
    ok(v1.status === 200 && v1.data.seat === true && v1.data.access?.active, `sponsored seat failed ${JSON.stringify(v1.data).slice(0, 200)}`);
    ok((await call('GET', '/score', nt)).status === 200, 'sponsored user still paywalled');
    // discount employer for another newcomer
    const did = await edgeUser('+919999000008', 'Disc User', { age: 32, employment_type: 'salaried', gross: L(12), takeHome: R(80000) }, {}, [], { paid: false });
    const dt = tok(did);
    await call('POST', '/billing/work-email/send', dt, { email: 'me@discltd.in' });
    const v2 = await call('POST', '/billing/work-email/verify', dt, { email: 'me@discltd.in', otp: '424242' });
    ok(v2.status === 200 && v2.data.discount_pct === 25 && !v2.data.access.active, `discount verify wrong ${JSON.stringify(v2.data).slice(0, 200)}`);
    const dp = (await call('GET', '/billing/plans', dt)).data;
    ok(dp.discount?.pct === 25 && dp.plans.find((p: any) => p.key === 'plan').annual_price === 170100 && dp.recommended.plan === 'plan', `discount prices wrong ${JSON.stringify(dp).slice(0, 220)}`);
    const sub = await call('POST', '/billing/subscribe', dt, { plan: 'plan', cycle: 'annual' });
    ok(sub.status === 200 && sub.data.access?.active && sub.data.invoice_number, `subscribe failed ${JSON.stringify(sub.data).slice(0, 200)}`);
    ok((await call('GET', '/score', dt)).status === 200, 'subscribed user still paywalled');
    const inv = (await call('GET', '/billing/subscription', dt)).data;
    ok(Number(inv.invoices?.[0]?.total_amount) === 170100, `invoice amount ${inv.invoices?.[0]?.total_amount}`);   // D-97: ₹2,268/yr − 25%
    // Plan (not Pro): a taste of voice — 10 replies a month (D-100), counted; typed chat counted separately
    const vs = (await call('GET', '/voice/status', dt)).data;
    ok(vs.allowed === true && vs.usage?.limit === 10 && vs.usage?.left === 10 && vs.usage?.plan === 'plan', `Plan voice status wrong ${JSON.stringify(vs)}`);
    ok((await call('POST', '/voice/tts', dt, { text: 'hi', lang: 'en' })).status !== 403, 'Plan user blocked from /voice/tts while replies are left');
    const vq = await call('POST', '/qa/conversations', dt, { content: 'How much should I save?', mode: 'voice' });
    ok(vq.status === 200 && vq.data.voice_usage?.left === 9 && vq.data.voice_usage?.limit === 10, `voice-mode question on Plan ${vq.status} ${JSON.stringify(vq.data.voice_usage)}`);
    const cq = await call('POST', '/qa/conversations', dt, { content: 'How much should I save each month?' });
    ok(cq.status === 200, `typed question failed on Plan ${cq.status}`);
    const us = (await call('GET', '/billing/usage', dt)).data;
    ok(us.plan === 'plan' && us.chat.used === 1 && us.chat.limit === 60 && us.voiceAllowed === true && us.voice.used === 1 && us.voice.limit === 10, `usage wrong ${JSON.stringify(us)}`);
    // Student: college email unlocks the student price
    const ss = await call('POST', '/billing/student-email/send', dt, { email: 'disc@iitb.ac.in' });
    ok(ss.status === 200, `student email send ${ss.status} ${JSON.stringify(ss.data)}`);
    const sv = await call('POST', '/billing/student-email/verify', dt, { email: 'disc@iitb.ac.in', otp: '424242' });
    ok(sv.status === 200 && sv.data.until, `student verify failed ${JSON.stringify(sv.data)}`);
    ok((await call('GET', '/billing/plans', dt)).data.student?.verified === true, 'student not marked verified');
    await call('POST', '/billing/cancel', dt);
    ok((await call('GET', '/score', dt)).status === 200, 'cancelled-but-paid user lost access early');
  } else console.log('  (CRON_SECRET not set — employer checks skipped)');

  console.log(`\n${pass} checks passed, ${fails.length} failed`);
  for (const f of fails) console.log('  ✗ ' + f);
  await pool.end();
  process.exit(fails.length ? 1 : 0);
}
main().catch(async (e) => { console.error(e); await pool.end().catch(() => {}); process.exit(1); });
