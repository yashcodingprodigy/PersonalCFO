'use client';
// D-100: when the user's CA taps "Nudge", a pop-up appears here (plus an urgent alert and a phone push).
// Listens to the live event stream and re-checks every minute; each nudge shows once, then lives in Alerts.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { get, patch, subscribeEvents } from '@/lib/api';
import { Glyph } from '@/components/Glyph';

type Nudge = { id: string; title: string; body: string; action_label: string | null; action_href: string | null; created_at: string };

export function CaNudgePopup({ enabled }: { enabled: boolean }) {
  const [n, setN] = useState<Nudge | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const check = () => get<Nudge[]>('/alerts/ca-nudges').then((rows) => { if (alive && Array.isArray(rows) && rows.length) setN((cur) => cur || rows[0]); }).catch(() => {});
    check();
    const unsub = subscribeEvents(check);
    const t = setInterval(() => { if (!document.hidden) check(); }, 60000);
    return () => { alive = false; unsub(); clearInterval(t); };
  }, [enabled]);
  if (!n) return null;
  const done = () => { patch(`/alerts/${n.id}/read`, {}).catch(() => {}); setN(null); };
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-4 bg-pine-950/40 backdrop-blur-[2px] no-print" role="dialog" aria-modal="true" aria-label="Message from your CA" onClick={done}>
      <div className="w-full max-w-sm rounded-3xl bg-white shadow-lift p-6 pw-pop-in" onClick={(e) => e.stopPropagation()}>
        <span className="grid place-items-center w-12 h-12 rounded-2xl bg-mint-100 nd-bob"><Glyph name="bell" size={28} /></span>
        <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-pine-700 mt-4">From your CA</p>
        <p className="font-display text-xl font-semibold mt-1 leading-snug">{n.title}</p>
        {n.body && <p className="text-sm text-ink-soft mt-2 whitespace-pre-line">{n.body}</p>}
        <div className="mt-5 flex gap-2">
          {n.action_href && <Link href={n.action_href} onClick={done} className="flex-1 text-center btn-primary !py-2.5">{n.action_label || 'Take a look'}</Link>}
          <button onClick={done} className="btn-secondary !py-2.5 px-5">Later</button>
        </div>
      </div>
    </div>
  );
}
