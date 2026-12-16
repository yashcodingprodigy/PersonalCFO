'use client';
// CA desk — practice dashboard (D-100): who needs you now, every client's filing stage and tax at a glance,
// the tax calendar, your connect code, adding / approving clients. Opens the first-login brief.
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { inr } from '@/lib/format';
import { caGet, caPost, caDel, caPatch, subscribeCaEvents } from '@/lib/caApi';
import { Glyph } from '@/components/Glyph';
import { Avatar, CaShell, CaBrief, NudgeButton, Stat, STAGE_STYLE, ago, useCaBrief, useCaProfile } from '@/components/ca/CaKit';

type Row = {
  link_id: string; status: 'active' | 'pending'; initiated_by: 'ca' | 'user'; name: string; city: string; employment_type: string;
  stage: string; unread: number; open_requests: number; documents: number; checklist_received: number;
  last_message_at: string | null; last_active_at: string | null; last_nudge_at: string | null;
  tax: { form: string; regime: string; totalTax: number; refundOrPayable: number; needsCA: boolean } | null;
};

export default function CaHome() {
  const { ca } = useCaProfile();
  const brief = useCaBrief(ca);
  const [d, setD] = useState<{ clients: Row[]; totals: any; deadlines: any[] } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const [q, setQ] = useState('');

  const load = () => caGet('/ca/dashboard').then(setD).catch((e) => setErr(e.message));
  useEffect(() => {
    if (!ca) return;
    load();
    const unsub = subscribeCaEvents(load);
    const t = setInterval(() => { if (!document.hidden) load(); }, 15000);
    return () => { clearInterval(t); unsub(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ca?.ca_id]);

  const active = useMemo(() => (d?.clients || []).filter((c) => c.status === 'active'), [d]);
  const toApprove = (d?.clients || []).filter((c) => c.status === 'pending' && c.initiated_by === 'user');
  const awaiting = (d?.clients || []).filter((c) => c.status === 'pending' && c.initiated_by === 'ca');
  const needsYou = active.filter((c) => c.unread > 0).sort((a, b) => b.unread - a.unread);
  const shown = active.filter((c) => (filter === 'all' || c.stage === filter) && (!q || c.name.toLowerCase().includes(q.toLowerCase())));

  async function connect(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setMsg('');
    try { const r = await caPost('/ca/clients/connect', { code }); setMsg(r.message || 'Request sent — your client approves it in their app.'); setCode(''); load(); }
    catch (e: any) { setErr(e.message); }
  }
  const act = async (fn: () => Promise<any>) => { setErr(''); try { await fn(); load(); } catch (e: any) { setErr(e.message); } };
  const copy = () => { if (!ca) return; navigator.clipboard?.writeText(ca.connect_code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {}); };

  return (
    <CaShell ca={ca} onHelp={brief.show}>
      <CaBrief open={brief.open} onClose={brief.close} />
      {!ca || !d ? <div className="max-w-6xl mx-auto px-6 py-10 space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-3xl pw-skeleton" />)}</div> : (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <p className="text-sm text-ink-soft">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
              <h1 className="font-display text-3xl sm:text-4xl font-medium mt-1">Good {greet()}, {ca.name.replace(/^CA\s+/i, '').split(' ')[0]}</h1>
              <p className="text-sm text-ink-soft mt-1">{needsYou.length ? `${needsYou.length} client${needsYou.length > 1 ? 's' : ''} waiting on a reply · ` : ''}{d.totals.openRequests} open document request{d.totals.openRequests === 1 ? '' : 's'}</p>
            </div>
            <div className="rounded-2xl bg-pine-950 text-white px-4 py-3 flex items-center gap-3">
              <div><p className="text-[10px] font-bold uppercase tracking-widest text-mint-300">Your connect code</p><p className="font-display text-xl tracking-widest">{ca.connect_code}</p></div>
              <button onClick={copy} className="rounded-full bg-mint-500 text-pine-950 px-3 py-1.5 text-xs font-bold hover:bg-mint-400">{copied ? 'Copied' : 'Copy'}</button>
            </div>
          </div>

          {/* Numbers */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="Clients" value={d.totals.active} sub={d.totals.pending ? `${d.totals.pending} pending` : 'connected'} glyph="people" />
            <Stat label="Unread" value={d.totals.unread} sub="client messages" glyph="chat" />
            <Stat label="Requests open" value={d.totals.openRequests} sub="documents asked for" glyph="clipboard" />
            <Stat label="Refunds due" value={d.totals.refunds} sub={`${d.totals.payable} with tax to pay`} glyph="cash" />
            <Stat label="Filed" value={(d.totals.byStage.filed || 0) + (d.totals.byStage.verified || 0)} sub={`${d.totals.byStage.verified || 0} e-verified`} glyph="check" tone="dark" />
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
            <div className="space-y-6 min-w-0">
              {/* Requests to approve */}
              {toApprove.length > 0 && (
                <div className="card p-5 border-l-4 border-l-signal-amber">
                  <p className="text-sm font-bold">Clients asking to connect</p>
                  <div className="mt-3 divide-y divide-paper-100">
                    {toApprove.map((c) => (
                      <div key={c.link_id} className="flex items-center justify-between gap-3 py-2.5 flex-wrap">
                        <div><p className="font-semibold text-sm">{c.name}</p><p className="text-xs text-ink-faint">{[c.city, c.employment_type.replace(/_/g, ' ')].filter(Boolean).join(' · ')}</p></div>
                        <div className="flex gap-2">
                          <button onClick={() => act(() => caPost(`/ca/clients/${c.link_id}/approve`))} className="rounded-full bg-mint-500 text-pine-950 px-4 py-1.5 text-xs font-bold">Approve</button>
                          <button onClick={() => act(() => caPost(`/ca/clients/${c.link_id}/reject`))} className="rounded-full border border-paper-200 px-4 py-1.5 text-xs font-semibold text-ink-soft">Decline</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Needs you */}
              {needsYou.length > 0 && (
                <div className="card p-5">
                  <p className="text-sm font-bold flex items-center gap-2"><Glyph name="chat" size={18} /> Waiting on you</p>
                  <div className="mt-3 grid sm:grid-cols-2 gap-2">
                    {needsYou.slice(0, 4).map((c) => (
                      <Link key={c.link_id} href={`/ca/client?id=${c.link_id}&tab=chat`} className="flex items-center gap-3 rounded-2xl border border-paper-200 p-3 hover:border-pine-600 transition">
                        <Avatar name={c.name} />
                        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold truncate">{c.name}</span><span className="block text-xs text-ink-faint">{c.unread} new message{c.unread > 1 ? 's' : ''} · {ago(c.last_message_at)}</span></span>
                        <span className="chip bg-pine-900 text-white">{c.unread}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Pipeline + client list */}
              <div className="card overflow-hidden">
                <div className="p-5 pb-3 flex items-center gap-3 flex-wrap">
                  <p className="text-sm font-bold">Your clients</p>
                  <input className="input !py-1.5 !text-sm max-w-[200px] ml-auto" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <div className="px-5 pb-3 flex gap-1.5 overflow-x-auto pw-deck">
                  <Pill on={filter === 'all'} onClick={() => setFilter('all')}>All · {active.length}</Pill>
                  {ca.stages.map((s) => <Pill key={s.key} on={filter === s.key} onClick={() => setFilter(s.key)}>{s.label} · {d.totals.byStage[s.key] || 0}</Pill>)}
                </div>
                {shown.length === 0 ? (
                  <div className="px-5 pb-8 pt-4 text-center text-sm text-ink-soft">
                    {active.length === 0 ? <>No clients yet. Share your connect code <strong>{ca.connect_code}</strong>, or add a client with theirs below.</> : 'No clients in this stage.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[760px]">
                      <thead><tr className="text-left text-[11px] uppercase tracking-wider text-ink-faint border-y border-paper-100 bg-paper-50">
                        <th className="px-5 py-2 font-bold">Client</th><th className="px-3 py-2 font-bold">Stage</th><th className="px-3 py-2 font-bold">ITR</th>
                        <th className="px-3 py-2 font-bold text-right">Tax</th><th className="px-3 py-2 font-bold text-right">Refund / payable</th><th className="px-3 py-2 font-bold">Docs</th><th className="px-5 py-2" />
                      </tr></thead>
                      <tbody className="divide-y divide-paper-100">
                        {shown.map((c) => (
                          <tr key={c.link_id} className="hover:bg-paper-50">
                            <td className="px-5 py-3">
                              <Link href={`/ca/client?id=${c.link_id}`} className="flex items-center gap-3 group">
                                <Avatar name={c.name} />
                                <span className="min-w-0"><span className="block font-semibold group-hover:text-pine-700">{c.name}{c.unread > 0 && <span className="ml-2 chip bg-pine-900 text-white text-[10px]">{c.unread} new</span>}</span>
                                  <span className="block text-xs text-ink-faint">{[c.city, c.employment_type.replace(/_/g, ' ')].filter(Boolean).join(' · ')}{c.last_active_at ? ` · active ${ago(c.last_active_at)}` : ''}</span></span>
                              </Link>
                            </td>
                            <td className="px-3 py-3">
                              <select value={c.stage} onChange={(e) => act(() => caPatch(`/ca/clients/${c.link_id}/stage`, { stage: e.target.value }))}
                                className={`rounded-full px-2.5 py-1 text-xs font-bold border-0 cursor-pointer ${STAGE_STYLE[c.stage] || 'bg-paper-100'}`} aria-label={`Stage for ${c.name}`}>
                                {ca.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                              </select>
                            </td>
                            <td className="px-3 py-3 text-xs">{c.tax ? <><span className="font-bold">{c.tax.form}</span> · {c.tax.regime}{c.tax.needsCA && <span className="block text-signal-amber">audit check</span>}</> : '—'}</td>
                            <td className="px-3 py-3 text-right tabular-nums">{c.tax ? inr(c.tax.totalTax) : '—'}</td>
                            <td className={`px-3 py-3 text-right tabular-nums font-semibold ${c.tax ? (c.tax.refundOrPayable >= 0 ? 'text-signal-green' : 'text-signal-red') : ''}`}>{c.tax ? `${c.tax.refundOrPayable >= 0 ? '+' : '−'}${inr(Math.abs(c.tax.refundOrPayable))}` : '—'}</td>
                            <td className="px-3 py-3 text-xs text-ink-soft">{c.documents} shared{c.open_requests ? <span className="block text-signal-amber">{c.open_requests} request{c.open_requests > 1 ? 's' : ''} open</span> : null}</td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              <NudgeButton compact linkId={c.link_id} topics={ca.nudgeTopics} clientName={c.name.split(' ')[0]} onSent={load} />
                              <Link href={`/ca/client?id=${c.link_id}`} className="ml-2 text-xs font-bold text-pine-700 hover:underline">Open →</Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {awaiting.length > 0 && (
                  <div className="px-5 py-3 border-t border-paper-100 bg-paper-50 text-xs text-ink-soft">
                    Waiting for approval: {awaiting.map((c) => (
                      <span key={c.link_id} className="inline-flex items-center gap-1 mr-3">{c.name}<button onClick={() => act(() => caDel(`/ca/clients/${c.link_id}`))} className="text-ink-faint underline">cancel</button></span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Side: deadlines + add client + how to ask */}
            <aside className="space-y-4 lg:sticky lg:top-24">
              <div className="card p-5">
                <p className="text-sm font-bold flex items-center gap-2"><Glyph name="calendar" size={18} /> Coming up</p>
                <ul className="mt-3 space-y-3">
                  {d.deadlines.map((x: any) => (
                    <li key={x.date + x.label} className="flex gap-3">
                      <span className={`shrink-0 w-12 rounded-xl text-center py-1 ${x.daysLeft <= 7 ? 'bg-signal-red/10 text-signal-red' : x.daysLeft <= 30 ? 'bg-signal-amber/10 text-signal-amber' : 'bg-paper-100 text-ink-soft'}`}>
                        <span className="block text-[10px] font-bold uppercase">{new Date(x.date).toLocaleDateString('en-IN', { month: 'short' })}</span>
                        <span className="block font-display text-lg leading-none">{new Date(x.date).getDate()}</span>
                      </span>
                      <span className="min-w-0"><span className="block text-sm font-semibold leading-snug">{x.label}</span><span className="block text-[11px] text-ink-faint">{x.daysLeft === 0 ? 'Today' : `${x.daysLeft} days`} · {x.who}</span></span>
                    </li>
                  ))}
                </ul>
              </div>
              <form onSubmit={connect} className="card p-5 space-y-2.5">
                <p className="text-sm font-bold flex items-center gap-2"><Glyph name="link" size={18} /> Add a client</p>
                <p className="text-xs text-ink-soft">Enter the code your client sees in NeoDreams under “Your CA”. They approve it.</p>
                <div className="flex gap-2"><input className="input flex-1 tracking-widest !py-2" placeholder="ND-XXXXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
                  <button className="btn-primary !px-4 !py-2 text-sm" disabled={code.length < 3}>Add</button></div>
                {msg && <p className="text-xs text-signal-green">{msg}</p>}
                {err && <p className="text-xs text-signal-red">{err}</p>}
              </form>
              <div className="rounded-2xl bg-mint-100 p-5 text-sm text-pine-900">
                <p className="font-bold flex items-center gap-2"><Glyph name="chat" size={18} /> Tip: just ask</p>
                <p className="mt-1.5 leading-relaxed">Type “please send Form 16 and your rent receipts” in a client’s chat. Their NeoDreams spots the request and sends what it already has.</p>
              </div>
            </aside>
          </div>
        </div>
      )}
    </CaShell>
  );
}

function greet() { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; }
function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${on ? 'bg-pine-900 text-white' : 'bg-paper-100 text-ink-soft hover:bg-paper-200'}`}>{children}</button>;
}
