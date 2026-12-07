'use client';
// NeoDreams admin (D-87) — for Yash only. Unlocks with the server's CRON_SECRET (remembered on this device for 30 days, or this tab only).
// Update the official market figures, refresh the news, run the daily job, see the signup funnel.
// Talks to the existing /v1/cron/* routes with the x-cron-key header. Not linked from anywhere; not indexed.
import { useEffect, useState } from 'react';
import { Wordmark } from '@/components/Logo';

const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/v1';
const KEY = 'neodreams_admin_key';
const REMEMBER_DAYS = 30;

const LABELS: Record<string, { name: string; hint: string; when: string }> = {
  repo: { name: 'RBI repo rate', hint: 'From the RBI Monetary Policy Statement', when: 'After each RBI policy meeting (about every 2 months)' },
  cpi: { name: 'Retail inflation (CPI)', hint: 'MoSPI CPI press release — “All India General Index, Combined, Y-o-Y”', when: 'Around the 12th of every month' },
  food_cpi: { name: 'Food inflation (CFPI)', hint: 'Same MoSPI release — “Consumer Food Price Index, Combined”', when: 'Same day as CPI' },
  cpi_projection: { name: 'RBI inflation forecast (this year)', hint: 'RBI Monetary Policy Statement — “CPI inflation for 20XX-XX is projected at …”', when: 'After each RBI policy meeting' },
};

async function call(key: string, path: string, method = 'GET', body?: any) {
  const res = await fetch(`${BASE}/cron${path}`, {
    method, headers: { 'Content-Type': 'application/json', 'x-cron-key': key }, body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.error || `Error ${res.status}`);
  return data;
}

export default function Admin() {
  const [key, setKey] = useState('');
  const [input, setInput] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const [remember, setRemember] = useState(true);
  const [checking, setChecking] = useState(true);

  // Saved key: "remember this device" → localStorage for 30 days; otherwise this tab only (sessionStorage).
  // Checked against the server on load, so a changed CRON_SECRET just shows the unlock screen again.
  useEffect(() => {
    let k = '';
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved?.k && saved.exp > Date.now()) k = saved.k; else localStorage.removeItem(KEY);
    } catch {}
    if (!k) { try { k = sessionStorage.getItem(KEY) || ''; } catch {} }
    if (!k) { setChecking(false); return; }
    call(k, '/ping').then(() => setKey(k)).catch(() => forget()).finally(() => setChecking(false));
  }, []);

  function forget() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch {} }

  async function unlock(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    const k = input.trim();
    try {
      await call(k, '/ping');
      setKey(k);
      forget();
      try {
        if (remember) localStorage.setItem(KEY, JSON.stringify({ k, exp: Date.now() + REMEMBER_DAYS * 864e5 }));
        else sessionStorage.setItem(KEY, k);
      } catch {}
    }
    catch (e: any) { setErr(e.message === 'unauthorised' ? 'That key is not right. Copy CRON_SECRET from Railway → Variables.' : e.message); }
    finally { setBusy(false); }
  }
  function lock() { setKey(''); setInput(''); forget(); }

  if (checking) return <main className="min-h-screen bg-pine-950" />;
  if (!key) {
    return (
      <main className="min-h-screen bg-pine-950 text-white grid place-items-center p-6">
        <form onSubmit={unlock} className="w-full max-w-sm rounded-3xl bg-white text-ink p-7 shadow-2xl">
          <Wordmark height={30} />
          <h1 className="font-display text-2xl mt-6">Admin</h1>
          <p className="text-sm text-ink-soft mt-1">Paste your <code className="text-xs bg-paper-100 px-1 rounded">CRON_SECRET</code> from Railway → Variables.</p>
          {/* Hidden username so Chrome / iCloud Keychain offer to save the key and fill it next time. */}
          <input type="text" name="username" autoComplete="username" value="admin" readOnly hidden />
          <input type="password" name="password" autoComplete="current-password" autoFocus value={input} onChange={(e) => setInput(e.target.value)} placeholder="Admin key" className="input mt-5" />
          <label className="flex items-center gap-2 mt-3 text-sm text-ink-soft cursor-pointer select-none">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-pine-700" />
            Keep me signed in on this device for {REMEMBER_DAYS} days
          </label>
          {err && <p className="text-sm text-signal-red mt-2">{err}</p>}
          <button disabled={busy || !input.trim()} className="btn-primary w-full mt-4">{busy ? 'Checking…' : 'Unlock'}</button>
          <p className="text-[11px] text-ink-faint mt-4">{remember
            ? `Only tick this on your own laptop or phone — anyone using this browser can open admin for ${REMEMBER_DAYS} days. “Lock” signs you out.`
            : 'The key stays in this browser tab only and is forgotten when you close it.'}</p>
        </form>
      </main>
    );
  }
  return <Dashboard k={key} onLock={lock} />;
}

function Dashboard({ k, onLock }: { k: string; onLock: () => void }) {
  const [market, setMarket] = useState<any>(null);
  const [funnel, setFunnel] = useState<any>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState('');

  const load = () => {
    call(k, '/market').then(setMarket).catch((e) => flash(e.message, false));
    call(k, '/funnel?days=90').then(setFunnel).catch(() => {});
  };
  useEffect(load, [k]);
  function flash(text: string, ok = true) { setMsg({ text, ok }); setTimeout(() => setMsg(null), 6000); }

  async function act(name: string, fn: () => Promise<any>, done: (r: any) => string) {
    setBusy(name);
    try { const r = await fn(); flash(done(r)); load(); } catch (e: any) { flash(e.message, false); } finally { setBusy(''); }
  }

  const today = new Date().toISOString().slice(0, 10);
  return (
    <main className="min-h-screen bg-paper">
      <header className="bg-pine-950 text-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3"><Wordmark dark height={30} /><span className="chip bg-mint-400 text-pine-950">Admin</span></div>
          <button onClick={onLock} className="text-sm font-semibold text-white/80 hover:text-white">Lock</button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {msg && <div className={`rounded-2xl px-4 py-3 text-sm font-semibold ${msg.ok ? 'bg-mint-100 text-pine-900' : 'bg-coral-100 text-coral-700'}`}>{msg.text}</div>}

        {/* Market figures */}
        <section>
          <div className="flex items-end justify-between flex-wrap gap-3">
            <div>
              <h2 className="font-display text-2xl">Market figures</h2>
              <p className="text-sm text-ink-soft mt-1">These power the big-number cards on the Markets page. Update one when a new official figure comes out.</p>
            </div>
          </div>
          <div className="mt-4 grid md:grid-cols-2 gap-4">
            {(market?.facts || []).map((f: any) => <FactCard key={f.key} f={f} today={today} busy={busy === f.key}
              onSave={(body) => act(f.key, () => call(k, '/market-facts', 'POST', { key: f.key, ...body }), () => `${LABELS[f.key]?.name || f.key} updated to ${body.value}%. Live on the Markets page now.`)} />)}
            {!market && <p className="text-sm text-ink-faint">Loading…</p>}
          </div>
        </section>

        {/* News */}
        <section className="card p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h2 className="font-display text-2xl">News</h2>
              <p className="text-sm text-ink-soft mt-1">Pulled automatically every morning after 6 am.</p>
              <p className="text-sm mt-2"><span className="font-semibold">Last refresh:</span> {market?.refreshedAt ? new Date(market.refreshedAt).toLocaleString('en-IN') : 'not yet'}</p>
            </div>
            <button onClick={() => act('news', () => call(k, '/market', 'POST'), (r) => `News refreshed: ${r.added} new headline${r.added === 1 ? '' : 's'}${r.failed?.length ? ` (couldn’t reach: ${r.failed.join(', ')})` : ''}.`)}
              disabled={busy === 'news'} className="btn-secondary">{busy === 'news' ? 'Refreshing…' : 'Refresh news now'}</button>
          </div>
        </section>

        {/* Daily job */}
        <section className="card p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl">Daily job</h2>
              <p className="text-sm text-ink-soft mt-1">Re-plans every user’s dreams, refreshes alerts, sends the email and push nudges, refreshes news. The GitHub Action runs this every morning at 7 am; this button runs it right now.</p>
            </div>
            <button onClick={() => act('run', () => call(k, '/run', 'POST'), (r) => `Done: ${r.users} users checked, ${r.alertsCreated} alerts, ${r.emailsSent} emails, ${r.pushesSent} pushes.`)}
              disabled={busy === 'run'} className="btn-primary">{busy === 'run' ? 'Running… (can take a minute)' : 'Run daily job now'}</button>
          </div>
        </section>

        {/* Funnel */}
        {funnel && (
          <section className="card p-6">
            <h2 className="font-display text-2xl">Signups (last {funnel.days} days)</h2>
            <p className="text-xs text-ink-faint mt-1">Demo accounts are not counted.</p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat label="Signed up" value={funnel.signups} />
              <Stat label="Added a dream" value={`${funnel.firstDream} · ${funnel.dreamRate}%`} />
              <Stat label="Finished a move" value={`${funnel.firstMoveDone} · ${funnel.moveRate}%`} />
              <Stat label="Active last 7 days" value={funnel.activeLast7d} />
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function FactCard({ f, today, busy, onSave }: { f: any; today: string; busy: boolean; onSave: (b: any) => void }) {
  const L = LABELS[f.key] || { name: f.label, hint: '', when: '' };
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [asOf, setAsOf] = useState(today);
  const [period, setPeriod] = useState('');
  const [next, setNext] = useState('');
  const [nextDue, setNextDue] = useState('');
  const monthly = f.key === 'cpi' || f.key === 'food_cpi';
  const v = Number(value);
  const valid = value !== '' && Number.isFinite(v) && v > -5 && v < 30 && /^\d{4}-\d{2}-\d{2}$/.test(asOf);

  return (
    <div className={`card p-5 ${f.stale ? 'ring-2 ring-gold-500/60' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-ink-faint">{L.name}</p>
          <p className="font-display text-4xl font-semibold mt-1">{f.value}%</p>
          <p className="text-xs text-ink-soft mt-1">{f.period ? `${f.period} · ` : ''}as of {f.asOf}{f.prev != null ? ` · previous ${f.prev}%` : ''}</p>
        </div>
        {f.stale ? <span className="chip bg-gold-100 text-gold-700">New figure due</span> : <span className="chip bg-mint-100 text-pine-800">Up to date</span>}
      </div>
      {f.next && <p className="text-xs text-ink-faint mt-2">{f.next}</p>}
      {!open ? (
        <button onClick={() => { const d = suggestNext(f.key, today); setOpen(true); setValue(''); setAsOf(today); setPeriod(d.period); setNext(d.next); setNextDue(d.nextDue); }} className="mt-4 text-sm font-bold text-pine-700">Update this figure →</button>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (valid) { onSave({ value: v, prev: f.value, asOf, ...(period && { period }), ...(next && { next }), ...(nextDue && { nextDue }) }); setOpen(false); } }} className="mt-4 space-y-3">
          <p className="text-xs text-ink-soft"><span className="font-semibold">Where to find it:</span> {L.hint}. <span className="font-semibold">When:</span> {L.when}.</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="label">New figure (%)</span><input className="input" inputMode="decimal" placeholder={String(f.value)} value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d.-]/g, ''))} autoFocus /></label>
            <label className="block"><span className="label">Date published</span><input className="input" type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></label>
          </div>
          {monthly && <label className="block"><span className="label">Month it’s for</span><input className="input" placeholder="e.g. November 2026" value={period} onChange={(e) => setPeriod(e.target.value)} /></label>}
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="label">Next figure (text)</span><input className="input" placeholder={monthly ? 'December figure due 12 January 2027' : 'Next policy meeting: February 2027'} value={next} onChange={(e) => setNext(e.target.value)} /></label>
            <label className="block"><span className="label">Next figure due on</span><input className="input" type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} /></label>
          </div>
          {value !== '' && <p className="text-sm">Change: <strong>{f.value}% → {value}%</strong>{Number.isFinite(v) ? ` (${v - f.value >= 0 ? '+' : ''}${(v - f.value).toFixed(2)} pts)` : ''}</p>}
          <div className="flex gap-2">
            <button disabled={!valid || busy} className="btn-primary !py-2">{busy ? 'Saving…' : 'Save & publish'}</button>
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary !py-2">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Sensible defaults: CPI comes out ~12th of each month for the month before; RBI meets about every 2 months. */
function suggestNext(key: string, today: string) {
  const d = new Date(today + 'T00:00:00Z');
  if (key === 'cpi' || key === 'food_cpi') {
    const forMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
    const nextMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 12));
    return {
      period: `${MONTHS[forMonth.getUTCMonth()]} ${forMonth.getUTCFullYear()}`,
      next: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} figure due 12 ${MONTHS[nextMonth.getUTCMonth()]} ${nextMonth.getUTCFullYear()}`,
      nextDue: nextMonth.toISOString().slice(0, 10),
    };
  }
  const n = new Date(d.getTime() + 61 * 864e5);
  return { period: '', next: `Next policy meeting: ${MONTHS[n.getUTCMonth()]} ${n.getUTCFullYear()}`, nextDue: n.toISOString().slice(0, 10) };
}

function Stat({ label, value }: { label: string; value: any }) {
  return <div className="rounded-2xl bg-paper-50 border border-paper-200 p-4"><p className="text-2xl font-extrabold tabular-nums">{value}</p><p className="text-xs text-ink-faint mt-1">{label}</p></div>;
}
