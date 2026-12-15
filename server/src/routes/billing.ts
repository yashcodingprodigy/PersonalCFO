import { Router } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query, one } from '../db';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { createSubscription, planAmount, gstBreakup } from '../adapters/billing';
import { sendEmail } from '../adapters/email';
import { PLANS, PlanKey, config } from '../config';
import { accessFor, bustAccess, workDomain, collegeDomain, studentVerified } from '../services/access';
import { usageSummary, planFor } from '../services/entitlements';
import { segmentPush } from '../services/segment';
import { track } from '../services/analytics';

// Paid from day 1 (D-73): no free tier, no trial. Recognised employers either sponsor seats (company pays →
// full access) or give their employees a discount after a work-email check.
export const billingRouter = Router();
billingRouter.use(requireAuth);

// GET /billing/plans — prices after any employer discount, what each plan includes, the plan we steer to
// (Plan yearly; Pro is the anchor — D-80) and whether the user can buy Student.
billingRouter.get('/plans', async (req: AuthedRequest, res) => {
  const access = await accessFor(req.userId!);
  const u = await one<{ age: number | null; employment_type: string | null; student_verified_until: string | null; student_email: string | null }>(
    `SELECT age, employment_type, student_verified_until, student_email FROM users WHERE user_id = $1`, [req.userId]);
  const push = segmentPush(u || {});
  const d = access.employer && !access.employer.sponsored ? access.employer.discount_pct : 0;
  const cap = (v: number) => (v === Infinity ? null : v);
  res.json({
    plans: (Object.keys(PLANS) as PlanKey[]).map((key) => ({
      key,
      name: PLANS[key].name,
      monthly_price: planAmount(key, 'monthly', d),
      annual_price: planAmount(key, 'annual', d),
      list_monthly: PLANS[key].monthly,
      list_annual: PLANS[key].annual,
      annual_saving: PLANS[key].monthly * 12 - PLANS[key].annual,
      launch_regular_monthly: PLANS[key].launchRegularMonthly,
      voice: PLANS[key].voice,
      limits: { chat: cap(PLANS[key].qaLimit), doc: cap(PLANS[key].docLimit), voice: cap(PLANS[key].voiceLimit), dreams: cap(PLANS[key].goalLimit) },
      student_only: PLANS[key].studentOnly,
      recommended: key === push.plan,
    })),
    discount: d ? { pct: d, employer: access.employer!.name } : null,
    recommended: { plan: push.plan, cycle: push.cycle, segment: push.segment },
    student: { verified: studentVerified(u?.student_verified_until), email: u?.student_email || null, until: u?.student_verified_until || null },
    current: await planFor(req.userId!),
    usage: await usageSummary(req.userId!),
    access,
    guarantee_days: 30,
    gst_note: 'Prices include 18% GST. A GST invoice is issued for every charge.',
  });
});

// GET /billing/usage — this month's AI chats, document reads and voice replies against the plan's caps.
billingRouter.get('/usage', async (req: AuthedRequest, res) => {
  res.json(await usageSummary(req.userId!));
});

// GET /billing/subscription
billingRouter.get('/subscription', async (req: AuthedRequest, res) => {
  const sub = await one(`SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [req.userId]);
  const invoices = await query(
    `SELECT invoice_number, description, base_amount, gst_amount, total_amount, created_at
       FROM invoices WHERE user_id = $1 ORDER BY created_at DESC LIMIT 24`, [req.userId]);
  res.json({ subscription: sub, invoices, access: await accessFor(req.userId!) });
});

// POST /billing/subscribe
billingRouter.post('/subscribe', async (req: AuthedRequest, res) => {
  const schema = z.object({ plan: z.enum(['plan', 'pro', 'student']), cycle: z.enum(['monthly', 'annual']).default('annual') });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  const { plan, cycle } = parsed.data;
  if (PLANS[plan].studentOnly) {
    const st = await one<{ student_verified_until: string | null }>(`SELECT student_verified_until FROM users WHERE user_id = $1`, [req.userId]);
    if (!studentVerified(st?.student_verified_until)) {
      return res.status(403).json({ error: 'student_verification_required', message: 'Verify your college email to get the Student price.' });
    }
  }

  const access = await accessFor(req.userId!);
  const emp = access.employer && !access.employer.sponsored ? access.employer : null;
  const offer = emp ? (await one<{ razorpay_offer_id: string | null }>(`SELECT razorpay_offer_id FROM employers WHERE employer_id = $1`, [emp.employer_id]))?.razorpay_offer_id || undefined : undefined;
  const created = await createSubscription(plan, cycle, offer);
  const amount = planAmount(plan, cycle, emp?.discount_pct || 0);
  const { base, gst, total } = gstBreakup(amount);

  const periodEnd = new Date();
  if (cycle === 'annual') periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  else periodEnd.setMonth(periodEnd.getMonth() + 1);
  const live = created.status === 'active';

  if (live) await query(`UPDATE subscriptions SET status = 'replaced' WHERE user_id = $1 AND status = 'active'`, [req.userId]);
  const sub = await one(
    `INSERT INTO subscriptions (user_id, plan, billing_cycle, status, provider, provider_sub_id, amount, current_period_end)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.userId, plan, cycle, live ? 'active' : 'pending', config.billingProvider || 'sandbox', created.providerSubId, amount, live ? periodEnd : null]);

  let invoiceNumber: string | null = null;
  if (live) {
    // Sandbox charges immediately; live mode invoices when Razorpay confirms the charge (webhook).
    invoiceNumber = await issueInvoice(req.userId!, plan, cycle, base, gst, total, emp?.name);
    await query(`UPDATE users SET plan = $2, plan_status = 'active', subscription_id = $3 WHERE user_id = $1`, [req.userId, plan, created.providerSubId]);
    track(req.userId, 'subscribed', { plan, cycle, amount });
  }
  await query(`INSERT INTO audit_log (user_id, event, meta) VALUES ($1, 'subscription_created', $2)`, [req.userId, JSON.stringify({ plan, cycle, amount, employer: emp?.name || null })]);
  bustAccess(req.userId!);
  res.json({ subscription: sub, checkout_url: created.shortUrl || null, invoice_number: invoiceNumber, access: await accessFor(req.userId!) });
});

async function issueInvoice(userId: string, plan: PlanKey, cycle: string, base: number, gst: number, total: number, employer?: string) {
  const seq = await one(`SELECT COUNT(*)::int AS c FROM invoices`);
  const fy = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  const invoiceNumber = `NEOD/${fy}-${String(fy + 1).slice(2)}/${String(seq!.c + 1).padStart(5, '0')}`;
  await query(
    `INSERT INTO invoices (user_id, invoice_number, description, base_amount, gst_amount, total_amount) VALUES ($1,$2,$3,$4,$5,$6)`,
    [userId, invoiceNumber, `NeoDreams ${PLANS[plan].name} plan — ${cycle}${employer ? ` (${employer} employee price)` : ''}`, base, gst, total]);
  return invoiceNumber;
}

// POST /billing/cancel — access continues till period end
billingRouter.post('/cancel', async (req: AuthedRequest, res) => {
  await query(`UPDATE subscriptions SET status = 'cancelled' WHERE user_id = $1 AND status = 'active'`, [req.userId]);
  await query(`UPDATE users SET plan_status = 'cancelled' WHERE user_id = $1`, [req.userId]);
  await query(`INSERT INTO audit_log (user_id, event) VALUES ($1, 'subscription_cancelled')`, [req.userId]);
  bustAccess(req.userId!);
  res.json({ ok: true, message: 'Subscription cancelled. Your access continues until the end of the paid period, and your data is kept for 90 days in case you return.' });
});

// ── Employer package: verify a work email at a recognised company ─────────────
billingRouter.get('/employer', async (req: AuthedRequest, res) => {
  const u = await one<{ work_email: string | null; work_email_verified: boolean }>(`SELECT work_email, work_email_verified FROM users WHERE user_id = $1`, [req.userId]);
  res.json({ work_email: u?.work_email || null, verified: !!u?.work_email_verified, access: await accessFor(req.userId!) });
});

billingRouter.post('/work-email/send', rateLimit({ windowMs: 60_000, max: 5, keyPrefix: 'wemail' }), async (req: AuthedRequest, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const domain = workDomain(email);
  if (!domain) return res.status(400).json({ error: 'not_work_email', message: 'Use your company email (not Gmail, Yahoo, Outlook etc.).' });
  const emp = await one<{ name: string }>(`SELECT name FROM employers WHERE active AND $1 = ANY(domains)`, [domain]);
  if (!emp) return res.status(404).json({ error: 'not_recognised', message: 'Your company isn’t a NeoDreams partner yet. Ask your HR team to write to us — we’ll set up the employee benefit for your company.' });
  const sent = await one<{ c: number }>(`SELECT COUNT(*)::int AS c FROM otp_codes WHERE email = $1 AND purpose = 'work' AND created_at > now() - INTERVAL '1 hour'`, [email]);
  if ((sent?.c ?? 0) >= 5) return res.status(429).json({ error: 'too_many', message: 'Too many codes requested. Try again in an hour.' });
  const otp = config.isDev ? '424242' : crypto.randomInt(100000, 999999).toString();
  await query(`INSERT INTO otp_codes (email, code_hash, expires_at, purpose) VALUES ($1, $2, now() + INTERVAL '10 minutes', 'work')`, [email, await bcrypt.hash(otp, 8)]);
  const ok = await sendEmail(email, `${otp} is your NeoDreams work-email code`,
    `<p>Your code to confirm your ${emp.name} email on NeoDreams is:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${otp}</p><p>It expires in 10 minutes. If you didn’t ask for this, ignore this email.</p>`);
  if (config.emailProvider !== 'resend') console.log(`[email:dev] work-email OTP for ${email}: ${otp}`);
  if (!ok) return res.status(502).json({ error: 'email_failed', message: 'We couldn’t send the email. Try again in a minute.' });
  res.json({ sent: true, employer: emp.name });
});

billingRouter.post('/work-email/verify', rateLimit({ windowMs: 60_000, max: 10, keyPrefix: 'wemailv' }), async (req: AuthedRequest, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const otp = String(req.body?.otp || '');
  const domain = workDomain(email);
  if (!domain || !/^\d{6}$/.test(otp)) return res.status(400).json({ error: 'invalid_input', message: 'Enter the 6-digit code.' });
  const row = await one<any>(`SELECT * FROM otp_codes WHERE email = $1 AND purpose = 'work' AND consumed = false AND expires_at > now() ORDER BY created_at DESC LIMIT 1`, [email]);
  if (!row) return res.status(400).json({ error: 'otp_expired', message: 'Code expired. Request a new one.' });
  if (row.attempts >= 3) return res.status(429).json({ error: 'locked', message: 'Too many attempts. Request a new code.' });
  if (!(await bcrypt.compare(otp, row.code_hash))) {
    await query(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1`, [row.id]);
    return res.status(400).json({ error: 'wrong_otp', message: 'Incorrect code.' });
  }
  await query(`UPDATE otp_codes SET consumed = true WHERE id = $1`, [row.id]);
  const emp = await one<any>(`SELECT * FROM employers WHERE active AND $1 = ANY(domains)`, [domain]);
  if (!emp) return res.status(404).json({ error: 'not_recognised' });
  const already = await one<{ employer_id: string | null; access_until: string | null }>(`SELECT employer_id, access_until FROM users WHERE user_id = $1`, [req.userId]);
  await query(`UPDATE users SET work_email = $2, work_email_verified = true, employer_id = $3 WHERE user_id = $1`, [req.userId, email, emp.employer_id]);
  let seat = false;
  if (emp.sponsored && already?.employer_id !== emp.employer_id) {
    // Company-paid seat: claim one atomically (respects the seat cap).
    const claimed = await one(`UPDATE employers SET seats_used = seats_used + 1 WHERE employer_id = $1 AND (seats IS NULL OR seats_used < seats) RETURNING employer_id`, [emp.employer_id]);
    if (claimed) { await query(`UPDATE users SET access_until = now() + INTERVAL '365 days' WHERE user_id = $1`, [req.userId]); seat = true; }
  } else if (emp.sponsored) seat = true;
  await query(`INSERT INTO audit_log (user_id, event, meta) VALUES ($1, 'work_email_verified', $2)`, [req.userId, JSON.stringify({ employer: emp.name, sponsored: emp.sponsored, seat })]);
  bustAccess(req.userId!);
  res.json({
    ok: true, employer: emp.name, sponsored: !!emp.sponsored, seat, discount_pct: emp.discount_pct,
    message: emp.sponsored
      ? (seat ? `${emp.name} covers your NeoDreams plan — you’re all set.` : `${emp.name}’s sponsored seats are all taken. Ask HR to add more — or subscribe with your employee price.`)
      : `${emp.name} employee price unlocked: ${emp.discount_pct}% off.`,
    access: await accessFor(req.userId!),
  });
});

// ── Student plan: verify a college email (D-80) ──────────────────────────────
billingRouter.post('/student-email/send', rateLimit({ windowMs: 60_000, max: 5, keyPrefix: 'semail' }), async (req: AuthedRequest, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!collegeDomain(email)) return res.status(400).json({ error: 'not_college_email', message: 'Use your college email (for example name@college.ac.in or name@learner.manipal.edu). Personal emails like Gmail can’t be verified.' });
  const sent = await one<{ c: number }>(`SELECT COUNT(*)::int AS c FROM otp_codes WHERE email = $1 AND purpose = 'student' AND created_at > now() - INTERVAL '1 hour'`, [email]);
  if ((sent?.c ?? 0) >= 5) return res.status(429).json({ error: 'too_many', message: 'Too many codes requested. Try again in an hour.' });
  const taken = await one(`SELECT user_id FROM users WHERE student_email = $1 AND user_id <> $2 AND student_verified_until > now()`, [email, req.userId]);
  if (taken) return res.status(409).json({ error: 'in_use', message: 'This college email is already linked to another NeoDreams account.' });
  const otp = config.isDev ? '424242' : crypto.randomInt(100000, 999999).toString();
  await query(`INSERT INTO otp_codes (email, code_hash, expires_at, purpose) VALUES ($1, $2, now() + INTERVAL '10 minutes', 'student')`, [email, await bcrypt.hash(otp, 8)]);
  const ok = await sendEmail(email, `${otp} is your NeoDreams student code`,
    `<p>Your code to confirm your college email on NeoDreams is:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${otp}</p><p>It expires in 10 minutes. If you didn’t ask for this, ignore this email.</p>`);
  if (config.emailProvider !== 'resend') console.log(`[email:dev] student-email OTP for ${email}: ${otp}`);
  if (!ok) return res.status(502).json({ error: 'email_failed', message: 'We couldn’t send the email. Try again in a minute.' });
  res.json({ sent: true });
});

billingRouter.post('/student-email/verify', rateLimit({ windowMs: 60_000, max: 10, keyPrefix: 'semailv' }), async (req: AuthedRequest, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const otp = String(req.body?.otp || '');
  if (!collegeDomain(email) || !/^\d{6}$/.test(otp)) return res.status(400).json({ error: 'invalid_input', message: 'Enter the 6-digit code.' });
  const row = await one<any>(`SELECT * FROM otp_codes WHERE email = $1 AND purpose = 'student' AND consumed = false AND expires_at > now() ORDER BY created_at DESC LIMIT 1`, [email]);
  if (!row) return res.status(400).json({ error: 'otp_expired', message: 'Code expired. Request a new one.' });
  if (row.attempts >= 3) return res.status(429).json({ error: 'locked', message: 'Too many attempts. Request a new code.' });
  if (!(await bcrypt.compare(otp, row.code_hash))) {
    await query(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1`, [row.id]);
    return res.status(400).json({ error: 'wrong_otp', message: 'Incorrect code.' });
  }
  await query(`UPDATE otp_codes SET consumed = true WHERE id = $1`, [row.id]);
  const r = await one<{ student_verified_until: string }>(
    `UPDATE users SET student_email = $2, student_verified_until = now() + INTERVAL '365 days' WHERE user_id = $1 RETURNING student_verified_until`, [req.userId, email]);
  await query(`INSERT INTO audit_log (user_id, event, meta) VALUES ($1, 'student_email_verified', $2)`, [req.userId, JSON.stringify({ domain: collegeDomain(email) })]);
  res.json({ ok: true, until: r?.student_verified_until, message: 'Student price unlocked for a year. Re-verify next year to keep it.' });
});

// ── Razorpay webhook (live mode): activates/extends/stops subscriptions ───────
// Mounted at /v1/billing/webhook BEFORE billingRouter (no user auth; HMAC-verified).
export const billingWebhookRouter = Router();
billingWebhookRouter.post('/', async (req: any, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  if (!secret) return res.status(503).json({ error: 'not_configured' });
  const sig = String(req.get('x-razorpay-signature') || '');
  const raw: Buffer | undefined = req.rawBody;
  if (!raw || !sig) return res.status(400).json({ error: 'bad_request' });
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return res.status(401).json({ error: 'bad_signature' });
  const event = String(req.body?.event || '');
  const ent = req.body?.payload?.subscription?.entity;
  if (!ent?.id) return res.json({ ok: true, ignored: true });
  const sub = await one<any>(`SELECT * FROM subscriptions WHERE provider_sub_id = $1 ORDER BY created_at DESC LIMIT 1`, [ent.id]);
  if (!sub) return res.json({ ok: true, ignored: true });
  const end = ent.current_end ? new Date(Number(ent.current_end) * 1000) : null;
  if (event === 'subscription.activated' || event === 'subscription.charged') {
    await query(`UPDATE subscriptions SET status = 'replaced' WHERE user_id = $1 AND status = 'active' AND subscription_id <> $2`, [sub.user_id, sub.subscription_id]);
    await query(`UPDATE subscriptions SET status = 'active', current_period_end = COALESCE($2, current_period_end) WHERE subscription_id = $1`, [sub.subscription_id, end]);
    await query(`UPDATE users SET plan = $2, plan_status = 'active', subscription_id = $3 WHERE user_id = $1`, [sub.user_id, sub.plan, ent.id]);
    if (event === 'subscription.charged') {
      const { base, gst, total } = gstBreakup(Number(sub.amount));
      await issueInvoice(sub.user_id, sub.plan, sub.billing_cycle, base, gst, total);
      track(sub.user_id, 'subscribed', { plan: sub.plan, cycle: sub.billing_cycle, renewal: true });
    }
  } else if (event === 'subscription.halted' || event === 'subscription.paused') {
    await query(`UPDATE subscriptions SET status = 'paused' WHERE subscription_id = $1`, [sub.subscription_id]);
    await query(`UPDATE users SET plan_status = 'paused' WHERE user_id = $1`, [sub.user_id]);
  } else if (event === 'subscription.cancelled' || event === 'subscription.completed') {
    await query(`UPDATE subscriptions SET status = 'cancelled' WHERE subscription_id = $1`, [sub.subscription_id]);
    await query(`UPDATE users SET plan_status = 'cancelled' WHERE user_id = $1`, [sub.user_id]);
  }
  bustAccess(sub.user_id);
  res.json({ ok: true });
});
