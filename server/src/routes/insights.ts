// Net worth, tax, insurance, transactions & spend analytics routes.
import { Router } from 'express';
import { taxStory } from '../services/taxStory';
import { z } from 'zod';
import crypto from 'crypto';
import { query, one, withTransaction } from '../db';

// Content hash of a transaction, used to skip duplicate re-imports.
const txnFingerprint = (userId: string, t: { date: string; description: string; amount: number; direction: string }) =>
  crypto.createHash('sha256').update(`${userId}|${t.date}|${t.amount}|${t.direction}|${t.description.trim().toLowerCase()}`).digest('hex');
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { loadProfileData, recalculateAndStoreScore } from '../services/profile';
import { computeNetWorth, projectMonthsToTarget, growthProjection } from '../services/networth';
import { compareRegimes, taxCalendarEntries, currentFY, taxReductionPlan, taxCopilot } from '../services/tax';
import { prepareFiling, FilingInputs, assembleFilingInputs, fullFiling } from '../services/taxFiling';
import { analyseInsurance } from '../services/insurance';
import { buildInvestmentGuidance, allocationAnalysis } from '../services/investment';
import { advisorEnabled, buildAdvisorPlan, simulateOrders, DEMO_BROKERS } from '../services/investAdvisor';
import { analyzeStatement } from '../services/statement';
import { analyzeHoldings } from '../services/holdings';
import { getMarketPage } from '../services/market';
import { deductionUsage } from '../services/score';
import { categorise } from '../adapters/aa';
import { remember } from '../services/rag';
import { aiAvailable, analyzeDocumentGeneric } from '../services/docAI';
import { useQuota, refundQuota, limitMessage } from '../services/entitlements';
import { getContext, updateContextFields, addBenefit, removeBenefit } from '../services/context';
import { suggestBenefits } from '../services/benefitsCatalog';
import {
  listPolicies, createPolicy, attachPolicyFile, getPolicyFile, deletePolicy,
  listApplications, createApplication, withdrawApplication,
  INSURANCE_CATEGORIES, INSURANCE_FIELD_GUIDE, INSURANCE_TYPE_OPTIONS, CATEGORY_LABEL,
} from '../services/insurancePolicies';
import { CATALOG, CATEGORY_LABEL as MARKET_CAT_LABEL, CATEGORY_COVERAGES, CATEGORY_ADDONS, verifyNote, PlanCategory } from '../services/insuranceCatalog';
import { rankPlans } from '../services/insuranceMarket';

export const insightsRouter = Router();
insightsRouter.use(requireAuth);

// GET /networth
insightsRouter.get('/networth', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const nw = computeNetWorth(p);
  const surplus = p.monthlyExpenses != null ? p.user.monthly_take_home - p.monthlyExpenses : 0;
  const monthsTo1Cr = projectMonthsToTarget(nw.netWorth, surplus, 10000000_00);
  res.json({ ...nw, monthly_surplus: surplus, months_to_1cr: monthsTo1Cr, growth: growthProjection(p, nw), allocationAnalysis: allocationAnalysis(p) });
});

// ── Context & benefits (Personalization Stage 2) ───────────────────
insightsRouter.get('/context', async (req: AuthedRequest, res) => {
  res.json(await getContext(req.userId!));
});

// Proactive "people like you usually have…" suggestions (catalog + crowd-learned).
insightsRouter.get('/context/suggestions', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.json([]);
  res.json(await suggestBenefits(p));
});

const contextFieldsSchema = z.object({
  occupation: z.string().max(120).optional(),
  employer: z.string().max(120).optional(),
  sector: z.string().max(80).optional(),
  employment_nature: z.enum(['salaried', 'self_employed', 'business', 'retired', 'student']).optional(),
});
insightsRouter.put('/context', async (req: AuthedRequest, res) => {
  const parsed = contextFieldsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', message: 'Invalid context fields.' });
  const ctx = await updateContextFields(req.userId!, parsed.data);
  await recalculateAndStoreScore(req.userId!, 'context_update').catch(() => {});
  res.json(ctx);
});

const benefitSchema = z.object({
  type: z.enum(['insurance_booster', 'group_health', 'group_term', 'epf', 'nps', 'gratuity', 'gpf', 'esops', 'pension', 'govt_scheme', 'perk', 'other']),
  label: z.string().min(1).max(140),
  source: z.enum(['employer', 'government', 'professional_body', 'bank', 'other']).optional(),
  value_base: z.number().nonnegative().optional(),
  value_boosted_to: z.number().nonnegative().optional(),
  rule: z.string().max(400).optional(),
  affects: z.array(z.string()).optional(),
  confidence: z.enum(['user_stated', 'doc_verified', 'inferred']).optional(),
});
insightsRouter.post('/context/benefits', async (req: AuthedRequest, res) => {
  const parsed = benefitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', message: 'Invalid benefit.' });
  const ctx = await addBenefit(req.userId!, parsed.data);
  await recalculateAndStoreScore(req.userId!, 'benefit_added').catch(() => {});
  res.json(ctx);
});
insightsRouter.delete('/context/benefits/:id', async (req: AuthedRequest, res) => {
  const ctx = await removeBenefit(req.userId!, req.params.id);
  await recalculateAndStoreScore(req.userId!, 'benefit_removed').catch(() => {});
  res.json(ctx);
});

// GET /tax — full tax position
insightsRouter.get('/tax', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const comparison = compareRegimes(p);
  const deductions = deductionUsage(p);
  res.json({
    fy: currentFY(),
    comparison,
    deductions,
    reductionPlan: taxReductionPlan(p),
    copilot: taxCopilot(p),
    calendar: taxCalendarEntries(),
    disclaimer: 'Tax calculations are estimates for planning purposes based on FY2025-26 slabs. Verify with your CA or the Income Tax portal before filing.',
  });
});

// GET /insurance — analyser output
insightsRouter.get('/insurance', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  res.json({
    ...analyseInsurance(p),
    disclaimer: 'Coverage guidance uses standard planning rules (25× income for term cover). We do not recommend specific insurers or policies and earn no commission unless explicitly disclosed.',
  });
});

// ── Insurance policies — upload, AI-read, manage, expiry tracking ──────
insightsRouter.get('/insurance/policies', async (req: AuthedRequest, res) => {
  res.json(await listPolicies(req.userId!));
});

// AI read of an insurance policy PDF's text (validates type + extracts fields).
insightsRouter.post('/insurance/ai-extract', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'insai' }), async (req: AuthedRequest, res) => {
  if (!aiAvailable()) return res.json({ available: false });
  const parsed = z.object({ category: z.string().max(30).optional(), text: z.string().min(1).max(60_000) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  const label = parsed.data.category && CATEGORY_LABEL[parsed.data.category]
    ? `${CATEGORY_LABEL[parsed.data.category]} policy document` : 'insurance policy document';
  // AI document reads count against the plan's monthly cap (D-80). Over the cap → the client falls back to
  // the built-in parser / manual entry, so nothing breaks.
  const quota = await useQuota(req.userId!, 'doc');
  if (!quota.ok) return res.json({ available: false, error: 'plan_limit', plan: quota.plan, used: quota.used, limit: quota.limit, message: limitMessage('doc', quota.plan, quota.limit) });
  try {
    const result = await analyzeDocumentGeneric(label, INSURANCE_FIELD_GUIDE, INSURANCE_TYPE_OPTIONS, parsed.data.text);
    res.json({ available: true, result });
  } catch (e: any) {
    await refundQuota(req.userId!, 'doc').catch(() => {});
    res.json({ available: false, error: 'ai_failed', message: String(e?.message || e).slice(0, 200) });
  }
});

const policySchema = z.object({
  category: z.enum([...INSURANCE_CATEGORIES] as [string, ...string[]]),
  insurer: z.string().max(160).nullable().optional(),
  plan_name: z.string().max(200).nullable().optional(),
  policy_number: z.string().max(80).nullable().optional(),
  holder_name: z.string().max(160).nullable().optional(),
  nominee: z.string().max(160).nullable().optional(),
  sum_assured: z.number().int().nonnegative().max(100_000_000_00).nullable().optional(),
  premium: z.number().int().nonnegative().max(100_000_000_00).nullable().optional(),
  premium_frequency: z.string().max(12).nullable().optional(),
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  maturity_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  renewal_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  extracted: z.record(z.any()).optional(),
});

insightsRouter.post('/insurance/policies', rateLimit({ windowMs: 60_000, max: 40, keyPrefix: 'inspol' }), async (req: AuthedRequest, res) => {
  const parsed = policySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  const row = await createPolicy(req.userId!, parsed.data as any);
  await recalculateAndStoreScore(req.userId!, 'insurance_upload');
  await remember(req.userId!, 'insurance_upload', `Added ${CATEGORY_LABEL[parsed.data.category] || 'insurance'}`,
    `User uploaded a ${CATEGORY_LABEL[parsed.data.category] || parsed.data.category}${parsed.data.insurer ? ' from ' + parsed.data.insurer : ''}${parsed.data.sum_assured ? ', cover ₹' + Math.round(parsed.data.sum_assured / 100).toLocaleString('en-IN') : ''}${parsed.data.expiry_date ? ', renews ' + parsed.data.expiry_date : ''}.`
  ).catch(() => {});
  res.status(201).json(row);
});

insightsRouter.post('/insurance/policies/:id/file', async (req: AuthedRequest, res) => {
  const parsed = z.object({ file_name: z.string().min(1).max(200), mime_type: z.string().max(100).optional(), data: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: 'Missing file.' });
  try {
    const r = await attachPolicyFile(req.userId!, req.params.id, { name: parsed.data.file_name, mimeType: parsed.data.mime_type, dataBase64: parsed.data.data });
    res.json(r);
  } catch (e: any) {
    res.status(e.code === 'not_configured' ? 503 : e.code === 'not_found' ? 404 : 400).json({ error: e.code || 'upload_failed', message: e.message });
  }
});

insightsRouter.get('/insurance/policies/:id/file', async (req: AuthedRequest, res) => {
  const f = await getPolicyFile(req.userId!, req.params.id);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.setHeader('Content-Type', f.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${f.fileName.replace(/"/g, '')}"`);
  res.send(f.buffer);
});

insightsRouter.delete('/insurance/policies/:id', async (req: AuthedRequest, res) => {
  await deletePolicy(req.userId!, req.params.id);
  await recalculateAndStoreScore(req.userId!, 'insurance_remove');
  res.json({ ok: true });
});

// ── Insurance marketplace (educational compare + guided buy hand-off) ──
// Per-category cover defaults from the user's profile / needs analysis.
function defaultCover(category: PlanCategory, p: any, ins: any): number {
  switch (category) {
    case 'term_life': return ins.term.recommended || 10000000_00;
    case 'health': return ins.health.recommended || 1000000_00;
    case 'personal_accident': return Math.min(Math.max((p.user.annual_gross_income || 0) * 10, 5000000_00), 20000000_00);
    case 'critical_illness': return 1500000_00;
    case 'motor': return Number(p.assets?.vehicle) || 600000_00;
    case 'home': return Number(p.assets?.property) || 4000000_00;
    case 'travel': return 5000000_00;
    default: return 1000000_00;
  }
}

// Landing: categories with the user's recommended cover, current cover & gap.
insightsRouter.get('/insurance/market/categories', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const ins = analyseInsurance(p);
  const cats = (Object.keys(MARKET_CAT_LABEL) as PlanCategory[]).map((category) => ({
    category, label: MARKET_CAT_LABEL[category],
    planCount: CATALOG.filter((c) => c.category === category).length,
    recommendedCover: defaultCover(category, p, ins),
    currentCover: category === 'term_life' ? ins.term.current : category === 'health' ? ins.health.current : null,
    gap: category === 'term_life' ? ins.term.gap : category === 'health' ? ins.health.gap : null,
  }));
  res.json({ categories: cats, verifyNote });
});

// Ranked plans for a category, with indicative premiums for this user.
insightsRouter.get('/insurance/market/plans', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const category = String(req.query.category || 'term_life') as PlanCategory;
  if (!MARKET_CAT_LABEL[category]) return res.status(400).json({ error: 'invalid_category' });
  const ins = analyseInsurance(p);
  const age = Math.min(80, Math.max(18, Number(req.query.age) || p.user.age || 32));
  const familySize = Math.min(8, Math.max(1, Number(req.query.family) || 1 + (p.user.dependents_count || 0)));
  const smoker = req.query.smoker === '1' || req.query.smoker === 'true';
  const recommendedCover = defaultCover(category, p, ins);
  const cover = Math.max(0, Number(req.query.cover) || recommendedCover);
  const ctx = { age, cover, familySize, smoker };
  res.json({
    category, label: MARKET_CAT_LABEL[category], cover, recommendedCover, ctx,
    plans: rankPlans(category, ctx),
    coverages: CATEGORY_COVERAGES[category] || [],
    addOns: CATEGORY_ADDONS[category] || [],
    verifyNote,
  });
});

// ── In-app insurance applications (corporate-agent journey — intent capture) ──
// IMPORTANT: until the IRDAI corporate-agent licence + insurer APIs are live this
// only records intent. No premium is collected and no policy is issued here.
insightsRouter.get('/insurance/applications', async (req: AuthedRequest, res) => {
  res.json(await listApplications(req.userId!));
});
insightsRouter.post('/insurance/applications', rateLimit({ windowMs: 60_000, max: 30, keyPrefix: 'insapp' }), async (req: AuthedRequest, res) => {
  const parsed = z.object({
    plan_id: z.string().max(40).optional(),
    category: z.enum([...INSURANCE_CATEGORIES] as [string, ...string[]]),
    insurer: z.string().max(160).optional(),
    plan_name: z.string().max(200).optional(),
    cover: z.number().int().nonnegative().max(100_000_000_00).optional(),
    premium_indicative: z.number().int().nonnegative().max(100_000_000_00).optional(),
    applicant: z.object({
      name: z.string().max(120).optional(), dob: z.string().max(20).optional(),
      mobile: z.string().max(20).optional(), email: z.string().max(160).optional(),
      notes: z.string().max(400).optional(),
    }).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  const row = await createApplication(req.userId!, parsed.data as any);
  await remember(req.userId!, 'insurance_application', `Applied for ${parsed.data.plan_name || CATEGORY_LABEL[parsed.data.category] || 'insurance'}`,
    `User started an in-app application for ${parsed.data.plan_name || parsed.data.category}${parsed.data.insurer ? ' (' + parsed.data.insurer + ')' : ''}${parsed.data.cover ? ', cover ₹' + Math.round(parsed.data.cover / 100).toLocaleString('en-IN') : ''}. Pending issuance via partner insurer.`
  ).catch(() => {});
  res.status(201).json(row);
});
insightsRouter.delete('/insurance/applications/:id', async (req: AuthedRequest, res) => {
  await withdrawApplication(req.userId!, req.params.id);
  res.json({ ok: true });
});

// GET /market — educational themes + third-party financial news (no advice)
insightsRouter.get('/market', async (req: AuthedRequest, res) => {
  const lang = req.query.lang === 'hi' ? 'hi' : 'en';
  res.json(await getMarketPage(req.userId!, lang));
});

// GET /tax/filing/prefill — ITR inputs assembled from the user's full data
// (profile + everything uploads have folded into tax_data).
insightsRouter.get('/tax/filing/prefill', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  res.json({ fy: currentFY(), inputs: assembleFilingInputs(p) });
});

// GET /tax/story — the tax page explained in plain words (D-70): headline, saving, waterfall, slabs,
// regime break-even, next moves, data confidence, and the full computation for the CA.
insightsRouter.get('/tax/story', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const docs = await query<{ doc_type: string }>(`SELECT DISTINCT doc_type FROM monthly_records WHERE user_id = $1`, [req.userId]);
  const vault = await query<{ slot: string }>(`SELECT DISTINCT slot FROM documents WHERE user_id = $1 AND storage_path IS NOT NULL`, [req.userId]);
  const types = [...docs.map((d) => d.doc_type), ...vault.map((v) => (v.slot === 'salary_slips' ? 'payslip' : v.slot))];
  const links = await query<{ link_id: string }>(`SELECT link_id FROM ca_client_links WHERE user_id = $1 AND status = 'active' ORDER BY created_at LIMIT 1`, [req.userId]);
  res.json({ ...taxStory(p, types), caLinkId: links[0]?.link_id || null });
});

// GET /tax/full — the complete computed return from the user's whole picture:
// every income head, both regimes, ITR form, TDS reconciliation, refund/payable.
// CA-usable. This powers the comprehensive breakdown on the tax page.
insightsRouter.get('/tax/full', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  res.json(fullFiling(p));
});

// POST /tax/filing/compute — full ITR computation from (edited) inputs
insightsRouter.post('/tax/filing/compute', rateLimit({ windowMs: 60_000, max: 60, keyPrefix: 'filing' }), async (req: AuthedRequest, res) => {
  const num = z.number().int().min(0).max(1_000_000_000_00);
  const opt = num.optional();
  const schema = z.object({
    grossSalary: num, interestIncome: num, housePropertyIncome: z.number().int(), otherIncome: num, businessIncome: num,
    depreciation: opt,
    stcgEquity: num, ltcgEquity: num, otherCapitalGains: num, stcgOther: opt, ltcgOther: opt,
    stcl: opt, ltcl: opt, broughtFwdSTCL: opt, broughtFwdLTCL: opt, broughtFwdHPLoss: opt, broughtFwdBusinessLoss: opt,
    ded80C: num, ded80CCD1B: num, ded80D: num, ded24b: num, ded80G: num, ded80TTA: num, ded80E: num, hraExempt: num,
    employerNps: num, tdsSalary: num, tdsOther: num, advanceTax: num,
    presumptiveBusiness: z.boolean().optional(), residentOrdinary: z.boolean().optional(),
    foreignAssets: z.boolean().optional(), isDirector: z.boolean().optional(), multipleHouseProperties: z.boolean().optional(),
    totalIncomeOver50L: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  res.json(prepareFiling(parsed.data as FilingInputs, currentFY()));
});

// GET /invest — personalised, SEBI-compliant investment guidance
insightsRouter.get('/invest', async (req: AuthedRequest, res) => {
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const u = await one<{ mobile: string | null }>(`SELECT mobile FROM users WHERE user_id = $1`, [req.userId]);
  res.json({ ...buildInvestmentGuidance(p), advisorDemo: advisorEnabled(u?.mobile) });
});

// ── Personal advisor PREVIEW (D-92): demo accounts / INVEST_ADVISOR_DEMO=on only. Broker connect + orders are simulated.
async function advisorAllowed(userId: string) {
  const u = await one<{ mobile: string | null }>(`SELECT mobile FROM users WHERE user_id = $1`, [userId]);
  return advisorEnabled(u?.mobile);
}
insightsRouter.get('/invest/advisor', async (req: AuthedRequest, res) => {
  if (!(await advisorAllowed(req.userId!))) return res.status(403).json({ error: 'advisor_preview_only', message: 'The personal investment plan is a preview for demo accounts until NeoDreams is SEBI-registered.' });
  const p = await loadProfileData(req.userId!);
  if (!p) return res.status(404).json({ error: 'not_found' });
  const goals = await query<any>(`SELECT goal_id, name, target_amount, current_amount, target_date FROM goals WHERE user_id = $1 AND COALESCE(meta->>'status','') NOT IN ('achieved','archived') ORDER BY target_date NULLS LAST LIMIT 12`, [req.userId]);
  res.json(buildAdvisorPlan(p, goals.map((g) => ({ id: g.goal_id, name: g.name, target: Number(g.target_amount), saved: Number(g.current_amount), targetDate: g.target_date ? new Date(g.target_date).toISOString().slice(0, 10) : null }))));
});
insightsRouter.post('/invest/advisor/connect', async (req: AuthedRequest, res) => {
  if (!(await advisorAllowed(req.userId!))) return res.status(403).json({ error: 'advisor_preview_only' });
  const b = DEMO_BROKERS.find((x) => x.id === String(req.body?.brokerId || ''));
  if (!b) return res.status(400).json({ error: 'unknown_broker' });
  const tail = String(1000 + (parseInt(String(req.userId).replace(/\D/g, '').slice(-4) || '0', 10) % 9000)).padStart(4, '0');
  res.json({ connected: true, simulated: true, broker: b, account: `${b.initials}••••${tail}`, connectedAt: new Date().toISOString(),
    permissions: ['See your holdings and orders', 'Place orders you approve, one basket at a time', 'Set up SIP mandates you approve'],
    never: ['Move money out of your account', 'Place an order without your tap', 'Share your data with anyone else'] });
});
insightsRouter.post('/invest/advisor/orders', async (req: AuthedRequest, res) => {
  if (!(await advisorAllowed(req.userId!))) return res.status(403).json({ error: 'advisor_preview_only' });
  const schema = z.object({ brokerId: z.string().max(40), basket: z.array(z.object({ fundId: z.string().max(60), amount: z.number().int().positive().max(1000000000), type: z.enum(['sip', 'lumpsum']), sipDate: z.number().int().min(1).max(28).optional() })).min(1).max(20) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  const r = simulateOrders(parsed.data.brokerId, parsed.data.basket);
  if (!r.ok) return res.status(400).json(r);
  res.json(r);
});

// POST /invest/started — user records they've acted on a recommendation:
// hide it from the plan and add the monthly amount into their SIP data.
insightsRouter.post('/invest/started', async (req: AuthedRequest, res) => {
  const schema = z.object({ category: z.string().min(1).max(160), monthlyAmount: z.number().int().nonnegative().max(100000000_00).optional(), undo: z.boolean().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  const prof = await one(`SELECT assets FROM profiles WHERE user_id = $1`, [req.userId]);
  const assets: any = prof?.assets || {};
  const started: string[] = Array.isArray(assets.invest_started) ? assets.invest_started : [];
  const mf = assets.mutual_funds || {};
  if (parsed.data.undo) {
    assets.invest_started = started.filter((c) => c !== parsed.data.category);
    if (parsed.data.monthlyAmount) mf.monthly_sip = Math.max(0, (Number(mf.monthly_sip) || 0) - parsed.data.monthlyAmount);
  } else {
    if (!started.includes(parsed.data.category)) started.push(parsed.data.category);
    assets.invest_started = started;
    if (parsed.data.monthlyAmount) mf.monthly_sip = (Number(mf.monthly_sip) || 0) + parsed.data.monthlyAmount;
  }
  assets.mutual_funds = mf;
  await query(`UPDATE profiles SET assets = $2::jsonb, version = version + 1, updated_at = now() WHERE user_id = $1`, [req.userId, JSON.stringify(assets)]);
  await recalculateAndStoreScore(req.userId!, 'invest_started');
  res.json({ ok: true });
});

// POST /statements/analyze — analyse client-parsed statement transactions.
// Optionally persist them so the Money Score (which derives expenses from
// transactions) updates too.
insightsRouter.post('/statements/analyze', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'stmt' }), async (req: AuthedRequest, res) => {
  const txnSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    description: z.string().min(1).max(300),
    amount: z.number().int().positive(),
    direction: z.enum(['debit', 'credit']),
  });
  const schema = z.object({
    transactions: z.array(txnSchema).min(1).max(5000),
    persist: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });

  const p = await loadProfileData(req.userId!);
  const report = analyzeStatement(parsed.data.transactions, p);

  let imported = 0;
  let duplicates = 0;
  let fingerprints: string[] = [];
  if (parsed.data.persist) {
    // Atomic import: either every (non-duplicate) row lands, or none do.
    const counts = await withTransaction(async (q) => {
      let ins = 0, dup = 0; const fps: string[] = [];
      for (const t of parsed.data.transactions) {
        const fp = txnFingerprint(req.userId!, t);
        // ON CONFLICT DO NOTHING against the partial unique index → re-uploading
        // the same statement silently skips rows already stored.
        const inserted = await q(
          `INSERT INTO transactions (user_id, txn_date, description, amount, direction, category, source, fingerprint)
           VALUES ($1,$2,$3,$4,$5,$6,'statement',$7)
           ON CONFLICT (user_id, fingerprint) WHERE fingerprint IS NOT NULL DO NOTHING
           RETURNING txn_id`,
          [req.userId, t.date, t.description, t.amount, t.direction, categorise(t.description), fp]
        );
        if (inserted.length > 0) { ins++; fps.push(fp); } else dup++;
      }
      return { ins, dup, fps };
    });
    imported = counts.ins; duplicates = counts.dup; fingerprints = counts.fps;
    if (imported > 0) {
      await recalculateAndStoreScore(req.userId!, 'statement_import');
      await remember(req.userId!, 'statement_upload', 'Uploaded a bank statement', `User imported ${imported} new transactions from a bank statement on ${new Date().toISOString().slice(0, 10)}.`);
    }
  }

  // fingerprints let a Monthly-Records bank-statement deletion remove exactly the
  // rows it imported (reverse-tracking).
  res.json({ report, imported, duplicates, fingerprints });
});

// POST /holdings/analyze — portfolio look-through from an uploaded holdings file.
insightsRouter.post('/holdings/analyze', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'hold' }), async (req: AuthedRequest, res) => {
  const schema = z.object({
    holdings: z.array(z.object({
      name: z.string().min(1).max(200),
      value: z.number().int().nonnegative(),
      units: z.number().optional(),
      type: z.string().max(60).optional(),
    })).min(1).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  res.json(analyzeHoldings(parsed.data.holdings));
});

// GET /transactions
insightsRouter.get('/transactions', async (req: AuthedRequest, res) => {
  const rows = await query(
    `SELECT txn_id, txn_date, description, amount, direction, category, source
       FROM transactions WHERE user_id = $1 ORDER BY txn_date DESC LIMIT 500`,
    [req.userId]
  );
  res.json(rows);
});

// POST /transactions — manual entry or CSV-imported rows
insightsRouter.post('/transactions', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'txn' }), async (req: AuthedRequest, res) => {
  const rowSchema = z.object({
    txn_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    description: z.string().min(1).max(300),
    amount: z.number().int().positive(),
    direction: z.enum(['debit', 'credit']),
    category: z.string().max(30).optional(),
  });
  const schema = z.object({ transactions: z.array(rowSchema).min(1).max(1000) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });

  for (const t of parsed.data.transactions) {
    await query(
      `INSERT INTO transactions (user_id, txn_date, description, amount, direction, category, source)
       VALUES ($1,$2,$3,$4,$5,$6,'manual')`,
      [req.userId, t.txn_date, t.description, t.amount, t.direction, t.category || categorise(t.description)]
    );
  }
  await recalculateAndStoreScore(req.userId!, 'manual_update');
  res.json({ imported: parsed.data.transactions.length });
});

// PATCH /transactions/:id — category correction (feeds personal model)
insightsRouter.patch('/transactions/:id', async (req: AuthedRequest, res) => {
  const schema = z.object({ category: z.string().min(1).max(30) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input' });
  const rows = await query(
    `UPDATE transactions SET category = $3 WHERE txn_id = $1 AND user_id = $2 RETURNING description, category`,
    [req.params.id, req.userId, parsed.data.category]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'not_found' });
  await remember(req.userId!, 'category_correction', `Categorisation: ${rows[0].description}`, `Transactions like "${rows[0].description}" should be categorised as ${parsed.data.category}.`);
  res.json(rows[0]);
});

// GET /spend/summary — monthly category totals, 3 months
insightsRouter.get('/spend/summary', async (req: AuthedRequest, res) => {
  const rows = await query(
    `SELECT to_char(date_trunc('month', txn_date), 'YYYY-MM') AS month, category, SUM(amount)::bigint AS total
       FROM transactions
      WHERE user_id = $1 AND direction = 'debit' AND txn_date >= CURRENT_DATE - INTERVAL '3 months'
      GROUP BY 1, 2 ORDER BY 1 DESC, total DESC`,
    [req.userId]
  );
  const subs = await query(
    `SELECT description, COUNT(DISTINCT date_trunc('month', txn_date))::int AS months, AVG(amount)::bigint AS avg_amount
       FROM transactions
      WHERE user_id = $1 AND direction = 'debit' AND category IN ('entertainment','utilities')
      GROUP BY description HAVING COUNT(DISTINCT date_trunc('month', txn_date)) >= 2`,
    [req.userId]
  );
  res.json({ by_category: rows, recurring: subs });
});
