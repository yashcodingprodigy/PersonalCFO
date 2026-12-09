'use client';
// Quick onboarding (D-73): 3 short questions + one dream → a real plan in ~2 minutes, no uploads, no long forms.
// Assets, loans and insurance can be added later (/onboarding/details or Settings). Then the paywall (paid from day 1).
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wordmark } from '@/components/Logo';
import { get, patch, post } from '@/lib/api';
import { rupeesToPaise, inr, groupDigits } from '@/lib/format';
import { orderedPicks, PICKS, DreamPick } from '@/lib/dreamPicks';
import { PriceGuide } from '@/components/PriceGuide';
import { LoanMix } from '@/components/dreams/LoanMix';
import { Glyph, type GlyphName } from '@/components/Glyph';

const WHEN = [
  { m: 6, label: '6 months' }, { m: 12, label: '1 year' }, { m: 24, label: '2 years' },
  { m: 36, label: '3 years' }, { m: 60, label: '5 years' }, { m: 120, label: '10 years' },
];
const WORK = [
  { k: 'salaried', label: 'I have a job' }, { k: 'student', label: 'I’m a student' },
  { k: 'self_employed', label: 'Self-employed / freelance' }, { k: 'business', label: 'I run a business' },
];
const STATUS: Record<string, { label: string; cls: string }> = {
  on_track: { label: 'On track ✓', cls: 'bg-mint-100 text-pine-800' },
  achieved: { label: 'Already there', cls: 'bg-mint-100 text-pine-800' },
  stretch: { label: 'A stretch — doable', cls: 'bg-signal-amber/15 text-ink' },
  needs_tradeoff: { label: 'Needs a trade-off', cls: 'bg-signal-red/10 text-signal-red' },
};
const ym = (s: string | null) => {
  if (!s) return '—';
  const [y, m] = s.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};
function addMonths(n: number) { const d = new Date(); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10); }

function Money({ label, value, onChange, placeholder, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex">
        <span className="inline-flex items-center rounded-l-lg border border-r-0 border-paper-200 bg-paper-100 px-3.5 text-sm font-semibold text-ink-soft">₹</span>
        <input className="input rounded-l-none text-lg" inputMode="numeric" placeholder={placeholder} value={groupDigits(value)} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))} />
      </div>
      {hint && <p className="text-[11px] text-ink-faint mt-1">{hint}</p>}
    </div>
  );
}

export default function QuickOnboarding() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [work, setWork] = useState('salaried');
  const [consent, setConsent] = useState(false);
  const [takeHome, setTakeHome] = useState('');
  const [spend, setSpend] = useState('');
  const [picks, setPicks] = useState<DreamPick[]>(PICKS);
  const [pick, setPick] = useState<DreamPick | null>(null);
  const [dreamName, setDreamName] = useState('');
  const [cost, setCost] = useState('');
  const [months, setMonths] = useState(12);
  const [result, setResult] = useState<any>(null);

  const isStudent = work === 'student';
  const spare = Number(takeHome) && Number(spend) ? Number(takeHome) - Number(spend) : null;

  // Coming back to a half-done onboarding: prefill what we already know.
  useEffect(() => {
    get('/user/me').then((u: any) => {
      if (u.name) setName(u.name);
      if (u.age) setAge(String(u.age));
      if (u.employment_type) setWork(u.employment_type);
      if (u.monthly_take_home) setTakeHome(String(Math.round(Number(u.monthly_take_home) / 100)));
      if (u.segment?.dreamOrder) setPicks(orderedPicks(u.segment.dreamOrder));
    }).catch(() => {});
  }, []);

  async function saveAbout(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      await patch('/user/me', { name: name.trim() || undefined, age: age ? Number(age) : undefined, employment_type: work });
      await post('/consents', { consent_type: 'data_processing', granted: true, meta: { at: 'quick_onboarding' } }).catch(() => {});
      const u: any = await get('/user/me');
      setPicks(orderedPicks(u.segment?.dreamOrder));          // dreams for people like you come first
      setStep(2);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  async function saveMoney(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const th = rupeesToPaise(takeHome);
      await patch('/user/me', { monthly_take_home: th, annual_gross_income: isStudent ? th * 12 : Math.round(th * 12 * 1.25) });
      if (spend) await patch('/user/profile/assets', { monthly_expenses: rupeesToPaise(spend) });
      setStep(3);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  async function saveDream(e: React.FormEvent) {
    e.preventDefault(); if (!pick) return; setBusy(true); setErr('');
    try {
      const g: any = await post('/goals', {
        goal_type: pick.goal_type, name: (dreamName || pick.name || 'My dream').slice(0, 100),
        target_amount: rupeesToPaise(cost), target_date: addMonths(months), current_amount: 0, monthly_contribution: 0,
        meta: { kind: pick.kind, priority: pick.kind === 'safety' ? 1 : 1, source: 'onboarding' },
      });
      await patch('/user/me', { onboarding_status: { session_1: 'complete', session_2: 'deferred', session_3: 'deferred', quick: 'complete' } });
      const brain: any = await get('/brain');
      const it = brain?.plan?.items?.find((x: any) => x.id === String(g.goal_id)) || null;
      setResult({ item: it, plan: brain?.plan, map: brain?.map });
      setStep(4);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  const pct = step === 1 ? 10 : step === 2 ? 40 : step === 3 ? 70 : 100;
  return (
    <main className="min-h-screen bg-paper">
      <header className="max-w-xl mx-auto px-6 pt-8 flex items-center justify-between">
        <Link href="/" aria-label="NeoDreams home" className="inline-flex hover:opacity-80"><Wordmark size="sm" /></Link>
        <span className="text-xs text-ink-faint font-semibold">{step < 4 ? `Step ${step} of 3 · about 2 minutes` : 'Your plan is ready'}</span>
      </header>
      <div className="max-w-xl mx-auto px-6 mt-3"><div className="h-1.5 bg-paper-200 rounded-full"><div className="h-full bg-mint-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} /></div></div>

      <div className="max-w-xl mx-auto px-6 py-10">
        {step === 1 && (
          <form onSubmit={saveAbout} className="card p-8 space-y-5">
            <div>
              <h1 className="font-display text-2xl font-medium">Hi! Let’s plan your dream.</h1>
              <p className="text-sm text-ink-soft mt-1">Three quick questions. No documents, no bank uploads.</p>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2"><label className="label">Your first name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Riya" autoFocus /></div>
              <div><label className="label">Age</label><input className="input" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="26" required /></div>
            </div>
            <div>
              <label className="label">What do you do?</label>
              <div className="grid grid-cols-2 gap-2">
                {WORK.map((w) => (
                  <button type="button" key={w.k} onClick={() => setWork(w.k)}
                    className={`rounded-xl border px-3 py-3 text-sm font-semibold text-left transition-colors ${work === w.k ? 'border-pine-700 bg-pine-900 text-white' : 'border-paper-200 bg-white hover:border-pine-600'}`}>{w.label}</button>
                ))}
              </div>
            </div>
            {age !== '' && Number(age) < 18 && <p className="text-[12px] text-signal-amber">NeoDreams is for people aged 18 and over.</p>}
            <label className="flex items-start gap-2 text-[12px] text-ink-soft">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
              <span>I agree to NeoDreams securely processing the details I give to build my plan. I can export or delete my data anytime. <a href="/legal/privacy" target="_blank" className="underline">Privacy Policy</a></span>
            </label>
            {err && <p className="text-sm text-signal-red">{err}</p>}
            <button className="btn-primary w-full" disabled={busy || !consent || !age || Number(age) < 18}>{busy ? 'Saving…' : 'Next'}</button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={saveMoney} className="card p-8 space-y-5">
            <div>
              <h1 className="font-display text-2xl font-medium">Your money in a month</h1>
              <p className="text-sm text-ink-soft mt-1">Rough numbers are perfect — you can fine-tune anytime.</p>
            </div>
            <Money label={isStudent ? 'Money you get each month (allowance, stipend, part-time)' : 'What lands in your account each month'} value={takeHome} onChange={setTakeHome} placeholder={isStudent ? '10,000' : '60,000'} hint={isStudent ? 'Add it all up.' : 'Your take-home, after tax and PF.'} />
            <Money label="What you spend in a month" value={spend} onChange={setSpend} placeholder={isStudent ? '7,000' : '40,000'} hint="Rent, food, bills, EMIs, outings — a guess is fine." />
            {spare != null && (
              <div className={`rounded-xl px-4 py-3 text-sm ${spare > 0 ? 'bg-mint-100 text-pine-800' : 'bg-signal-amber/10 text-ink'}`}>
                {spare > 0 ? <>You have about <strong>{inr(spare * 100)}</strong> a month to make dreams happen.</> : <>You’re spending about everything you earn — we’ll help you find room.</>}
              </div>
            )}
            {err && <p className="text-sm text-signal-red">{err}</p>}
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(1)} className="btn-secondary flex-1">Back</button>
              <button className="btn-primary flex-1" disabled={busy || !takeHome}>{busy ? 'Saving…' : 'Next'}</button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={saveDream} className="card p-8 space-y-5">
            <div>
              <h1 className="font-display text-2xl font-medium">What’s your dream?</h1>
              <p className="text-sm text-ink-soft mt-1">Pick one to start. You can add more later.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {picks.map((p) => (
                <button type="button" key={p.key} onClick={() => { setPick(p); setDreamName(p.name); }}
                  className={`rounded-full px-3.5 py-1.5 text-sm border transition-colors ${pick?.key === p.key ? 'bg-pine-900 text-white border-pine-900' : 'bg-white border-paper-200 hover:border-pine-600'}`}>
                  <Glyph name={p.glyph} size={18} tone={pick?.key === p.key ? 'dark' : 'light'} className="mr-1.5" />{p.label}
                </button>
              ))}
            </div>
            {pick && (
              <>
                <div><label className="label">Name it</label><input className="input" value={dreamName} onChange={(e) => setDreamName(e.target.value)} placeholder="e.g. Bali with friends, 2BHK in Pune" /></div>
                <Money label="Roughly what will it cost?" value={cost} onChange={setCost} placeholder="1,50,000" />
                {dreamName.trim().length >= 3 && <PriceGuide text={dreamName} selected={cost} onPick={setCost} />}
                <div>
                  <label className="label">When do you want it?</label>
                  <div className="grid grid-cols-3 gap-2">
                    {WHEN.map((w) => (
                      <button type="button" key={w.m} onClick={() => setMonths(w.m)}
                        className={`rounded-lg border px-2 py-2 text-xs font-semibold ${months === w.m ? 'border-pine-700 bg-pine-900 text-white' : 'border-paper-200 bg-white hover:border-pine-600'}`}>{w.label}</button>
                    ))}
                  </div>
                </div>
              </>
            )}
            {err && <p className="text-sm text-signal-red">{err}</p>}
            <div className="flex gap-3">
              <button type="button" onClick={() => setStep(2)} className="btn-secondary flex-1">Back</button>
              <button className="btn-primary flex-1" disabled={busy || !pick || !cost}>{busy ? 'Building your plan…' : 'Show my plan'}</button>
            </div>
          </form>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <section className="card p-8 text-white relative overflow-hidden" style={{ background: 'linear-gradient(150deg,#07211D 0%,#0B2F2A 100%)' }}>
              <p className="text-[11px] font-bold uppercase tracking-widest text-mint-300">Your plan{name ? `, ${name.split(' ')[0]}` : ''}</p>
              {result?.item ? (
                <>
                  <h1 className="font-display text-3xl mt-2">{result.item.name}</h1>
                  <p className="mt-1 text-white/70">{inr(result.item.adjustedTarget)} · done by <strong className="text-white">{result.item.status === 'achieved' ? 'now' : ym(result.item.projectedDate || result.item.targetDate)}</strong></p>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-white/45">Put aside</p><p className="font-display text-2xl text-mint-300 tabular-nums mt-1">{inr(result.item.allocated || result.item.need)}<span className="text-sm text-white/50">/mo</span></p></div>
                    <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-white/45">Each week</p><p className="font-display text-2xl text-mint-300 tabular-nums mt-1">{inr(Math.round(((result.item.allocated || result.item.need) * 12) / 52 / 1000) * 1000)}</p></div>
                  </div>
                  <span className={`chip mt-4 inline-block ${(STATUS[result.item.status] || STATUS.on_track).cls}`}>{(STATUS[result.item.status] || STATUS.on_track).label}</span>
                  {result.item.levers?.[0] && result.item.status !== 'on_track' && <p className="mt-3 text-sm text-white/75">→ {result.item.levers[0].label}</p>}
                  {result.item.loanMix && <LoanMix m={result.item.loanMix} dark />}
                </>
              ) : (
                <p className="mt-2 text-white/80">{result?.plan?.summary || 'Your plan is ready.'}</p>
              )}
            </section>
            <section className="card p-6">
              <p className="font-bold">What NeoDreams does from here</p>
              <ul className="mt-3 space-y-2 text-sm text-ink-soft">
                <li className="flex gap-2"><Glyph name="check" size={18} /><span>A 2-minute <strong>weekly check-in</strong> that moves your dream forward and keeps your streak.</span></li>
                <li className="flex gap-2"><Glyph name="bell" size={18} /><span><strong>Alerts</strong> before tax deadlines, renewals and when a dream slips.</span></li>
                <li className="flex gap-2"><Glyph name="brain" size={18} /><span>Tax, insurance and investing handled in the background — in plain words.</span></li>
                <li className="flex gap-2"><Glyph name="chat" size={18} /><span>Ask anything, in English or Hindi.</span></li>
              </ul>
              <button onClick={() => router.push('/plans?from=onboarding')} className="btn-primary w-full mt-5">Start my plan</button>
              <p className="text-[11px] text-ink-faint mt-2 text-center">Plans from ₹99/month. Educational planning — not investment advice.</p>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
