'use client';
// Pricing cards (D-80, D-95) — the same cards on the landing page and the in-app Plans page.
// Pro | Plan ★ Most popular | Enterprise, yearly by default, Student behind a toggle. See lib/pricing.ts for why.
// D-95: each card lists what it does NOT include; a "Compare" bridge joins Plan and Pro and opens a side-by-side pop-up;
// yearly is explained as a lower price for paying once (never "free months").
// D-97: Pro is a gold "premium" card with a sheen (.pw-gold-card); it lists what only Pro has first, then what's also
// included — never "everything in Plan". Plan monthly can show a struck launch reference price (must be a real price).
import { ReactNode, useEffect, useState } from 'react';
import { inr } from '@/lib/format';
import { BRAND } from '@/lib/brand';
import {
  COMPARE_ROWS, Cycle, Lang, LIST_PRICES, PLAN_COPY, PlanKey, UI, GUARANTEE_DAYS, fill, freeMonths, perMonth, savingPct, yearlySaving,
} from '@/lib/pricing';
import { Glyph, type GlyphName } from '@/components/Glyph';

export interface LivePrice { monthly: number; annual: number; listMonthly?: number; listAnnual?: number; launchRegularMonthly?: number | null }

export function PricingCards({
  lang = 'en', prices, cycle: cycleProp, onCycle, renderCta, studentSlot, studentOpen: studentOpenProp, current, showStudent = true,
}: {
  lang?: Lang;
  prices?: Partial<Record<PlanKey, LivePrice>>;
  cycle?: Cycle;
  onCycle?: (c: Cycle) => void;
  renderCta: (key: PlanKey, cycle: Cycle, highlighted: boolean) => ReactNode;
  studentSlot?: ReactNode;          // e.g. the college-email form on the Plans page
  studentOpen?: boolean;
  current?: PlanKey | null;
  showStudent?: boolean;
}) {
  const [cycleState, setCycleState] = useState<Cycle>('annual');
  const cycle = cycleProp ?? cycleState;
  const setCycle = (c: Cycle) => { setCycleState(c); onCycle?.(c); };
  const [studentOpen, setStudentOpen] = useState(!!studentOpenProp);
  const [compareOpen, setCompareOpen] = useState(false);
  const t = UI[lang];
  const copy = PLAN_COPY[lang];
  const price = (k: PlanKey): LivePrice => prices?.[k] || LIST_PRICES[k];
  const planPct = savingPct(LIST_PRICES.plan);

  const yearlyVars = (k: PlanKey) => {
    const p = price(k);
    return { annual: inr(p.annual), twelve: inr(p.monthly * 12), monthly: inr(p.monthly), save: inr(yearlySaving(p)), n: freeMonths(p) };
  };

  const PriceBlock = ({ k, dark, gold }: { k: PlanKey; dark?: boolean; gold?: boolean }) => {
    const p = price(k);
    const list = cycle === 'annual' ? (p.listAnnual ?? p.annual) : (p.listMonthly ?? p.monthly);
    const now = cycle === 'annual' ? p.annual : p.monthly;
    const sub = dark ? 'text-white/60' : gold ? 'text-[#6B4E12]' : 'text-ink-faint';
    const save = yearlySaving(p);
    const regular = cycle === 'monthly' && now === list ? (p.launchRegularMonthly ?? LIST_PRICES[k].launchRegularMonthly ?? null) : null;
    const showLaunch = !!regular && regular > now;
    return (
      <div className="mt-5">
        <p className="flex items-baseline gap-1.5 flex-wrap">
          {showLaunch && <s className={`text-lg tabular-nums ${sub}`} aria-label={fill(t.regularAfter, { regular: inr(regular!) })}>{inr(regular!)}</s>}
          <span className="font-display text-4xl font-semibold tabular-nums">{inr(cycle === 'annual' ? perMonth(now) : now)}</span>
          <span className={`text-sm ${sub}`}>{t.perMonth}</span>
          {showLaunch && <span className={`chip ${dark ? 'bg-mint-400 text-pine-950' : 'bg-mint-100 text-pine-800'}`}>{t.launchPrice}</span>}
        </p>
        {showLaunch && <p className={`text-[11px] mt-1 ${sub}`}>{fill(t.regularAfter, { regular: inr(regular!) })}</p>}
        <p className={`text-xs mt-1 ${sub}`}>
          {cycle === 'annual' ? fill(t.billedYearly, { total: inr(now) }) : fill(t.billedMonthly, { total: inr(now * 12) })}
        </p>
        {now < list && <p className={`text-xs font-semibold mt-1 ${dark ? 'text-mint-300' : 'text-pine-700'}`}>Employee price (usual {inr(list)})</p>}
        {cycle === 'annual' && save > 0 && !dark && (
          <span className={`mt-2 inline-block chip ${gold ? 'bg-white/70 text-[#5A3E05]' : 'bg-mint-100 text-pine-800'}`} title={fill(t.yearlyExplain, yearlyVars(k))}>{fill(t.saveChip, { save: inr(save) })}</span>
        )}
      </div>
    );
  };

  const Feats = ({ items, dark }: { items: string[]; dark?: boolean }) => (
    <ul className={`mt-6 space-y-2.5 text-sm ${dark ? 'text-white/85' : 'text-ink-soft'}`}>
      {items.map((f) => <li key={f} className="flex gap-2"><span className="text-mint-400 font-bold">✓</span><span>{f}</span></li>)}
    </ul>
  );
  // Pro: what only Pro has (highlighted), then everything else it includes — so Pro's list is the longest, not "Plan + a bit".
  const ProFeats = ({ plus, items }: { plus: string[]; items: string[] }) => (
    <div className="mt-6">
      <p className="text-[10.5px] font-extrabold uppercase tracking-[.16em] text-[#7A5410] flex items-center gap-1.5"><Glyph name="crown" size={14} /> {t.proOnlyHead}</p>
      <ul className="mt-2 space-y-2 text-sm font-semibold text-[#3B2A06]">
        {plus.map((f) => <li key={f} className="flex gap-2 rounded-xl bg-white/55 px-2.5 py-1.5"><span className="text-[#B7791F] font-black">★</span><span>{f}</span></li>)}
      </ul>
      <p className="mt-5 text-[10.5px] font-extrabold uppercase tracking-[.16em] text-[#7A5410]/80">{t.alsoHead}</p>
      <ul className="mt-2 space-y-2 text-sm text-[#4A3608]">
        {items.map((f) => <li key={f} className="flex gap-2"><span className="text-[#B7791F] font-bold">✓</span><span>{f}</span></li>)}
      </ul>
    </div>
  );
  const Missing = ({ items, dark }: { items?: string[]; dark?: boolean }) => !items?.length ? null : (
    <div className={`mt-5 pt-4 border-t ${dark ? 'border-white/15' : 'border-paper-200'}`}>
      <p className={`text-[10.5px] font-extrabold uppercase tracking-[.16em] ${dark ? 'text-white/50' : 'text-ink-faint'}`}>{t.notIncluded}</p>
      <ul className={`mt-2 space-y-1.5 text-[13px] ${dark ? 'text-white/55' : 'text-ink-faint'}`}>
        {items.map((f) => <li key={f} className="flex gap-2"><span className={`font-bold ${dark ? 'text-white/40' : 'text-ink-faint/70'}`} aria-hidden>✕</span><span>{f}</span></li>)}
      </ul>
    </div>
  );

  return (
    <div>
      {/* Yearly is the default; the toggle shows what monthly costs extra */}
      <div className="flex justify-center mb-10">
        <div className="inline-flex rounded-full bg-paper-100 p-1 shadow-inner">
          {(['annual', 'monthly'] as const).map((c) => (
            <button key={c} type="button" onClick={() => setCycle(c)}
              className={`rounded-full px-5 py-2 text-sm font-bold transition-colors ${cycle === c ? 'bg-white shadow-sm text-pine-900' : 'text-ink-soft'}`}>
              {c === 'annual' ? <>{t.yearly} <span className="ml-1 text-pine-700">· {fill(t.savePct, { pct: planPct })}</span></> : t.monthly}
            </button>
          ))}
        </div>
      </div>

      <div className="relative grid md:grid-cols-3 gap-6 md:gap-10 items-stretch">
        {/* Pro — the premium anchor */}
        <article className="pw-gold-card rounded-3xl p-7 flex flex-col order-3 md:order-1 text-[#2B1E04] ring-1 ring-[#E8B94A]/70">
          <span className="absolute top-4 right-5 chip bg-[#2B1E04] text-[#F6D77A] shadow"><Glyph name="crown" size={13} /> {t.premium}</span>
          <h3 className="text-lg font-bold">{copy.pro.name}{current === 'pro' && <span className="ml-2 chip bg-white/70 text-[#5A3E05]">✓</span>}</h3>
          <p className="text-xs text-[#6B4E12]">{copy.pro.tag}</p>
          <PriceBlock k="pro" gold />
          <ProFeats plus={copy.pro.plus || []} items={copy.pro.feats} />
          <Missing items={copy.pro.missing} />
          <div className="mt-auto pt-8">{renderCta('pro', cycle, false)}</div>
        </article>

        {/* Compare bridge — between Plan and Pro (vertical on desktop, horizontal on phones) */}
        <CompareBridge label={t.compare} onClick={() => setCompareOpen(true)} />

        {/* Plan — the plan we steer to */}
        <article className="p-7 rounded-3xl text-white shadow-2xl md:scale-[1.04] flex flex-col relative order-1 md:order-2 ring-2 ring-mint-400/60"
          style={{ background: 'linear-gradient(160deg,#0F3D34,#134e43)' }}>
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 chip bg-mint-500 text-pine-950 shadow">★ {t.popular}</span>
          <h3 className="text-lg font-bold">{copy.plan.name}{current === 'plan' && <span className="ml-2 chip bg-white/15 text-white">✓</span>}</h3>
          <p className="text-xs text-white/60">{copy.plan.tag}</p>
          <PriceBlock k="plan" dark />
          {cycle === 'annual' ? (
            <p className="text-xs text-mint-300 mt-3 leading-relaxed rounded-xl bg-white/5 px-3 py-2">{fill(t.yearlyExplain, yearlyVars('plan'))}</p>
          ) : (
            <button type="button" onClick={() => setCycle('annual')} className="mt-3 text-left text-xs font-semibold text-pine-950 bg-mint-400 hover:bg-mint-300 rounded-xl px-3 py-2">
              {fill(t.switchYearly, yearlyVars('plan'))} →
            </button>
          )}
          <Feats items={copy.plan.feats} dark />
          <Missing items={copy.plan.missing} dark />
          <div className="mt-auto pt-8">{renderCta('plan', cycle, true)}</div>
        </article>

        {/* Enterprise — per-seat quote */}
        <article className="card p-7 flex flex-col order-4 md:order-3">
          <h3 className="text-lg font-bold">{copy.enterprise.name}</h3>
          <p className="text-xs text-ink-faint">{copy.enterprise.tag}</p>
          <div className="mt-5">
            <p className="font-display text-4xl font-semibold">{t.custom}</p>
            <p className="text-xs mt-1 text-ink-faint">{t.perSeat}</p>
          </div>
          <Feats items={copy.enterprise.feats} />
          <div className="mt-auto pt-8">
            <a href={`mailto:${BRAND.supportEmail}?subject=${encodeURIComponent('NeoDreams for our team')}`}
              className="inline-flex w-full items-center justify-center rounded-full px-6 py-3 text-sm font-bold bg-paper-100 text-pine-900 hover:bg-paper-200 transition-colors">
              {t.contact}
            </a>
          </div>
        </article>
      </div>

      {/* Student — behind a toggle so ₹799 doesn't become everyone's anchor */}
      {showStudent && (
        <div className="mt-8 text-center">
          <button type="button" onClick={() => setStudentOpen((v) => !v)} className="text-sm font-semibold text-pine-700 underline underline-offset-4">
            <Glyph name="gradCap" size={16} /> {studentOpen ? t.studentHide : t.student}
          </button>
          {studentOpen && (
            <article className="card p-6 mt-4 max-w-xl mx-auto text-left">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold">{copy.student.name}{current === 'student' && <span className="ml-2 chip bg-paper-100 text-pine-800">✓</span>}</h3>
                  <p className="text-xs text-ink-faint">{copy.student.tag}</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-3xl font-semibold tabular-nums">{inr(cycle === 'annual' ? price('student').annual : price('student').monthly)}<span className="text-sm text-ink-faint">/{cycle === 'annual' ? (lang === 'hi' ? 'साल' : 'year') : (lang === 'hi' ? 'महीना' : 'month')}</span></p>
                </div>
              </div>
              <Feats items={copy.student.feats} />
              <Missing items={copy.student.missing} />
              {studentSlot}
              <div className="mt-5">{renderCta('student', cycle, false)}</div>
            </article>
          )}
        </div>
      )}

      {/* Trust + outside anchor */}
      <div className="mt-10 text-center space-y-2">
        <p className="text-sm font-semibold text-pine-800">{t.anchor}</p>
        <p className="text-xs text-ink-faint">
          ✓ {fill(t.guarantee, { d: GUARANTEE_DAYS })} &nbsp;·&nbsp; ✓ {t.gst} &nbsp;·&nbsp; ✓ {t.cancel}
        </p>
        <p className="text-[11px] text-ink-faint max-w-xl mx-auto">{t.noCommission}</p>
      </div>

      {compareOpen && (
        <CompareModal lang={lang} cycle={cycle} setCycle={setCycle} price={price} current={current} renderCta={renderCta} onClose={() => setCompareOpen(false)} />
      )}
    </div>
  );
}

/** The pill that joins Plan and Pro. Desktop: sits on the gap between the first two columns with a line through it.
 *  Phones: its own row between the stacked Plan and Pro cards. */
function CompareBridge({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div className="order-2 md:order-none md:absolute md:z-10 md:top-1/2 md:-translate-y-1/2 md:-translate-x-1/2 flex md:flex-col items-center justify-center gap-0"
      style={{ left: 'calc(33.333% - 6.67px)' }}>
      <span className="h-px w-10 md:h-14 md:w-px bg-gradient-to-r md:bg-gradient-to-b from-transparent to-pine-700/40" aria-hidden />
      <button type="button" onClick={onClick} aria-haspopup="dialog"
        className="group inline-flex md:flex-col items-center gap-1.5 md:gap-1 rounded-full bg-white px-3.5 md:px-2 py-2 md:py-3 text-xs md:text-[10px] font-extrabold md:uppercase md:tracking-wide text-pine-900 shadow-lg ring-2 ring-mint-400/70 hover:ring-mint-500 hover:shadow-xl hover:scale-105 active:scale-[0.97] transition min-h-[40px] md:w-[62px]">
        <Glyph name="scale" size={20} />
        <span>{label}</span>
      </button>
      <span className="h-px w-10 md:h-14 md:w-px bg-gradient-to-l md:bg-gradient-to-t from-transparent to-pine-700/40" aria-hidden />
    </div>
  );
}

function CompareModal({ lang, cycle, setCycle, price, current, renderCta, onClose }: {
  lang: Lang; cycle: Cycle; setCycle: (c: Cycle) => void; price: (k: PlanKey) => LivePrice; current?: PlanKey | null;
  renderCta: (key: PlanKey, cycle: Cycle, highlighted: boolean) => ReactNode; onClose: () => void;
}) {
  const t = UI[lang];
  const L = (v: { en: string; hi: string }) => (lang === 'hi' ? v.hi : v.en);
  const [onlyDiff, setOnlyDiff] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  const plan = price('plan'), pro = price('pro');
  const amt = (p: LivePrice) => (cycle === 'annual' ? p.annual : p.monthly);
  const diffYear = pro.annual - plan.annual;
  const rows = COMPARE_ROWS.filter((r) => !onlyDiff || r.diff !== 'same');
  const cell = (v: { en: string; hi: string } | boolean, strong: boolean) =>
    v === false ? <span className="inline-flex items-center gap-1.5 text-ink-faint"><span className="grid place-items-center w-5 h-5 rounded-full bg-paper-100 text-[11px] font-bold">✕</span>{lang === 'hi' ? 'नहीं' : 'Not included'}</span>
    : v === true ? <span className="grid place-items-center w-5 h-5 rounded-full bg-mint-100 text-pine-800 text-[11px] font-extrabold">✓</span>
    : <span className={strong ? 'font-bold text-ink' : 'text-ink-soft'}>{L(v)}</span>;

  return (
    <div className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4 bg-pine-950/60 backdrop-blur-sm pw-fade-in" role="dialog" aria-modal="true" aria-label={t.compareTitle} onClick={onClose}>
      <div className="relative w-full sm:max-w-3xl max-h-[92vh] overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-white shadow-2xl flex flex-col pw-pop-in" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-paper-100">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-medium inline-flex items-center gap-2"><Glyph name="scale" size={26} /> {t.compareTitle}</h2>
              <p className="text-sm text-ink-soft mt-0.5">{t.compareSub}</p>
            </div>
            <button onClick={onClose} aria-label={t.close} className="grid place-items-center w-10 h-10 rounded-full bg-paper-100 hover:bg-paper-200 text-ink-soft font-bold shrink-0">✕</button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-full bg-paper-100 p-1 text-xs font-bold">
              {(['annual', 'monthly'] as const).map((c) => (
                <button key={c} onClick={() => setCycle(c)} className={`rounded-full px-3.5 py-1.5 ${cycle === c ? 'bg-white shadow-sm text-pine-900' : 'text-ink-soft'}`}>{c === 'annual' ? t.yearly : t.monthly}</button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft cursor-pointer">
              <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} className="accent-pine-700" /> {t.onlyDiff}
            </label>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-y-auto">
          {/* sticky plan header */}
          <div className="sticky top-0 z-10 grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:gap-4 px-5 sm:px-7 py-3 bg-white/95 backdrop-blur border-b border-paper-100">
            <span className="text-[10.5px] font-extrabold uppercase tracking-[.14em] text-ink-faint self-end">{t.feature}</span>
            <div className="rounded-2xl p-3 text-white" style={{ background: 'linear-gradient(160deg,#0F3D34,#134e43)' }}>
              <p className="text-sm font-bold">Plan <span className="text-[10px] font-semibold text-mint-300">★ {t.popular}</span></p>
              <p className="font-display text-xl tabular-nums">{inr(amt(plan))}<span className="text-[11px] text-white/60">/{cycle === 'annual' ? (lang === 'hi' ? 'साल' : 'yr') : (lang === 'hi' ? 'माह' : 'mo')}</span></p>
            </div>
            <div className="pw-gold-card rounded-2xl p-3 text-[#2B1E04]">
              <p className="text-sm font-bold">Pro <span className="text-[10px] font-semibold text-[#7A5410]">{t.premium}</span></p>
              <p className="font-display text-xl tabular-nums">{inr(amt(pro))}<span className="text-[11px] text-[#6B4E12]">/{cycle === 'annual' ? (lang === 'hi' ? 'साल' : 'yr') : (lang === 'hi' ? 'माह' : 'mo')}</span></p>
            </div>
          </div>

          <div className="px-5 sm:px-7 py-2">
            {rows.map((r, i) => (
              <div key={i} className={`grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:gap-4 py-3.5 items-center border-b border-paper-100 last:border-0 ${r.diff !== 'same' ? '' : 'opacity-90'}`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="grid place-items-center w-9 h-9 rounded-xl bg-paper-100 shrink-0"><Glyph name={r.glyph as GlyphName} size={22} /></span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-snug text-pretty">{L(r.label)}</p>
                    {r.diff === 'pro' && <span className="mt-0.5 inline-block rounded-full bg-violet-100 text-violet-700 px-2 py-px text-[10px] font-bold">{t.proOnly}</span>}
                    {r.diff === 'more' && <span className="mt-0.5 inline-block rounded-full bg-gold-100 text-gold-700 px-2 py-px text-[10px] font-bold">{r.x ? fill(t.more, { x: r.x }) : (lang === 'hi' ? 'Pro में ज़्यादा' : 'More in Pro')}</span>}
                    {r.diff === 'same' && <span className="mt-0.5 inline-block text-[10px] font-semibold text-ink-faint">{t.same}</span>}
                  </div>
                </div>
                <div className={`text-[13px] rounded-xl px-2.5 py-2 ${r.diff !== 'same' ? 'bg-paper-50' : ''}`}>{cell(r.plan, false)}</div>
                <div className={`text-[13px] rounded-xl px-2.5 py-2 ${r.diff !== 'same' ? 'bg-[#FBE7B2]/70 ring-1 ring-[#E8B94A]/60' : ''}`}>{cell(r.pro, r.diff !== 'same')}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer: the price difference + choose */}
        <div className="border-t border-paper-100 px-5 sm:px-7 py-4 bg-paper-50">
          <p className="text-sm text-ink-soft text-pretty">{fill(t.diffLine, { diff: inr(diffYear), perMonth: inr(Math.round(diffYear / 12 / 100) * 100) })}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div onClickCapture={onClose}>{current === 'plan' ? <p className="text-center text-sm font-semibold text-pine-700 py-3">✓ Plan</p> : renderCta('plan', cycle, true)}</div>
            <div onClickCapture={onClose}>{current === 'pro' ? <p className="text-center text-sm font-semibold text-pine-700 py-3">✓ Pro</p> : renderCta('pro', cycle, false)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
