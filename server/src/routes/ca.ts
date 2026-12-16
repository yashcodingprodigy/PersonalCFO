// CA (Chartered Accountant) portal — Phase 1: authentication.
// CAs sign up with self-declared details and log in via mobile OTP (same OTP
// pipeline as users). Tokens are tagged role:'ca' so they can't touch user
// routes (and vice-versa). The connection handshake, client dashboard,
// messaging and document sharing build on top of this in later phases.

import { Router } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { z } from 'zod';
import { query, one } from '../db';
import { config } from '../config';
import { verifyOtp } from './auth';
import { requireCa, AuthedRequest } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';

// Brute-force protection for OTP-backed auth and code-based connection.
const caAuthLimit = rateLimit({ windowMs: 60_000, max: 6, keyPrefix: 'caauth' });
const caConnectLimit = rateLimit({ windowMs: 60_000, max: 12, keyPrefix: 'caconnect' });
import { requestLink, maskMobile } from '../services/caLink';
import { loadProfileData } from '../services/profile';
import { computeScore, deductionUsage } from '../services/score';
import { computeNetWorth } from '../services/networth';
import { taxCopilot, compareRegimes, computeHraExemption } from '../services/tax';
import { analyseInsurance } from '../services/insurance';
import { getActiveLink, listMessages, sendMessage, markRead, listDocs, addDoc, getDocFile, deleteDoc, getChecklist, setChecklistField } from '../services/caShare';
import { publish } from '../services/realtime';
import { ITR_DOCUMENTS, CA_FILING_STEPS } from '../services/itr';
import { listRecords, getRecordFile } from '../services/monthlyRecords';
import { fullFiling } from '../services/taxFiling';
import { createRequest, listRequests, notifyUserOfCa } from '../services/caRequests';
import { DOC_SOURCES } from '../services/caDocs';
import bcrypt from 'bcryptjs';
import { sendEmail } from '../adapters/email';
import { seedDemoCa, DEMO_CAS } from '../db/caDemo';
import { caDashboard, setStage, isStage, getNotes, saveNotes, nudgeClient, NUDGE_TOPICS, NudgeTopic, WHATIF_FIELDS, whatIfReturn, whatIfSummary, CA_STAGES, upcomingDeadlines } from '../services/caWorkspace';
import { assembleFilingInputs } from '../services/taxFiling';
import { taxStory } from '../services/taxStory';
import { computationHtml, buildItrPack } from '../services/caDocs';
import { inrIN } from '../lib/money';

export const caRouter = Router();

const mobileSchema = z.object({ mobile: z.string().regex(/^\+91[6-9]\d{9}$/, 'Use +91 followed by a 10-digit Indian mobile number') });

// Short, human-shareable connect code (e.g. "CA-7F3A9K").
function makeConnectCode(prefix: string): string {
  const raw = crypto.randomBytes(6).toString('base64').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6);
  return `${prefix}-${raw.padEnd(6, 'X')}`;
}
async function uniqueCaCode(): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const code = makeConnectCode('CA');
    const exists = await one(`SELECT 1 FROM cas WHERE connect_code = $1`, [code]);
    if (!exists) return code;
  }
  return makeConnectCode('CA') + crypto.randomBytes(1).toString('hex').toUpperCase();
}

function caTokens(caId: string) {
  const accessToken = jwt.sign({ sub: caId, role: 'ca' }, config.jwtSecret, { expiresIn: config.accessTokenTtl } as jwt.SignOptions);
  const refreshToken = jwt.sign({ sub: caId, role: 'ca-refresh' }, config.jwtSecret, { expiresIn: `${config.refreshTokenTtlDays}d` } as jwt.SignOptions);
  return { accessToken, refreshToken };
}

// POST /ca/auth/register — first-time CA signup (after OTP). Self-declared.
caRouter.post('/auth/register', caAuthLimit, async (req, res) => {
  const schema = mobileSchema.extend({
    otp: z.string().length(6),
    // Required for a genuine individual CA.
    name: z.string().min(2).max(120),
    icai_number: z.string().min(3).max(40),
    email: z.string().email().max(160),
    city: z.string().min(1).max(100),
    // Optional practice details.
    firm_name: z.string().max(160).optional(),
    frn: z.string().max(40).optional(),
    cop_number: z.string().max(40).optional(),
    office_address: z.string().max(300).optional(),
    website: z.string().max(200).optional(),
    gstin: z.string().max(20).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  const d = parsed.data;

  const existing = await one(`SELECT ca_id FROM cas WHERE mobile = $1 AND deleted_at IS NULL`, [d.mobile]);
  if (existing) return res.status(409).json({ error: 'exists', message: 'A CA account already exists for this mobile. Please log in instead.' });

  if (!(await verifyOtp(d.mobile, d.otp))) return res.status(400).json({ error: 'wrong_otp', message: 'Incorrect or expired OTP. Request a new one.' });

  const code = await uniqueCaCode();
  const ca = await one(
    `INSERT INTO cas (mobile, name, icai_number, email, city, firm_name, frn, cop_number, office_address, website, gstin, connect_code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING ca_id, name, connect_code`,
    [d.mobile, d.name, d.icai_number, d.email, d.city, d.firm_name || null, d.frn || null, d.cop_number || null, d.office_address || null, d.website || null, d.gstin || null, code]
  );
  const { accessToken, refreshToken } = caTokens(ca!.ca_id);
  res.json({ access_token: accessToken, refresh_token: refreshToken, ca: { ca_id: ca!.ca_id, name: ca!.name, connect_code: ca!.connect_code } });
});

// POST /ca/auth/login — existing CA logs in with OTP.
caRouter.post('/auth/login', caAuthLimit, async (req, res) => {
  const schema = mobileSchema.extend({ otp: z.string().length(6) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  const { mobile, otp } = parsed.data;

  const ca = await one(`SELECT ca_id, name, connect_code FROM cas WHERE mobile = $1 AND deleted_at IS NULL`, [mobile]);
  if (!ca) return res.status(404).json({ error: 'no_account', message: 'No CA account for this mobile. Please sign up.' });
  if (!(await verifyOtp(mobile, otp))) return res.status(400).json({ error: 'wrong_otp', message: 'Incorrect or expired OTP. Request a new one.' });

  await query(`UPDATE cas SET last_active_at = now() WHERE ca_id = $1`, [ca.ca_id]);
  const { accessToken, refreshToken } = caTokens(ca.ca_id);
  res.json({ access_token: accessToken, refresh_token: refreshToken, ca: { ca_id: ca.ca_id, name: ca.name, connect_code: ca.connect_code } });
});

// POST /ca/auth/token/refresh — stateless refresh (MVP; rotation TODO).
caRouter.post('/auth/token/refresh', caAuthLimit, (req, res) => {
  const token = req.body?.refresh_token;
  if (!token) return res.status(400).json({ error: 'missing_token' });
  try {
    const payload = jwt.verify(token, config.jwtSecret) as { sub: string; role?: string };
    if (payload.role !== 'ca-refresh') return res.status(401).json({ error: 'invalid_refresh' });
    const { accessToken, refreshToken } = caTokens(payload.sub);
    res.json({ access_token: accessToken, refresh_token: refreshToken });
  } catch {
    return res.status(401).json({ error: 'invalid_refresh', message: 'Session expired. Please log in again.' });
  }
});

// GET /ca/me — current CA profile + a quick client count.
caRouter.get('/me', requireCa, async (req: AuthedRequest, res) => {
  const ca = await one(
    `SELECT ca_id, mobile, name, email, firm_name, icai_number, city, connect_code, verified FROM cas WHERE ca_id = $1 AND deleted_at IS NULL`,
    [req.caId]
  );
  if (!ca) return res.status(404).json({ error: 'not_found' });
  const counts = await one(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'active')::int  AS active_clients,
       COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_requests
     FROM ca_client_links WHERE ca_id = $1`,
    [req.caId]
  );
  res.json({ ...ca, ...counts });
});

// ── Clients (CA side) ───────────────────────────────────────────────
// GET /ca/clients — connected + pending clients.
caRouter.get('/clients', requireCa, async (req: AuthedRequest, res) => {
  const rows = await query<any>(
    `SELECT l.link_id, l.status, l.initiated_by, l.created_at,
            u.user_id, u.name AS user_name, u.mobile, u.city
       FROM ca_client_links l JOIN users u ON u.user_id = l.user_id
      WHERE l.ca_id = $1 AND l.status IN ('pending','active') AND u.deleted_at IS NULL
      ORDER BY l.status DESC, l.created_at DESC`,
    [req.caId]
  );
  res.json(rows.map((r) => ({ ...r, mobile: maskMobile(r.mobile), name: r.user_name })));
});

// POST /ca/clients/connect { code } — request a client by their connect code.
caRouter.post('/clients/connect', caConnectLimit, requireCa, async (req: AuthedRequest, res) => {
  const parsed = z.object({ code: z.string().min(3).max(16) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: 'Enter a valid client code.' });
  const u = await one<{ user_id: string }>(`SELECT user_id FROM users WHERE upper(connect_code) = upper($1) AND deleted_at IS NULL`, [parsed.data.code.trim().toUpperCase().replace(/^PW-/, 'ND-')]); // old PayWatch-era codes (PW-…) still work
  if (!u) return res.status(404).json({ error: 'not_found', message: 'No client found with that code. Ask them for the code shown in their app.' });
  const result = await requestLink(req.caId!, u.user_id, 'ca');
  publish(u.user_id);
  res.json(result);
});

// POST /ca/clients/:id/approve — approve a user-initiated request.
caRouter.post('/clients/:id/approve', requireCa, async (req: AuthedRequest, res) => {
  const link = await one<any>(`SELECT * FROM ca_client_links WHERE link_id = $1 AND ca_id = $2`, [req.params.id, req.caId]);
  if (!link) return res.status(404).json({ error: 'not_found' });
  if (link.status !== 'pending' || link.initiated_by !== 'user') return res.status(400).json({ error: 'cannot_approve', message: 'Nothing to approve here.' });
  await query(`UPDATE ca_client_links SET status = 'active', updated_at = now() WHERE link_id = $1`, [link.link_id]);
  publish(link.user_id);
  res.json({ ok: true });
});

// POST /ca/clients/:id/reject · DELETE /ca/clients/:id (disconnect)
async function removeCaLink(req: AuthedRequest, res: any) {
  const r = await query(`DELETE FROM ca_client_links WHERE link_id = $1 AND ca_id = $2 RETURNING link_id`, [req.params.id, req.caId]);
  if (!r.length) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
}
caRouter.post('/clients/:id/reject', requireCa, removeCaLink);
caRouter.delete('/clients/:id', requireCa, removeCaLink);

// Resolve an ACTIVE link's user for the logged-in CA, or null.
async function activeLink(caId: string, linkId: string) {
  return one<any>(`SELECT * FROM ca_client_links WHERE link_id = $1 AND ca_id = $2`, [linkId, caId]);
}

// GET /ca/clients/:id/overview — read-only view of a connected client.
caRouter.get('/clients/:id/overview', requireCa, async (req: AuthedRequest, res) => {
  const link = await activeLink(req.caId!, req.params.id);
  if (!link) return res.status(404).json({ error: 'not_found' });
  if (link.status !== 'active') return res.status(403).json({ error: 'not_connected', message: 'This client hasn’t approved the connection yet.' });
  const user = await one<any>(
    `SELECT name, mobile, city, state, email, age, employment_type, dependents_count, risk_appetite,
            annual_gross_income, monthly_take_home FROM users WHERE user_id = $1 AND deleted_at IS NULL`,
    [link.user_id]
  );
  const p = await loadProfileData(link.user_id);
  if (!p) return res.status(404).json({ error: 'no_profile' });
  const score = computeScore(p);
  const nw = computeNetWorth(p);
  const copilot = taxCopilot(p);
  const cmp = compareRegimes(p);
  const ded = deductionUsage(p);
  const ins = analyseInsurance(p);
  res.json({
    link_id: link.link_id, stage: link.stage || 'documents', last_nudge_at: link.last_nudge_at || null,
    client: {
      name: user?.name || 'Client', mobile: maskMobile(user?.mobile || ''), email: user?.email || '',
      city: user?.city || '', state: user?.state || '', age: user?.age ?? null,
      employment_type: user?.employment_type || '', dependents: user?.dependents_count ?? 0,
      risk_appetite: user?.risk_appetite || '',
    },
    income: { annualGross: Number(user?.annual_gross_income) || 0, monthlyTakeHome: Number(user?.monthly_take_home) || 0, monthlyExpenses: p.monthlyExpenses ?? null },
    score: score.score,
    netWorth: nw.netWorth, totalAssets: nw.totalAssets, totalLiabilities: nw.totalLiabilities,
    assets: nw.assets, liabilities: nw.liabilities, allocation: nw.allocation,
    regimes: {
      recommended: cmp.recommended, savings: cmp.savings, reasoning: cmp.reasoning,
      old: { taxableIncome: cmp.oldRegime.taxableIncome, totalDeductions: cmp.oldRegime.totalDeductions, tax: cmp.oldRegime.tax },
      new: { taxableIncome: cmp.newRegime.taxableIncome, totalDeductions: cmp.newRegime.totalDeductions, tax: cmp.newRegime.tax },
    },
    deductions: ded.items,
    hraExemption: computeHraExemption(p),
    insurance: { term: ins.term, health: ins.health },
    taxPack: copilot.readyPack,
    fullFiling: fullFiling(p),
    monthlyRecords: await listRecords(link.user_id),
  });
});

// GET /ca/clients/:id/records/:rid/file — download a client's monthly-record file.
caRouter.get('/clients/:id/records/:rid/file', requireCa, async (req: AuthedRequest, res) => {
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  const f = await getRecordFile(link.user_id, req.params.rid);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.setHeader('Content-Type', f.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${f.fileName.replace(/"/g, '')}"`);
  res.send(f.buffer);
});

// ── Messaging (CA side) ─────────────────────────────────────────────
caRouter.get('/clients/:id/messages', requireCa, async (req: AuthedRequest, res) => {
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  const messages = await listMessages(link.link_id);
  await markRead(link.link_id, 'ca');
  res.json(messages);
});
caRouter.post('/clients/:id/messages', requireCa, async (req: AuthedRequest, res) => {
  const parsed = z.object({ body: z.string().min(1).max(2000) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input' });
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  const msg = await sendMessage(link.link_id, 'ca', parsed.data.body);
  const preview = parsed.data.body.length > 120 ? parsed.data.body.slice(0, 117) + '…' : parsed.data.body;
  await notifyUserOfCa(link.user_id, link.link_id, 'message', `“${preview}”`);
  res.json(msg);
});

// ── Document requests (CA side, D-71) ────────────────────────────────
// GET  /ca/clients/:id/requests  → the request types the CA can pick + past requests and their status
// POST /ca/clients/:id/requests  { keys: string[], note? } → posts a request card into the chat + alerts the client
caRouter.get('/clients/:id/requests', requireCa, async (req: AuthedRequest, res) => {
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  res.json({ types: DOC_SOURCES.map((d) => ({ key: d.key, label: d.label })), requests: await listRequests(link.link_id) });
});
caRouter.post('/clients/:id/requests', requireCa, async (req: AuthedRequest, res) => {
  const parsed = z.object({ keys: z.array(z.string().max(40)).min(1).max(20), note: z.string().max(500).optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: 'Pick at least one document.' });
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  try {
    const r = await createRequest(link.link_id, parsed.data.keys, parsed.data.note);
    await notifyUserOfCa(link.user_id, link.link_id, 'request', `Requested: ${r.items.map((i) => i.label).join(', ')}.`);
    res.status(201).json(r);
  } catch (e: any) { res.status(400).json({ error: e.code || 'failed', message: e.message }); }
});

// ── Documents (CA side) ─────────────────────────────────────────────
caRouter.get('/clients/:id/documents', requireCa, async (req: AuthedRequest, res) => {
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  res.json(await listDocs(link.link_id));
});
caRouter.post('/clients/:id/documents', requireCa, async (req: AuthedRequest, res) => {
  const parsed = z.object({ file_name: z.string().min(1).max(200), mime_type: z.string().max(100).optional(), data: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: 'Missing file.' });
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  try { const d = await addDoc(link.link_id, 'ca', { name: parsed.data.file_name, mimeType: parsed.data.mime_type, dataBase64: parsed.data.data }); await notifyUserOfCa(link.user_id, link.link_id, 'message', `Your CA shared a document: ${parsed.data.file_name.slice(0, 80)}`); res.json(d); }
  catch (e: any) { res.status(e.code === 'not_configured' ? 503 : 400).json({ error: e.code || 'upload_failed', message: e.message }); }
});
// ── ITR checklist (CA side) ─────────────────────────────────────────
caRouter.get('/clients/:id/checklist', requireCa, async (req: AuthedRequest, res) => {
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  res.json({ documents: ITR_DOCUMENTS, filingSteps: CA_FILING_STEPS, state: await getChecklist(link.link_id) });
});
caRouter.patch('/clients/:id/checklist', requireCa, async (req: AuthedRequest, res) => {
  const parsed = z.object({ key: z.string().min(1).max(40), received: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input' });
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  const state = await setChecklistField(link.link_id, parsed.data.key, 'received', parsed.data.received);
  publish(link.user_id);
  res.json({ state });
});

caRouter.get('/clients/:id/documents/:docId/file', requireCa, async (req: AuthedRequest, res) => {
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  const f = await getDocFile(link.link_id, req.params.docId);
  if (!f) return res.status(404).json({ error: 'not_found' });
  res.setHeader('Content-Type', f.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${f.fileName.replace(/"/g, '')}"`);
  res.send(f.buffer);
});
caRouter.delete('/clients/:id/documents/:docId', requireCa, async (req: AuthedRequest, res) => {
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) return res.status(404).json({ error: 'not_found' });
  await deleteDoc(link.link_id, req.params.docId);
  publish(link.user_id);
  res.json({ ok: true });
});

// ════════════════════════════════════════════════════════════════════
// CA portal v2 (D-100): email login, demo CAs, onboarding brief, practice dashboard, filing stages, private notes,
// nudges, what-if tax computation, reports and the ITR pack. All client routes need an ACTIVE link to that CA.
// ════════════════════════════════════════════════════════════════════


const emailOnly = z.object({ email: z.string().trim().toLowerCase().email().max(160) });
const caEmailHtml = (code: string) => `<!doctype html><html><body style="margin:0;background:#F7F5F0;font-family:Arial,sans-serif;">
  <div style="max-width:460px;margin:0 auto;padding:28px 20px;"><div style="background:#fff;border-radius:16px;padding:28px;text-align:center;">
  <div style="font-size:12px;letter-spacing:2px;color:#16544B;font-weight:700;">NEODREAMS FOR CAs</div>
  <div style="color:#48544F;font-size:14px;margin-top:14px;">Your login code is</div>
  <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#1A2421;margin:10px 0;">${code}</div>
  <div style="color:#7C8782;font-size:13px;">It expires in 10 minutes. If you didn't request it, ignore this email.</div></div></div></body></html>`;

// POST /ca/auth/email/send — a CA logs in (or signs up) with a code sent to their email (no SMS/DLT needed).
caRouter.post('/auth/email/send', caAuthLimit, async (req, res) => {
  const parsed = emailOnly.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_email', message: 'Enter a valid email address.' });
  const { email } = parsed.data;
  const sent = await one<{ c: number }>(`SELECT COUNT(*)::int AS c FROM otp_codes WHERE email = $1 AND purpose = 'ca_login' AND created_at > now() - INTERVAL '1 hour'`, [email]);
  if ((sent?.c ?? 0) >= 5) return res.status(429).json({ error: 'too_many', message: 'Too many codes requested. Try again in an hour.' });
  const otp = config.isDev ? '424242' : crypto.randomInt(100000, 999999).toString();
  await query(`INSERT INTO otp_codes (email, code_hash, expires_at, purpose) VALUES ($1,$2, now() + INTERVAL '10 minutes', 'ca_login')`, [email, await bcrypt.hash(otp, 8)]);
  const ok = await sendEmail(email, `${otp} is your NeoDreams CA login code`, caEmailHtml(otp));
  if (config.emailProvider !== 'resend') console.log(`[email:dev] CA OTP for ${email}: ${otp}`);
  if (!ok) return res.status(502).json({ error: 'email_failed', message: 'We couldn’t send the email. Please try again in a minute.' });
  const exists = await one(`SELECT 1 FROM cas WHERE lower(email) = $1 AND deleted_at IS NULL`, [email]);
  res.json({ sent: true, has_account: !!exists });
});

// POST /ca/auth/email/verify — right code → logged in; no account yet → a 30-minute signup token for /auth/email/register.
caRouter.post('/auth/email/verify', caAuthLimit, async (req, res) => {
  const parsed = emailOnly.extend({ otp: z.string().length(6) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: 'Enter the 6-digit code.' });
  const { email, otp } = parsed.data;
  const row = await one<any>(`SELECT * FROM otp_codes WHERE email = $1 AND purpose = 'ca_login' AND consumed = false AND expires_at > now() ORDER BY created_at DESC LIMIT 1`, [email]);
  if (!row) return res.status(400).json({ error: 'otp_expired', message: 'Code expired or not found. Request a new one.' });
  if (row.attempts >= 3) return res.status(429).json({ error: 'locked', message: 'Too many attempts. Request a new code in 15 minutes.' });
  if (!(await bcrypt.compare(otp, row.code_hash))) {
    await query(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1`, [row.id]);
    return res.status(400).json({ error: 'wrong_otp', message: `Incorrect code. ${2 - row.attempts} attempts remaining.` });
  }
  await query(`UPDATE otp_codes SET consumed = true WHERE id = $1`, [row.id]);
  const ca = await one<any>(`SELECT ca_id, name, connect_code FROM cas WHERE lower(email) = $1 AND deleted_at IS NULL ORDER BY email_verified DESC LIMIT 1`, [email]);
  if (!ca) {
    const signupToken = jwt.sign({ email, role: 'ca-signup' }, config.jwtSecret, { expiresIn: '30m' } as jwt.SignOptions);
    return res.json({ needs_signup: true, signup_token: signupToken, email });
  }
  await query(`UPDATE cas SET email_verified = true, last_active_at = now() WHERE ca_id = $1`, [ca.ca_id]);
  const { accessToken, refreshToken } = caTokens(ca.ca_id);
  res.json({ access_token: accessToken, refresh_token: refreshToken, ca });
});

// POST /ca/auth/email/register — finish signup after the email code (self-declared ICAI details; verification later).
caRouter.post('/auth/email/register', caAuthLimit, async (req, res) => {
  const parsed = z.object({
    signup_token: z.string().min(10), name: z.string().min(2).max(120), icai_number: z.string().min(3).max(40), city: z.string().min(1).max(100),
    firm_name: z.string().max(160).optional(), mobile: z.string().regex(/^\+91[6-9]\d{9}$/).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });
  let email = '';
  try {
    const p = jwt.verify(parsed.data.signup_token, config.jwtSecret) as any;
    if (p.role !== 'ca-signup' || !p.email) throw new Error('bad');
    email = p.email;
  } catch { return res.status(401).json({ error: 'expired', message: 'Your sign-up session expired. Request a new code.' }); }
  const d = parsed.data;
  if (await one(`SELECT 1 FROM cas WHERE lower(email) = $1 AND deleted_at IS NULL`, [email])) return res.status(409).json({ error: 'exists', message: 'A CA account already exists for this email. Log in instead.' });
  if (d.mobile && await one(`SELECT 1 FROM cas WHERE mobile = $1 AND deleted_at IS NULL`, [d.mobile])) return res.status(409).json({ error: 'exists', message: 'That mobile number is already on a CA account.' });
  const ca = await one<any>(
    `INSERT INTO cas (mobile, name, icai_number, email, email_verified, city, firm_name, connect_code) VALUES ($1,$2,$3,$4,true,$5,$6,$7) RETURNING ca_id, name, connect_code`,
    [d.mobile || null, d.name, d.icai_number, email, d.city, d.firm_name || null, await uniqueCaCode()]);
  const { accessToken, refreshToken } = caTokens(ca.ca_id);
  res.json({ access_token: accessToken, refresh_token: refreshToken, ca });
});

// Demo CAs (fake practices linked to demo personas). GET lists them; POST logs in and resets the practice.
caRouter.get('/auth/demo', (_req, res) => {
  if (!config.demoLoginEnabled) return res.json([]);
  res.json(DEMO_CAS.map((d) => ({ key: d.key, name: d.name, firm: d.firm, city: d.city, blurb: d.blurb, clients: d.clients.length })));
});
caRouter.post('/auth/demo', rateLimit({ windowMs: 60_000, max: 10, keyPrefix: 'cademo' }), async (req, res) => {
  if (!config.demoLoginEnabled) return res.status(404).json({ error: 'demo_disabled', message: 'Demo login is not available.' });
  try {
    const ca = await seedDemoCa(String(req.body?.ca || 'meera').toLowerCase().slice(0, 20));
    const { accessToken, refreshToken } = caTokens(ca.ca_id);
    res.json({ access_token: accessToken, refresh_token: refreshToken, ca, is_demo: true });
  } catch (e: any) { console.error('[ca demo]', e?.message); res.status(500).json({ error: 'demo_failed', message: 'Could not open the demo practice. Please try again.' }); }
});

// Onboarding brief: shown once after a CA first logs in (demo CAs see it every login).
caRouter.get('/profile', requireCa, async (req: AuthedRequest, res) => {
  const ca = await one<any>(`SELECT ca_id, name, email, mobile, firm_name, icai_number, city, connect_code, verified, is_demo, onboarded_at FROM cas WHERE ca_id = $1 AND deleted_at IS NULL`, [req.caId]);
  if (!ca) return res.status(404).json({ error: 'not_found' });
  res.json({ ...ca, mobile: ca.mobile ? maskMobile(ca.mobile) : null, onboarded: !!ca.onboarded_at, stages: CA_STAGES, nudgeTopics: NUDGE_TOPICS });
});
caRouter.post('/profile/onboarded', requireCa, async (req: AuthedRequest, res) => {
  await query(`UPDATE cas SET onboarded_at = now() WHERE ca_id = $1`, [req.caId]);
  res.json({ ok: true });
});

// Practice dashboard.
caRouter.get('/dashboard', requireCa, async (req: AuthedRequest, res) => {
  await query(`UPDATE cas SET last_active_at = now() WHERE ca_id = $1`, [req.caId]);
  res.json(await caDashboard(req.caId!));
});
caRouter.get('/deadlines', requireCa, (_req, res) => res.json(upcomingDeadlines(new Date(), 10)));

async function liveLink(req: AuthedRequest, res: any) {
  const link = await getActiveLink(req.params.id, { caId: req.caId });
  if (!link) { res.status(404).json({ error: 'not_found', message: 'This client isn’t connected to you.' }); return null; }
  return link as any;
}

// Filing stage + private notes.
caRouter.patch('/clients/:id/stage', requireCa, async (req: AuthedRequest, res) => {
  const stage = String(req.body?.stage || '');
  if (!isStage(stage)) return res.status(400).json({ error: 'invalid_stage' });
  const link = await liveLink(req, res); if (!link) return;
  await setStage(link.link_id, stage);
  if (stage === 'client_review') await notifyUserOfCa(link.user_id, link.link_id, 'message', 'Your tax computation is ready for you to review.');
  if (stage === 'filed') await notifyUserOfCa(link.user_id, link.link_id, 'message', 'Your ITR has been filed. Please e-verify it within 30 days.');
  publish(link.user_id);
  res.json({ ok: true, stage });
});
caRouter.get('/clients/:id/notes', requireCa, async (req: AuthedRequest, res) => {
  const link = await liveLink(req, res); if (!link) return;
  res.json({ notes: await getNotes(link.link_id) });
});
caRouter.put('/clients/:id/notes', requireCa, async (req: AuthedRequest, res) => {
  const parsed = z.object({ notes: z.string().max(8000) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input' });
  const link = await liveLink(req, res); if (!link) return;
  await saveNotes(link.link_id, parsed.data.notes);
  res.json({ ok: true });
});

// Nudge: alert + push + a line in the chat. One per 10 minutes per client.
caRouter.post('/clients/:id/nudge', requireCa, async (req: AuthedRequest, res) => {
  const parsed = z.object({ topic: z.enum(NUDGE_TOPICS.map((t) => t.key) as [NudgeTopic, ...NudgeTopic[]]), note: z.string().max(300).optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: 'Pick what the nudge is about.' });
  if (parsed.data.topic === 'custom' && !parsed.data.note?.trim()) return res.status(400).json({ error: 'invalid_input', message: 'Add a short note for “Something else”.' });
  const link = await liveLink(req, res); if (!link) return;
  const ca = await one<{ name: string }>(`SELECT name FROM cas WHERE ca_id = $1`, [req.caId]);
  try { res.json(await nudgeClient(link, ca?.name || 'Your CA', parsed.data.topic, parsed.data.note)); }
  catch (e: any) { res.status(e.code === 'too_soon' ? 429 : 400).json({ error: e.code || 'failed', message: e.message }); }
});

// What-if tax computation (nothing is saved to the client's profile).
caRouter.get('/clients/:id/whatif', requireCa, async (req: AuthedRequest, res) => {
  const link = await liveLink(req, res); if (!link) return;
  const p = await loadProfileData(link.user_id);
  if (!p) return res.status(404).json({ error: 'no_profile' });
  const base = assembleFilingInputs(p);
  res.json({ fields: WHATIF_FIELDS, base, result: whatIfReturn(base, {}) });
});
caRouter.post('/clients/:id/whatif', requireCa, async (req: AuthedRequest, res) => {
  const link = await liveLink(req, res); if (!link) return;
  const p = await loadProfileData(link.user_id);
  if (!p) return res.status(404).json({ error: 'no_profile' });
  const overrides = (req.body?.overrides && typeof req.body.overrides === 'object') ? req.body.overrides : {};
  const r = whatIfReturn(assembleFilingInputs(p), overrides);
  if (req.body?.share) {
    const text = whatIfSummary(r);
    await sendMessage(link.link_id, 'ca', text);
    await notifyUserOfCa(link.user_id, link.link_id, 'message', 'Your CA shared an updated tax computation.');
    publish(link.user_id);
    return res.json({ ...r, shared: true, message: text });
  }
  res.json(r);
});

// Reports: printable computation sheet, client summary, ITR pack.
caRouter.get('/clients/:id/report/computation', requireCa, async (req: AuthedRequest, res) => {
  const link = await liveLink(req, res); if (!link) return;
  const p = await loadProfileData(link.user_id);
  if (!p) return res.status(404).json({ error: 'no_profile' });
  const docTypes = (await listRecords(link.user_id)).map((r) => r.doc_type);
  const u = await one<{ name: string }>(`SELECT name FROM users WHERE user_id = $1`, [link.user_id]);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(computationHtml(taxStory(p, docTypes), u?.name || ''));
});
caRouter.get('/clients/:id/report/summary', requireCa, async (req: AuthedRequest, res) => {
  const link = await liveLink(req, res); if (!link) return;
  const p = await loadProfileData(link.user_id);
  if (!p) return res.status(404).json({ error: 'no_profile' });
  const ca = await one<any>(`SELECT name, firm_name, icai_number FROM cas WHERE ca_id = $1`, [req.caId]);
  const u = await one<any>(`SELECT name, city, state, employment_type, age, dependents_count FROM users WHERE user_id = $1`, [link.user_id]);
  const f = fullFiling(p), rec = f.recommendedRegime === 'old' ? f.old : f.new, oth = f.recommendedRegime === 'old' ? f.new : f.old;
  const nw = computeNetWorth(p), sc = computeScore(p), ded = deductionUsage(p), ins = analyseInsurance(p);
  const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
  const row = (l: string, v: string, b = false) => `<tr${b ? ' class="b"' : ''}><td>${esc(l)}</td><td class="n">${esc(v)}</td></tr>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Client summary — ${esc(u?.name)}</title><style>
    body{font-family:Arial,sans-serif;color:#1A2421;max-width:760px;margin:28px auto;padding:0 20px;font-size:13px}
    h1{font-size:22px;margin:0}h2{font-size:14px;margin:22px 0 6px;text-transform:uppercase;letter-spacing:1px;color:#16544B}
    table{width:100%;border-collapse:collapse}td{padding:5px 6px;border-bottom:1px solid #E7E2D6}td.n{text-align:right;font-variant-numeric:tabular-nums}
    tr.b td{font-weight:700}.m{color:#7C8782;font-size:11px}.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0B2F2A;padding-bottom:10px}
    @media print{body{margin:0}}</style></head><body>
    <div class="top"><div><h1>${esc(u?.name || 'Client')}</h1><div class="m">${esc([u?.city, u?.state].filter(Boolean).join(', '))} · ${esc(String(u?.employment_type || '').replace(/_/g, ' '))}${u?.age ? ` · ${u.age} yrs` : ''} · ${u?.dependents_count || 0} dependents</div></div>
    <div class="m" style="text-align:right">${esc(ca?.name)}${ca?.firm_name ? `<br>${esc(ca.firm_name)}` : ''}${ca?.icai_number ? `<br>ICAI ${esc(ca.icai_number)}` : ''}<br>${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div></div>
    <h2>Tax — FY ${esc(f.fy)}</h2><table>
    ${row('ITR form', `${f.form.code} (${f.form.name})`)}${row('Recommended regime', f.recommendedRegime === 'old' ? 'Old' : 'New')}
    ${row('Gross total income', inrIN(rec.grossTotalIncome))}${row('Deductions', inrIN(rec.deductions))}${row('Taxable income', inrIN(rec.totalIncome))}
    ${row('Total tax', inrIN(rec.totalTax), true)}${row(`Tax under the ${f.recommendedRegime === 'old' ? 'new' : 'old'} regime`, inrIN(oth.totalTax))}
    ${row('Taxes paid (TDS + advance)', inrIN(rec.taxesPaid))}${row(rec.refundOrPayable >= 0 ? 'Refund due' : 'Tax payable', inrIN(Math.abs(rec.refundOrPayable)), true)}</table>
    ${f.needsCA?.required ? `<p class="m">Note: ${esc(f.needsCA.reason)}</p>` : ''}
    <h2>Deductions (old regime)</h2><table>${ded.items.map((d: any) => row(d.section, `${inrIN(d.used)} of ${inrIN(d.limit)}`)).join('')}</table>
    <h2>Net worth</h2><table>${row('Total assets', inrIN(nw.totalAssets))}${row('Total liabilities', inrIN(nw.totalLiabilities))}${row('Net worth', inrIN(nw.netWorth), true)}</table>
    <h2>Insurance</h2><table>${row('Term life cover (current / suggested)', `${inrIN(ins.term.current)} / ${inrIN(ins.term.recommended)}`)}${row('Health cover (current / suggested)', `${inrIN(ins.health.current)} / ${inrIN(ins.health.recommended)}`)}</table>
    <h2>Money Health Score</h2><table>${row('Score', `${sc.score} / 100`, true)}</table>
    <p class="m" style="margin-top:22px">Computed by NeoDreams from the client's own data and uploads. Verify against Form 26AS / AIS before filing. Prepared for the client's own Chartered Accountant.</p>
    <script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
});
caRouter.get('/clients/:id/itr-pack', requireCa, async (req: AuthedRequest, res) => {
  const link = await liveLink(req, res); if (!link) return;
  const u = await one<{ name: string }>(`SELECT name FROM users WHERE user_id = $1`, [link.user_id]);
  const pack = await buildItrPack(link.user_id, u?.name || '');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${pack.fileName}"`);
  res.send(pack.zip);
});
