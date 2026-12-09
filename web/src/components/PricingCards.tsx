'use client';
// Pricing cards (D-80) — the same cards on the landing page and the in-app Plans page.
// Pro | Plan ★ Most popular | Enterprise, yearly by default, Student behind a toggle. See lib/pricing.ts for why.
import { ReactNode, useState } from 'react';
import { inr } from '@/lib/format';
import { BRAND } from '@/lib/brand';
import { Cycle, Lang, LIST_PRICES, PLAN_COPY, PlanKey, UI, GUARANTEE_DAYS, fill, freeMonths, perMonth, yearlySaving } from '@/lib/pricing';
import { Glyph, type GlyphName } from '@/components/Glyph';

export interface LivePrice { monthly: number; annual: number; listMonthly?: number; listAnnual?: number }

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
  const t = UI[lang];
  const copy = PLAN_COPY[lang];
  const price = (k: PlanKey): LivePrice => prices?.[k] || LIST_PRICES[k];
  const planFree = freeMonths(LIST_PRICES.plan);

  const PriceBlock = ({ k, dark }: { k: PlanKey; dark?: boolean }) => {
    const p = price(k);
    const list = cycle === 'annual' ? (p.listAnnual ?? p.annual) : (p.listMonthly ?? p.monthly);
    const now = cycle === 'annual' ? p.annual : p.monthly;
    const sub = dark ? 'text-white/60' : 'text-ink-faint';
    const free = freeMonths({ monthly: p.listMonthly ?? p.monthly, annual: p.listAnnual ?? p.annual });
    return (
      <div className="mt-5">
        <p className="flex items-baseline gap-1">
          <span className="font-display text-4xl font-semibold tabular-nums">{inr(cycle === 'annual' ? perMonth(now) : now)}</span>
          <span className={`text-sm ${sub}`}>{t.perMonth}</span>
        </p>
        <p className={`text-xs mt-1 ${sub}`}>
          {cycle === 'annual' ? fill(t.billedYearly, { total: inr(now) }) : fill(t.billedMonthly, { total: inr(now * 12) })}
        </p>
        {now < list && <p className={`text-xs font-semibold mt-1 ${dark ? 'text-mint-300' : 'text-pine-700'}`}>Employee price (usual {inr(list)})</p>}
        {cycle === 'annual' && free > 0 && !dark && (
          <span className={`mt-2 inline-block chip ${dark ? 'bg-mint-500 text-pine-950' : 'bg-mint-100 text-pine-800'}`}>{fill(t.freeMonths, { n: free })}</span>
        )}
      </div>
    );
  };

  const Feats = ({ items, dark }: { items: string[]; dark?: boolean }) => (
    <ul className={`mt-6 space-y-2.5 text-sm ${dark ? 'text-white/85' : 'text-ink-soft'}`}>
      {items.map((f) => <li key={f} className="flex gap-2"><span className="text-mint-400 font-bold">✓</span><span>{f}</span></li>)}
    </ul>
  );

  return (
    <div>
      {/* Yearly is the default; the toggle shows what monthly costs extra */}
      <div className="flex justify-center mb-10">
        <div className="inline-flex rounded-full bg-paper-100 p-1 shadow-inner">
          {(['annual', 'monthly'] as const).map((c) => (
            <button key={c} type="button" onClick={() => setCycle(c)}
              className={`rounded-full px-5 py-2 text-sm font-bold transition-colors ${cycle === c ? 'bg-white shadow-sm text-pine-900' : 'text-ink-soft'}`}>
              {c === 'annual' ? <>{t.yearly} <span className="ml-1 text-pine-700">· {fill(t.freeMonths, { n: planFree })}</span></> : t.monthly}
            </button>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6 items-stretch">
        {/* Pro — the premium anchor */}
        <article className="card p-7 flex flex-col order-2 md:order-1">
          <h3 className="text-lg font-bold">{copy.pro.name}{current === 'pro' && <span className="ml-2 chip bg-paper-100 text-pine-800">✓</span>}</h3>
          <p className="text-xs text-ink-faint">{copy.pro.tag}</p>
          <PriceBlock k="pro" />
          <Feats items={copy.pro.feats} />
          <div className="mt-auto pt-8">{renderCta('pro', cycle, false)}</div>
        </article>

        {/* Plan — the plan we steer to */}
        <article className="p-7 rounded-3xl text-white shadow-2xl md:scale-[1.04] flex flex-col relative order-1 md:order-2 ring-2 ring-mint-400/60"
          style={{ background: 'linear-gradient(160deg,#0F3D34,#134e43)' }}>
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 chip bg-mint-500 text-pine-950 shadow">★ {t.popular}</span>
          <h3 className="text-lg font-bold">{copy.plan.name}{current === 'plan' && <span className="ml-2 chip bg-white/15 text-white">✓</span>}</h3>
          <p className="text-xs text-white/60">{copy.plan.tag}</p>
          <PriceBlock k="plan" dark />
          {cycle === 'annual' ? (
            <p className="text-xs text-mint-300 mt-2">{fill(t.sameFree, { n: freeMonths(LIST_PRICES.plan) })}</p>
          ) : (
            <button type="button" onClick={() => setCycle('annual')} className="mt-3 text-left text-xs font-semibold text-pine-950 bg-mint-400 hover:bg-mint-300 rounded-xl px-3 py-2">
              {fill(t.switchYearly, { save: inr(yearlySaving(price('plan'))), n: freeMonths(price('plan')) })} →
            </button>
          )}
          <Feats items={copy.plan.feats} dark />
          <div className="mt-auto pt-8">{renderCta('plan', cycle, true)}</div>
        </article>

        {/* Enterprise — per-seat quote */}
        <article className="card p-7 flex flex-col order-3">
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
    </div>
  );
}
