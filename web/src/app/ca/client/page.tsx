'use client';
// CA desk — one client's workspace (D-100). Tabs: Overview · Tax & what-if · Documents · Chat · Reports · Notes.
// Header: filing stage, Nudge, request documents, ITR pack. Everything here needs the client's approved connection.
// (Client link id comes from `?id=` so this stays one static route.)
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { inr } from '@/lib/format';
import { caGet, caPost, caPatch, caPut, caDel, caDownloadFile, caOpenReport, subscribeCaEvents } from '@/lib/caApi';
import { CaThread, fileToBase64, type Msg, type Doc } from '@/components/CaThread';
import { ChecklistPanel } from '@/components/ChecklistPanel';
import { Glyph } from '@/components/Glyph';
import { Avatar, CaShell, CaBrief, NudgeButton, STAGE_STYLE, useCaBrief, useCaProfile } from '@/components/ca/CaKit';

type Tab = 'overview' | 'tax' | 'documents' | 'chat' | 'reports' | 'notes';
const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' }, { key: 'tax', label: 'Tax & what-if' }, { key: 'documents', label: 'Documents' },
  { key: 'chat', label: 'Chat' }, { key: 'reports', label: 'Reports' }, { key: 'notes', label: 'Notes' },
];

export default function CaClient() {
  const router = useRouter();
  const { ca } = useCaProfile();
  const brief = useCaBrief(ca);
  const [id, setId] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [ov, setOv] = useState<any>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [chk, setChk] = useState<any>(null);
  const [reqTypes, setReqTypes] = useState<{ key: string; label: string }[]>([]);
  const [reqs, setReqs] = useState<any[]>([]);
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState('');
  const [flash, setFlash] = useState('');
  useEffect(() => {
    try { const sp = new URLSearchParams(window.location.search); setId(sp.get('id') || ''); const t = sp.get('tab') as Tab; if (TABS.some((x) => x.key === t)) setTab(t); } catch { /* ignore */ }
  }, []);

  const loadOv = () => caGet(`/ca/clients/${id}/overview`).then(setOv).catch((e) => setErr(e.message));
  const loadMsgs = () => caGet(`/ca/clients/${id}/messages`).then(setMessages).catch(() => {});
  const loadDocs = () => caGet(`/ca/clients/${id}/documents`).then(setDocs).catch(() => {});
  const loadChk = () => caGet(`/ca/clients/${id}/checklist`).then(setChk).catch(() => {});
  const loadReqs = () => caGet(`/ca/clients/${id}/requests`).then((d) => { setReqTypes(d.types || []); setReqs(d.requests || []); }).catch(() => {});
  useEffect(() => {
    if (!id || !ca) return;
    loadOv(); loadMsgs(); loadDocs(); loadChk(); loadReqs();
    const refresh = () => { loadMsgs(); loadDocs(); loadChk(); loadReqs(); };
    const unsub = subscribeCaEvents(refresh);
    const t = setInterval(() => { if (!document.hidden) refresh(); }, 8000);
    return () => { clearInterval(t); unsub(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, ca?.ca_id]);

  const go = (t: Tab) => { setTab(t); try { window.history.replaceState({}, '', `/ca/client?id=${id}&tab=${t}`); } catch { /* ignore */ } };
  const say = (m: string) => { setFlash(m); setTimeout(() => setFlash(''), 3500); };
  const unread = messages.filter((m: any) => m.sender === 'user' && !m.read_at).length;
  const openReqs = reqs.filter((r) => r.status !== 'fulfilled').length;

  async function sendRequest(keys: string[], note = '') {
    await caPost(`/ca/clients/${id}/requests`, { keys, note: note || undefined });
    say('Request sent. Your client was alerted — their NeoDreams can send these in one tap.'); loadReqs(); loadMsgs();
  }
  async function setStage(stage: string) { await caPatch(`/ca/clients/${id}/stage`, { stage }); setOv((o: any) => ({ ...o, stage })); say('Stage updated.'); }
  async function disconnect() {
    if (!confirm(`Disconnect ${ov?.client?.name}? You'll lose access to their numbers, documents and chat.`)) return;
    await caDel(`/ca/clients/${id}`); router.replace('/ca');
  }

  if (err) return <CaShell ca={ca} back><div className="max-w-3xl mx-auto p-8"><p className="text-signal-red text-sm">{err}</p><Link href="/ca" className="text-sm text-pine-700 underline">← All clients</Link></div></CaShell>;
  if (!ov || !ca) return <CaShell ca={ca} back><div className="max-w-6xl mx-auto px-6 py-10 space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-3xl pw-skeleton" />)}</div></CaShell>;
  const ff = ov.fullFiling, rec = ff ? (ff.recommendedRegime === 'old' ? ff.old : ff.new) : null;
  const first = (ov.client.name || 'Client').split(' ')[0];

  return (
    <CaShell ca={ca} back onHelp={brief.show}>
      <CaBrief open={brief.open} onClose={brief.close} />
      {/* Client header */}
      <div className="bg-white border-b border-paper-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
          <div className="flex items-start gap-4 flex-wrap">
            <Avatar name={ov.client.name} size={52} />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-3xl font-medium leading-tight">{ov.client.name}</h1>
              <p className="text-sm text-ink-soft mt-1">{[[ov.client.city, ov.client.state].filter(Boolean).join(', '), ov.client.age ? `${ov.client.age} yrs` : '', ov.client.employment_type?.replace(/_/g, ' '), ov.client.dependents ? `${ov.client.dependents} dependents` : 'no dependents'].filter(Boolean).join(' · ')}</p>
              <p className="text-xs text-ink-faint mt-0.5">{[ov.client.email, ov.client.mobile].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select value={ov.stage || 'documents'} onChange={(e) => setStage(e.target.value)} aria-label="Filing stage"
                className={`rounded-full px-3 py-2 text-xs font-bold border-0 cursor-pointer ${STAGE_STYLE[ov.stage || 'documents']}`}>
                {ca.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <NudgeButton linkId={id} topics={ca.nudgeTopics} clientName={first} onSent={() => { loadMsgs(); say(`${first} was nudged.`); }} />
              <button onClick={() => go('documents')} className="rounded-full border border-paper-200 bg-white px-4 py-2 text-sm font-bold hover:border-pine-600 inline-flex items-center gap-1.5"><Glyph name="clipboard" size={16} /> Request docs</button>
            </div>
          </div>
          {/* Snapshot */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-5">
            <Mini label="ITR form" value={ff ? ff.form.code : '—'} sub={ff ? `${ff.recommendedRegime} regime` : ''} />
            <Mini label="Total tax" value={rec ? inr(rec.totalTax) : '—'} sub={ff ? `FY ${ff.fy}` : ''} />
            <Mini label={rec && rec.refundOrPayable < 0 ? 'Tax payable' : 'Refund due'} value={rec ? inr(Math.abs(rec.refundOrPayable)) : '—'} tone={rec ? (rec.refundOrPayable >= 0 ? 'good' : 'bad') : undefined} />
            <Mini label="Net worth" value={inr(ov.netWorth)} />
            <Mini label="Money score" value={`${ov.score}/100`} />
          </div>
          {/* Tabs */}
          <nav className="mt-5 flex gap-1 overflow-x-auto pw-deck -mb-px" role="tablist">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => go(t.key)}
                className={`shrink-0 px-4 py-3 text-sm font-semibold border-b-2 transition ${tab === t.key ? 'border-pine-800 text-pine-900' : 'border-transparent text-ink-soft hover:text-ink'}`}>
                {t.label}
                {t.key === 'chat' && unread > 0 && <span className="ml-1.5 chip bg-pine-900 text-white text-[10px]">{unread}</span>}
                {t.key === 'documents' && openReqs > 0 && <span className="ml-1.5 chip bg-signal-amber/15 text-signal-amber text-[10px]">{openReqs}</span>}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {flash && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-pine-950 text-white text-sm font-semibold px-5 py-2.5 shadow-lift pw-pop-in">{flash}</div>}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {tab === 'overview' && <Overview ov={ov} id={id} />}
        {tab === 'tax' && <TaxTab id={id} first={first} onShared={() => { loadMsgs(); say(`Sent to ${first} in the chat.`); }} />}
        {tab === 'documents' && (
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            <RequestPanel types={reqTypes} reqs={reqs} onSend={sendRequest} />
            <div className="space-y-6">
              {chk?.documents && <ChecklistPanel role="ca" documents={chk.documents} state={chk.state || {}}
                onToggle={async (key: string, _f: 'sent' | 'received', v: boolean) => { await caPatch(`/ca/clients/${id}/checklist`, { key, received: v }); loadChk(); }}
                onRequest={(key: string, name: string) => { if (reqTypes.some((t) => t.key === key)) sendRequest([key]); else { setDraft(`Hi ${first}, could you please share your ${name} for the ITR? Thank you.`); go('chat'); } }} />}
              <SharedDocs docs={docs} records={ov.monthlyRecords || []} id={id} onDelete={async (docId) => { await caDel(`/ca/clients/${id}/documents/${docId}`); loadDocs(); }} />
            </div>
          </div>
        )}
        {tab === 'chat' && (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
            <CaThread role="ca" messages={messages} onSend={async (text: string) => { await caPost(`/ca/clients/${id}/messages`, { body: text }); loadMsgs(); }}
              docs={docs} onUpload={async (file: File) => { const { data, mime } = await fileToBase64(file); await caPost(`/ca/clients/${id}/documents`, { file_name: file.name, mime_type: mime, data }); loadDocs(); }}
              onDownload={async (docId: string) => { const d = docs.find((x) => x.document_id === docId); await caDownloadFile(`/ca/clients/${id}/documents/${docId}/file`, d?.file_name || 'document'); }}
              onDelete={async (docId: string) => { await caDel(`/ca/clients/${id}/documents/${docId}`); loadDocs(); }} initialDraft={draft} />
            <aside className="space-y-3">
              <div className="rounded-2xl bg-mint-100 p-4 text-sm text-pine-900">
                <p className="font-bold flex items-center gap-2"><Glyph name="chat" size={18} /> Just ask</p>
                <p className="mt-1 leading-relaxed">Write what you need in plain words. {first}’s NeoDreams spots document requests and can send what it already holds.</p>
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">Quick messages</p>
              {[`Hi ${first}, please share your Form 16 and Form 26AS for this year.`, `Hi ${first}, your computation is ready — please review it in NeoDreams and confirm.`,
                `Hi ${first}, your ITR is filed. Please e-verify it with Aadhaar OTP within 30 days.`, `Hi ${first}, the next advance-tax instalment is due soon. I’ll share the amount.`].map((t) => (
                <button key={t} onClick={() => setDraft(t + ' ')} className="block w-full text-left rounded-xl border border-paper-200 bg-white px-3 py-2 text-xs text-ink-soft hover:border-pine-600">{t}</button>
              ))}
            </aside>
          </div>
        )}
        {tab === 'reports' && <Reports id={id} name={ov.client.name} onError={(m) => say(m)} />}
        {tab === 'notes' && <Notes id={id} />}

        <div className="mt-10 pt-6 border-t border-paper-200 flex items-center justify-between gap-3 flex-wrap text-xs text-ink-faint">
          <span>Computed from {first}’s own data and uploads. Verify against Form 26AS / AIS before filing. Audits and certifications stay with you.</span>
          <button onClick={disconnect} className="text-signal-red underline">Disconnect client</button>
        </div>
      </div>
    </CaShell>
  );
}

function Mini({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-2xl bg-paper-50 border border-paper-100 px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">{label}</p>
      <p className={`font-display text-xl font-semibold tabular-nums mt-0.5 ${tone === 'good' ? 'text-signal-green' : tone === 'bad' ? 'text-signal-red' : ''}`}>{value}</p>
      {sub && <p className="text-[11px] text-ink-faint capitalize">{sub}</p>}
    </div>
  );
}

const H = ({ children }: { children: React.ReactNode }) => <h2 className="text-[11px] font-bold uppercase tracking-widest text-ink-faint mb-3">{children}</h2>;
const Line = ({ l, v, b, tone }: { l: string; v: string; b?: boolean; tone?: string }) => (
  <div className={`flex justify-between gap-3 py-1 ${b ? 'font-semibold border-t border-paper-100 mt-1 pt-2' : ''}`}><span className={b ? '' : 'text-ink-soft'}>{l}</span><span className={`tabular-nums ${tone || ''}`}>{v}</span></div>
);

function Overview({ ov, id }: { ov: any; id: string }) {
  const ff = ov.fullFiling;
  const rows: [string, number][] = ff ? ([['Salary (gross)', ff.inputs.grossSalary], ['Interest', ff.inputs.interestIncome], ['House property', ff.inputs.housePropertyIncome], ['Other sources', ff.inputs.otherIncome],
    ['Business', ff.inputs.businessIncome], ['STCG (equity)', ff.inputs.stcgEquity], ['LTCG (equity)', ff.inputs.ltcgEquity], ['Other capital gains', ff.inputs.otherCapitalGains]] as [string, number][]).filter(([, v]) => v) : [];
  return (
    <div className="grid lg:grid-cols-2 gap-6 items-start">
      <div className="card p-6 text-sm">
        <H>Income</H>
        <Line l="Gross / year" v={inr(ov.income.annualGross)} /><Line l="Take-home / month" v={inr(ov.income.monthlyTakeHome)} />
        <Line l="Spending / month" v={ov.income.monthlyExpenses != null ? inr(ov.income.monthlyExpenses) : '—'} />
        {rows.length > 0 && <><p className="text-xs font-bold text-ink-faint mt-4 mb-1">By head (for the ITR)</p>{rows.map(([l, v]) => <Line key={l} l={l} v={inr(v)} />)}</>}
      </div>
      <div className="card p-6 text-sm">
        <div className="flex items-center justify-between mb-3"><H>Old vs new regime</H><span className="chip bg-mint-100 text-pine-800 capitalize -mt-3">Best: {ov.regimes.recommended}</span></div>
        <div className="grid grid-cols-2 gap-3">
          {(['old', 'new'] as const).map((r) => (
            <div key={r} className={`rounded-xl border p-3 ${ov.regimes.recommended === r ? 'border-pine-700 bg-pine-900/5' : 'border-paper-200'}`}>
              <p className="font-bold capitalize mb-1">{r}</p>
              <Line l="Deductions" v={inr(ov.regimes[r].totalDeductions)} /><Line l="Taxable" v={inr(ov.regimes[r].taxableIncome)} /><Line l="Tax" v={inr(ov.regimes[r].tax)} b />
            </div>
          ))}
        </div>
        <p className="text-xs text-ink-soft mt-3">{ov.regimes.reasoning}</p>
      </div>
      <div className="card p-6 text-sm">
        <H>Deductions used (old regime)</H>
        {(ov.deductions || []).map((d: any) => (
          <div key={d.section} className="py-1.5">
            <div className="flex justify-between"><span className="text-ink-soft">{d.section}</span><span className="tabular-nums">{inr(d.used)} <span className="text-ink-faint">/ {inr(d.limit)}</span></span></div>
            <div className="h-1.5 mt-1 rounded-full bg-paper-100 overflow-hidden"><div className="h-full rounded-full bg-pine-700" style={{ width: `${Math.min(100, (d.used / (d.limit || 1)) * 100)}%` }} /></div>
          </div>
        ))}
        <Line l="HRA exemption" v={inr(ov.hraExemption)} />
      </div>
      <div className="card p-6 text-sm">
        <H>Assets, loans and cover</H>
        {(ov.assets || []).map((a: any, i: number) => <Line key={'a' + i} l={a.label} v={inr(a.value)} />)}
        <Line l="Total assets" v={inr(ov.totalAssets)} b />
        {(ov.liabilities || []).map((l: any, i: number) => <Line key={'l' + i} l={l.label} v={`−${inr(l.value)}`} />)}
        <Line l="Net worth" v={inr(ov.netWorth)} b />
        <p className="text-xs font-bold text-ink-faint mt-4 mb-1">Insurance (current / suggested)</p>
        <Line l="Term life" v={`${inr(ov.insurance.term.current)} / ${inr(ov.insurance.term.recommended)}`} />
        <Line l="Health" v={`${inr(ov.insurance.health.current)} / ${inr(ov.insurance.health.recommended)}`} />
      </div>
      {ff?.needsCA?.required && <div className="lg:col-span-2 card p-5 border-l-4 border-l-signal-amber text-sm"><b>Needs your signature:</b> {ff.needsCA.reason}</div>}
      {ff && (ff.carryForward?.stcl || ff.carryForward?.ltcl || ff.carryForward?.housePropertyLoss || ff.carryForward?.businessLoss) > 0 && (
        <div className="lg:col-span-2 card p-5 text-sm"><b>Losses carried forward:</b> {[
          ff.carryForward.stcl > 0 && `STCL ${inr(ff.carryForward.stcl)}`, ff.carryForward.ltcl > 0 && `LTCL ${inr(ff.carryForward.ltcl)}`,
          ff.carryForward.housePropertyLoss > 0 && `House property ${inr(ff.carryForward.housePropertyLoss)}`, ff.carryForward.businessLoss > 0 && `Business ${inr(ff.carryForward.businessLoss)}`,
        ].filter(Boolean).join(' · ')}</div>
      )}
      <p className="lg:col-span-2 text-[11px] text-ink-faint">Client link {id.slice(0, 8)} · numbers update live as the client uploads documents.</p>
    </div>
  );
}

/** What-if: change any figure (₹) and see both regimes instantly. Nothing is saved; "Send to client" posts a summary. */
function TaxTab({ id, first, onShared }: { id: string; first: string; onShared: () => void }) {
  const [meta, setMeta] = useState<any>(null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [res, setRes] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<any>(null);
  useEffect(() => { caGet(`/ca/clients/${id}/whatif`).then((m) => { setMeta(m); setRes(m.result); }).catch(() => {}); }, [id]);
  const overrides = useMemo(() => {
    const o: Record<string, number> = {};
    for (const [k, v] of Object.entries(vals)) { if (v === '') continue; const n = Number(v.replace(/[^\d.-]/g, '')); if (Number.isFinite(n)) o[k] = Math.round(n * 100); }
    return o;
  }, [vals]);
  useEffect(() => {
    if (!meta) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { caPost(`/ca/clients/${id}/whatif`, { overrides }).then(setRes).catch(() => {}); }, 350);
    return () => clearTimeout(timer.current);
  }, [overrides, meta, id]);
  if (!meta || !res) return <div className="h-64 rounded-3xl pw-skeleton" />;
  const after = res.after, recA = after.recommendedRegime === 'old' ? after.old : after.new;
  const groups: [string, string][] = [['income', 'Income'], ['deduction', 'Deductions'], ['loss', 'Losses'], ['paid', 'Taxes already paid']];
  const share = async () => { setBusy(true); try { await caPost(`/ca/clients/${id}/whatif`, { overrides, share: true }); onShared(); } finally { setBusy(false); } };
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
      <div className="card p-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div><p className="font-display text-xl">What-if computation</p><p className="text-xs text-ink-soft mt-0.5">Change any figure — both regimes update as you type. {first}’s data is not changed.</p></div>
          {Object.keys(vals).length > 0 && <button onClick={() => setVals({})} className="text-xs text-pine-700 underline">Reset to {first}’s figures</button>}
        </div>
        {groups.map(([g, label]) => (
          <details key={g} open={g !== 'loss'} className="mt-5 group">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[11px] font-bold uppercase tracking-widest text-ink-faint flex items-center justify-between">{label}<span className="group-open:rotate-180 transition-transform">▾</span></summary>
            <div className="mt-2 grid sm:grid-cols-2 gap-x-4 gap-y-2">
              {meta.fields.filter((f: any) => f.group === g).map((f: any) => {
                const base = Number(meta.base[f.key] || 0) / 100;
                const changed = vals[f.key] !== undefined && vals[f.key] !== '' && Number(vals[f.key]) !== base;
                return (
                  <label key={f.key} className="block">
                    <span className="text-xs text-ink-soft">{f.label}</span>
                    <span className="mt-0.5 flex items-center rounded-xl border bg-white focus-within:border-pine-600" style={{ borderColor: changed ? '#16544B' : undefined }}>
                      <span className="pl-3 text-sm text-ink-faint">₹</span>
                      <input inputMode="numeric" className="w-full bg-transparent px-2 py-2 text-sm tabular-nums outline-none" placeholder={base.toLocaleString('en-IN')}
                        value={vals[f.key] ?? ''} onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value.replace(/[^\d.-]/g, '') }))} />
                      {changed && <span className="pr-2 text-[10px] font-bold text-pine-700">edited</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </details>
        ))}
      </div>
      <aside className="space-y-4 lg:sticky lg:top-24">
        <div className="rounded-3xl bg-pine-950 text-white p-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-mint-300">FY {res.fy} · {after.form.code} · best: {after.recommendedRegime}</p>
          <p className="font-display text-4xl font-semibold tabular-nums mt-2">{inr(recA.totalTax)}</p>
          <p className="text-sm text-white/70">total tax{res.deltaTax !== 0 && <span className={`ml-2 font-bold ${res.deltaTax < 0 ? 'text-mint-300' : 'text-coral-500'}`}>{res.deltaTax < 0 ? '−' : '+'}{inr(Math.abs(res.deltaTax))} vs {first}’s figures</span>}</p>
          <p className={`mt-3 text-lg font-semibold ${recA.refundOrPayable >= 0 ? 'text-mint-300' : 'text-[#FFB547]'}`}>{recA.refundOrPayable >= 0 ? `Refund ${inr(recA.refundOrPayable)}` : `Payable ${inr(-recA.refundOrPayable)}`}</p>
        </div>
        <div className="card p-5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            {(['old', 'new'] as const).map((r) => { const x = after[r]; return (
              <div key={r} className={`rounded-xl border p-3 ${after.recommendedRegime === r ? 'border-pine-700 bg-pine-900/5' : 'border-paper-200'}`}>
                <p className="font-bold capitalize">{r}</p>
                <Line l="Gross total" v={inr(x.grossTotalIncome)} /><Line l="Deductions" v={inr(x.deductions)} /><Line l="Taxable" v={inr(x.totalIncome)} />
                <Line l="Slab tax" v={inr(x.slabTax)} />{x.rebate > 0 && <Line l="87A rebate" v={`−${inr(x.rebate)}`} />}
                {x.capitalGainsTax > 0 && <Line l="CG tax" v={inr(x.capitalGainsTax)} />}{x.surcharge > 0 && <Line l="Surcharge" v={inr(x.surcharge)} />}
                <Line l="Cess" v={inr(x.cess)} /><Line l="Total" v={inr(x.totalTax)} b />
              </div>
            ); })}
          </div>
          <p className="text-xs text-ink-soft mt-3">{after.form.why}</p>
          {after.setOffNotes?.length > 0 && <ul className="mt-2 text-[11px] text-ink-soft list-disc pl-4">{after.setOffNotes.map((n: string) => <li key={n}>{n}</li>)}</ul>}
        </div>
        {res.changed.length > 0 && (
          <div className="card p-5 text-sm">
            <p className="font-bold">What you changed</p>
            {res.changed.map((c: any) => <Line key={c.key} l={c.label} v={`${inr(c.from)} → ${inr(c.to)}`} />)}
            <button onClick={share} disabled={busy} className="btn-primary w-full mt-4 !py-2.5">{busy ? 'Sending…' : `Send these numbers to ${first}`}</button>
            <p className="text-[11px] text-ink-faint mt-2">Posts a short summary in the chat. Ask {first} to update their own data if these are the right figures.</p>
          </div>
        )}
      </aside>
    </div>
  );
}

function RequestPanel({ types, reqs, onSend }: { types: { key: string; label: string }[]; reqs: any[]; onSend: (keys: string[], note: string) => Promise<void> }) {
  const [pick, setPick] = useState<string[]>([]); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const send = async () => { setBusy(true); setErr(''); try { await onSend(pick, note); setPick([]); setNote(''); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <div className="card p-6">
      <p className="font-display text-xl">Request documents</p>
      <p className="text-xs text-ink-soft mt-1">Tick what you need. Your client gets an alert, and NeoDreams sends everything it already holds in one tap.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {types.map((t) => { const on = pick.includes(t.key); return (
          <button key={t.key} type="button" onClick={() => setPick((p) => (on ? p.filter((k) => k !== t.key) : [...p, t.key]))}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${on ? 'bg-pine-900 text-white border-pine-900' : 'bg-white border-paper-200 hover:border-pine-600'}`}>{on ? '✓ ' : ''}{t.label}</button>
        ); })}
      </div>
      <input className="input mt-3" placeholder="Note for your client (optional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      {err && <p className="text-xs text-signal-red mt-2">{err}</p>}
      <button onClick={send} disabled={busy || !pick.length} className="btn-primary mt-3 !py-2.5 !px-5 text-sm">{busy ? 'Sending…' : `Request ${pick.length || ''} document${pick.length === 1 ? '' : 's'}`}</button>
      {reqs.length > 0 && (
        <div className="mt-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-ink-faint">Your requests</p>
          <ul className="mt-2 divide-y divide-paper-100 text-sm">
            {reqs.slice(0, 10).map((r) => (
              <li key={r.request_id} className="py-2.5 flex items-start justify-between gap-3">
                <span className="text-ink-soft">{r.items.map((i: any) => i.label).join(', ')}<span className="block text-[11px] text-ink-faint">{new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></span>
                <span className={`chip shrink-0 ${r.status === 'fulfilled' ? 'bg-signal-green/10 text-signal-green' : r.status === 'partial' ? 'bg-signal-amber/10 text-signal-amber' : 'bg-paper-100 text-ink-soft'}`}>{r.status === 'fulfilled' ? 'Received' : r.status === 'partial' ? `Part · ${r.result?.missing?.length || 0} missing` : 'Waiting'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function SharedDocs({ docs, records, id, onDelete }: { docs: Doc[]; records: any[]; id: string; onDelete: (docId: string) => Promise<void> }) {
  return (
    <div className="card p-6">
      <p className="font-display text-xl">Files</p>
      <p className="text-[11px] font-bold uppercase tracking-widest text-ink-faint mt-4">Shared in the chat</p>
      {docs.length ? (
        <ul className="mt-1 divide-y divide-paper-100 text-sm">
          {docs.map((d: any) => (
            <li key={d.document_id} className="py-2 flex items-center justify-between gap-2">
              <span className="min-w-0 truncate"><Glyph name="doc" size={16} /> {d.file_name} <span className="text-[11px] text-ink-faint">· from {d.uploaded_by === 'ca' ? 'you' : 'client'}</span></span>
              <span className="shrink-0 flex gap-3 text-xs"><button className="text-pine-700 underline" onClick={() => caDownloadFile(`/ca/clients/${id}/documents/${d.document_id}/file`, d.file_name)}>Open</button>
                <button className="text-signal-red underline" onClick={() => confirm('Remove this file?') && onDelete(d.document_id)}>Remove</button></span>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-ink-soft mt-1">Nothing shared yet.</p>}
      <p className="text-[11px] font-bold uppercase tracking-widest text-ink-faint mt-5">Client’s monthly records (read-only)</p>
      {records.length ? (
        <ul className="mt-1 divide-y divide-paper-100 text-sm">
          {records.slice(0, 30).map((r: any) => (
            <li key={r.record_id} className="py-2 flex items-center justify-between gap-2">
              <span className="min-w-0"><span className="block truncate font-semibold">{r.label}</span><span className="block text-[11px] text-ink-faint">{r.period}{r.summary ? ` · ${r.summary}` : ''}</span></span>
              {r.has_file && <button className="text-xs text-pine-700 underline shrink-0" onClick={() => caDownloadFile(`/ca/clients/${id}/records/${r.record_id}/file`, r.file_name || 'document')}>Open</button>}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-ink-soft mt-1">No monthly records yet.</p>}
    </div>
  );
}

function Reports({ id, name, onError }: { id: string; name: string; onError: (m: string) => void }) {
  const [busy, setBusy] = useState('');
  const run = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn(); } catch (e: any) { onError(e.message || 'Could not build that report.'); } finally { setBusy(''); } };
  const items = [
    { k: 'comp', g: 'calculator' as const, t: 'Tax computation sheet', s: 'Every income head, deductions, both regimes, TDS and refund — formatted to print or save as PDF.', a: 'Open & print', fn: () => caOpenReport(`/ca/clients/${id}/report/computation`) },
    { k: 'sum', g: 'clipboard' as const, t: 'Client summary', s: 'One page with your name and ICAI number: tax, deductions, net worth, cover and score.', a: 'Open & print', fn: () => caOpenReport(`/ca/clients/${id}/report/summary`) },
    { k: 'pack', g: 'box' as const, t: 'ITR pack (zip)', s: 'The computation plus every document NeoDreams holds — Form 16, 26AS, payslips, proofs, policies — in numbered folders.', a: 'Download zip', fn: () => caDownloadFile(`/ca/clients/${id}/itr-pack`, `ITR-pack-${name.replace(/\s+/g, '-')}.zip`) },
  ];
  return (
    <div className="grid md:grid-cols-3 gap-4">
      {items.map((x) => (
        <div key={x.k} className="card p-6 flex flex-col">
          <span className="grid place-items-center w-12 h-12 rounded-2xl bg-paper-100"><Glyph name={x.g} size={30} /></span>
          <p className="font-display text-xl mt-4">{x.t}</p>
          <p className="text-sm text-ink-soft mt-1 flex-1">{x.s}</p>
          <button onClick={() => run(x.k, x.fn)} disabled={!!busy} className="btn-primary mt-5 !py-2.5">{busy === x.k ? 'Preparing…' : x.a}</button>
        </div>
      ))}
    </div>
  );
}

function Notes({ id }: { id: string }) {
  const [notes, setNotes] = useState<string | null>(null);
  const [saved, setSaved] = useState('');
  const timer = useRef<any>(null);
  useEffect(() => { caGet(`/ca/clients/${id}/notes`).then((r) => setNotes(r.notes || '')).catch(() => setNotes('')); }, [id]);
  const change = (v: string) => {
    setNotes(v); setSaved('Saving…');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { caPut(`/ca/clients/${id}/notes`, { notes: v }).then(() => setSaved('Saved')).catch(() => setSaved('Could not save')); }, 700);
  };
  if (notes === null) return <div className="h-64 rounded-3xl pw-skeleton" />;
  return (
    <div className="card p-6 max-w-3xl">
      <div className="flex items-center justify-between"><p className="font-display text-xl">Private notes</p><span className="text-xs text-ink-faint">{saved}</span></div>
      <p className="text-xs text-ink-soft mt-1">Only you can see these. Encrypted, saved as you type.</p>
      <textarea className="input mt-4 min-h-[320px] leading-relaxed" maxLength={8000} value={notes} onChange={(e) => change(e.target.value)} placeholder="E.g. Moved to new regime in FY 25-26 · rent receipts from landlord Mr Shah · check 80D for parents next year" />
    </div>
  );
}
