// Weekly check-in (D-73). The #1–2 reasons people said they'd come back (survey: dream progress 13/20, weekly
// check-in 13/20). Once a week: "Did you put ₹X aside?" → the dream's saved amount moves, the streak grows.
// One row per user per week (Monday-start, India time). Re-submitting in the same week edits that week's answer.
import { query, one } from '../db';
import { runBrain } from './brain';
import { scheduleBrainTick } from './brain/autopilot';
import { track } from './analytics';

const IST_MS = 330 * 60_000;

/** Monday (YYYY-MM-DD) of the week containing `d`, in India time. */
export function weekStart(d: Date = new Date()): string {
  const ist = new Date(d.getTime() + IST_MS);
  const dow = (ist.getUTCDay() + 6) % 7; // Mon=0 … Sun=6
  ist.setUTCDate(ist.getUTCDate() - dow);
  return ist.toISOString().slice(0, 10);
}
export function prevWeek(week: string, n = 1): string {
  const d = new Date(`${week}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 7 * n); return d.toISOString().slice(0, 10);
}

/**
 * Consecutive weeks with saved=true, ending this week (if answered) or last week (if this week isn't answered
 * yet — the streak isn't broken until the week is over). A "no" week or a missing week ends the streak.
 */
export function computeStreak(rows: { week: string; saved: boolean }[], current: string): number {
  const byWeek = new Map(rows.map((r) => [r.week, r.saved]));
  let w = byWeek.has(current) ? current : prevWeek(current);
  let streak = 0;
  while (byWeek.get(w) === true) { streak++; w = prevWeek(w); }
  return streak;
}
export function bestStreak(rows: { week: string; saved: boolean }[]): number {
  const saved = new Set(rows.filter((r) => r.saved).map((r) => r.week));
  let best = 0;
  for (const w of saved) {
    if (saved.has(prevWeek(w))) continue; // not the start of a run
    let n = 0, x = w;
    while (saved.has(x)) { n++; const d = new Date(`${x}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 7); x = d.toISOString().slice(0, 10); }
    best = Math.max(best, n);
  }
  return best;
}
/** Monthly plan money → a weekly amount (rounded to ₹10). */
export function weeklyFromMonthly(monthlyPaise: number): number {
  return Math.round((monthlyPaise * 12) / 52 / 1000) * 1000;
}

export async function checkinState(userId: string) {
  const week = weekStart();
  const rows = await query<{ week: string; saved: boolean; amount: string; goal_id: string | null }>(
    `SELECT to_char(week_start,'YYYY-MM-DD') AS week, saved, amount, goal_id FROM weekly_checkins
      WHERE user_id = $1 AND week_start >= $2::date ORDER BY week_start DESC`, [userId, prevWeek(week, 104)]);
  const parsed = rows.map((r) => ({ week: r.week, saved: r.saved, amount: Number(r.amount) || 0, goal_id: r.goal_id }));
  const brain = await runBrain(userId).catch(() => null);
  const goals = (brain?.plan.items || [])
    .filter((it) => !it.virtual && it.status !== 'achieved')
    .map((it) => ({ id: it.id, name: it.name, weekly: weeklyFromMonthly(it.allocated || it.need), progressPct: it.adjustedTarget > 0 ? Math.min(100, Math.round((it.saved / it.adjustedTarget) * 100)) : 0 }));
  const weeklyTarget = goals.reduce((s, g) => s + g.weekly, 0);
  const done = parsed.find((r) => r.week === week) || null;
  const istDow = (new Date(Date.now() + IST_MS).getUTCDay() + 6) % 7;
  return {
    week, done, due: !done, nudge: !done && istDow >= 4, // Friday onwards → gentle reminder
    streak: computeStreak(parsed, week), best: bestStreak(parsed),
    weeklyTarget, goals, history: parsed.slice(0, 12),
  };
}

export async function submitCheckin(userId: string, input: { saved: boolean; amount?: number; goal_id?: string | null; note?: string }) {
  const week = weekStart();
  const amount = input.saved ? Math.max(0, Math.round(input.amount || 0)) : 0;
  let goalId = input.saved && amount > 0 ? input.goal_id || null : null;
  if (goalId) {
    const g = await one(`SELECT goal_id FROM goals WHERE goal_id = $1 AND user_id = $2`, [goalId, userId]);
    if (!g) goalId = null;
  }
  const prev = await one<{ amount: string; goal_id: string | null }>(
    `SELECT amount, goal_id FROM weekly_checkins WHERE user_id = $1 AND week_start = $2::date`, [userId, week]);
  // Undo last answer's contribution (edit in the same week), then apply the new one.
  if (prev?.goal_id && Number(prev.amount) > 0) {
    await query(`UPDATE goals SET current_amount = GREATEST(0, current_amount - $3), updated_at = now() WHERE goal_id = $1 AND user_id = $2`, [prev.goal_id, userId, Number(prev.amount)]);
  }
  if (goalId && amount > 0) {
    await query(`UPDATE goals SET current_amount = current_amount + $3, updated_at = now() WHERE goal_id = $1 AND user_id = $2`, [goalId, userId, amount]);
  }
  await query(
    `INSERT INTO weekly_checkins (user_id, week_start, saved, amount, goal_id, note) VALUES ($1, $2::date, $3, $4, $5, $6)
     ON CONFLICT (user_id, week_start) DO UPDATE SET saved = EXCLUDED.saved, amount = EXCLUDED.amount, goal_id = EXCLUDED.goal_id, note = EXCLUDED.note, updated_at = now()`,
    [userId, week, input.saved, amount, goalId, input.note?.slice(0, 200) || null]);
  // The reminder is no longer needed this week.
  await query(`UPDATE notifications SET status = 'read' WHERE user_id = $1 AND dedupe_key = $2`, [userId, `checkin:${week}`]).catch(() => {});
  track(userId, 'checkin', { saved: input.saved, amount });
  if (goalId) scheduleBrainTick(userId, 'checkin', 300);
  return checkinState(userId);
}

/** Cron helper: from Friday (IST) remind users with dreams who haven't checked in this week. Once per week. */
export async function remindCheckin(userId: string): Promise<boolean> {
  const week = weekStart();
  const istDow = (new Date(Date.now() + IST_MS).getUTCDay() + 6) % 7;
  if (istDow < 4) return false;
  const has = await one(`SELECT 1 FROM goals WHERE user_id = $1 LIMIT 1`, [userId]);
  const done = await one(`SELECT 1 FROM weekly_checkins WHERE user_id = $1 AND week_start = $2::date`, [userId, week]);
  if (!has || done) return false;
  await query(
    `INSERT INTO notifications (user_id, kind, category, severity, title, body, action_label, action_href, dedupe_key)
     VALUES ($1, 'checkin', 'goals', 'info', 'Your 2-minute weekly check-in', 'Did you put money aside for your dreams this week? Tap to log it and keep your streak going.', 'Check in', '/dashboard#checkin', $2)
     ON CONFLICT (user_id, dedupe_key) DO NOTHING`, [userId, `checkin:${week}`]);
  return true;
}
