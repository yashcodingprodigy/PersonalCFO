'use client';
// Personal investment advisor — PREVIEW for demo accounts (D-92). Shows what NeoDreams' Invest page becomes once we
// are a SEBI RIA with broker partners: where your money is now → where it should be (maths shown) → the rupee gap →
// a monthly plan in named direct funds → goals → projections → connect a broker and buy (simulated, fictional brokers).
import { useEffect, useMemo, useState } from 'react';
import { get, post } from '@/lib/api';
import { inr } from '@/lib/format';
import { Donut } from '@/components/kit';
import { Glyph, GlyphTile, type GlyphName } from '@/components/Glyph';

const CLS: Record<string, { label: string; color: string; glyph: GlyphName }> = {
  equity: { label: 'Equity', color: '#16544B', glyph: 'chartUp' },
  debt: { label: 'Debt', color: '#5AB0FF', glyph: 'shield' },
  gold: { label: 'Gold', color: '#FFB547', glyph: 'gold' },
  cash: { label: 'Cash', color: '#C9C2B2', glyph: 'cash' },
};
const RISK: Record<string, string> = { conservative: 'Play it safe', moderate: 'Balanced', aggressive: 'Go for growth' };
const RISKOMETER = ['Low', 'Low to Moderate', 'Moderate', 'Moderately High', 'High', 'Very High'];

type Step = 'idle' | 'pick' | 'consent' | 'connecting' | 'basket' | 'placing' | 'done';

export function InvestAdvisor({ onShowEducation, initial }: { onShowEducation?: () => void; initial?: any }) {
  const [d, setD] = useState<any>(initial || null);
  const [err, setErr] = useState('');
  const [step, setStep] = useState<Step>('idle');
  const [broker, setBroker] = useState<any>(null);
  const [conn, setConn] = useState<any>(null);
  const [basket, setBasket] = useState<Record<string, { on: boolean; amount: number; type: 'sip' | 'lumpsum' }>>({});
  const [sipDate, setSipDate] = useState(5);
  const [result, setResult] = useState<any>(null);
  const [horizon, setHorizon] = useState(20);
  const [stepUp, setStepUp] = useState(true);

  useEffect(() => { if (!initial) get('/invest/advisor').then(setD).catch((e) => setErr(e.message)); }, [initial]);
  useEffect(() => {
    if (!d) return;
    const b: typeof basket = {};
    for (const l of d.plan.lines) b[l.fund.id + (l.goal || '')] = { on: true, amount: l.monthly, type: 'sip' };
    if (d.stp) b['stp'] = { on: true, amount: d.stp.amount, type: 'lumpsum' };
    setBasket(b);
  }, [d]);

  const proj = useMemo(() => d?.projection?.find((p: any) => p.year === horizon), [d, horizon]);
  if (err) return <div className="card p-6 text-sm text-signal-red">{err}</div>;
  if (!d) return <div className="card p-10 text-center text-sm text-ink-soft">Building your plan…</div>;

  const cur = d.holdings.byClass;
  const tgt = [
    { cls: 'equity', pct: d.target.equity }, { cls: 'debt', pct: d.target.debt }, { cls: 'gold', pct: d.target.gold }, { cls: 'cash', pct: d.target.cash },
  ];
  const chosen = d.plan.lines.filter((l: any) => basket[l.fund.id + (l.goal || '')]?.on);
  const basketTotal = chosen.reduce((s: number, l: any) => s + (basket[l.fund.id + (l.goal || '')]?.amount || 0), 0);

  async function connect(b: any) {
    setBroker(b); setStep('connecting');
    try { const r = await post('/invest/advisor/connect', { brokerId: b.id }); await new Promise((x) => setTimeout(x, 1400)); setConn(r); setStep('basket'); }
    catch (e: any) { setErr(e.message); setStep('pick'); }
  }
  async function place() {
    setStep('placing');
    const items = chosen.map((l: any) => ({ fundId: l.fund.id, amount: basket[l.fund.id + (l.goal || '')].amount, type: 'sip' as const, sipDate }));
    if (d.stp && basket['stp']?.on) for (const s of d.stp.split) items.push({ fundId: s.fund.id, amount: Math.round((d.stp.amount * s.pct) / 100 / 10000) * 10000, type: 'lumpsum' as any, sipDate });
    // Merge same fund+type so the broker sees one order per fund.
    const merged: Record<string, any> = {};
    for (const it of items) { const k = it.fundId + it.type; merged[k] = merged[k] ? { ...merged[k], amount: merged[k].amount + it.amount } : it; }
    try { const r = await post('/invest/advisor/orders', { brokerId: broker.id, basket: Object.values(merged) }); await new Promise((x) => setTimeout(x, 1600)); setResult(r); setStep('done'); }
    catch (e: any) { setErr(e.message); setStep('basket'); }
  }

  return (
    <div className="space-y-6 pw-page-in">
      {/* Preview banner */}
      <div className="rounded-2xl border border-violet-500/30 bg-violet-100/60 px-4 py-3 flex flex-wrap items-center gap-3">
        <Glyph name="eye" size={22} />
        <p className="flex-1 min-w-[220px] text-[13px] text-violet-700"><b>Investor preview.</b> {d.preview}</p>
        {onShowEducation && <button onClick={onShowEducation} className="text-xs font-bold text-violet-700 underline">See today’s education view</button>}
      </div>

      {/* Hero */}
      <section className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden" style={{ background: 'radial-gradient(120% 120% at 100% 0%, #2FBC9B 0%, #16544B 45%, #07211D 100%)' }}>
        <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-end">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[.3em] text-mint-300">Your investment plan · {d.asOf}</p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium mt-2 text-balance">Invest {inr(d.plan.total)} a month across {new Set(d.plan.lines.map((l: any) => l.fund.id)).size} funds</h1>
            <p className="text-sm text-white/75 mt-2 max-w-xl">From {inr(d.cashflow.takeHome)} take-home, {inr(d.cashflow.expenses)} goes on living costs. Of the {inr(d.cashflow.free)} left, we invest 80% and keep 20% as breathing room.</p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <HeroStat label="Investor type" value={RISK[d.profile.risk]} sub={`Risk score ${d.profile.riskScore}/100`} />
            <HeroStat label="Invested now" value={inr(d.holdings.investable, { compact: true })} sub={`+ ${inr(d.cashflow.currentSip)}/mo SIP`} />
            <HeroStat label="In 20 years" value={inr(d.projection.find((p: any) => p.year === 20)?.plan, { compact: true })} sub={`at ~${d.rates.plan}%/yr assumed`} />
          </div>
        </div>
      </section>

      {/* Safety checks */}
      <div className="grid sm:grid-cols-3 gap-3">
        {d.checks.map((c: any) => (
          <div key={c.label} className={`card p-4 flex gap-3 items-start ${c.ok ? '' : 'border-l-4 border-l-signal-amber'}`}>
            <Glyph name={c.ok ? 'check' : 'warning'} size={26} />
            <div className="min-w-0"><p className="text-sm font-bold">{c.label}</p><p className="text-xs text-ink-soft mt-0.5">{c.note}</p></div>
          </div>
        ))}
      </div>

      {/* 1. Where your money is now */}
      <Block n={1} title="Where your money is today" hint="Everything you own that can be invested. Your home and car are listed separately — you don’t sell those to rebalance.">
        <div className="grid md:grid-cols-[auto_1fr] gap-6 items-center">
          <Donut data={cur.filter((c: any) => c.value > 0).map((c: any) => ({ label: CLS[c.cls].label, value: c.value, color: CLS[c.cls].color }))} size={180} thickness={26}>
            <p className="text-[10px] uppercase tracking-wider text-ink-faint font-bold">Total</p>
            <p className="font-display text-xl font-semibold">{inr(d.holdings.investable, { compact: true })}</p>
          </Donut>
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full text-sm min-w-[360px]">
              <thead><tr className="text-[11px] uppercase tracking-wider text-ink-faint text-left"><th className="py-1.5 font-bold">Holding</th><th className="font-bold">Type</th><th className="text-right font-bold">Value</th><th className="text-right font-bold">Share</th></tr></thead>
              <tbody>
                {d.holdings.rows.map((r: any) => (
                  <tr key={r.key} className="border-t border-paper-100">
                    <td className="py-2"><span className="font-semibold">{r.label}</span>{r.note && <span className="block text-[11px] text-ink-faint">{r.note}</span>}</td>
                    <td><span className="inline-flex items-center gap-1.5 text-xs"><span className="w-2 h-2 rounded-full" style={{ background: r.cls === 'real_estate' ? '#258274' : CLS[r.cls]?.color }} />{r.cls === 'real_estate' ? 'Property' : CLS[r.cls].label}</span></td>
                    <td className="text-right tabular-nums">{inr(r.value)}</td>
                    <td className="text-right tabular-nums text-ink-soft">{r.cls === 'real_estate' ? '—' : `${r.pct}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Block>

      {/* 2. Where it should be */}
      <Block n={2} title="Where it should be" hint="Your target mix, worked out step by step from your age, risk score and life stage.">
        <div className="grid lg:grid-cols-2 gap-6">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-ink-faint font-bold mb-2">Today vs target</p>
            <div className="space-y-3">
              {tgt.map((t) => {
                const c = cur.find((x: any) => x.cls === t.cls);
                return (
                  <div key={t.cls}>
                    <div className="flex items-center justify-between text-sm"><span className="inline-flex items-center gap-1.5 font-semibold"><Glyph name={CLS[t.cls].glyph} size={18} />{CLS[t.cls].label}</span>
                      <span className="tabular-nums text-xs text-ink-soft">{c?.pct ?? 0}% → <b className="text-ink">{t.pct}%</b></span></div>
                    <div className="relative mt-1.5 h-3 rounded-full bg-paper-100 overflow-hidden">
                      <div className="absolute inset-y-0 left-0 rounded-full opacity-35" style={{ width: `${Math.min(100, c?.pct || 0)}%`, background: CLS[t.cls].color }} />
                      <div className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${t.pct}%` }} title="Target" />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-ink-faint mt-3">Faded bar = today · black line = target.</p>
          </div>
          <div className="rounded-2xl bg-paper-50 border border-paper-200 p-4">
            <p className="text-[11px] uppercase tracking-wider text-ink-faint font-bold">How we got your target</p>
            <ol className="mt-2 space-y-1.5 text-sm text-ink-soft list-decimal pl-5">{d.target.steps.map((s: string) => <li key={s}>{s}</li>)}</ol>
            <p className="text-[11px] uppercase tracking-wider text-ink-faint font-bold mt-4">Your risk score: {d.profile.riskScore}/100</p>
            <div className="mt-2 space-y-1.5">
              {d.profile.riskFactors.map((f: any) => (
                <div key={f.label} className="flex items-center gap-2 text-xs">
                  <span className="w-28 shrink-0 font-semibold">{f.label}</span>
                  <span className="flex-1 h-2 rounded-full bg-paper-200 overflow-hidden"><span className="block h-full rounded-full bg-mint-500" style={{ width: `${(f.points / f.max) * 100}%` }} /></span>
                  <span className="w-10 text-right tabular-nums text-ink-faint">{f.points}/{f.max}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Block>

      {/* 3. The gap */}
      <Block n={3} title="The gap, in rupees" hint="Measured on what you have now plus the next 12 months of new money. We fix it with new money only — no selling, so no capital-gains tax.">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {d.gaps.map((g: any) => (
            <div key={g.cls} className="rounded-2xl border border-paper-200 p-4">
              <div className="flex items-center gap-2"><GlyphTile name={CLS[g.cls].glyph} size={34} /><p className="font-bold text-sm">{CLS[g.cls].label}</p></div>
              <p className={`font-display text-2xl font-semibold mt-3 tabular-nums ${g.gap > 0 ? 'text-pine-700' : 'text-ink-soft'}`}>{g.gap > 0 ? '+' : '−'}{inr(Math.abs(g.gap))}</p>
              <p className="text-[11px] text-ink-faint">{g.gap > 0 ? 'to add over the next year' : g.cls === 'cash' ? 'more than you need — put it to work' : 'already over target — pause new money here'}</p>
            </div>
          ))}
        </div>
      </Block>

      {/* 4. Monthly plan */}
      <Block n={4} title="Your monthly plan" hint="Direct plans only (lowest cost, no commission to anyone). Each fund has one job.">
        <div className="space-y-2.5">
          {d.plan.lines.map((l: any) => (
            <div key={l.fund.id + (l.goal || '')} className="rounded-2xl border border-paper-200 p-4 grid sm:grid-cols-[auto_1fr_auto] gap-3 items-start">
              <GlyphTile name={CLS[l.cls]?.glyph || 'coin'} size={42} />
              <div className="min-w-0">
                <p className="font-bold text-[15px] leading-tight">{l.fund.name}</p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  <Tag>{l.fund.category}</Tag><Tag>{l.fund.kind}</Tag><Tag>{l.fund.plan}</Tag>
                  {l.goal && <Tag tone="mint">For {l.goal}</Tag>}
                  {l.fund.lockIn !== 'None' && <Tag tone="amber">Lock-in: {l.fund.lockIn}</Tag>}
                </div>
                <p className="text-xs text-ink-soft mt-2">{l.fund.why} <span className="text-ink-faint">{l.reason}</span></p>
                <Riskometer level={l.fund.riskometer} />
                {l.fund.note && <p className="text-[11px] text-signal-amber mt-1.5">{l.fund.note}</p>}
              </div>
              <div className="sm:text-right">
                <p className="font-display text-2xl font-semibold tabular-nums">{inr(l.monthly)}</p>
                <p className="text-[11px] text-ink-faint">a month</p>
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between rounded-2xl bg-pine-900 text-white px-4 py-3">
            <span className="text-sm font-semibold">Total new SIPs</span>
            <span className="font-display text-2xl font-semibold tabular-nums">{inr(d.plan.total)}<span className="text-sm text-white/60"> /month</span></span>
          </div>
        </div>
        {d.stp && (
          <div className="mt-4 rounded-2xl border-2 border-dashed border-mint-500/50 bg-mint-100/40 p-4">
            <p className="font-bold text-sm inline-flex items-center gap-2"><Glyph name="swap" size={20} /> Put idle cash to work: {inr(d.stp.amount)} in 3 steps</p>
            <p className="text-xs text-ink-soft mt-1">{d.stp.why}</p>
            <p className="text-xs mt-2">Park it in <b>Parag Parikh Liquid Fund</b>, then move {inr(d.stp.perMonth)} a month: {d.stp.split.map((s: any) => `${s.pct}% ${s.fund.name}`).join(' · ')}.</p>
          </div>
        )}
      </Block>

      {/* 5. Goals */}
      {d.goals.length > 0 && (
        <Block n={5} title="Your dreams, funded" hint="Money for near goals sits somewhere calm; far goals ride equity. Monthly amounts use the assumed return of each mix.">
          <div className="grid md:grid-cols-2 gap-3">
            {d.goals.map((g: any) => {
              const pct = g.target ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
              return (
                <div key={g.id} className="rounded-2xl border border-paper-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="font-bold">{g.name}</p><p className="text-xs text-ink-faint">{inr(g.target)} · in {g.years} yrs</p></div>
                    <div className="text-right shrink-0"><p className="font-display text-xl font-semibold tabular-nums">{inr(g.monthlyNeeded)}</p><p className="text-[11px] text-ink-faint">a month needed</p></div>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-paper-100 overflow-hidden"><div className="h-full rounded-full bg-mint-500" style={{ width: `${pct}%` }} /></div>
                  <p className="text-[11px] text-ink-faint mt-1">{inr(g.saved)} saved ({pct}%)</p>
                  <p className="text-xs mt-2"><b>{g.mix}</b> · ~{g.assumedReturn}%/yr assumed</p>
                  <p className="text-[11px] text-ink-soft">{g.why}</p>
                  {g.fundedNow != null && g.fundedNow < g.monthlyNeeded && <p className="text-[11px] text-signal-amber mt-1">This month’s budget covers {inr(g.fundedNow)} — raise income or push the date to close the gap.</p>}
                </div>
              );
            })}
          </div>
        </Block>
      )}

      {/* 6. Projection */}
      <Block n={d.goals.length ? 6 : 5} title="What this does for future-you" hint={d.projectionNote}>
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {[5, 10, 15, 20, 25].map((y) => (
            <button key={y} onClick={() => setHorizon(y)} className={`rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-[0.97] ${horizon === y ? 'bg-pine-900 text-white' : 'bg-paper-100 text-ink-soft'}`}>{y} yrs</button>
          ))}
          <label className="ml-auto inline-flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={stepUp} onChange={(e) => setStepUp(e.target.checked)} /> Raise SIP 10% a year</label>
        </div>
        <ProjectionChart data={d.projection} stepUp={stepUp} />
        {proj && (
          <div className="grid sm:grid-cols-3 gap-3 mt-4">
            <Mini label="If nothing changes" value={inr(proj.today)} />
            <Mini label="With this plan" value={inr(stepUp ? proj.planStepUp : proj.plan)} accent />
            <Mini label="Difference" value={`+${inr((stepUp ? proj.planStepUp : proj.plan) - proj.today)}`} />
          </div>
        )}
      </Block>

      {/* 7. Tax */}
      <Block n={d.goals.length ? 7 : 6} title="Tax-smart moves">
        <ul className="space-y-2">{d.tax.map((t: string) => <li key={t} className="flex gap-2 text-sm text-ink-soft"><Glyph name="receipt" size={18} className="mt-0.5" />{t}</li>)}</ul>
      </Block>

      {/* 8. Buy with your broker */}
      <section className="rounded-3xl border-2 border-pine-900 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[.25em] text-ink-faint">Step {d.goals.length ? 8 : 7}</p>
            <h2 className="font-display text-2xl font-medium">Buy it with your broker</h2>
            <p className="text-sm text-ink-soft">Connect once. You approve every order. Money goes from your bank to the fund house — never through NeoDreams.</p>
          </div>
          {step === 'idle' && <button onClick={() => setStep('pick')} className="btn-primary">Connect a broker</button>}
          {conn && step !== 'idle' && <span className="chip bg-mint-100 text-pine-800 inline-flex items-center gap-1.5"><Glyph name="link" size={14} /> {conn.broker.name} · {conn.account}</span>}
        </div>

        {step === 'pick' && (
          <div className="grid sm:grid-cols-2 gap-3 mt-5">
            {d.brokers.map((b: any) => (
              <button key={b.id} onClick={() => { setBroker(b); setStep('consent'); }} className="text-left rounded-2xl border border-paper-200 p-4 flex items-center gap-3 hover:border-pine-700 hover:shadow-card transition active:scale-[0.98]">
                <span className="w-11 h-11 rounded-xl grid place-items-center text-white font-extrabold text-sm shrink-0" style={{ background: b.color }}>{b.initials}</span>
                <span className="min-w-0"><span className="block font-bold">{b.name}</span><span className="block text-xs text-ink-faint">{b.tag}</span></span>
                <span className="ml-auto text-xs font-bold text-pine-700">Connect →</span>
              </button>
            ))}
            <p className="sm:col-span-2 text-[11px] text-ink-faint">Demo brokers with made-up names. Real partners replace them after the tie-ups.</p>
          </div>
        )}

        {step === 'consent' && broker && (
          <div className="mt-5 rounded-2xl bg-paper-50 border border-paper-200 p-5 max-w-xl">
            <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-xl grid place-items-center text-white font-extrabold text-sm" style={{ background: broker.color }}>{broker.initials}</span>
              <p className="font-bold">NeoDreams wants to connect to {broker.name}</p></div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-faint mt-4">It can</p>
            <ul className="text-sm mt-1 space-y-1">{['See your holdings and orders', 'Place orders you approve, one basket at a time', 'Set up SIP mandates you approve'].map((x) => <li key={x} className="flex gap-2"><Glyph name="check" size={18} />{x}</li>)}</ul>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-faint mt-3">It can never</p>
            <ul className="text-sm mt-1 space-y-1">{['Move money out of your account', 'Place an order without your tap', 'Share your data with anyone else'].map((x) => <li key={x} className="flex gap-2"><Glyph name="lock" size={18} />{x}</li>)}</ul>
            <div className="flex gap-2 mt-5"><button onClick={() => connect(broker)} className="btn-primary">Allow and log in</button><button onClick={() => setStep('pick')} className="btn-secondary">Back</button></div>
          </div>
        )}

        {step === 'connecting' && <Waiting text={`Logging in to ${broker?.name}… (simulated)`} />}

        {step === 'basket' && (
          <div className="mt-5">
            <p className="text-sm font-bold">Your order basket</p>
            <div className="mt-2 divide-y divide-paper-100 rounded-2xl border border-paper-200">
              {d.plan.lines.map((l: any) => {
                const k = l.fund.id + (l.goal || ''); const b = basket[k];
                if (!b) return null;
                return (
                  <label key={k} className="flex flex-wrap items-center gap-3 px-4 py-3 cursor-pointer">
                    <input type="checkbox" checked={b.on} onChange={(e) => setBasket({ ...basket, [k]: { ...b, on: e.target.checked } })} />
                    <span className="flex-1 min-w-[180px] text-sm"><b>{l.fund.name}</b><span className="block text-[11px] text-ink-faint">Monthly SIP{l.fund.needsDemat ? ' · bought on the exchange' : ''}{l.fund.kind === 'Government scheme' ? ' · opened at your bank' : ''}</span></span>
                    <span className="inline-flex items-center rounded-xl border border-paper-200 px-2 py-1 text-sm">₹<input type="number" min={0} step={100} value={Math.round(b.amount / 100)} onChange={(e) => setBasket({ ...basket, [k]: { ...b, amount: Math.max(0, Number(e.target.value) || 0) * 100 } })} className="w-20 bg-transparent text-right tabular-nums outline-none" /></span>
                  </label>
                );
              })}
              {d.stp && basket['stp'] && (
                <label className="flex flex-wrap items-center gap-3 px-4 py-3 cursor-pointer">
                  <input type="checkbox" checked={basket['stp'].on} onChange={(e) => setBasket({ ...basket, stp: { ...basket['stp'], on: e.target.checked } })} />
                  <span className="flex-1 text-sm"><b>One-time: {inr(d.stp.amount)}</b><span className="block text-[11px] text-ink-faint">Idle cash, split across {d.stp.split.length} funds</span></span>
                </label>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-4">
              <span className="text-sm">SIP date</span>
              {d.plan.sipDates.map((x: number) => <button key={x} onClick={() => setSipDate(x)} className={`rounded-full px-3 py-1 text-xs font-bold ${sipDate === x ? 'bg-pine-900 text-white' : 'bg-paper-100'}`}>{x}th</button>)}
              <span className="ml-auto text-sm">Monthly total <b className="tabular-nums">{inr(basketTotal)}</b></span>
              <button onClick={place} disabled={!chosen.length} className="btn-primary">Review &amp; place orders</button>
            </div>
          </div>
        )}

        {step === 'placing' && <Waiting text={`Sending ${chosen.length} orders to ${broker?.name}… (simulated)`} />}

        {step === 'done' && result && (
          <div className="mt-5">
            <div className="rounded-2xl bg-mint-100 p-4 flex items-center gap-3"><Glyph name="party" size={32} />
              <div><p className="font-bold">Orders sent to {result.broker}</p><p className="text-xs text-ink-soft">Simulated for the demo — no real order was placed.</p></div></div>
            <div className="mt-3 grid md:grid-cols-2 gap-3">
              {result.slips.map((s: any, i: number) => (
                <div key={i} className="rounded-2xl border border-paper-200 p-4">
                  <div className="flex items-start justify-between gap-2"><p className="font-bold text-sm">{s.fund || s.fundId}</p>
                    <span className={`chip text-[10px] ${s.status === 'rejected' ? 'bg-coral-100 text-coral-700' : s.status === 'handoff' ? 'bg-paper-100 text-ink-soft' : 'bg-mint-100 text-pine-800'}`}>{String(s.status).replace('_', ' ')}</span></div>
                  {s.orderId && <p className="text-[11px] text-ink-faint">Order {s.orderId} · {inr(s.amount)} · {s.type === 'sip' ? 'SIP' : 'one-time'}</p>}
                  {s.timeline && <ol className="mt-2 space-y-1">{s.timeline.map((t: string, j: number) => <li key={t} className="text-xs flex gap-2"><span className={`w-4 h-4 rounded-full grid place-items-center text-[9px] font-bold ${j === 0 ? 'bg-mint-500 text-white' : 'bg-paper-100 text-ink-faint'}`}>{j + 1}</span>{t}</li>)}</ol>}
                  {s.reason && <p className="text-xs text-ink-soft mt-1">{s.reason}</p>}
                </div>
              ))}
            </div>
            <button onClick={() => { setStep('basket'); setResult(null); }} className="btn-secondary mt-3">Back to basket</button>
          </div>
        )}
      </section>

      <p className="text-[11px] text-ink-faint leading-relaxed max-w-3xl">{d.disclaimer}</p>
    </div>
  );
}

function HeroStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-2.5 min-w-0">
      <p className="text-[10px] uppercase tracking-wider text-white/60 font-bold">{label}</p>
      <p className="font-display text-lg font-semibold mt-0.5 truncate">{value}</p>
      {sub && <p className="text-[10px] text-white/60 truncate">{sub}</p>}
    </div>
  );
}
function Block({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex gap-3 items-start mb-4">
        <span className="w-8 h-8 rounded-full bg-pine-900 text-white grid place-items-center font-display font-semibold shrink-0">{n}</span>
        <div className="min-w-0"><h2 className="font-display text-xl font-medium">{title}</h2>{hint && <p className="text-xs text-ink-soft mt-0.5 text-pretty">{hint}</p>}</div>
      </div>
      {children}
    </section>
  );
}
function Tag({ children, tone }: { children: React.ReactNode; tone?: 'mint' | 'amber' }) {
  return <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${tone === 'mint' ? 'bg-mint-100 text-pine-800' : tone === 'amber' ? 'bg-gold-100 text-gold-700' : 'bg-paper-100 text-ink-soft'}`}>{children}</span>;
}
function Riskometer({ level }: { level: string }) {
  const i = RISKOMETER.indexOf(level);
  return (
    <div className="mt-2 flex items-center gap-2">
      <div className="flex gap-0.5">{RISKOMETER.map((_, j) => <span key={j} className="w-4 h-1.5 rounded-full" style={{ background: j <= i ? ['#4ECCAE', '#83DEC7', '#FFD27E', '#FFB547', '#FF9C6E', '#FF6B4A'][j] : '#E7E2D6' }} />)}</div>
      <span className="text-[10.5px] text-ink-faint">Riskometer: {level}</span>
    </div>
  );
}
function Mini({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return <div className={`rounded-2xl p-4 ${accent ? 'bg-pine-900 text-white' : 'bg-paper-50 border border-paper-200'}`}><p className={`text-[11px] font-bold uppercase tracking-wider ${accent ? 'text-mint-300' : 'text-ink-faint'}`}>{label}</p><p className="font-display text-2xl font-semibold tabular-nums mt-1">{value}</p></div>;
}
function Waiting({ text }: { text: string }) {
  return <div className="mt-5 flex items-center gap-3 text-sm text-ink-soft"><span className="w-6 h-6 rounded-full border-[3px] border-mint-100 border-t-mint-500 animate-spin" />{text}</div>;
}
function ProjectionChart({ data, stepUp }: { data: any[]; stepUp: boolean }) {
  const W = 640, H = 200, P = 34;
  const max = Math.max(...data.map((d) => Math.max(stepUp ? d.planStepUp : d.plan, d.today))) || 1;
  const x = (y: number) => P + (y / 25) * (W - P - 10);
  const y = (v: number) => H - 22 - (v / max) * (H - 40);
  const line = (k: string) => data.map((d, i) => `${i ? 'L' : 'M'}${x(d.year)},${y(d[k])}`).join(' ');
  const area = (k: string) => `${line(k)} L${x(25)},${H - 22} L${x(data[0].year)},${H - 22} Z`;
  const k = stepUp ? 'planStepUp' : 'plan';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Projected value: plan vs today">
      <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2FBC9B" stopOpacity=".35" /><stop offset="1" stopColor="#2FBC9B" stopOpacity="0" /></linearGradient></defs>
      {[0, 0.5, 1].map((f) => <line key={f} x1={P} x2={W - 10} y1={y(max * f)} y2={y(max * f)} stroke="#E7E2D6" strokeDasharray="3 4" />)}
      <path d={area(k)} fill="url(#pg)" />
      <path d={line(k)} fill="none" stroke="#16544B" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <path d={line('today')} fill="none" stroke="#9AA5A2" strokeWidth={2.5} strokeDasharray="6 5" strokeLinecap="round" />
      {data.map((d) => <text key={d.year} x={x(d.year)} y={H - 6} textAnchor="middle" fontSize="11" fill="#7C8782">{d.year}y</text>)}
      <text x={x(25) - 4} y={y(data[data.length - 1][k]) - 8} textAnchor="end" fontSize="12" fontWeight="700" fill="#16544B">With plan</text>
      <text x={x(25) - 4} y={y(data[data.length - 1].today) - 8} textAnchor="end" fontSize="12" fontWeight="700" fill="#7C8782">Today’s path</text>
    </svg>
  );
}
