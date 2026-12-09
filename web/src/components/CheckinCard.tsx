'use client';
// Weekly check-in (D-73): "Did you put money aside this week?" → the dream's saved amount moves, streak grows.
import { useEffect, useState } from 'react';
import { get, post } from '@/lib/api';
import { inr, rupeesToPaise, groupDigits } from '@/lib/format';
import { Glyph, type GlyphName } from '@/components/Glyph';

export function CheckinCard({ onDone }: { onDone?: () => void }) {
  const [s, setS] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [goal, setGoal] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    get('/checkin').then((r) => {
      setS(r);
      if (r.goals?.[0]) { setGoal(r.goals[0].id); setAmount(String(Math.round((r.weeklyTarget || r.goals[0].weekly) / 100))); }
    }).catch(() => {});
  }, []);
  if (!s || !s.goals?.length) return null;

  async function submit(saved: boolean) {
    setBusy(true); setErr('');
    try {
      const r = await post('/checkin', { saved, amount: saved ? rupeesToPaise(amount || '0') : 0, goal_id: saved ? goal || null : null });
      setS(r); setEdit(false); onDone?.();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const done = s.done && !edit;
  return (
    <section id="checkin" className="card p-6 sm:p-7 relative overflow-hidden">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-pine-700">Weekly check-in</p>
          <h2 className="font-display text-2xl mt-1">{done ? (s.done.saved ? 'Nice — this week is logged ✓' : 'Logged. Next week’s a fresh start.') : 'Did you put money aside this week?'}</h2>
          {!done && <p className="text-sm text-ink-soft mt-1">Your plan needs about <strong>{inr(s.weeklyTarget)}</strong> a week across your dreams.</p>}
        </div>
        <div className="text-center">
          <p className="font-display text-4xl tabular-nums">{s.streak}<Glyph name="fire" size={30} className="ml-1" /></p>
          <p className="text-[11px] text-ink-faint">week streak{s.best > s.streak ? ` · best ${s.best}` : ''}</p>
        </div>
      </div>
      {!done && (
        <div className="mt-5 grid sm:grid-cols-[1fr_1fr_auto_auto] gap-3 items-end">
          <div>
            <label className="label">How much?</label>
            <div className="flex"><span className="inline-flex items-center rounded-l-lg border border-r-0 border-paper-200 bg-paper-100 px-3 text-sm font-semibold text-ink-soft">₹</span>
              <input className="input rounded-l-none" inputMode="numeric" value={groupDigits(amount)} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} /></div>
          </div>
          <div>
            <label className="label">For which dream?</label>
            <select className="input" value={goal} onChange={(e) => setGoal(e.target.value)}>
              {s.goals.map((g: any) => <option key={g.id} value={g.id}>{g.name} · {g.progressPct}%</option>)}
            </select>
          </div>
          <button onClick={() => submit(true)} disabled={busy || !amount} className="btn-primary !py-2.5">Yes, I saved</button>
          <button onClick={() => submit(false)} disabled={busy} className="btn-secondary !py-2.5">Not this week</button>
        </div>
      )}
      {done && (
        <div className="mt-4 flex items-center gap-4 flex-wrap">
          {s.done.saved && s.done.amount > 0 && <p className="text-sm text-ink-soft">{inr(s.done.amount)} added to {s.goals.find((g: any) => g.id === s.done.goal_id)?.name || 'your dream'}.</p>}
          <button onClick={() => setEdit(true)} className="text-xs text-ink-faint underline">Change</button>
        </div>
      )}
      {s.history?.length > 1 && (
        <div className="mt-5 flex gap-1.5" aria-label="Last weeks">
          {[...s.history].slice(0, 12).reverse().map((h: any) => <span key={h.week} title={h.week} className={`h-2.5 flex-1 rounded-full ${h.saved ? 'bg-mint-500' : 'bg-paper-200'}`} />)}
        </div>
      )}
      {err && <p className="text-sm text-signal-red mt-2">{err}</p>}
    </section>
  );
}
