import { track, trackFirst } from '../services/analytics';
import { syncRewards } from '../services/rewards';
import { Router } from 'express';
import { z } from 'zod';
import { query, one } from '../db';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { loadProfileData, recalculateAndStoreScore } from '../services/profile';
import { generateActions, applyProgress } from '../services/actions';
import { remember } from '../services/rag';

export const actionsRouter = Router();
actionsRouter.use(requireAuth);

// Sync rule-generated actions with stored ones: insert new triggers, refresh the wording and numbers of open moves
// (so they always match the profile), and auto-resolve actions whose trigger no longer holds.
// Returns the rule ids that are NEW this time (D-100: shown as "new next step" after an update).
export async function syncActions(userId: string): Promise<string[]> {
  const p = await loadProfileData(userId);
  if (!p) return [];
  const generated = generateActions(p);
  const existing = await query(`SELECT rule_id, status, progress_amount FROM actions WHERE user_id = $1 AND source = 'rule'`, [userId]);
  const existingRules = new Map(existing.map((e) => [e.rule_id, e]));
  const generatedRules = new Set(generated.map((g) => g.rule_id));
  const added: string[] = [];

  for (const g of generated) {
    const ex = existingRules.get(g.rule_id);
    if (!ex) {
      await query(
        `INSERT INTO actions (user_id, rule_id, title, body, impact_text, impact_score, dimension, difficulty, deadline, category, is_seasonal, referral_link, priority, target_amount)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [userId, g.rule_id, g.title, g.body, g.impact_text, g.impact_score, g.dimension, g.difficulty, g.deadline, g.category, g.is_seasonal, g.referral_link, g.priority || 'medium', g.target_amount ?? null]
      );
      added.push(g.rule_id);
    } else if (['pending', 'in_progress', 'deferred'].includes(ex.status)) {
      if (Number(ex.progress_amount) > 0) {
        // Part done: keep the original target and wording (the profile already counts what was reported) — only priority moves.
        await query(`UPDATE actions SET priority = $3 WHERE user_id = $1 AND rule_id = $2 AND status IN ('pending','in_progress','deferred')`,
          [userId, g.rule_id, g.priority || 'medium']);
      } else {
        // Untouched: refresh numbers and text so the move matches today's profile.
        await query(
          `UPDATE actions SET priority = $3, title = $4, body = $5, impact_text = $6, impact_score = $7, deadline = $8, target_amount = $9
            WHERE user_id = $1 AND rule_id = $2 AND status IN ('pending','in_progress','deferred')`,
          [userId, g.rule_id, g.priority || 'medium', g.title, g.body, g.impact_text, g.impact_score, g.deadline, g.target_amount ?? null]
        );
      }
    }
  }
  // Trigger no longer applies → mark done automatically (user fixed it)
  for (const e of existing) {
    if (!generatedRules.has(e.rule_id) && ['pending', 'in_progress', 'deferred'].includes(e.status)) {
      await query(
        `UPDATE actions SET status = 'done', completed_at = now() WHERE user_id = $1 AND rule_id = $2 AND status IN ('pending','in_progress','deferred')`,
        [userId, e.rule_id]
      );
    }
  }
  return added;
}

/** Every action, freshest first (shared by GET /actions and the update routes). */
async function listActions(userId: string) {
  const rows = await query(
    `SELECT * FROM actions WHERE user_id = $1 ORDER BY
       CASE status WHEN 'in_progress' THEN 0 WHEN 'pending' THEN 1 WHEN 'deferred' THEN 2 ELSE 3 END,
       impact_score DESC, created_at ASC`, [userId]);
  const now = Date.now();
  return rows.map((a) => withProgress({ ...a, months_pending: Math.floor((now - new Date(a.created_at).getTime()) / (30 * 24 * 3600 * 1000)) }));
}
const withProgress = (a: any) => {
  const t = Number(a.target_amount) || 0, pr = Number(a.progress_amount) || 0;
  return { ...a, target_amount: t || null, progress_amount: pr, progress_pct: a.status === 'done' ? 100 : t > 0 ? Math.min(99, Math.floor((pr / t) * 100)) : 0 };
};

// GET /actions
actionsRouter.get('/', async (req: AuthedRequest, res) => {
  await syncActions(req.userId!);
  const status = req.query.status as string | undefined;
  const all = await listActions(req.userId!);
  res.json(status ? all.filter((a) => a.status === status) : all);
});

// GET /actions/:id
actionsRouter.get('/:id', async (req: AuthedRequest, res) => {
  const row = await one(`SELECT * FROM actions WHERE action_id = $1 AND user_id = $2`, [req.params.id, req.userId]);
  if (!row) return res.status(404).json({ error: 'not_found' });
  res.json(row);
});

// PATCH /actions/:id/status
actionsRouter.patch('/:id/status', async (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['pending', 'in_progress', 'done', 'skipped', 'deferred']),
    deferred_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });

  const action = await one(`SELECT * FROM actions WHERE action_id = $1 AND user_id = $2`, [req.params.id, req.userId]);
  if (!action) return res.status(404).json({ error: 'not_found' });

  const { status, deferred_until } = parsed.data;
  await query(
    `UPDATE actions SET status = $3, deferred_until = $4, completed_at = CASE WHEN $3 = 'done' THEN now() ELSE completed_at END
     WHERE action_id = $1 AND user_id = $2`,
    [req.params.id, req.userId, status, deferred_until || null]
  );

  // Feed the personalisation layer — completions/skips teach the AI what
  // this user acts on (SRS §7.4)
  if (status === 'done') {
    await remember(req.userId!, 'action_completed', `Completed: ${action.title}`, `User completed the action "${action.title}" (${action.category}, ${action.difficulty}) on ${new Date().toISOString().slice(0, 10)}. ${action.impact_text}`);
    trackFirst(req.userId, 'first_move_done', { rule: action.rule_id });
    track(req.userId, 'move_done', { rule: action.rule_id });
    await recalculateAndStoreScore(req.userId!, 'action_complete');
  } else if (status === 'skipped') {
    await remember(req.userId!, 'action_skipped', `Skipped: ${action.title}`, `User skipped the action "${action.title}" (${action.category}, ${action.difficulty}). They may prefer different approaches to ${action.category}.`);
  }

  const updated = await one(`SELECT * FROM actions WHERE action_id = $1`, [req.params.id]);
  const rewards_new = status === 'done' ? await syncRewards(req.userId!).catch(() => []) : [];
  // D-100: re-plan the moves from the updated profile so the next steps are current.
  const new_rules = await syncActions(req.userId!).catch(() => [] as string[]);
  res.json({ ...withProgress(updated), rewards_new, actions: await listActions(req.userId!), new_rules });
});

// POST /actions/:id/complete — confirm done and (optionally) record what the
// user actually invested so their profile + score update correctly.
actionsRouter.post('/:id/complete', async (req: AuthedRequest, res) => {
  const schema = z.object({
    invested_amount: z.number().int().positive().optional(),   // paise
    invested_type: z.enum([
      'index_fund', 'mutual_fund', 'stocks', 'ppf', 'epf', 'nps', 'fd', 'gold',
      'savings', 'term_insurance', 'health_insurance',
      'elss', 'tax_fd', 'card_paydown', 'loan_prepay',   // D-100: tax and debt moves
    ]).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_input', message: parsed.error.issues[0].message });

  const action = await one(`SELECT * FROM actions WHERE action_id = $1 AND user_id = $2`, [req.params.id, req.userId]);
  if (!action) return res.status(404).json({ error: 'not_found' });

  const { invested_amount, invested_type } = parsed.data;

  // Apply the profile delta if the user told us what they did.
  if (invested_amount && invested_type) {
    const prof = await one(`SELECT assets, insurance, liabilities, tax_data FROM profiles WHERE user_id = $1`, [req.userId]);
    const assets = prof?.assets || {};
    const insurance = prof?.insurance || {};
    const liab = prof?.liabilities || {};
    const td = prof?.tax_data || {};
    const cur = (k: string) => Number(assets[k]) || 0;
    const setAssets = (delta: any) => query(`UPDATE profiles SET assets = assets || $2::jsonb, updated_at = now() WHERE user_id = $1`, [req.userId, JSON.stringify(delta)]);
    const setTax = (delta: any) => query(`UPDATE profiles SET tax_data = tax_data || $2::jsonb, updated_at = now() WHERE user_id = $1`, [req.userId, JSON.stringify(delta)]);
    const monthly = action.rule_id === 'ACT-013' || action.rule_id === 'ACT-014';   // SIP moves are per month

    if (invested_type === 'index_fund' || invested_type === 'mutual_fund' || invested_type === 'elss') {
      const mf = assets.mutual_funds || {};
      await setAssets({ mutual_funds: monthly
        ? { ...mf, monthly_sip: (Number(mf.monthly_sip) || 0) + invested_amount }
        : { ...mf, value: (Number(mf.value) || 0) + invested_amount } });
      if (invested_type === 'elss') await setTax({ elss_annual: (Number(td.elss_annual) || 0) + invested_amount });
    } else if (invested_type === 'term_insurance') {
      const term = Array.isArray(insurance.term) ? insurance.term : [];
      await query(`UPDATE profiles SET insurance = insurance || $2::jsonb, updated_at = now() WHERE user_id = $1`, [req.userId, JSON.stringify({ term: [...term, { sum_assured: invested_amount }] })]);
    } else if (invested_type === 'health_insurance') {
      const health = Array.isArray(insurance.health) ? insurance.health : [];
      await query(`UPDATE profiles SET insurance = insurance || $2::jsonb, updated_at = now() WHERE user_id = $1`, [req.userId, JSON.stringify({ health: [...health, { sum_insured: invested_amount }] })]);
    } else if (invested_type === 'card_paydown') {
      const cards = Array.isArray(liab.credit_cards) ? liab.credit_cards.map((c: any) => ({ ...c })) : [];
      let left = invested_amount;
      for (const c of cards) { const take = Math.min(left, Number(c.outstanding) || 0); c.outstanding = (Number(c.outstanding) || 0) - take; left -= take; }
      await query(`UPDATE profiles SET liabilities = liabilities || $2::jsonb, updated_at = now() WHERE user_id = $1`, [req.userId, JSON.stringify({ credit_cards: cards })]);
    } else if (invested_type === 'loan_prepay') {
      const key = ['personal_loans', 'car_loans', 'education_loans', 'home_loans'].find((k) => Array.isArray(liab[k]) && liab[k].length);
      if (key) {
        const loans = liab[key].map((l: any, i: number) => (i === 0 ? { ...l, outstanding: Math.max(0, (Number(l.outstanding) || 0) - invested_amount) } : l));
        await query(`UPDATE profiles SET liabilities = liabilities || $2::jsonb, updated_at = now() WHERE user_id = $1`, [req.userId, JSON.stringify({ [key]: loans })]);
      }
    } else {
      const field: Record<string, string> = { stocks: 'stocks', ppf: 'ppf', epf: 'epf', nps: 'nps', fd: 'fd_total', tax_fd: 'fd_total', gold: 'gold', savings: 'savings_balance' };
      const key = field[invested_type];
      await setAssets({ [key]: cur(key) + invested_amount });
      if (invested_type === 'ppf') await setTax({ ppf_annual: (Number(td.ppf_annual) || 0) + invested_amount });
      if (invested_type === 'nps' && action.rule_id === 'ACT-006') await setTax({ nps_80ccd1b_annual: (Number(td.nps_80ccd1b_annual) || 0) + invested_amount });
    }
  }

  // D-100: a move with a rupee target is only done when the reported total reaches it.
  const prog = invested_amount ? applyProgress(action.target_amount, Number(action.progress_amount) || 0, invested_amount) : { done: true, progress: Number(action.progress_amount) || 0, remaining: 0, pct: 100 };
  if (!prog.done) {
    await query(`UPDATE actions SET status = 'in_progress', progress_amount = $3 WHERE action_id = $1 AND user_id = $2`, [req.params.id, req.userId, prog.progress]);
    await remember(req.userId!, 'action_progress', `Progress: ${action.title}`,
      `User put ₹${Math.round(invested_amount! / 100).toLocaleString('en-IN')} towards "${action.title}" on ${new Date().toISOString().slice(0, 10)} (${prog.pct}% of the target; ₹${Math.round(prog.remaining / 100).toLocaleString('en-IN')} to go).`);
    const result = await recalculateAndStoreScore(req.userId!, 'action_progress');
    const new_rules = await syncActions(req.userId!).catch(() => [] as string[]);
    const updated = await one(`SELECT * FROM actions WHERE action_id = $1`, [req.params.id]);
    return res.json({ action: withProgress(updated), partial: true, progress_pct: prog.pct, remaining: prog.remaining,
      score: result?.score ?? null, rewards_new: [], actions: await listActions(req.userId!), new_rules });
  }

  await query(
    `UPDATE actions SET status = 'done', completed_at = now(), progress_amount = GREATEST(progress_amount, COALESCE(target_amount, 0)) WHERE action_id = $1 AND user_id = $2`,
    [req.params.id, req.userId]
  );
  await remember(req.userId!, 'action_completed', `Completed: ${action.title}`,
    `User completed "${action.title}" (${action.category}) on ${new Date().toISOString().slice(0, 10)}.` +
    (invested_amount && invested_type ? ` They reported ${invested_type.replace('_', ' ')} of ₹${Math.round(invested_amount / 100).toLocaleString('en-IN')}.` : ''));
  trackFirst(req.userId, 'first_move_done', { rule: action.rule_id });
  track(req.userId, 'move_done', { rule: action.rule_id });
  const result = await recalculateAndStoreScore(req.userId!, 'action_complete');

  const updated = await one(`SELECT * FROM actions WHERE action_id = $1`, [req.params.id]);
  // A cleared level earns a scratch card (D-85).
  const rewards_new = await syncRewards(req.userId!).catch(() => []);
  // D-100: re-plan the moves from the updated profile so the next steps are current.
  const new_rules = await syncActions(req.userId!).catch(() => [] as string[]);
  res.json({ action: withProgress(updated), partial: false, score: result?.score ?? null, rewards_new, actions: await listActions(req.userId!), new_rules });
});

// GET /actions/stats/summary — streak + completion stats
actionsRouter.get('/stats/summary', async (req: AuthedRequest, res) => {
  const stats = await one(
    `SELECT COUNT(*) FILTER (WHERE status = 'done')::int AS done,
            COUNT(*) FILTER (WHERE status IN ('pending','in_progress'))::int AS open,
            COUNT(*) FILTER (WHERE status = 'done' AND completed_at > date_trunc('month', now()))::int AS done_this_month
       FROM actions WHERE user_id = $1`,
    [req.userId]
  );
  res.json(stats);
});
