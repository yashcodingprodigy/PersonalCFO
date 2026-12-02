'use client';
// Public, read-only view of a shared dream plan (D-73) + an invite to get the app. /share?t=<token>
// Query-param route (not /share/[token]) so it also works in the static mobile export.
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Wordmark } from '@/components/Logo';
import { inr } from '@/lib/format';

const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/v1';
const ym = (s: string | null) => {
  if (!s) return '';
  const [y, m] = s.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

function Shared() {
  const t = useSearchParams().get('t') || '';
  const [s, setS] = useState<any>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!t) { setErr('This link is incomplete.'); return; }
    fetch(`${BASE}/public/share/${encodeURIComponent(t)}`, { cache: 'no-store' })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.message || 'This plan link has expired.'); setS(d); })
      .catch((e) => setErr(e.message));
  }, [t]);
  return (
    <main className="min-h-screen bg-paper">
      <header className="max-w-xl mx-auto px-6 pt-8"><Link href="/" className="inline-flex hover:opacity-80"><Wordmark size="sm" /></Link></header>
      <div className="max-w-xl mx-auto px-6 py-10 space-y-6">
        {err && <p className="card p-6 text-sm text-ink-soft">{err}</p>}
        {s && (
          <>
            <section className="card p-8 text-white relative overflow-hidden" style={{ background: 'linear-gradient(150deg,#07211D 0%,#0B2F2A 100%)' }}>
              <p className="text-[11px] font-bold uppercase tracking-widest text-mint-300">{s.firstName}’s dream plan</p>
              <h1 className="font-display text-3xl mt-2">{s.dream}</h1>
              <p className="mt-1 text-white/70">{inr(s.target)}{s.date ? ` by ${ym(s.date)}` : ''}</p>
              <div className="mt-6 h-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-mint-500 rounded-full" style={{ width: `${s.progressPct}%` }} /></div>
              <div className="mt-2 flex justify-between text-sm"><span className="text-mint-300 font-bold">{s.progressPct}% there</span><span className="text-white/70">{inr(s.monthly)} a month</span></div>
            </section>
            <section className="card p-7 text-center">
              <p className="font-display text-2xl">What’s your dream?</p>
              <p className="text-sm text-ink-soft mt-1">A trip, a home, your own café… {s.brand} turns it into a dated plan in 2 minutes and keeps you on track every week.</p>
              <Link href="/login" className="btn-primary inline-block mt-5">Get {s.brand}</Link>
            </section>
            <p className="text-[11px] text-ink-faint text-center">Shared by {s.firstName}. Only the dream’s name, amount, date and progress are shown. Educational planning — not investment advice.</p>
          </>
        )}
      </div>
    </main>
  );
}

export default function SharePage() {
  return <Suspense fallback={null}><Shared /></Suspense>;
}
