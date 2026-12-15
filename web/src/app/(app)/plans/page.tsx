'use client';
// Plans (D-73 + D-80): paid from day 1 — no free tier, no trial. Decoy layout (lib/pricing.ts): yearly by default,
// Pro | Plan ★ | Enterprise, Student behind a toggle with a college-email check. Employee prices and company-paid
// seats still apply. Shows this month's usage against the plan's caps.
import { PageSkeleton } from '@/components/Skeleton';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { get, post } from '@/lib/api';
import { inr } from '@/lib/format';
import { PricingCards, LivePrice } from '@/components/PricingCards';
import type { PlanKey } from '@/lib/pricing';
import { resetVoiceStatus } from '@/lib/voice';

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
  // student
  const [sEmail, setSEmail] = useState('');
  const [sSent, setSSent] = useState(false);
  const [sOtp, setSOtp] = useState('');
  const [sMsg, setSMsg] = useState('');
  const [sBusy, setSBusy] = useState(false);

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
      resetVoiceStatus();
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

  async function sendStudent(e: React.FormEvent) {
    e.preventDefault(); setSBusy(true); setSMsg('');
    try { await post('/billing/student-email/send', { email: sEmail }); setSSent(true); setSMsg(`Code sent to ${sEmail}.`); }
    catch (e: any) { setSMsg(e.message); } finally { setSBusy(false); }
  }
  async function verifyStudent(e: React.FormEvent) {
    e.preventDefault(); setSBusy(true); setSMsg('');
    try { const r = await post('/billing/student-email/verify', { email: sEmail, otp: sOtp }); setSMsg(r.message); await load(); }
    catch (e: any) { setSMsg(e.message); } finally { setSBusy(false); }
  }

  if (!data) return <PageSkeleton />;
  const plans: any[] = data.plans || [];
  const prices: Partial<Record<PlanKey, LivePrice>> = Object.fromEntries(plans.map((p) => [p.key, { monthly: p.monthly_price, annual: p.annual_price, listMonthly: p.list_monthly, listAnnual: p.list_annual, launchRegularMonthly: p.launch_regular_monthly ?? null }]));
  const subPlan: PlanKey | null = sub?.subscription?.status === 'active' ? sub.subscription.plan : null;
  const studentVerified = !!data.student?.verified;
  const usage = data.usage;

  return (
    <div className="space-y-8 max-w-6xl">
      <div>
        <h1 className="font-display text-3xl font-medium">{active ? 'Your plan' : required ? 'One step left: choose your plan' : 'Plans'}</h1>
        <p className="text-sm text-ink-soft mt-1">
          {active
            ? access.reason === 'sponsored' ? `Your plan is paid for by ${access.employer?.name}${access.until ? ` until ${new Date(access.until).toLocaleDateString('en-IN')}` : ''}.`
              : access.reason === 'demo' ? 'Demo account — full access.'
              : access.reason === 'granted' ? `Access active${access.until ? ` until ${new Date(access.until).toLocaleDateString('en-IN')}` : ''}.`
              : 'Your subscription is active. Thank you!'
            : 'NeoDreams is a paid service — no ads, and your data is never sold. Cancel anytime.'}
        </p>
      </div>

      {data.discount && !active && (
        <div className="rounded-xl bg-mint-100 px-4 py-3 text-sm text-pine-800"><strong>{data.discount.employer}</strong> employee price: <strong>{data.discount.pct}% off</strong> — already applied below.</div>
      )}

      {usage && active && (
        <section className="card p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-bold">This month on {usage.name}</h2>
            <span className="text-xs text-ink-faint">Resets on the 1st</span>
          </div>
          <div className="mt-3 grid sm:grid-cols-3 gap-4 text-sm">
            {([['chat', 'Ask Neo questions'], ['doc', 'AI document reads'], ['voice', 'Voice replies']] as const).map(([k, label]) => {
              const u = usage[k];
              const off = k === 'voice' && !usage.voiceAllowed;
              const pct = u.limit ? Math.min(100, Math.round((u.used / u.limit) * 100)) : 0;
              return (
                <div key={k}>
                  <p className="text-ink-soft">{label}</p>
                  <p className="font-semibold tabular-nums">{off ? 'Pro only' : u.limit == null ? `${u.used} · unlimited` : `${u.used} of ${u.limit}`}</p>
                  {!off && u.limit != null && <div className="mt-1 h-1.5 rounded-full bg-paper-100 overflow-hidden"><div className={`h-full ${pct >= 90 ? 'bg-signal-red' : 'bg-mint-500'}`} style={{ width: `${pct}%` }} /></div>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <PricingCards
        prices={prices}
        cycle={cycle}
        onCycle={setCycle}
        current={subPlan}
        studentOpen={data.recommended?.segment === 'student' || studentVerified}
        renderCta={(key, _c, hl) => {
          if (subPlan === key) return <p className={`text-sm font-bold text-center ${hl ? 'text-mint-300' : 'text-pine-700'}`}>Your current plan ✓</p>;
          if (key === 'student' && !studentVerified) return null;
          const label = busy === key ? 'Starting…' : active ? `Switch to ${key === 'plan' ? 'Plan' : key === 'pro' ? 'Pro' : 'Student'}` : `Start ${key === 'plan' ? 'Plan' : key === 'pro' ? 'Pro' : 'Student'}`;
          return (
            <button onClick={() => subscribe(key)} disabled={!!busy}
              className={`w-full rounded-full px-6 py-3 text-sm font-bold transition-colors ${hl ? 'bg-mint-500 text-pine-950 hover:bg-mint-400' : 'bg-pine-900 text-white hover:bg-pine-800'}`}>
              {label}
            </button>
          );
        }}
        studentSlot={studentVerified ? (
          <p className="mt-4 text-sm text-pine-800">✓ Verified with {data.student.email}{data.student.until ? ` until ${new Date(data.student.until).toLocaleDateString('en-IN')}` : ''}.</p>
        ) : (
          <div className="mt-5">
            <p className="text-sm font-semibold">Verify your college email to unlock this price</p>
            {!sSent ? (
              <form onSubmit={sendStudent} className="mt-2 flex gap-2 flex-wrap">
                <input className="input flex-1 min-w-[220px]" type="email" required placeholder="you@college.ac.in" value={sEmail} onChange={(e) => setSEmail(e.target.value)} />
                <button className="btn-secondary" disabled={sBusy}>{sBusy ? 'Sending…' : 'Send code'}</button>
              </form>
            ) : (
              <form onSubmit={verifyStudent} className="mt-2 flex gap-2 flex-wrap">
                <input className="input w-40 tracking-widest" inputMode="numeric" maxLength={6} placeholder="6-digit code" value={sOtp} onChange={(e) => setSOtp(e.target.value.replace(/\D/g, ''))} />
                <button className="btn-primary" disabled={sBusy || sOtp.length !== 6}>{sBusy ? 'Checking…' : 'Verify'}</button>
                <button type="button" onClick={() => { setSSent(false); setSOtp(''); }} className="text-xs underline text-ink-faint">Use another email</button>
              </form>
            )}
            {sMsg && <p className="text-sm text-ink-soft mt-2">{sMsg}</p>}
          </div>
        )}
      />
      {msg && <p className="text-sm text-signal-red">{msg}</p>}

      {/* Employer package */}
      <section className="card p-6">
        <h2 className="font-bold">Does your company give NeoDreams as a benefit?</h2>
        <p className="text-sm text-ink-soft mt-1">Verify your work email. If your company pays for NeoDreams, you’re in for free; if it’s a partner, you get the employee price.</p>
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
        <p className="text-[11px] text-ink-faint mt-3">HR or founders: want NeoDreams as a joiner benefit for your team? Write to us from your company email.</p>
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
