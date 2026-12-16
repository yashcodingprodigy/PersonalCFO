'use client';

import { useEffect, useState } from 'react';
import { get, patch, post } from '@/lib/api';
import { rupeesToPaise, groupDigits, inr } from '@/lib/format';
import { LoadingScreen } from '@/components/Skeleton';
import { LevelMap, buildLevels } from '@/components/actions/LevelMap';
import { ScratchCardModal, Reward } from '@/components/rewards/ScratchCard';
import { Glyph } from '@/components/Glyph';

// Sarcastic captions that rotate while the action plan loads.
const LOADING_QUIPS = [
  'Rounding up ways to make you richer…',
  'Finding money you forgot you had…',
  'Ranking your to-dos so you don’t have to…',
  'Doing the boring finance bit for you…',
  'Negotiating with your spreadsheet…',
  'Bribing your future self to save more…',
  'Alphabetising your excuses… almost done…',
];

const DIFF_STYLE: Record<string, string> = {
  easy: 'bg-mint-100 text-pine-800',
  medium: 'bg-signal-amber/10 text-signal-amber',
  hard: 'bg-signal-red/10 text-signal-red',
};
const PRIORITY_STYLE: Record<string, string> = {
  high: 'bg-signal-red/10 text-signal-red',
  medium: 'bg-signal-amber/10 text-signal-amber',
  low: 'bg-paper-100 text-ink-soft',
};
const PRIORITY_LABEL: Record<string, string> = { high: 'High priority', medium: 'Medium', low: 'Low priority' };

// Which "what did you do" options apply per action category.
const TYPE_OPTIONS: Record<string, { value: string; label: string }[]> = {
  investment: [
    { value: 'index_fund', label: 'Index fund' },
    { value: 'mutual_fund', label: 'Mutual fund' },
    { value: 'stocks', label: 'Stocks' },
    { value: 'nps', label: 'NPS' },
    { value: 'ppf', label: 'PPF' },
    { value: 'gold', label: 'Gold (SGB / ETF)' },
    { value: 'fd', label: 'Fixed deposit' },
  ],
  savings: [
    { value: 'savings', label: 'Savings account' },
    { value: 'fd', label: 'Fixed deposit' },
  ],
  insurance: [
    { value: 'term_insurance', label: 'Term life cover (sum assured)' },
    { value: 'health_insurance', label: 'Health cover (sum insured)' },
  ],
  // D-100: tax and debt moves can be reported too
  tax: [
    { value: 'elss', label: 'ELSS tax-saver fund (80C)' },
    { value: 'ppf', label: 'PPF (80C)' },
    { value: 'nps', label: 'NPS Tier-1' },
    { value: 'tax_fd', label: '5-year tax-saver FD (80C)' },
  ],
  debt: [
    { value: 'card_paydown', label: 'Paid down my credit card' },
    { value: 'loan_prepay', label: 'Prepaid a loan' },
  ],
};

export default function ActionsPage() {
  const [actions, setActions] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState<'open' | 'done' | 'all'>('open');
  const [priority, setPriority] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'points'>('priority');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const [celebrate, setCelebrate] = useState(0);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [scratch, setScratch] = useState<Reward | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);   // D-100: rule ids that appeared after the last update
  const loadRewards = () => get('/rewards').then((r: any) => setRewards(r.rewards || [])).catch(() => {});

  // confirmation flow state
  const [confirm, setConfirm] = useState<{ id: string; step: 'ask' | 'details' } | null>(null);
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const [a, s] = await Promise.all([get('/actions'), get('/actions/stats/summary')]);
    setActions(a); setStats(s);
  }
  useEffect(() => { load().catch(() => {}).finally(() => setLoading(false)); loadRewards(); }, []);

  function flash(m: string) { setToast(m); setTimeout(() => setToast(''), 4000); }

  function startDone(a: any) {
    setConfirm({ id: a.action_id, step: 'ask' });
    // Pre-fill what's left of the target so "I did all of it" is one tap.
    const left = a.target_amount ? Math.max(0, Number(a.target_amount) - Number(a.progress_amount || 0)) : 0;
    setAmount(left ? String(Math.round(left / 100)) : ''); setType((TYPE_OPTIONS[a.category]?.[0]?.value) || '');
  }

  async function confirmYes(a: any) {
    const opts = TYPE_OPTIONS[a.category];
    if (opts && opts.length) { setConfirm({ id: a.action_id, step: 'details' }); return; }
    await complete(a, {});
  }

  async function complete(a: any, body: any) {
    setBusy(true);
    try {
      const res = await post(`/actions/${a.action_id}/complete`, body);
      // D-100: the server re-plans the moves from the updated profile — show the fresh list.
      if (Array.isArray(res.actions)) setActions(res.actions);
      else setActions((prev) => prev.map((x) => (x.action_id === a.action_id ? { ...x, ...res.action } : x)));
      setConfirm(null); setOpenId(null);
      const added: string[] = res.new_rules || [];
      setFresh(added);
      const newNote = added.length ? ` ${added.length} new next step${added.length > 1 ? 's' : ''} added from your updated profile.` : '';
      if (res.partial) {
        // Part done: the level fills partly, no level-up yet.
        flash(`Nice — ${res.progress_pct}% of this move done. ${inr(res.remaining)} to go; add the rest from the same move when you can.${newNote}`);
      } else {
        // Level up: the finished action becomes a star and the pin moves to the next level.
        const next = buildLevels(Array.isArray(res.actions) ? res.actions : actions.map((x) => (x.action_id === a.action_id ? { ...x, status: 'done', completed_at: new Date().toISOString() } : x)));
        const nextCur = next.find((l) => !l.done);
        setCelebrate((c) => c + 1); setLevelUp(nextCur ? nextCur.n : next.length);
        setTimeout(() => setLevelUp(null), 3200);
        // A cleared level earns a scratch card (D-85): show it right after the level-up banner.
        const won: Reward[] = res.rewards_new || [];
        if (won.length) { setRewards((prev) => [...won, ...prev.filter((p) => !won.some((w) => w.level === p.level))]); setTimeout(() => setScratch(won[won.length - 1]), 1500); }
        flash((body.invested_amount ? 'Marked done — added to your profile and your score has been updated.' : 'Marked done — your score has been updated.') + newNote);
      }
      get('/actions/stats/summary').then(setStats).catch(() => {});
    } catch (e: any) { flash(e.message); } finally { setBusy(false); }
  }

  async function skip(id: string) {
    const updated = await patch(`/actions/${id}/status`, { status: 'skipped' });
    if (Array.isArray(updated.actions)) { setActions(updated.actions); setFresh(updated.new_rules || []); }
    else setActions((prev) => prev.map((a) => (a.action_id === id ? { ...a, ...updated } : a)));
    setConfirm(null);
  }

  let visible = actions.filter((a) =>
    status === 'all' ? true : status === 'done' ? a.status === 'done' : ['pending', 'in_progress', 'deferred'].includes(a.status)
  );
  if (priority !== 'all') visible = visible.filter((a) => (a.priority || 'medium') === priority);
  const prRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  visible = [...visible].sort((x, y) =>
    sortBy === 'points'
      ? y.impact_score - x.impact_score
      : (prRank[x.priority || 'medium'] - prRank[y.priority || 'medium']) || (y.impact_score - x.impact_score)
  );

  function pick(id: string) {
    const a = actions.find((x) => x.action_id === id); if (!a) return;
    if (a.status === 'done' && status === 'open') setStatus('all');
    if (a.status !== 'done' && status === 'done') setStatus('open');
    setPriority('all'); setOpenId(id);
    setTimeout(() => document.getElementById(`action-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  }

  return (
    <div className="space-y-6">
      {levelUp != null && (
        <div className="fixed inset-x-0 top-24 z-[70] flex justify-center pointer-events-none">
          <div className="pw-levelup rounded-3xl px-8 py-5 text-center text-white shadow-2xl" style={{ background: 'linear-gradient(135deg,#16544B,#2FBC9B)' }}>
            <p className="text-[11px] font-extrabold uppercase tracking-[.3em] text-mint-100">Level up!</p>
            <p className="font-display text-4xl font-bold mt-1">★ Level {levelUp}</p>
            <p className="text-xs text-white/80 mt-1 inline-flex items-center gap-1">Nice — your score just moved. <Glyph name="ticket" size={16} tone="dark" /> You won a scratch card!</p>
          </div>
        </div>
      )}
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium">Action plan</h1>
          <p className="text-sm text-ink-soft mt-1">Clear steps to improve your money — most important first.</p>
        </div>
        {stats && (
          <div className="flex gap-6 text-center">
            <div><p className="font-display text-2xl font-semibold">{stats.done_this_month}</p><p className="text-[11px] text-ink-faint uppercase tracking-wider font-bold">done this month</p></div>
            <div><p className="font-display text-2xl font-semibold">{stats.open}</p><p className="text-[11px] text-ink-faint uppercase tracking-wider font-bold">open</p></div>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
      <div className="space-y-6 min-w-0">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex gap-2">
          {(['open', 'done', 'all'] as const).map((f) => (
            <button key={f} onClick={() => setStatus(f)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize transition-colors ${status === f ? 'bg-pine-900 text-white' : 'bg-white border border-paper-200 text-ink-soft hover:border-pine-600'}`}>{f}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider font-bold text-ink-faint">Priority</span>
          {(['all', 'high', 'medium', 'low'] as const).map((f) => (
            <button key={f} onClick={() => setPriority(f)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${priority === f ? 'bg-pine-900 text-white' : 'bg-white border border-paper-200 text-ink-soft hover:border-pine-600'}`}>{f}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider font-bold text-ink-faint">Sort</span>
          <button onClick={() => setSortBy('priority')} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${sortBy === 'priority' ? 'bg-pine-900 text-white' : 'bg-white border border-paper-200 text-ink-soft hover:border-pine-600'}`}>Priority</button>
          <button onClick={() => setSortBy('points')} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${sortBy === 'points' ? 'bg-pine-900 text-white' : 'bg-white border border-paper-200 text-ink-soft hover:border-pine-600'}`}>Points</button>
        </div>
      </div>

      {toast && <div className="rounded-xl bg-mint-100 text-pine-800 text-sm font-semibold px-4 py-3">{toast}</div>}

      <div className="relative min-h-[60vh]">
        <LoadingScreen loading={loading} quips={LOADING_QUIPS} />
        {!loading && (
        <div className="space-y-4 pw-page-in">
        {visible.length === 0 && (
          <div className="card p-10 text-center text-sm text-ink-soft">
            {status === 'open' ? 'Nothing here with these filters. Your plan is on track — new actions appear as your data changes.' : 'Nothing here yet.'}
          </div>
        )}
        {visible.map((a) => {
          const opts = TYPE_OPTIONS[a.category];
          const isInsurance = a.category === 'insurance';
          return (
            <article key={a.action_id} id={`action-${a.action_id}`} className={`card overflow-hidden ${a.status === 'done' ? 'opacity-60' : ''}`}>
              <button className="w-full text-left p-5" onClick={() => setOpenId(openId === a.action_id ? null : a.action_id)}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${a.status === 'done' ? 'bg-signal-green border-signal-green text-white' : 'border-paper-200'}`}>
                      {a.status === 'done' && <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z" /></svg>}
                    </span>
                    <div>
                      <h2 className={`text-sm font-bold ${a.status === 'done' ? 'line-through' : ''}`}>{a.title}
                        {fresh.includes(a.rule_id) && a.status !== 'done' && <span className="ml-2 chip bg-mint-500 text-pine-950 text-[10px] align-middle">New</span>}</h2>
                      <p className="text-xs text-ink-soft mt-1">{a.impact_text}</p>
                      {a.status !== 'done' && a.target_amount > 0 && a.progress_amount > 0 && (
                        <div className="mt-2.5 max-w-sm">
                          <div className="flex justify-between text-[11px] font-semibold"><span className="text-pine-800">{inr(a.progress_amount)} of {inr(a.target_amount)} done</span><span className="text-ink-faint">{a.progress_pct}%</span></div>
                          <div className="h-2 mt-1 rounded-full bg-paper-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${a.progress_pct}%`, background: 'linear-gradient(90deg,#FFE08A,#FFB547)' }} /></div>
                        </div>
                      )}
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <span className={`chip ${PRIORITY_STYLE[a.priority || 'medium']}`}>{PRIORITY_LABEL[a.priority || 'medium']}</span>
                        <span className={`chip ${DIFF_STYLE[a.difficulty]}`}>{a.difficulty}</span>
                        <span className="chip bg-paper-100 text-ink-soft capitalize">{a.category}</span>
                        <span className="chip bg-mint-100 text-pine-800">+{a.impact_score} score pts</span>
                        {a.deadline && <span className="chip bg-signal-amber/10 text-signal-amber">deadline {new Date(a.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
                        {a.months_pending >= 2 && a.status === 'pending' && (
                          <span className="chip bg-signal-red/10 text-signal-red">pending {a.months_pending} months</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <svg className={`shrink-0 mt-1 transition-transform ${openId === a.action_id ? 'rotate-180' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6 1.4-1.4Z" /></svg>
                </div>
              </button>

              {openId === a.action_id && (
                <div className="px-5 pb-5 ml-8">
                  <p className="text-sm text-ink-soft leading-relaxed whitespace-pre-line border-t border-paper-100 pt-4">{a.body}</p>

                  {a.status !== 'done' && confirm?.id !== a.action_id && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button onClick={() => startDone(a)} className="btn-primary !py-2 !px-5 text-xs">{a.progress_amount > 0 ? 'Add more' : 'Mark done'}</button>
                      <button onClick={() => skip(a.action_id)} className="text-xs text-ink-faint underline px-3">Skip — not relevant</button>
                    </div>
                  )}

                  {/* Confirmation: did you actually do it? */}
                  {confirm && confirm.id === a.action_id && confirm.step === 'ask' && (
                    <div className="mt-4 rounded-xl border border-paper-200 bg-paper-50 p-4">
                      <p className="text-sm font-semibold">{a.target_amount ? 'Did you do some or all of this?' : 'Did you actually complete this?'}</p>
                      <p className="text-xs text-ink-soft mt-1">{a.target_amount
                        ? `Tell us how much you put in — the level clears when you reach ${inr(a.target_amount)}; less than that fills it partly.`
                        : <>We only update your score and profile for things you&apos;ve really done — that keeps your numbers honest.</>}</p>
                      <div className="mt-3 flex gap-2">
                        <button onClick={() => confirmYes(a)} disabled={busy} className="btn-primary !py-2 !px-5 text-xs">{a.target_amount ? 'Yes, tell you how much' : 'Yes, I did it'}</button>
                        <button onClick={() => setConfirm(null)} className="btn-secondary !py-2 !px-5 text-xs">Not yet</button>
                      </div>
                    </div>
                  )}

                  {/* Details: how much + what type → updates profile */}
                  {confirm && confirm.id === a.action_id && confirm.step === 'details' && opts && (
                    <div className="mt-4 rounded-xl border border-paper-200 bg-paper-50 p-4 space-y-3">
                      <p className="text-sm font-semibold">Nice work! Let&apos;s keep your profile accurate.</p>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="label">{isInsurance ? 'Cover amount you got' : a.category === 'debt' ? 'How much did you pay off?' : 'How much did you put in?'}{a.target_amount ? <span className="text-ink-faint font-normal"> · target {inr(a.target_amount)}{a.progress_amount > 0 ? `, ${inr(a.target_amount - a.progress_amount)} left` : ''}</span> : null}</label>
                          <div className="flex">
                            <span className="inline-flex items-center rounded-l-lg border border-r-0 border-paper-200 bg-paper-100 px-3 text-sm font-semibold text-ink-soft">₹</span>
                            <input className="input rounded-l-none" inputMode="numeric" placeholder="0" value={groupDigits(amount)}
                              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} />
                          </div>
                        </div>
                        <div>
                          <label className="label">{isInsurance ? 'Type of cover' : 'Where did it go?'}</label>
                          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
                            {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button onClick={() => complete(a, amount ? { invested_amount: rupeesToPaise(amount), invested_type: type } : {})} disabled={busy} className="btn-primary !py-2 !px-5 text-xs">
                          {busy ? 'Saving…' : 'Save & mark done'}
                        </button>
                        <button onClick={() => complete(a, {})} disabled={busy} className="btn-secondary !py-2 !px-5 text-xs">{a.target_amount ? 'I did all of it' : 'Mark done without details'}</button>
                        <button onClick={() => setConfirm(null)} className="text-xs text-ink-faint underline px-3">Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
        </div>
        )}
      </div>
      </div>
      <div className="order-first lg:order-none">
        {!loading && <LevelMap actions={actions} onPick={pick} celebrate={celebrate} rewards={rewards} onOpenReward={setScratch} />}
      </div>
      </div>
      {scratch && <ScratchCardModal reward={scratch} onClose={() => { setScratch(null); loadRewards(); }} onChange={(x) => setRewards((prev) => prev.map((p) => (p.id === x.id ? x : p)))} />}
    </div>
  );
}
