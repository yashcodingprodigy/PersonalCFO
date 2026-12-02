'use client';
// Plans (D-73): paid from day 1 — no free tier, no trial. Shows employee prices for recognised companies,
// company-paid seats (joiner benefit), and highlights the plan we push for the user's segment.
import { PageSkeleton } from '@/components/Skeleton';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { get, post } from '@/lib/api';
import { inr } from '@/lib/format';

const FEATURES: Record<string, { tag: string; feats: string[] }> = {
  starter: {
    tag: 'Plan your dreams and stick to them',
    feats: [
      'Dream plans with dates, monthly amounts and save + loan options',
      'Weekly check-in, streaks and Money Quest',
      'Up to 3 dreams · share plans on WhatsApp',
      'Your tax in plain words + self-filing guide',
      'Alerts for deadlines and renewals',
      '30 Ask PayWatch questions a month (English & Hindi)',
    ],
  },
  cfo: {
    tag: 'Everything, for family and the long run',
    feats: [
      'Everything in Starter, with unlimited dreams and questions',
      'Children’s education & retirement planning',
      'CA tools: document requests handled for you + one-click ITR pack',
      'Full insurance check · policy vault with renewal alerts',
      'Monthly records, statement scan, portfolio X-ray',
      'Year-round Tax Copilot (advance tax, proofs, harvesting)',
    ],
  },
};

export default function PlansPage() {
  return <Suspense fallback={<PageSkeleton />}><Plans /></Suspense>;
}

function Plans() {
  const router = useRouter();
  const sp = useSearchParams();
  const required = sp.get('required') === '1' || sp.get('from') === 'onboarding';
  const [data, setData] = useState<any>(null);
  const [sub, setSub] = useState<any>(null);
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('annual');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  // employer
  const [wEmail, setWEmail] = useState('');
  const [wSent, setWSent] = useState(false);
  const [wOtp, setWOtp] = useState('');
  const [wMsg, setWMsg] = useState('');
  const [wBusy, setWBusy] = useState(false);

  async function load() {
    const [p, s] = await Promise.all([get('/billing/plans'), get('/billing/subscription')]);
    setData(p); setSub(s);
    if (p?.recommended?.cycle) setCycle(p.recommended.cycle);
  }
  useEffect(() => { load().catch(() => {}); }, []);

  const access = data?.access;
  const active = access?.active;

  async function subscribe(plan: string) {
    setBusy(plan); setMsg('');
    try {
      const r = await post('/billing/subscribe', { plan, cycle });
      if (r.checkout_url) { window.location.href = r.checkout_url; return; }
      await load();
      router.push('/dashboard?welcome=1');
    } catch (e: any) { setMsg(e.message); } finally { setBusy(''); }
  }
  async function cancel() {
    if (!confirm('Cancel your plan? You keep access until the end of the paid period.')) return;
    try { const r = await post('/billing/cancel'); setMsg(r.message); await load(); } catch (e: any) { setMsg(e.message); }
  }
  async function sendWork(e: React.FormEvent) {
    e.preventDefault(); setWBusy(true); setWMsg('');
    try { const r = await post('/billing/work-email/send', { email: wEmail }); setWSent(true); setWMsg(`Code sent to ${wEmail} (${r.employer}).`); }
    catch (e: any) { setWMsg(e.message); } finally { setWBusy(false); }
  }
  async function verifyWork(e: React.FormEvent) {
    e.preventDefault(); setWBusy(true); setWMsg('');
    try {
      const r = await post('/billing/work-email/verify', { email: wEmail, otp: wOtp });
      setWMsg(r.message); await load();
      if (r.access?.active && required) router.push('/dashboard?welcome=1');
    } catch (e: any) { setWMsg(e.message); } finally { setWBusy(false); }
  }

  if (!data) return <PageSkeleton />;
  const plans: any[] = data.plans || [];

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="font-display text-3xl font-medium">{active ? 'Your plan' : required ? 'One step left: choose your plan' : 'Plans'}</h1>
        <p className="text-sm text-ink-soft mt-1">
          {active
            ? access.reason === 'sponsored' ? `Your plan is paid for by ${access.employer?.name}${access.until ? ` until ${new Date(access.until).toLocaleDateString('en-IN')}` : ''}.`
              : access.reason === 'demo' ? 'Demo account — full access.'
              : access.reason === 'granted' ? `Access active${access.until ? ` until ${new Date(access.until).toLocaleDateString('en-IN')}` : ''}.`
              : 'Your subscription is active. Thank you!'
            : 'PayWatch is a paid service — no ads, and your data is never sold. Cancel anytime.'}
        </p>
      </div>

      {data.discount && !active && (
        <div className="rounded-xl bg-mint-100 px-4 py-3 text-sm text-pine-800">🎉 <strong>{data.discount.employer}</strong> employee price: <strong>{data.discount.pct}% off</strong> — already applied below.</div>
      )}

      <div className="inline-flex rounded-full bg-paper-100 p-1">
        {(['annual', 'monthly'] as const).map((c) => (
          <button key={c} onClick={() => setCycle(c)} className={`rounded-full px-4 py-1.5 text-sm font-bold ${cycle === c ? 'bg-white shadow-sm' : 'text-ink-soft'}`}>
            {c === 'annual' ? 'Yearly · save ~33%' : 'Monthly'}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {plans.map((p) => {
          const f = FEATURES[p.key] || { tag: '', feats: [] };
          const price = cycle === 'annual' ? p.annual_price : p.monthly_price;
          const list = cycle === 'annual' ? p.list_annual : p.list_monthly;
          const current = sub?.subscription?.status === 'active' && sub.subscription.plan === p.key;
          return (
            <article key={p.key} className={`card p-7 relative ${p.recommended ? 'border-2 border-pine-700' : ''}`}>
              {p.recommended && <span className="absolute -top-3 left-6 chip bg-pine-900 text-white">Best for you</span>}
              <h2 className="font-display text-2xl">{p.name}</h2>
              <p className="text-sm text-ink-soft">{f.tag}</p>
              <p className="mt-4 font-display text-4xl tabular-nums">{inr(price)}<span className="text-base text-ink-faint">/{cycle === 'annual' ? 'year' : 'month'}</span></p>
              {price < list && <p className="text-xs text-pine-700 font-semibold">Employee price (usual {inr(list)})</p>}
              {cycle === 'annual' && <p className="text-xs text-ink-faint">≈ {inr(Math.round(price / 12 / 100) * 100)} a month</p>}
              <ul className="mt-5 space-y-2 text-sm">
                {f.feats.map((x) => <li key={x} className="flex gap-2"><span className="text-pine-700">✓</span>{x}</li>)}
              </ul>
              {current ? (
                <p className="mt-6 text-sm font-bold text-pine-700">Your current plan ✓</p>
              ) : (
                <button onClick={() => subscribe(p.key)} disabled={!!busy} className={`mt-6 w-full ${p.recommended ? 'btn-primary' : 'btn-secondary'}`}>
                  {busy === p.key ? 'Starting…' : active ? `Switch to ${p.name}` : `Start ${p.name}`}
                </button>
              )}
            </article>
          );
        })}
      </div>
      {msg && <p className="text-sm text-signal-red">{msg}</p>}

      {/* Employer package */}
      <section className="card p-6">
        <h2 className="font-bold">Does your company give PayWatch as a benefit?</h2>
        <p className="text-sm text-ink-soft mt-1">Verify your work email. If your company pays for PayWatch, you’re in for free; if it’s a partner, you get the employee price.</p>
        {access?.employer ? (
          <p className="mt-3 text-sm text-pine-800">✓ Verified with <strong>{access.employer.name}</strong> — {access.employer.sponsored ? 'company-paid plan' : `${access.employer.discount_pct}% employee price`}.</p>
        ) : !wSent ? (
          <form onSubmit={sendWork} className="mt-3 flex gap-2 flex-wrap">
            <input className="input flex-1 min-w-[220px]" type="email" required placeholder="you@yourcompany.com" value={wEmail} onChange={(e) => setWEmail(e.target.value)} />
            <button className="btn-secondary" disabled={wBusy}>{wBusy ? 'Sending…' : 'Send code'}</button>
          </form>
        ) : (
          <form onSubmit={verifyWork} className="mt-3 flex gap-2 flex-wrap">
            <input className="input w-40 tracking-widest" inputMode="numeric" maxLength={6} placeholder="6-digit code" value={wOtp} onChange={(e) => setWOtp(e.target.value.replace(/\D/g, ''))} />
            <button className="btn-primary" disabled={wBusy || wOtp.length !== 6}>{wBusy ? 'Checking…' : 'Verify'}</button>
            <button type="button" onClick={() => { setWSent(false); setWOtp(''); }} className="text-xs underline text-ink-faint">Use another email</button>
          </form>
        )}
        {wMsg && <p className="text-sm text-ink-soft mt-2">{wMsg}</p>}
        <p className="text-[11px] text-ink-faint mt-3">HR or founders: want PayWatch as a joiner benefit for your team? Write to us from your company email.</p>
      </section>

      {sub?.subscription?.status === 'active' && (
        <button onClick={cancel} className="text-xs text-ink-faint underline">Cancel subscription</button>
      )}
      {sub?.invoices?.length > 0 && (
        <section className="card p-6">
          <h2 className="font-bold mb-3">Invoices</h2>
          <ul className="text-sm divide-y divide-paper-200">
            {sub.invoices.map((i: any) => (
              <li key={i.invoice_number} className="py-2 flex justify-between"><span>{i.invoice_number} · {i.description}</span><span className="tabular-nums">{inr(i.total_amount)}</span></li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-[11px] text-ink-faint">{data.gst_note} Payments are processed by Razorpay.</p>
    </div>
  );
}
