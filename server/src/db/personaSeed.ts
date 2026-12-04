// Upsert one demo persona and give it a CLEAN slate. Shared by the seed:personas script and the one-tap demo
// login (/auth/demo), which re-seeds on every login so each visitor starts fresh and nobody's edits, chats,
// dreams or alerts leak to the next demo (Dec 2026: previously only the profile was reset).
import crypto from 'crypto';
import { query, one } from './index';
import { recalculateAndStoreScore } from '../services/profile';
import { ONBOARDING_DONE, Persona, defaultDreams } from './personas.data';
import { weekStart, prevWeek } from '../services/checkin';
import { GOAL_TYPES } from '../services/goals';
import { categorise } from '../adapters/aa';

// Tables keyed by user_id that we keep on reset (the user row itself, its profile (overwritten below), auth + audit).
const KEEP = new Set(['users', 'profiles', 'refresh_tokens', 'otp_codes', 'audit_log', 'consents', 'product_events']);

/** Deletes every row a persona owns in any table with a user_id column (except KEEP). Retries for FK order. */
export async function wipePersonaData(userId: string): Promise<number> {
  const tables = (await query<{ table_name: string }>(
    `SELECT DISTINCT table_name FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name = 'user_id'`)).map((r) => r.table_name).filter((t) => !KEEP.has(t));
  let pending = tables, wiped = 0;
  for (let pass = 0; pass < 4 && pending.length; pass++) {
    const failed: string[] = [];
    for (const t of pending) {
      try { await query(`DELETE FROM "${t.replace(/"/g, '')}" WHERE user_id = $1`, [userId]); wiped++; }
      catch { failed.push(t); }
    }
    pending = failed;
  }
  return wiped;
}

const addMonths = (n: number) => { const d = new Date(); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10); };
const day = (monthsAgo: number, d: number) => { const x = new Date(); x.setMonth(x.getMonth() - monthsAgo, Math.min(d, 28)); return x.toISOString().slice(0, 10); };

/** 3 months of realistic transactions from the persona's take-home and expenses (so spending levers + scan work). */
function demoTransactions(p: Persona) {
  const th = p.monthly_take_home, exp = Number(p.assets?.monthly_expenses) || Math.round(th * 0.6);
  const split: [string, string, number, number][] = [         // [category, description, share of expenses, day]
    ['rent', 'UPI RENT - LANDLORD', 0.32, 3], ['food_dining', 'SWIGGY ORDER', 0.09, 9], ['food_dining', 'ZOMATO', 0.06, 18],
    ['food_dining', 'BIGBASKET GROCERIES', 0.1, 12], ['shopping', 'AMAZON PAY', 0.08, 15], ['shopping', 'MYNTRA', 0.04, 24],
    ['utilities', 'ELECTRICITY BILL', 0.05, 7], ['utilities', 'AIRTEL POSTPAID', 0.03, 8], ['transport', 'UBER INDIA', 0.07, 20],
    ['entertainment', 'NETFLIX SUBSCRIPTION', 0.02, 5], ['entertainment', 'BOOKMYSHOW', 0.04, 26], ['health', 'PHARMEASY', 0.03, 22],
  ];
  const sip = Number(p.assets?.mutual_funds?.monthly_sip) || 0;
  const rows: { date: string; desc: string; amount: number; dir: 'debit' | 'credit'; cat: string }[] = [];
  for (let m = 3; m >= 1; m--) {
    rows.push({ date: day(m, 1), desc: 'SALARY CREDIT', amount: th, dir: 'credit', cat: 'salary' });
    const wobble = 1 + (m === 2 ? 0.06 : m === 1 ? -0.04 : 0);
    // Categorised by the same rules a real statement import uses.
    for (const [, desc, share, d] of split) rows.push({ date: day(m, d), desc, amount: Math.round(exp * share * wobble / 100) * 100, dir: 'debit', cat: categorise(desc) });
    if (sip > 0) rows.push({ date: day(m, 5), desc: 'SIP - MUTUAL FUND', amount: sip, dir: 'debit', cat: 'investments' });
  }
  return rows;
}

export async function upsertPersona(p: Persona): Promise<{ userId: string; score: number }> {
  const email = `${p.name.toLowerCase().replace(/[^a-z]/g, '.')}@demo.neodreams.in`;
  const user = await one<{ user_id: string }>(
    `INSERT INTO users (mobile, name, email, city, state, age, employment_type, risk_appetite,
        annual_gross_income, monthly_take_home, dependents_count, plan, plan_status, onboarding_status, language)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,'en')
     ON CONFLICT (mobile) DO UPDATE SET
        name=EXCLUDED.name, email=EXCLUDED.email, city=EXCLUDED.city, state=EXCLUDED.state, age=EXCLUDED.age,
        employment_type=EXCLUDED.employment_type, risk_appetite=EXCLUDED.risk_appetite,
        annual_gross_income=EXCLUDED.annual_gross_income, monthly_take_home=EXCLUDED.monthly_take_home,
        dependents_count=EXCLUDED.dependents_count, plan=EXCLUDED.plan, plan_status=EXCLUDED.plan_status,
        onboarding_status=EXCLUDED.onboarding_status, language='en', deleted_at=NULL,
        access_until=NULL, employer_id=NULL, work_email=NULL, work_email_verified=false
     RETURNING user_id`,
    [p.mobile, p.name, email, p.city, p.state, p.age, p.employment_type, p.risk_appetite,
      p.annual_gross_income, p.monthly_take_home, p.dependents_count, p.plan, p.plan_status, ONBOARDING_DONE]
  );
  const userId = user!.user_id;
  await wipePersonaData(userId);
  await query(
    `INSERT INTO profiles (user_id, assets, liabilities, insurance, tax_data, context)
     VALUES ($1,$2::jsonb,$3::jsonb,$4::jsonb,$5::jsonb,'{}'::jsonb)
     ON CONFLICT (user_id) DO UPDATE SET
        assets=EXCLUDED.assets, liabilities=EXCLUDED.liabilities,
        insurance=EXCLUDED.insurance, tax_data=EXCLUDED.tax_data, context='{}'::jsonb, updated_at=now()`,
    [userId, JSON.stringify(p.assets), JSON.stringify(p.liabilities), JSON.stringify(p.insurance), JSON.stringify(p.tax_data)]
  );

  // Dreams (goals) with some money already put aside.
  const dreams = p.dreams || defaultDreams(p);
  const goalIds: string[] = [];
  for (const d of dreams) {
    const g = await one<{ goal_id: string }>(
      `INSERT INTO goals (user_id, goal_type, name, target_amount, target_date, current_amount, monthly_contribution, meta)
       VALUES ($1,$2,$3,$4,$5,$6,0,$7) RETURNING goal_id`,
      [userId, d.goal_type, d.name, Math.round(d.target), addMonths(d.months), Math.round(d.saved || 0),
        JSON.stringify({ ...(GOAL_TYPES.find((t) => t.type === d.goal_type)?.defaultMeta || {}), kind: d.kind, priority: d.priority, source: 'demo' })]);
    goalIds.push(g!.goal_id);
  }

  // 3 months of transactions (de-dup fingerprints like a real import).
  for (const t of demoTransactions(p)) {
    const fp = crypto.createHash('sha256').update(`${userId}|${t.date}|${t.amount}|${t.dir}|${t.desc.toLowerCase()}`).digest('hex');
    await query(
      `INSERT INTO transactions (user_id, txn_date, description, amount, direction, category, source, fingerprint)
       VALUES ($1,$2,$3,$4,$5,$6,'demo',$7) ON CONFLICT DO NOTHING`, [userId, t.date, t.desc, t.amount, t.dir, t.cat, fp]);
  }

  // A check-in streak for previous weeks (this week left open so the demo can show the check-in).
  const streak = p.checkinStreak ?? 2;
  const nonSafety = dreams.findIndex((d) => d.kind !== 'safety');
  const gid = goalIds[nonSafety >= 0 ? nonSafety : 0] || null;
  const weekly = Math.round((p.monthly_take_home * 0.1 * 12) / 52 / 1000) * 1000;
  for (let i = 1; i <= streak; i++) {
    await query(`INSERT INTO weekly_checkins (user_id, week_start, saved, amount, goal_id) VALUES ($1, $2::date, true, $3, $4) ON CONFLICT DO NOTHING`,
      [userId, prevWeek(weekStart(), i), weekly, gid]);
  }

  const score = await recalculateAndStoreScore(userId, 'seed_persona');
  return { userId, score: score?.score ?? 0 };
}
