// CA workspace (D-100): everything a Chartered Accountant needs to look after the clients linked to them —
// a practice dashboard, filing stages, private notes, a what-if tax computation, reports, nudges and the tax calendar.
// Pure helpers at the top (tested in test/caworkspace.test.ts); DB helpers below.
// Legality (ICAI, CLAUDE.md §11): a private user ↔ own-CA tool — no CA discovery, listing or fees through NeoDreams.
import { query, one } from '../db';
import { decryptText, encryptText } from './encryption';
import { loadProfileData } from './profile';
import { assembleFilingInputs, prepareFiling, FilingInputs } from './taxFiling';
import { currentFY } from './tax';
import { publish } from './realtime';
import { sendPush } from '../adapters/push';
import { inrIN } from '../lib/money';

// ── Filing stages (one per client link) ──────────────────────────────
export const CA_STAGES = [
  { key: 'documents', label: 'Collecting documents' },
  { key: 'computing', label: 'Computing tax' },
  { key: 'client_review', label: 'Client reviewing' },
  { key: 'filed', label: 'ITR filed' },
  { key: 'verified', label: 'E-verified' },
] as const;
export type CaStage = typeof CA_STAGES[number]['key'];
export const isStage = (s: string): s is CaStage => CA_STAGES.some((x) => x.key === s);

// ── Nudges: one tap sends the client an alert + push, and drops a line in the chat ──
export const NUDGE_TOPICS = [
  { key: 'upload_docs', label: 'Upload the documents I asked for', href: '/records', glyph: 'upload' },
  { key: 'review_computation', label: 'Review your tax computation', href: '/tax?tab=ca', glyph: 'calculator' },
  { key: 'reply_chat', label: 'Reply to my message', href: '/advisor/thread', glyph: 'chat' },
  { key: 'advance_tax', label: 'Pay your advance tax instalment', href: '/tax', glyph: 'calendar' },
  { key: 'everify', label: 'E-verify your ITR (within 30 days of filing)', href: '/file/self', glyph: 'check' },
  { key: 'deductions', label: 'Send proofs for your deductions (80C / 80D / HRA)', href: '/records', glyph: 'receipt' },
  { key: 'custom', label: 'Something else — see my note', href: '/advisor/thread', glyph: 'bell' },
] as const;
export type NudgeTopic = typeof NUDGE_TOPICS[number]['key'];
export const NUDGE_COOLDOWN_MIN = 10;

/** Pure: can this link be nudged again yet? (one nudge per 10 minutes per client, so a CA can't spam). */
export function nudgeAllowed(lastNudgeAt: Date | string | null | undefined, now = new Date()): { ok: boolean; waitMin: number } {
  if (!lastNudgeAt) return { ok: true, waitMin: 0 };
  const mins = (now.getTime() - new Date(lastNudgeAt).getTime()) / 60000;
  return mins >= NUDGE_COOLDOWN_MIN ? { ok: true, waitMin: 0 } : { ok: false, waitMin: Math.ceil(NUDGE_COOLDOWN_MIN - mins) };
}

// ── The tax calendar a CA works to (individuals; non-audit unless marked) ──
const CALENDAR: { m: number; d: number; label: string; who: string }[] = [
  { m: 6, d: 15, label: 'Advance tax — 1st instalment (15%)', who: 'Business income, or tax over ₹10,000 after TDS' },
  { m: 6, d: 15, label: 'Form 16 from employers (by 15 June)', who: 'Salaried clients' },
  { m: 7, d: 31, label: 'ITR due date (non-audit)', who: 'Salaried and most individuals' },
  { m: 9, d: 15, label: 'Advance tax — 2nd instalment (45%)', who: 'Business income, or tax over ₹10,000 after TDS' },
  { m: 9, d: 30, label: 'Tax audit report due', who: 'Clients needing a 44AB audit' },
  { m: 10, d: 31, label: 'ITR due date (audit cases)', who: 'Clients with a tax audit' },
  { m: 12, d: 15, label: 'Advance tax — 3rd instalment (75%)', who: 'Business income, or tax over ₹10,000 after TDS' },
  { m: 12, d: 31, label: 'Belated / revised ITR — last date', who: 'Anyone who missed 31 July or needs a correction' },
  { m: 3, d: 15, label: 'Advance tax — 4th instalment (100%)', who: 'Business income, or tax over ₹10,000 after TDS (44AD/ADA: full amount)' },
  { m: 3, d: 31, label: 'Last day for tax-saving investments (80C, 80D, NPS)', who: 'Old-regime clients' },
];

/** Pure: the next `n` deadlines from `now`, with days left. Dates are rolled into the right year. */
export function upcomingDeadlines(now = new Date(), n = 5) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const items = CALENDAR.map((c) => {
    let y = now.getUTCFullYear();
    let t = Date.UTC(y, c.m - 1, c.d);
    if (t < today) { y += 1; t = Date.UTC(y, c.m - 1, c.d); }
    return { date: new Date(t).toISOString().slice(0, 10), label: c.label, who: c.who, daysLeft: Math.round((t - today) / 86400000) };
  });
  return items.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, n);
}

// ── What-if computation: the CA adjusts figures and sees both regimes instantly (nothing is saved) ──
export const WHATIF_FIELDS: { key: keyof FilingInputs; label: string; group: 'income' | 'deduction' | 'paid' | 'loss' }[] = [
  { key: 'grossSalary', label: 'Salary (gross, Form 16)', group: 'income' },
  { key: 'interestIncome', label: 'Interest (savings + FD)', group: 'income' },
  { key: 'housePropertyIncome', label: 'House property (net; negative = loss)', group: 'income' },
  { key: 'otherIncome', label: 'Other sources (dividends etc.)', group: 'income' },
  { key: 'businessIncome', label: 'Business / profession profit', group: 'income' },
  { key: 'depreciation', label: 'Depreciation (business)', group: 'income' },
  { key: 'stcgEquity', label: 'STCG — equity (111A)', group: 'income' },
  { key: 'ltcgEquity', label: 'LTCG — equity (112A)', group: 'income' },
  { key: 'otherCapitalGains', label: 'STCG — non-equity (slab)', group: 'income' },
  { key: 'ltcgOther', label: 'LTCG — non-equity (112)', group: 'income' },
  { key: 'ded80C', label: '80C', group: 'deduction' },
  { key: 'ded80CCD1B', label: '80CCD(1B) NPS', group: 'deduction' },
  { key: 'ded80D', label: '80D health insurance', group: 'deduction' },
  { key: 'ded24b', label: '24(b) home-loan interest', group: 'deduction' },
  { key: 'ded80G', label: '80G donations', group: 'deduction' },
  { key: 'ded80TTA', label: '80TTA savings interest', group: 'deduction' },
  { key: 'ded80E', label: '80E education-loan interest', group: 'deduction' },
  { key: 'hraExempt', label: 'HRA exemption', group: 'deduction' },
  { key: 'employerNps', label: 'Employer NPS 80CCD(2)', group: 'deduction' },
  { key: 'stcl', label: 'Short-term capital loss (this year)', group: 'loss' },
  { key: 'ltcl', label: 'Long-term capital loss (this year)', group: 'loss' },
  { key: 'broughtFwdSTCL', label: 'Brought-forward STCL', group: 'loss' },
  { key: 'broughtFwdLTCL', label: 'Brought-forward LTCL', group: 'loss' },
  { key: 'broughtFwdHPLoss', label: 'Brought-forward house-property loss', group: 'loss' },
  { key: 'broughtFwdBusinessLoss', label: 'Brought-forward business loss', group: 'loss' },
  { key: 'tdsSalary', label: 'TDS on salary', group: 'paid' },
  { key: 'tdsOther', label: 'TDS on other income', group: 'paid' },
  { key: 'advanceTax', label: 'Advance / self-assessment tax paid', group: 'paid' },
];
const MAX = 1e14; // ₹1,000 crore in paise — sanity cap

/** Pure: apply the CA's overrides (paise) on top of the client's computed inputs. Unknown keys are ignored. */
export function applyWhatIf(base: FilingInputs, overrides: Record<string, unknown>): FilingInputs {
  const out: any = { ...base };
  for (const f of WHATIF_FIELDS) {
    if (!(f.key in overrides)) continue;
    const v = Math.round(Number(overrides[f.key as string]));
    if (!Number.isFinite(v)) continue;
    const signed = f.key === 'housePropertyIncome';
    out[f.key] = Math.max(signed ? -MAX : 0, Math.min(MAX, v));
  }
  return out as FilingInputs;
}

/** Pure: compute both regimes for the (adjusted) inputs and say what changed versus the client's own figures. */
export function whatIfReturn(base: FilingInputs, overrides: Record<string, unknown>, fy = currentFY()) {
  const before = prepareFiling(base, fy);
  const inputs = applyWhatIf(base, overrides);
  const after = prepareFiling(inputs, fy);
  const pick = (f: any) => (f.recommendedRegime === 'old' ? f.old : f.new);
  const changed = WHATIF_FIELDS.filter((f) => Number((inputs as any)[f.key] || 0) !== Number((base as any)[f.key] || 0))
    .map((f) => ({ key: f.key, label: f.label, from: Number((base as any)[f.key] || 0), to: Number((inputs as any)[f.key] || 0) }));
  return {
    fy, inputs, changed,
    before: { regime: before.recommendedRegime, totalTax: pick(before).totalTax, refundOrPayable: pick(before).refundOrPayable, form: before.form.code },
    after: { ...after, inputs },
    deltaTax: pick(after).totalTax - pick(before).totalTax,
  };
}

/** Pure: a short message the CA can send the client about the adjusted computation. */
export function whatIfSummary(r: ReturnType<typeof whatIfReturn>): string {
  const rec = r.after.recommendedRegime === 'old' ? r.after.old : r.after.new;
  const lines = [
    `I've worked out your tax for FY ${r.fy} with a few adjustments:`,
    ...r.changed.map((c) => `• ${c.label}: ${inrIN(c.from)} → ${inrIN(c.to)}`),
    `Best regime: ${r.after.recommendedRegime === 'old' ? 'Old' : 'New'} · ITR form: ${r.after.form.code}`,
    `Total tax: ${inrIN(rec.totalTax)} (${r.deltaTax === 0 ? 'no change' : r.deltaTax < 0 ? `${inrIN(-r.deltaTax)} less than before` : `${inrIN(r.deltaTax)} more than before`})`,
    rec.refundOrPayable >= 0 ? `Refund due: ${inrIN(rec.refundOrPayable)}` : `Tax still to pay: ${inrIN(-rec.refundOrPayable)}`,
  ];
  return lines.join('\n');
}

// ── DB helpers ───────────────────────────────────────────────────────

/** Practice dashboard: one row per client with what the CA needs to triage — unread, open requests, stage, tax. */
export async function caDashboard(caId: string) {
  const links = await query<any>(
    `SELECT l.link_id, l.status, l.initiated_by, l.created_at, l.stage, l.last_nudge_at, l.itr_checklist,
            u.user_id, u.name, u.city, u.employment_type, u.last_active_at,
            (SELECT COUNT(*)::int FROM ca_messages m WHERE m.link_id = l.link_id AND m.sender = 'user' AND m.read_at IS NULL) AS unread,
            (SELECT MAX(created_at) FROM ca_messages m WHERE m.link_id = l.link_id) AS last_message_at,
            (SELECT COUNT(*)::int FROM ca_doc_requests r WHERE r.link_id = l.link_id AND r.status <> 'fulfilled') AS open_requests,
            (SELECT COUNT(*)::int FROM ca_documents d WHERE d.link_id = l.link_id) AS documents
       FROM ca_client_links l JOIN users u ON u.user_id = l.user_id
      WHERE l.ca_id = $1 AND l.status IN ('pending','active') AND u.deleted_at IS NULL
      ORDER BY l.status DESC, l.created_at DESC`, [caId]);
  const rows = [];
  for (const l of links) {
    let tax: any = null;
    if (l.status === 'active') {
      const p = await loadProfileData(l.user_id).catch(() => null);
      if (p) {
        const f = prepareFiling(assembleFilingInputs(p), currentFY());
        const rec = f.recommendedRegime === 'old' ? f.old : f.new;
        tax = { form: f.form.code, regime: f.recommendedRegime, totalTax: rec.totalTax, refundOrPayable: rec.refundOrPayable, needsCA: !!f.needsCA?.required };
      }
    }
    const received = Object.values(l.itr_checklist || {}).filter((v: any) => v?.received).length;
    rows.push({
      link_id: l.link_id, status: l.status, initiated_by: l.initiated_by, since: l.created_at,
      name: l.name || 'Client', city: l.city || '', employment_type: l.employment_type || '',
      stage: isStage(l.stage) ? l.stage : 'documents', unread: l.unread, open_requests: l.open_requests, documents: l.documents,
      checklist_received: received, last_message_at: l.last_message_at, last_active_at: l.last_active_at, last_nudge_at: l.last_nudge_at, tax,
    });
  }
  const active = rows.filter((r) => r.status === 'active');
  return {
    clients: rows,
    totals: {
      active: active.length, pending: rows.length - active.length,
      unread: active.reduce((s, r) => s + r.unread, 0), openRequests: active.reduce((s, r) => s + r.open_requests, 0),
      byStage: Object.fromEntries(CA_STAGES.map((s) => [s.key, active.filter((r) => r.stage === s.key).length])),
      refunds: active.filter((r) => r.tax && r.tax.refundOrPayable > 0).length,
      payable: active.filter((r) => r.tax && r.tax.refundOrPayable < 0).length,
    },
    deadlines: upcomingDeadlines(),
  };
}

export async function setStage(linkId: string, stage: CaStage) {
  await query(`UPDATE ca_client_links SET stage = $2, updated_at = now() WHERE link_id = $1`, [linkId, stage]);
}
export async function getNotes(linkId: string): Promise<string> {
  const r = await one<{ ca_notes: string | null }>(`SELECT ca_notes FROM ca_client_links WHERE link_id = $1`, [linkId]);
  return r?.ca_notes ? decryptText(r.ca_notes) : '';
}
export async function saveNotes(linkId: string, notes: string) {
  await query(`UPDATE ca_client_links SET ca_notes = $2, updated_at = now() WHERE link_id = $1`, [linkId, notes ? encryptText(notes.slice(0, 8000)) : null]);
}

/** Nudge: an urgent alert + a push to the client's phone + a line in the chat. Rate-limited per link. */
export async function nudgeClient(link: { link_id: string; user_id: string; last_nudge_at?: any }, caName: string, topic: NudgeTopic, note?: string) {
  const allowed = nudgeAllowed(link.last_nudge_at);
  if (!allowed.ok) { const e: any = new Error(`You nudged this client a moment ago. You can nudge again in ${allowed.waitMin} min.`); e.code = 'too_soon'; throw e; }
  const t = NUDGE_TOPICS.find((x) => x.key === topic) || NUDGE_TOPICS[NUDGE_TOPICS.length - 1];
  const href = t.href === '/advisor/thread' ? `/advisor/thread?id=${link.link_id}` : t.href;
  const title = `${caName || 'Your CA'} needs you: ${t.label.toLowerCase()}`;
  const body = (note?.trim() ? note.trim().slice(0, 300) : t.label) + '';
  await query(
    `INSERT INTO notifications (user_id, kind, category, severity, title, body, action_label, action_href, dedupe_key)
     VALUES ($1,'ca_nudge','tax','urgent',$2,$3,'Take a look',$4,$5)
     ON CONFLICT (user_id, dedupe_key) DO UPDATE SET status = 'unread', body = EXCLUDED.body, title = EXCLUDED.title, created_at = now()`,
    [link.user_id, title.slice(0, 180), body, href.slice(0, 80), `ca_nudge:${link.link_id}:${Date.now()}`]);
  await query(`INSERT INTO ca_messages (link_id, sender, body) VALUES ($1,'ca',$2)`, [link.link_id, encryptText(`Reminder: ${t.label}${note?.trim() ? `\n${note.trim().slice(0, 300)}` : ''}`)]);
  await query(`UPDATE ca_client_links SET last_nudge_at = now() WHERE link_id = $1`, [link.link_id]);
  const tokens = await query<{ token: string }>(`SELECT token FROM device_tokens WHERE user_id = $1`, [link.user_id]).catch(() => []);
  const pushed = tokens.length ? await sendPush(tokens.map((x) => x.token), title, body).catch(() => 0) : 0;
  publish(link.user_id);
  return { ok: true, topic: t.key, pushed };
}
