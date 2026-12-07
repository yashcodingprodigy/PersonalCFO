// Scheduled monitor — meant to be hit by a Railway cron (or any scheduler).
// Protected by a shared secret header so it can run unauthenticated.
// Regenerates alerts for every active user and emails a digest to those who
// added an email, sending each alert at most once.
import { Router } from 'express';
import crypto from 'crypto';
import { rateLimit } from '../middleware/rateLimit';
import { query, one } from '../db';
import { config } from '../config';
import { regenerateAlerts } from '../services/monitor';
import { loadProfileData } from '../services/profile';
import { buildInvestmentGuidance } from '../services/investment';
import { sendEmail, renderDigestEmail } from '../adapters/email';
import { sendPush } from '../adapters/push';
import { brainTick } from '../services/brain/autopilot';
import { loadFunnel } from '../services/analytics';
import { remindCheckin } from '../services/checkin';
import { bustAccess } from '../services/access';
import { refreshMarket, loadFacts, lastRefresh } from '../services/marketRefresh';
import { MARKET_FACTS } from '../services/marketFacts';

export const cronRouter = Router();
// The admin page (web /admin) and the daily GitHub Action both use this key. Limit guessing: 60 calls / 15 min per IP.
cronRouter.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 60, keyPrefix: 'cron' }));

function authorised(req: any): boolean {
  if (!config.cronSecret) return false; // disabled until a secret is set
  const given = Buffer.from(String(req.get('x-cron-key') || ''));
  const want = Buffer.from(config.cronSecret);
  return given.length === want.length && crypto.timingSafeEqual(given, want);   // constant-time compare
}

// GET /cron/ping — lets the admin page check the key before showing anything.
cronRouter.get('/ping', (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  res.json({ ok: true });
});

// POST /cron/run
cronRouter.post('/run', async (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  // Daily markets refresh (D-86) — headlines + newer official figures.
  const market = await refreshMarket().catch(() => null);

  const users = await query(`SELECT user_id, name, email FROM users WHERE deleted_at IS NULL`);
  let alertsCreated = 0, emailsSent = 0, pushesSent = 0;

  for (const u of users) {
    try {
      // Daily brain pass: re-plan, notice life events, log activity, raise brain alerts.
      await brainTick(u.user_id, 'daily').catch(() => []);
      alertsCreated += await regenerateAlerts(u.user_id);
      // Friday onwards: weekly check-in reminder (once a week, only for users with dreams). D-73.
      if (await remindCheckin(u.user_id).catch(() => false)) alertsCreated++;

      // New, not-yet-notified alerts that warrant a nudge.
      const pending = await query(
        `SELECT id, title, body, severity FROM notifications
          WHERE user_id=$1 AND status='unread' AND emailed_at IS NULL AND severity IN ('urgent','warning')
          ORDER BY CASE severity WHEN 'urgent' THEN 0 ELSE 1 END, created_at DESC LIMIT 8`,
        [u.user_id]
      );
      if (pending.length === 0) continue;
      let notified = false;

      // Push to the user's devices.
      const tokens = await query(`SELECT token FROM device_tokens WHERE user_id=$1`, [u.user_id]);
      if (tokens.length > 0) {
        const sent = await sendPush(
          tokens.map((t) => t.token),
          pending.length > 1 ? `NeoDreams · ${pending.length} things need attention` : 'NeoDreams',
          pending[0].title
        );
        if (sent > 0) { pushesSent += sent; notified = true; }
      }

      // Email digest to users who added an email.
      if (u.email) {
        const p = await loadProfileData(u.user_id);
        const guidance = p ? buildInvestmentGuidance(p) : null;
        const scoreRow = await one(`SELECT score FROM score_history WHERE user_id=$1 ORDER BY calculated_at DESC LIMIT 1`, [u.user_id]);
        const monthAgo = await one(`SELECT score FROM score_history WHERE user_id=$1 AND calculated_at < now() - INTERVAL '25 days' ORDER BY calculated_at DESC LIMIT 1`, [u.user_id]);
        const topAction = await one(`SELECT title FROM actions WHERE user_id=$1 AND status IN ('pending','in_progress') ORDER BY CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, impact_score DESC LIMIT 1`, [u.user_id]);
        const html = renderDigestEmail({
          name: u.name || 'there',
          month: new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
          score: scoreRow?.score ?? null,
          scoreDelta: scoreRow && monthAgo ? scoreRow.score - monthAgo.score : null,
          investThisMonth: guidance?.hasIncome ? guidance.monthlyInvestable : 0,
          topAction: topAction?.title || null,
          alerts: pending.map((a) => ({ title: a.title, body: a.body, severity: a.severity })),
        });
        const ok = await sendEmail(u.email, `NeoDreams · ${pending.length} thing${pending.length > 1 ? 's' : ''} need your attention`, html);
        if (ok) { emailsSent++; notified = true; }
      }

      if (notified) await query(`UPDATE notifications SET emailed_at=now() WHERE id = ANY($1::uuid[])`, [pending.map((a) => a.id)]);
    } catch (e) {
      console.error(`[cron] user ${u.user_id} failed`, e);
    }
  }

  res.json({ ok: true, users: users.length, alertsCreated, emailsSent, pushesSent, market });
});

// GET /cron/funnel?days=90 — investor-day funnel (D-69): signups → first dream → first next move done,
// % within 7 days, median time to each step, users active in the last 7 days. Demo personas excluded.
// Same secret as the cron: curl -H "x-cron-key: $CRON_SECRET" https://api.neodreams.in/v1/cron/funnel
cronRouter.get('/funnel', async (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  try {
    res.json(await loadFunnel(Number(req.query.days) || 90));
  } catch (e: any) {
    res.status(500).json({ error: 'funnel_failed', message: e?.message });
  }
});

// ── Employer package admin (D-73) — cron-key protected until there's an admin console ─────────────
// Add/update a recognised employer:
//   curl -X POST -H "x-cron-key: $CRON_SECRET" -H "Content-Type: application/json" \
//     -d '{"name":"Acme Corp","domains":["acme.com"],"discount_pct":30,"sponsored":false}' https://api.neodreams.in/v1/cron/employers
// Company-paid joiner benefit: "sponsored":true,"seats":50  → verified employees get 1 year of access.
cronRouter.get('/employers', async (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  res.json(await query(`SELECT e.*, (SELECT COUNT(*)::int FROM users u WHERE u.employer_id = e.employer_id) AS employees FROM employers e ORDER BY created_at DESC`));
});
cronRouter.post('/employers', async (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 120);
  const domains: string[] = (Array.isArray(b.domains) ? b.domains : []).map((d: any) => String(d).trim().toLowerCase().replace(/^@/, '')).filter((d: string) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d));
  if (!name || !domains.length) return res.status(400).json({ error: 'invalid_input', message: 'name and at least one domain are required' });
  const row = await one(
    `INSERT INTO employers (name, domains, discount_pct, sponsored, seats, razorpay_offer_id, active)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (name) DO UPDATE SET domains = EXCLUDED.domains, discount_pct = EXCLUDED.discount_pct, sponsored = EXCLUDED.sponsored,
       seats = EXCLUDED.seats, razorpay_offer_id = EXCLUDED.razorpay_offer_id, active = EXCLUDED.active
     RETURNING *`,
    [name, domains, Math.max(0, Math.min(100, Number(b.discount_pct) || 0)), !!b.sponsored, b.seats == null ? null : Math.max(0, Number(b.seats) || 0), b.razorpay_offer_id || null, b.active !== false]);
  res.json(row);
});
// Grant access (a company-paid pilot or seat bought outside the app): {"email":"x@y.com","days":90}
cronRouter.post('/grant-access', async (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  const email = String(req.body?.email || '').trim().toLowerCase();
  const days = Math.max(1, Math.min(730, Number(req.body?.days) || 30));
  const u = await one<{ user_id: string }>(`UPDATE users SET access_until = GREATEST(COALESCE(access_until, now()), now()) + make_interval(days => $2) WHERE lower(email) = $1 AND deleted_at IS NULL RETURNING user_id`, [email, days]);
  if (!u) return res.status(404).json({ error: 'not_found' });
  bustAccess(u.user_id);
  await query(`INSERT INTO audit_log (user_id, event, meta) VALUES ($1, 'access_granted', $2)`, [u.user_id, JSON.stringify({ days })]);
  res.json({ ok: true, user_id: u.user_id, days });
});

// Markets (D-86). POST /cron/market → pull every news source now. GET → last refresh + current figures.
cronRouter.post('/market', async (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  res.json({ ok: true, ...(await refreshMarket()), refreshedAt: await lastRefresh() });
});
cronRouter.get('/market', async (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  res.json({ refreshedAt: await lastRefresh(), facts: await loadFacts() });
});
// Load a newer official figure without a deploy, e.g. when MoSPI publishes CPI:
// {"key":"cpi","value":5.8,"prev":6.09,"asOf":"2026-12-14","period":"November 2026","next":"December figure due 12 January 2027","nextDue":"2027-01-12"}
cronRouter.post('/market-facts', async (req, res) => {
  if (!authorised(req)) return res.status(401).json({ error: 'unauthorised' });
  const b = req.body || {};
  const keys = MARKET_FACTS.map((f) => f.key) as string[];
  if (!keys.includes(String(b.key))) return res.status(400).json({ error: 'invalid_input', message: `key must be one of ${keys.join(', ')}` });
  const num = (v: any) => (v == null || v === '' ? null : Number(v));
  if (!Number.isFinite(num(b.value))) return res.status(400).json({ error: 'invalid_input', message: 'value (a number, in %) is required' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.asOf || ''))) return res.status(400).json({ error: 'invalid_input', message: 'asOf (YYYY-MM-DD) is required' });
  const data: any = { value: num(b.value), asOf: b.asOf };
  if (b.prev != null) data.prev = num(b.prev);
  for (const k of ['period', 'next', 'nextDue', 'note', 'source', 'sourceUrl']) if (b[k] != null) data[k] = String(b[k]).slice(0, 300);
  await query(`INSERT INTO market_facts (key, data, updated_at) VALUES ($1, $2::jsonb, now())
               ON CONFLICT (key) DO UPDATE SET data = market_facts.data || EXCLUDED.data, updated_at = now()`, [b.key, JSON.stringify(data)]);
  res.json({ ok: true, facts: await loadFacts() });
});
