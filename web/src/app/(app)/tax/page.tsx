'use client';
import { LoadingScreen } from '@/components/Skeleton';

const TAX_QUIPS = [
  'Finding deductions the taxman forgot to mention…',
  'Arguing old regime vs new on your behalf…',
  'Doing the math you’d rather not…',
  'Counting every rupee back into your pocket…',
  'Making peace with Form 16…',
  'Turning receipts into refunds…',
];

import { useEffect, useState } from 'react';
import { get, post, downloadFile } from '@/lib/api';
import { inr } from '@/lib/format';
import Link from 'next/link';
import { Disclosure, Section, Pill, C } from '@/components/kit';
import { UpgradeBanner } from '@/components/UpgradeBanner';
import { ItrDocPrep } from '@/components/ItrDocPrep';
import { Glyph, type GlyphName } from '@/components/Glyph';

const TAX_TABS = [
  { id: 'story', label: 'Your tax' },
  { id: 'save', label: 'Save more' },
  { id: 'ca', label: 'For your CA' },
  { id: 'plan', label: 'Plan ahead' },
  { id: 'file', label: 'File my ITR' },
  { id: 'learn', label: 'Learn' },
];

const INST_STATUS: Record<string, { tone: any; label: string }> = {
  due_soon: { tone: 'red', label: 'Due now' },
  upcoming: { tone: 'amber', label: 'Upcoming' },
  paid_window: { tone: 'gray', label: 'Later' },
  passed: { tone: 'green', label: 'Passed' },
};

function TaxCopilot({ c }: { c: any }) {
  function downloadPack() {
    const p = c.readyPack;
    const lines = [
      `NeoDreams — Tax Ready Pack (FY ${p.fy})`,
      `Generated: ${new Date(p.generatedAt).toLocaleString('en-IN')}`,
      ``,
      `Recommended regime: ${p.recommendedRegime.toUpperCase()}`,
      `Gross income:       ₹${Math.round(p.grossIncome / 100).toLocaleString('en-IN')}`,
      `Total deductions:   ₹${Math.round(p.totalDeductions / 100).toLocaleString('en-IN')}`,
      `Taxable income:     ₹${Math.round(p.taxableIncome / 100).toLocaleString('en-IN')}`,
      `Estimated tax:      ₹${Math.round(p.estimatedTax / 100).toLocaleString('en-IN')} (${p.effectiveRatePct}% effective)`,
      ``,
      `Deductions used:`,
      ...p.deductionItems.map((d: any) => `  • ${d.section}: ₹${Math.round(d.used / 100).toLocaleString('en-IN')} of ₹${Math.round(d.limit / 100).toLocaleString('en-IN')}`),
      ``,
      `Documents to share with your CA:`,
      ...p.documentsNeeded.map((d: string) => `  • ${d}`),
      ``,
      `Note: estimates for planning. Verify with your CA / the Income Tax portal before filing.`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `neodreams-tax-pack-${p.fy}.txt`; a.click();
  }
  const mailto = `mailto:?subject=${encodeURIComponent(`My tax pack (FY ${c.readyPack.fy})`)}&body=${encodeURIComponent('Hi, attaching my NeoDreams tax summary for filing. Please find the figures and document list in the attached file.')}`;

  return (
    <Section id="copilot" title="Plan ahead through the year" hint="The things a CA usually tracks — sorted for you.">
      <div className="card p-5 border-l-4 border-l-mint-500 mb-4"><p className="text-sm text-ink-soft leading-relaxed">{c.season}</p></div>

      {/* Advance tax timeline */}
      <div className="card p-6 mb-4">
        <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-1">Advance tax</h3>
        <p className="text-xs text-ink-soft mb-4 leading-relaxed">{c.advanceTax.reason}</p>
        {c.advanceTax.applicable && (
          <ul className="space-y-3">
            {c.advanceTax.instalments.map((ins: any, i: number) => {
              const st = INST_STATUS[ins.status] || INST_STATUS.upcoming;
              return (
                <li key={i} className="flex items-center gap-4 text-sm">
                  <div className="flex flex-col items-center">
                    <span className={`w-2.5 h-2.5 rounded-full ${ins.status === 'due_soon' ? 'bg-signal-red' : ins.status === 'passed' ? 'bg-signal-green' : 'bg-paper-200'}`} />
                    {i < c.advanceTax.instalments.length - 1 && <span className="w-px h-6 bg-paper-200 my-1" />}
                  </div>
                  <div className="flex-1 flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <span className="font-semibold">{ins.label}</span>
                      <span className="text-ink-faint"> · due {new Date(ins.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-ink-soft">{inr(ins.cumulativeAmount)} ({ins.cumulativePct}%)</span>
                      <Pill tone={st.tone}>{st.label}</Pill>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        {/* Proof checklist */}
        <div className="card p-6">
          <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-3">Proof collection calendar</h3>
          <ul className="space-y-2 text-sm">
            {c.proofChecklist.map((p: any, i: number) => (
              <li key={i} className="flex justify-between gap-3"><span className="text-ink-soft">{p.item}</span><span className="text-[11px] text-ink-faint whitespace-nowrap">{p.when}</span></li>
            ))}
          </ul>
        </div>
        {/* Harvesting */}
        <div className="card p-6">
          <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-2">Capital-gains harvesting</h3>
          <p className="font-display text-xl font-semibold tabular-nums">{inr(c.harvesting.ltcgFreeLimit)}<span className="text-xs text-ink-faint font-normal"> tax-free/yr</span></p>
          <p className="text-xs text-ink-soft mt-2 leading-relaxed">{c.harvesting.note}</p>
        </div>
      </div>

      {/* CA-ready pack */}
      <div className="card p-6 bg-pine-950 text-white">
        <h3 className="text-sm font-bold uppercase tracking-widest text-mint-300 mb-1">CA-ready pack</h3>
        <p className="text-sm text-white/80 leading-relaxed">Everything a CA needs to file, assembled: your regime, income, deductions, estimated tax and document checklist. Download it and hand it over — or do it yourself on the IT portal.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={downloadPack} className="rounded-full bg-mint-500 text-pine-950 px-5 py-2 text-sm font-bold hover:bg-mint-400 transition-colors">Download my tax pack</button>
          <a href={mailto} className="rounded-full border border-white/30 text-white px-5 py-2 text-sm font-bold hover:bg-white/10 transition-colors">Share with a CA</a>
        </div>
      </div>
    </Section>
  );
}

// Comprehensive, CA-usable computation across every income head.
function FullBreakdown({ f, onFile }: { f: any; onFile: () => void }) {
  const i = f.inputs;
  const rec = f.recommendedRegime === 'old' ? f.old : f.new;
  const other = f.recommendedRegime === 'old' ? f.new : f.old;
  const R = (v: number) => `₹${Math.round(v / 100).toLocaleString('en-IN')}`;
  const incomeRows: [string, number][] = ([
    ['Salary (gross)', i.grossSalary], ['Interest income', i.interestIncome],
    ['House property', i.housePropertyIncome], ['Other (dividends, etc.)', i.otherIncome],
    ['Business / profession', i.businessIncome], ['Short-term capital gains (equity)', i.stcgEquity],
    ['Long-term capital gains (equity)', i.ltcgEquity], ['Other capital gains', i.otherCapitalGains],
  ] as [string, number][]).filter(([, v]) => v);
  const dedRows: [string, number][] = ((f.recommendedRegime === 'old' ? [
    ['80C', i.ded80C], ['80CCD(1B) NPS', i.ded80CCD1B], ['80D health', i.ded80D],
    ['24(b) home-loan interest', i.ded24b], ['80G donations', i.ded80G], ['80E education loan', i.ded80E],
    ['HRA exemption', i.hraExempt], ['Employer NPS 80CCD(2)', i.employerNps],
  ] : [['Employer NPS 80CCD(2)', i.employerNps]]) as [string, number][]).filter(([, v]) => v);
  const refund = rec.refundOrPayable;

  function download() {
    const L: string[] = [
      `NeoDreams — Full Tax Computation (FY ${f.fy})`, `Generated: ${new Date().toLocaleString('en-IN')}`, '',
      `ITR form: ${f.form.code} (${f.form.name}) — ${f.form.why}`, `Recommended regime: ${f.recommendedRegime.toUpperCase()}`, '',
      'INCOME', ...incomeRows.map(([l, v]) => `  ${l.padEnd(36)} ${R(v)}`),
      `  ${'Gross total income'.padEnd(36)} ${R(rec.grossTotalIncome)}`, '',
      'DEDUCTIONS', ...dedRows.map(([l, v]) => `  ${l.padEnd(36)} ${R(v)}`),
      `  ${'Total deductions'.padEnd(36)} ${R(rec.deductions)}`, '',
      `Taxable income (slab):              ${R(rec.totalIncome)}`,
      `Tax on slab income:                 ${R(rec.slabTax)}`,
      `Less 87A rebate:                    ${R(rec.rebate)}`,
      `Capital-gains tax (special rates):  ${R(rec.capitalGainsTax)}`,
      `Surcharge:                          ${R(rec.surcharge)}`,
      `Health & education cess (4%):       ${R(rec.cess)}`,
      `TOTAL TAX:                          ${R(rec.totalTax)}`, '',
      `Taxes already paid (TDS+advance):   ${R(rec.taxesPaid)}`,
      `${refund >= 0 ? 'REFUND DUE' : 'TAX PAYABLE'}:                         ${R(Math.abs(refund))}`, '',
      ...(f.carryForward && (f.carryForward.businessLoss || f.carryForward.housePropertyLoss || f.carryForward.stcl || f.carryForward.ltcl) > 0 ? [
        'LOSSES CARRIED FORWARD',
        f.carryForward.stcl > 0 ? `  Short-term capital loss:           ${R(f.carryForward.stcl)}` : '',
        f.carryForward.ltcl > 0 ? `  Long-term capital loss:            ${R(f.carryForward.ltcl)}` : '',
        f.carryForward.housePropertyLoss > 0 ? `  House-property loss:               ${R(f.carryForward.housePropertyLoss)}` : '',
        f.carryForward.businessLoss > 0 ? `  Business loss:                     ${R(f.carryForward.businessLoss)}` : '',
        '',
      ] : []),
      f.needsCA?.required ? `NOTE: ${f.needsCA.reason}` : '',
      'Estimate for self-filing — cross-check against Form 26AS / AIS before filing.',
    ];
    const blob = new Blob([L.filter((x) => x !== undefined).join('\n')], { type: 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `neodreams-tax-computation-${f.fy}.txt`; a.click();
  }

  return (
    <Section id="computation" title="Your full tax computation" hint="Every income head, both regimes, ready for you or your CA.">
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <span className="chip bg-pine-900 text-white">{f.form.code} · {f.form.name}</span>
        <span className="text-xs text-ink-soft">{f.form.why}</span>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Income + deductions */}
        <div className="card p-6">
          <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-3">Income</h3>
          <ul className="text-sm space-y-1.5">
            {incomeRows.length ? incomeRows.map(([l, v]) => (
              <li key={l} className="flex justify-between"><span className="text-ink-soft">{l}</span><span className="tabular-nums">{inr(v)}</span></li>
            )) : <li className="text-ink-faint">No income recorded yet — upload your payslip/Form 16 and other documents.</li>}
            <li className="flex justify-between font-semibold border-t border-paper-100 pt-1.5 mt-1.5"><span>Gross total income</span><span className="tabular-nums">{inr(rec.grossTotalIncome)}</span></li>
          </ul>
          {dedRows.length > 0 && (
            <>
              <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mt-4 mb-2">Deductions ({f.recommendedRegime} regime)</h3>
              <ul className="text-sm space-y-1.5">
                {dedRows.map(([l, v]) => <li key={l} className="flex justify-between"><span className="text-ink-soft">{l}</span><span className="tabular-nums">−{inr(v)}</span></li>)}
                <li className="flex justify-between font-semibold border-t border-paper-100 pt-1.5 mt-1.5"><span>Total deductions</span><span className="tabular-nums">−{inr(rec.deductions)}</span></li>
              </ul>
            </>
          )}
        </div>

        {/* Tax computation */}
        <div className="card p-6">
          <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-3">Tax ({f.recommendedRegime} regime)</h3>
          <ul className="text-sm space-y-1.5">
            <li className="flex justify-between"><span className="text-ink-soft">Taxable income (slab)</span><span className="tabular-nums">{inr(rec.totalIncome)}</span></li>
            <li className="flex justify-between"><span className="text-ink-soft">Tax on slab income</span><span className="tabular-nums">{inr(rec.slabTax)}</span></li>
            {rec.rebate > 0 && <li className="flex justify-between"><span className="text-ink-soft">Less: 87A rebate</span><span className="tabular-nums text-signal-green">−{inr(rec.rebate)}</span></li>}
            {rec.capitalGainsTax > 0 && <li className="flex justify-between"><span className="text-ink-soft">Capital-gains tax (special)</span><span className="tabular-nums">{inr(rec.capitalGainsTax)}</span></li>}
            {rec.surcharge > 0 && <li className="flex justify-between"><span className="text-ink-soft">Surcharge</span><span className="tabular-nums">{inr(rec.surcharge)}</span></li>}
            <li className="flex justify-between"><span className="text-ink-soft">Health & education cess</span><span className="tabular-nums">{inr(rec.cess)}</span></li>
            <li className="flex justify-between font-semibold border-t border-paper-100 pt-1.5 mt-1.5"><span>Total tax</span><span className="tabular-nums">{inr(rec.totalTax)}</span></li>
            <li className="flex justify-between"><span className="text-ink-soft">Taxes paid (TDS + advance)</span><span className="tabular-nums">−{inr(rec.taxesPaid)}</span></li>
          </ul>
          <div className={`mt-3 rounded-xl p-4 ${refund >= 0 ? 'bg-signal-green/10' : 'bg-signal-red/10'}`}>
            <p className="text-[11px] uppercase tracking-wider font-bold text-ink-faint">{refund >= 0 ? 'Refund due' : 'Tax payable'}</p>
            <p className={`font-display text-2xl font-semibold ${refund >= 0 ? 'text-signal-green' : 'text-signal-red'}`}>{inr(Math.abs(refund))}</p>
          </div>
          <p className="text-[11px] text-ink-faint mt-2">Old regime tax {inr(other.totalTax)} · {f.recommendedRegime} regime saves {inr(Math.abs(other.totalTax - rec.totalTax))}.</p>
        </div>
      </div>

      {/* Losses set off this year + carried forward */}
      {(f.setOffNotes?.length > 0 || (f.carryForward && (f.carryForward.businessLoss || f.carryForward.housePropertyLoss || f.carryForward.stcl || f.carryForward.ltcl) > 0)) && (
        <div className="card p-5 mt-3">
          <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-2">Losses &amp; set-off</h3>
          {f.setOffNotes?.length > 0 && (
            <ul className="space-y-1.5 text-xs text-ink-soft leading-relaxed mb-3">
              {f.setOffNotes.map((n: string, i: number) => <li key={i} className="flex gap-2"><span className="text-mint-500 font-bold shrink-0">·</span>{n}</li>)}
            </ul>
          )}
          {f.carryForward && (f.carryForward.businessLoss || f.carryForward.housePropertyLoss || f.carryForward.stcl || f.carryForward.ltcl) > 0 && (
            <>
              <p className="text-xs font-bold text-ink-soft mb-1.5">Carried forward to next year (offset future income of the same type):</p>
              <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-1 text-sm">
                {f.carryForward.stcl > 0 && <li className="flex justify-between"><span className="text-ink-soft">Short-term capital loss</span><span className="tabular-nums">{inr(f.carryForward.stcl)}</span></li>}
                {f.carryForward.ltcl > 0 && <li className="flex justify-between"><span className="text-ink-soft">Long-term capital loss</span><span className="tabular-nums">{inr(f.carryForward.ltcl)}</span></li>}
                {f.carryForward.housePropertyLoss > 0 && <li className="flex justify-between"><span className="text-ink-soft">House-property loss</span><span className="tabular-nums">{inr(f.carryForward.housePropertyLoss)}</span></li>}
                {f.carryForward.businessLoss > 0 && <li className="flex justify-between"><span className="text-ink-soft">Business loss</span><span className="tabular-nums">{inr(f.carryForward.businessLoss)}</span></li>}
              </ul>
              <p className="text-[11px] text-ink-faint mt-2">Capital & business losses carry forward up to 8 years (only against the same income type); house-property loss too. File before the due date to keep them.</p>
            </>
          )}
        </div>
      )}

      {f.needsCA?.required && <div className="card p-4 mt-3 border-l-4 border-l-signal-amber text-sm text-ink-soft">{f.needsCA.reason}</div>}

      <button onClick={onFile} className="group mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full text-white px-8 py-4 text-base font-bold shadow-lg shadow-mint-500/20 hover:scale-[1.02] transition-transform" style={{ background: 'linear-gradient(135deg,#0F3D34 0%,#177a67 100%)' }}>
        Prepare &amp; file my ITR
        <span className="group-hover:translate-x-1 transition-transform" aria-hidden>→</span>
      </button>
      <p className="text-[11px] text-ink-faint mt-2">Computed from your profile + uploaded documents. Upload more under <Link href="/records" className="text-pine-700 underline">Monthly records</Link> to make this exact. Estimate for self-filing — verify against Form 26AS/AIS.</p>
    </Section>
  );
}


// ── "Your tax" — the whole page explained in plain words (D-70) ─────────────
const STATUS_UI: Record<string, { label: string; cls: string }> = {
  refund: { label: 'Refund coming', cls: 'bg-signal-green/15 text-signal-green' },
  payable: { label: 'Still to pay', cls: 'bg-signal-red/15 text-signal-red' },
  settled: { label: 'All settled', cls: 'bg-white/15 text-white' },
  no_tax: { label: 'No tax due', cls: 'bg-signal-green/15 text-signal-green' },
};
function ItrPackActions({ caLinkId, compact = false }: { caLinkId: string | null; compact?: boolean }) {
  const [busy, setBusy] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  async function download() { setBusy('dl'); setErr(''); try { await downloadFile('/user/itr-pack', 'ITR-pack.zip'); setMsg('Downloaded — the zip has your computation and every document, sorted into folders.'); } catch (e: any) { setErr(e.message); } finally { setBusy(''); } }
  async function send() { if (!caLinkId) return; setBusy('send'); setErr(''); try { const r = await post(`/user/ca/links/${caLinkId}/itr-pack`, {}); setMsg(`Sent to your CA — ${r.included.length} sections.${r.missing.length ? ` Not in NeoDreams yet: ${r.missing.join(', ')}.` : ''}`); } catch (e: any) { setErr(e.message); } finally { setBusy(''); } }
  return (
    <div className={compact ? '' : 'card p-5 bg-pine-950 text-white'}>
      {!compact && <><p className="text-sm font-bold text-mint-300 inline-flex items-center gap-1.5"><Glyph name="box" size={18} tone="dark" /> Your ITR pack, in one click</p>
        <p className="text-xs text-white/75 mt-1 leading-relaxed">Your tax computation plus Form 16, 26AS/AIS, payslips, interest certificates, capital gains, deduction proofs and policies — one zip, in numbered folders, with a list of anything missing.</p></>}
      <div className="mt-3 flex flex-wrap gap-2">
        {caLinkId
          ? <button onClick={send} disabled={!!busy} className="rounded-full bg-mint-500 text-pine-950 px-5 py-2 text-sm font-bold hover:bg-mint-400 disabled:opacity-50">{busy === 'send' ? 'Sending…' : 'Send to my CA'}</button>
          : <Link href="/advisor" className="rounded-full bg-mint-500 text-pine-950 px-5 py-2 text-sm font-bold hover:bg-mint-400">Connect my CA</Link>}
        <button onClick={download} disabled={!!busy} className={`rounded-full px-5 py-2 text-sm font-bold border disabled:opacity-50 ${compact ? 'border-paper-200 text-ink hover:border-pine-600' : 'border-white/30 text-white hover:bg-white/10'}`}>{busy === 'dl' ? 'Packing…' : 'Download zip'}</button>
      </div>
      {msg && <p className={`text-xs mt-2 ${compact ? 'text-pine-800' : 'text-mint-200'}`}>{msg}</p>}
      {err && <p className="text-xs mt-2 text-signal-red">{err}</p>}
    </div>
  );
}

function StoryView({ s, goto }: { s: any; goto: (t: string) => void }) {
  const [open, setOpen] = useState<string>('');
  const h = s.headline;
  const st = STATUS_UI[h.status] || STATUS_UI.settled;
  const earned = Math.max(1, s.steps.find((x: any) => x.key === 'earned')?.amount || 1);
  const bands = (s.slabs || []).filter((b: any) => b.taxedAmount > 0);
  const maxBand = Math.max(1, ...bands.map((b: any) => b.taxedAmount));
  const rc = s.regimeCompare;
  const maxR = Math.max(1, rc.oldTax, rc.newTax);
  const confDots = s.confidence.level === 'verified' ? 3 : s.confidence.level === 'partly_verified' ? 2 : 1;
  return (
    <div className="space-y-5 pw-fade-up">
      {/* 1 · The answer */}
      <div className="rounded-3xl p-6 sm:p-8 text-white bg-gradient-to-br from-pine-950 to-pine-800 shadow-card">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-mint-300">
          <span>FY {s.fy}</span><span className="text-white/40">·</span><span>{s.regime} regime</span><span className="text-white/40">·</span><span>{s.ca.form.code}</span>
        </div>
        <p className="mt-3 text-sm text-white/70">Your income tax this year</p>
        <p className="font-display text-5xl sm:text-6xl font-semibold tabular-nums mt-1">{inr(h.totalTax)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-white/80">
          <span>≈ {inr(h.monthly)} a month</span><span className="text-white/30">|</span><span>{h.effectiveRatePct}% of what you earn</span>
          <span className={`chip ${st.cls}`}>{st.label}{h.status === 'refund' || h.status === 'payable' ? ` · ${inr(Math.abs(h.refundOrPayable))}` : ''}</span>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-white/90 max-w-2xl">{h.sentence}</p>
      </div>

      {/* 2 · Saving + confidence */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-6 border-l-4 border-l-signal-green">
          <p className="text-xs font-bold uppercase tracking-widest text-ink-faint">Already saving you</p>
          <p className="font-display text-3xl font-semibold text-signal-green tabular-nums mt-1">{inr(s.saving.total)}</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li className="flex justify-between"><span className="text-ink-soft">Choosing the {s.regime} regime</span><span className="tabular-nums">{inr(s.saving.regime)}</span></li>
            <li className="flex justify-between"><span className="text-ink-soft">Deductions you claim</span><span className="tabular-nums">{inr(s.saving.deductions)}</span></li>
          </ul>
          <button onClick={() => goto('save')} className="mt-3 text-sm font-semibold text-pine-700 hover:underline">See how to save more →</button>
        </div>
        <div className="card p-6">
          <p className="text-xs font-bold uppercase tracking-widest text-ink-faint">How sure is this?</p>
          <div className="flex items-center gap-1.5 mt-2">{[1, 2, 3].map((d) => <span key={d} className={`h-2.5 w-10 rounded-full ${d <= confDots ? 'bg-pine-700' : 'bg-paper-200'}`} />)}
            <span className="text-sm font-semibold ml-2">{s.confidence.level === 'verified' ? 'Verified' : s.confidence.level === 'partly_verified' ? 'Partly verified' : 'Estimate'}</span></div>
          <p className="text-sm text-ink-soft mt-3 leading-relaxed">{s.confidence.sentence}</p>
          {s.confidence.missingDocs.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">{s.confidence.missingDocs.map((m: any) => <Link key={m.type} href="/records" className="chip bg-paper-100 text-ink hover:bg-mint-100">+ {m.label}</Link>)}</div>
          )}
          <p className="text-[11px] text-ink-faint mt-3">Soon NeoDreams will fetch these for you automatically (with your permission) — no uploads.</p>
        </div>
      </div>

      {/* 3 · How we got there */}
      <div className="card p-6">
        <h3 className="font-display text-xl font-medium">How we got from your income to your tax</h3>
        <p className="text-xs text-ink-soft mt-1">Tap any line to see what it means.</p>
        <ul className="mt-4 space-y-1">
          {s.steps.map((x: any) => {
            const isEq = x.sign === '=';
            const tone = x.key === 'result' ? (h.refundOrPayable >= 0 ? 'text-signal-green' : 'text-signal-red') : x.sign === '-' ? 'text-signal-green' : 'text-ink';
            const w = Math.max(2, Math.min(100, (x.amount / earned) * 100));
            return (
              <li key={x.key} className={isEq ? 'border-t border-paper-200 pt-2 mt-2' : ''}>
                <button onClick={() => setOpen(open === x.key ? '' : x.key)} className="w-full text-left group">
                  <div className="flex items-center justify-between gap-3">
                    <span className={`text-sm ${isEq ? 'font-semibold' : 'text-ink-soft'} group-hover:text-ink`}>{x.label} <span className="text-[10px] text-ink-faint">ⓘ</span></span>
                    <span className={`tabular-nums text-sm ${isEq ? 'font-semibold' : ''} ${tone}`}>{x.sign === '-' ? '−' : x.sign === '+' && x.key !== 'earned' ? '+' : ''}{inr(x.amount)}</span>
                  </div>
                  <div className="h-1.5 mt-1 bg-paper-100 rounded-full overflow-hidden"><div className={`h-full rounded-full ${x.sign === '-' ? 'bg-signal-green/60' : isEq ? 'bg-pine-800' : 'bg-pine-600/60'}`} style={{ width: `${w}%` }} /></div>
                </button>
                {open === x.key && <p className="text-xs text-ink-soft mt-1.5 mb-1 leading-relaxed">{x.explain}</p>}
              </li>
            );
          })}
        </ul>
      </div>

      {/* 4 · Slabs + regime */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-6">
          <h3 className="font-display text-lg font-medium">Where your tax comes from</h3>
          <p className="text-xs text-ink-soft mt-1">Each slice of your income is taxed at its own rate — only the top slices pay the higher rates.</p>
          {bands.length ? (
            <ul className="mt-4 space-y-2.5">
              {bands.map((b: any, k: number) => (
                <li key={k}>
                  <div className="flex justify-between text-xs"><span className="text-ink-soft">{inr(b.from)} – {b.to ? inr(b.to) : 'above'} <strong className="text-ink">at {b.ratePct}%</strong></span><span className="tabular-nums">{inr(b.tax)}</span></div>
                  <div className="h-2 mt-1 bg-paper-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(b.taxedAmount / maxBand) * 100}%`, background: b.ratePct === 0 ? '#9fd8b8' : C.pine700, opacity: 0.35 + Math.min(0.65, b.ratePct / 40) }} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-faint mt-4">No slab income yet.</p>}
          {s.steps.some((x: any) => x.key === 'rebate') && <p className="text-[11px] text-ink-faint mt-3">The 87A rebate then wipes out this slab tax because your taxable income is under the limit.</p>}
        </div>
        <div className="card p-6">
          <h3 className="font-display text-lg font-medium">Old or new regime?</h3>
          <div className="mt-4 space-y-3">
            {[['old', rc.oldTax], ['new', rc.newTax]].map(([r, v]: any) => (
              <div key={r}>
                <div className="flex justify-between text-sm"><span className={rc.recommended === r ? 'font-semibold' : 'text-ink-soft'}>{r === 'old' ? 'Old regime' : 'New regime'}{rc.recommended === r ? ' · best for you' : ''}</span><span className="tabular-nums">{inr(v)}</span></div>
                <div className="h-2.5 mt-1 bg-paper-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(v / maxR) * 100}%`, background: rc.recommended === r ? C.pine700 : '#c9d3cf' }} /></div>
              </div>
            ))}
          </div>
          <p className="text-sm text-ink-soft mt-4 leading-relaxed">{rc.sentence}</p>
        </div>
      </div>

      {/* 5 · Next moves */}
      {s.moves.length > 0 && (
        <div className="card p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-lg font-medium">Do these next</h3>
            <span className="text-sm font-semibold text-signal-green">up to {inr(s.moves.reduce((a: number, m: any) => a + m.taxSaved, 0))} less tax</span>
          </div>
          <ul className="mt-3 divide-y divide-paper-100">
            {s.moves.slice(0, 3).map((m: any, k: number) => (
              <li key={k} className="py-3 flex items-start justify-between gap-4">
                <div><p className="text-sm font-semibold">{m.title}</p><p className="text-xs text-ink-soft mt-0.5 leading-relaxed">{m.how}</p></div>
                <span className="font-display text-base font-semibold text-signal-green tabular-nums whitespace-nowrap">−{inr(m.taxSaved)}</span>
              </li>
            ))}
          </ul>
          <button onClick={() => goto('save')} className="mt-1 text-sm font-semibold text-pine-700 hover:underline">All ways to save →</button>
        </div>
      )}

      {/* 6 · Hand-off */}
      <ItrPackActions caLinkId={s.caLinkId} />
    </div>
  );
}

export default function TaxPage() {
  const [tax, setTax] = useState<any>(null);
  const [full, setFull] = useState<any>(null);
  const [story, setStory] = useState<any>(null);
  const [tab, setTab] = useState('story');
  useEffect(() => { get('/tax').then(setTax).catch(() => {}); get('/tax/full').then(setFull).catch(() => {}); get('/tax/story').then(setStory).catch(() => {}); }, []);
  const c = tax?.comparison;
  const d = tax?.deductions;
  const rp = tax?.reductionPlan;
  const noTax = !!c && c.oldRegime.tax === 0 && c.newRegime.tax === 0;
  const maxTax = c ? Math.max(c.oldRegime.tax, c.newRegime.tax, 1) : 1;

  return (
    <div className="relative min-h-[60vh]">
      <LoadingScreen loading={!tax} quips={TAX_QUIPS} />
      {tax && c && (
    <div className="space-y-5 pw-page-in">
      <div>
        <h1 className="font-display text-3xl font-medium">Tax</h1>
        <p className="text-sm text-ink-soft mt-1">Financial year {tax.fy} · what you owe, how we worked it out, and how to pay less.</p>
      </div>

      {/* Tab bar — one section at a time, no more info dump */}
      <div className="sticky top-2 z-10 -mx-1 overflow-x-auto no-print">
        <div className="inline-flex gap-1 rounded-full bg-white/95 backdrop-blur border border-paper-200 p-1 shadow-card">
          {TAX_TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${tab === t.id ? 'bg-pine-900 text-white' : 'text-ink-soft hover:text-ink'}`}>{t.label}</button>
          ))}
        </div>
      </div>

      {tab === 'story' && (story ? <StoryView s={story} goto={setTab} /> : <p className="text-sm text-ink-faint">Working out your tax…</p>)}

      {tab === 'ca' && (
        <div className="space-y-5 pw-fade-up">
          <div className="card p-5 border-l-4 border-l-mint-500">
            <p className="text-sm text-ink-soft leading-relaxed"><strong className="text-ink">For you and your CA.</strong> The complete computation across every income head and both regimes — the same numbers as “Your tax”, laid out the way a CA files them. Send it with every document in one zip.</p>
            {story && <div className="mt-3"><ItrPackActions caLinkId={story.caLinkId} compact /></div>}
          </div>
          {full && <FullBreakdown f={full} onFile={() => setTab('file')} />}
          {noTax && (
            <div className="card p-5 border-l-4 border-l-signal-green">
              <p className="text-sm text-ink-soft leading-relaxed"><strong className="text-signal-green">Good news — you owe no income tax yet.</strong> At your income, the new regime&apos;s rebate covers you fully.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'learn' && (
      <Section id="regime" title="Old vs new regime" hint="Which one saves you more.">
        <div className="grid sm:grid-cols-2 gap-4">
          {[c.oldRegime, c.newRegime].map((r: any) => (
            <div key={r.regime} className={`card p-6 relative ${c.recommended === r.regime ? 'ring-2 ring-pine-700' : ''}`}>
              {c.recommended === r.regime && <span className="absolute -top-3 left-6 chip bg-pine-900 text-white">Recommended</span>}
              <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint">{r.regime} regime</h3>
              <p className="font-display text-4xl font-semibold mt-3 tabular-nums">{inr(r.tax)}</p>
              <p className="text-xs text-ink-faint">estimated tax this FY</p>
              <div className="mt-3 h-2 bg-paper-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(r.tax / maxTax) * 100}%`, background: c.recommended === r.regime ? C.pine700 : C.inkFaint }} /></div>
              <ul className="mt-4 text-sm text-ink-soft space-y-1.5">
                <li className="flex justify-between"><span>Gross income</span><span className="tabular-nums">{inr(r.grossIncome)}</span></li>
                <li className="flex justify-between"><span>Deductions</span><span className="tabular-nums">−{inr(r.totalDeductions)}</span></li>
                <li className="flex justify-between font-semibold text-ink"><span>Taxable income</span><span className="tabular-nums">{inr(r.taxableIncome)}</span></li>
                <li className="flex justify-between"><span>Effective rate</span><span className="tabular-nums">{(r.effectiveRate * 100).toFixed(1)}%</span></li>
              </ul>
            </div>
          ))}
        </div>
        <div className="card p-5 border-l-4 border-l-mint-500 mt-4"><p className="text-sm leading-relaxed">{c.reasoning}</p></div>
      </Section>
      )}

      {tab === 'plan' && (
        <div className="space-y-4 pw-fade-up">
          <UpgradeBanner feature="The year-round Tax Copilot and CA-ready pack" />
          {tax.copilot && <TaxCopilot c={tax.copilot} />}
        </div>
      )}

      {tab === 'save' && (
        <div className="space-y-4 pw-fade-up">
      {rp && (
        <Section id="reduce" title="How to reduce your tax"
          hint={`Each extra ₹100 of deduction saves about ₹${rp.marginalRatePct}. Tap a step for the how.`}
          action={rp.totalPotentialSaving > 0 ? <span className="text-sm font-semibold text-signal-green whitespace-nowrap">Up to {inr(rp.totalPotentialSaving)}</span> : undefined}>
          {rp.newRegimeNote && <div className="rounded-lg bg-paper-100 px-4 py-3 text-[12px] text-ink-soft leading-relaxed mb-3">{rp.newRegimeNote}</div>}
          <div className="space-y-2.5">
            {rp.steps.map((s: any, i: number) => (
              <Disclosure key={i}
                left={<Pill tone="pine">{s.section}</Pill>}
                title={s.title}
                right={s.taxSaved > 0 ? <span className="font-display text-base font-semibold text-signal-green tabular-nums whitespace-nowrap">−{inr(s.taxSaved)}</span> : undefined}>
                <p className="text-xs text-ink-soft leading-relaxed border-t border-paper-100 pt-3">{s.whatItMeans}</p>
                <p className="text-xs text-pine-800 mt-2 leading-relaxed"><strong>How:</strong> {s.howTo}</p>
              </Disclosure>
            ))}
          </div>
          <p className="text-xs text-ink-faint mt-3">Update amounts in Settings → Tax data to make these exact.</p>
        </Section>
      )}

      {/* Capital gains */}
      {rp?.capitalGains && (
        <Disclosure title={rp.capitalGains.title} subtitle="Tax on your investment profits — the basics">
          <ul className="space-y-2.5 text-sm text-ink-soft leading-relaxed border-t border-paper-100 pt-3">
            {rp.capitalGains.points.map((pt: string, i: number) => (
              <li key={i} className="flex gap-2"><span className="text-mint-500 font-bold shrink-0">·</span>{pt}</li>
            ))}
          </ul>
        </Disclosure>
      )}
        </div>
      )}

      {tab === 'save' && (
      <Section id="deductions" title="Deduction tracker" hint="How much of each limit you've used (old regime).">
        <div className="card p-6 space-y-4">
          {d.items.map((i: any) => {
            const usedPct = Math.min(100, (i.used / i.limit) * 100);
            return (
              <div key={i.section}>
                <div className="flex justify-between text-sm mb-1"><span className="font-semibold">{i.section}</span><span className="tabular-nums text-ink-soft">{inr(i.used)} of {inr(i.limit)}</span></div>
                <div className="h-2.5 bg-paper-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${usedPct}%`, background: usedPct >= 100 ? C.green : C.pine700 }} /></div>
              </div>
            );
          })}
        </div>
      </Section>

      )}

      {tab === 'plan' && (
      <Section id="calendar" title="Tax calendar" hint="Don't miss a deadline.">
        <div className="card p-6">
          <ul className="space-y-4">
            {tax.calendar.map((e: any, i: number) => (
              <li key={e.month} className="flex gap-4 text-sm">
                <div className="flex flex-col items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-pine-700 mt-1.5" />
                  {i < tax.calendar.length - 1 && <span className="w-px flex-1 bg-paper-200 my-1" />}
                </div>
                <div className="pb-1">
                  <span className="font-bold text-pine-800">{e.month}</span>
                  <p className="text-ink-soft leading-relaxed mt-0.5">{e.message}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Section>
      )}

      {tab === 'file' && (
        <div className="space-y-4 max-w-2xl pw-fade-up">
          <p className="text-sm text-ink-soft leading-relaxed">Two ways to file. Either way, NeoDreams has already done the maths.</p>
          {story && <ItrPackActions caLinkId={story.caLinkId} />}
          <div className="grid sm:grid-cols-2 gap-3">
            <Link href="/advisor" className="card p-5 hover:border-pine-600 hover:shadow-card transition-all">
              <Glyph name="people" size={32} />
              <p className="text-sm font-bold mt-1">Hand it to your CA</p>
              <p className="text-xs text-ink-faint mt-0.5">Gather the docs below and send them to your CA in a tap.</p>
            </Link>
            <Link href="/file/self" className="card p-5 border-pine-600/40 bg-mint-50 hover:shadow-card transition-all">
              <Glyph name="compass" size={32} />
              <p className="text-sm font-bold mt-1">File it yourself →</p>
              <p className="text-xs text-ink-faint mt-0.5">A simple, step-by-step guide to file your own ITR on the government portal.</p>
            </Link>
          </div>
          <div className="card p-5">
            <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-1 inline-flex items-center gap-1.5"><Glyph name="clipboard" size={16} /> Documents to prepare</h2>
            <p className="text-xs text-ink-soft mb-3">Tap <strong>+</strong> on any document to upload it (encrypted) or send it to your CA.</p>
            <ItrDocPrep />
          </div>
        </div>
      )}

      {tab === 'learn' && rp && (
        <Section id="docs" title="Docs &amp; terms">
          <div className="grid sm:grid-cols-2 gap-3 mb-4">
            {[['/rent-receipts', 'Rent receipts', 'For HRA'], ['/donation-receipts', '80G receipt', 'For donations']].map(([href, t, s]) => (
              <Link key={href} href={href} className="rounded-xl border border-paper-200 p-4 hover:border-pine-600 hover:shadow-card transition-all">
                <p className="text-sm font-bold">{t} →</p>
                <p className="text-[11px] text-ink-faint mt-0.5">{s}</p>
              </Link>
            ))}
          </div>
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-6">
              <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-3">Documents to keep ready</h3>
              <ul className="space-y-2 text-sm text-ink-soft leading-relaxed">
                {rp.documentChecklist.map((doc: string, i: number) => (
                  <li key={i} className="flex gap-2"><span className="text-pine-700 font-bold shrink-0">✓</span>{doc}</li>
                ))}
              </ul>
            </div>
            <div className="card p-6">
              <h3 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-3">Tax words, in plain English</h3>
              <dl className="space-y-2.5 text-sm">
                {rp.glossary.map((gl: any, i: number) => (
                  <div key={i}><dt className="font-semibold text-ink">{gl.term}</dt><dd className="text-ink-soft leading-relaxed">{gl.meaning}</dd></div>
                ))}
              </dl>
            </div>
          </div>
        </Section>
      )}

      <p className="text-[11px] text-ink-faint leading-relaxed">{tax.disclaimer}</p>
    </div>
      )}
    </div>
  );
}
