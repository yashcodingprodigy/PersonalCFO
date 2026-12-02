'use client';
// Save + loan path for big dreams (D-73). Planning estimate only — never a loan offer.
import { inr } from '@/lib/format';

const TONE: Record<string, string> = { comfortable: 'text-pine-700', tight: 'text-signal-amber', too_high: 'text-signal-red', unknown: 'text-ink-soft' };
const LABEL: Record<string, string> = { comfortable: 'Comfortable', tight: 'Tight', too_high: 'Too high', unknown: '' };

export function LoanMix({ m, dark = false }: { m: any; dark?: boolean }) {
  if (!m) return null;
  return (
    <div className={`mt-4 rounded-2xl p-4 ${dark ? 'bg-white/[0.06] border border-white/10' : 'bg-paper-100'}`}>
      <p className={`text-[10px] font-bold uppercase tracking-wider ${dark ? 'text-white/50' : 'text-ink-faint'}`}>Or: save part, borrow the rest</p>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div><p className={`text-[11px] ${dark ? 'text-white/50' : 'text-ink-faint'}`}>Save yourself</p><p className="font-bold tabular-nums">{inr(m.ownShare)}</p><p className={`text-[11px] ${dark ? 'text-white/60' : 'text-ink-soft'}`}>{inr(m.monthlyToSaveOwnShare)}/mo</p></div>
        <div><p className={`text-[11px] ${dark ? 'text-white/50' : 'text-ink-faint'}`}>Loan</p><p className="font-bold tabular-nums">{inr(m.loanAmount)}</p><p className={`text-[11px] ${dark ? 'text-white/60' : 'text-ink-soft'}`}>~{m.rate}% · {m.years} yrs</p></div>
        <div><p className={`text-[11px] ${dark ? 'text-white/50' : 'text-ink-faint'}`}>EMI</p><p className="font-bold tabular-nums">{inr(m.emi)}/mo</p><p className={`text-[11px] font-bold ${TONE[m.verdict]}`}>{m.emiSharePct >= 0 ? `${m.emiSharePct}% of pay · ${LABEL[m.verdict]}` : ''}</p></div>
      </div>
      <p className={`mt-2 text-[12px] leading-relaxed ${dark ? 'text-white/70' : 'text-ink-soft'}`}>
        Saving all of it would need {inr(m.saveOnlyMonthly)}/mo. With a loan you’d pay about {inr(m.totalInterest)} in interest over {m.years} years.
      </p>
      <p className={`mt-1 text-[10px] ${dark ? 'text-white/40' : 'text-ink-faint'}`}>{m.note}</p>
    </div>
  );
}
