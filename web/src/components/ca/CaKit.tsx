'use client';
// CA desk building blocks (D-100): the page shell, the first-login brief, the nudge button and small helpers.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wordmark } from '@/components/Logo';
import { Glyph, type GlyphName } from '@/components/Glyph';
import { caGet, caPost, clearCaTokens, getCaTokens } from '@/lib/caApi';

export type CaProfile = {
  ca_id: string; name: string; email: string | null; firm_name: string | null; icai_number: string | null; city: string | null;
  connect_code: string; verified: boolean; is_demo: boolean; onboarded: boolean;
  stages: { key: string; label: string }[]; nudgeTopics: { key: string; label: string; glyph: GlyphName }[];
};

export const STAGE_STYLE: Record<string, string> = {
  documents: 'bg-signal-amber/10 text-signal-amber', computing: 'bg-ocean-100 text-ocean-700', client_review: 'bg-violet-100 text-violet-700',
  filed: 'bg-mint-100 text-pine-800', verified: 'bg-signal-green/10 text-signal-green',
};

/** Loads the CA's profile (redirects to login if signed out). */
export function useCaProfile() {
  const router = useRouter();
  const [ca, setCa] = useState<CaProfile | null>(null);
  useEffect(() => {
    if (!getCaTokens().access) { router.replace('/ca/login'); return; }
    caGet<CaProfile>('/ca/profile').then(setCa).catch(() => { clearCaTokens(); router.replace('/ca/login'); });
  }, [router]);
  return { ca, setCa };
}

export function CaShell({ ca, children, back, onHelp }: { ca: CaProfile | null; children: React.ReactNode; back?: boolean; onHelp?: () => void }) {
  const router = useRouter();
  const logout = () => { clearCaTokens(); router.replace('/ca/login'); };
  return (
    <main className="min-h-screen bg-paper">
      <header className="sticky top-0 z-30 bg-pine-950 text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
          <Link href="/ca" aria-label="CA desk home" className="inline-flex items-center gap-2 hover:opacity-85"><Wordmark dark size="sm" /><span className="chip bg-mint-500 text-pine-950 text-[10px]">CA desk</span></Link>
          {back && <Link href="/ca" className="hidden sm:inline text-xs text-white/70 hover:text-white ml-2">← All clients</Link>}
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            {ca?.is_demo && <span className="hidden sm:inline chip bg-gold-100 text-gold-700 text-[10px]">Demo practice</span>}
            {onHelp && <button onClick={onHelp} className="text-xs text-white/75 hover:text-white inline-flex items-center gap-1"><Glyph name="compass" size={16} tone="dark" /> How it works</button>}
            {ca && <span className="hidden md:block text-right leading-tight"><span className="block text-sm font-semibold">{ca.name}</span><span className="block text-[11px] text-white/55">{[ca.firm_name, ca.city].filter(Boolean).join(' · ')}</span></span>}
            <button onClick={logout} className="text-xs text-white/60 hover:text-white underline">Sign out</button>
          </div>
        </div>
      </header>
      {children}
    </main>
  );
}

const BRIEF: { g: GlyphName; t: string; s: string }[] = [
  { g: 'link', t: 'Connect with your clients', s: 'Give clients your connect code, or enter theirs. They approve, and their numbers, documents and chat open up for you — nothing before that.' },
  { g: 'chat', t: 'Just ask in the chat', s: 'Need Form 16, a rent receipt or a quick answer? Ask the client in the chat like you would on WhatsApp. Their NeoDreams reads the request and can send what it already holds in one tap.' },
  { g: 'clipboard', t: 'Or request documents with ticks', s: 'Tick the documents you need. The client gets an alert, and anything already in NeoDreams goes to you straight away. What’s missing is listed for them.' },
  { g: 'bell', t: 'Nudge when you need them', s: 'Waiting on a client? Tap Nudge. They get a pop-up in the app and an alert on their phone, with your note and a button to the right page.' },
  { g: 'calculator', t: 'Tax is already computed', s: 'Every income head, both regimes, the ITR form and refund or payable. Try changes in the what-if, then send the new numbers to the client in one tap.' },
  { g: 'doc', t: 'Reports ready to print', s: 'Computation sheet, client summary (with your name and ICAI number) and a full ITR pack zip — all from the Reports tab.' },
];

/** The first-login brief for a CA. Re-open from "How it works". */
export function CaBrief({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  useEffect(() => { if (open) setI(0); }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') setI((x) => Math.min(BRIEF.length - 1, x + 1)); if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1)); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  const b = BRIEF[i], last = i === BRIEF.length - 1;
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center p-4 bg-pine-950/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="How the CA desk works">
      <div className="w-full max-w-lg rounded-3xl bg-white shadow-lift overflow-hidden pw-pop-in">
        <div className="bg-pine-950 text-white px-7 pt-7 pb-6">
          <p className="text-[11px] font-extrabold uppercase tracking-[.25em] text-mint-300">Welcome to your CA desk · {i + 1} of {BRIEF.length}</p>
          <div className="mt-4 flex items-start gap-4">
            <span className="grid place-items-center w-14 h-14 rounded-2xl bg-white/10 shrink-0"><Glyph name={b.g} size={34} tone="dark" /></span>
            <div><p className="font-display text-2xl font-semibold leading-tight">{b.t}</p></div>
          </div>
        </div>
        <div className="px-7 py-6">
          <p className="text-[15px] text-ink-soft leading-relaxed min-h-[96px]">{b.s}</p>
          <div className="flex items-center gap-1.5 mt-4" aria-hidden>{BRIEF.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-6 bg-pine-800' : 'w-1.5 bg-paper-200'}`} />)}</div>
          <div className="mt-6 flex items-center gap-2">
            <button onClick={onClose} className="text-sm text-ink-faint hover:text-ink underline">Skip</button>
            <div className="ml-auto flex gap-2">
              {i > 0 && <button onClick={() => setI(i - 1)} className="btn-secondary !py-2 !px-4 text-sm">Back</button>}
              <button onClick={() => (last ? onClose() : setI(i + 1))} className="btn-primary !py-2 !px-5 text-sm">{last ? 'Open my desk' : 'Next'}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Shows the brief once (and every time for demo practices); returns controls to re-open it. */
export function useCaBrief(ca: CaProfile | null) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (ca && !ca.onboarded) setOpen(true); }, [ca]);
  const close = () => { setOpen(false); if (ca && !ca.onboarded) caPost('/ca/profile/onboarded').catch(() => {}); };
  return { open, show: () => setOpen(true), close };
}

/** Nudge: pick what it's about, add a note, send — the client gets a pop-up + an alert on their phone. */
export function NudgeButton({ linkId, topics, clientName, onSent, compact }: { linkId: string; topics: CaProfile['nudgeTopics']; clientName: string; onSent?: () => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState(topics[0]?.key || 'upload_docs');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function send() {
    setBusy(true); setMsg('');
    try { await caPost(`/ca/clients/${linkId}/nudge`, { topic, note: note.trim() || undefined }); setMsg(`Nudge sent to ${clientName}.`); setNote(''); onSent?.(); setTimeout(() => { setOpen(false); setMsg(''); }, 1400); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className={compact ? 'rounded-full bg-gold-100 text-gold-700 px-3 py-1.5 text-xs font-bold hover:bg-gold-500/20 inline-flex items-center gap-1.5' : 'rounded-full bg-[#FFB547] text-pine-950 px-4 py-2 text-sm font-bold hover:brightness-105 active:scale-[0.97] transition inline-flex items-center gap-1.5'}>
        <Glyph name="bell" size={compact ? 14 : 18} /> Nudge
      </button>
      {open && (
        <div className="fixed inset-0 z-[85] grid place-items-center p-4 bg-pine-950/50 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Nudge client" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-3xl bg-white shadow-lift p-6 pw-pop-in" onClick={(e) => e.stopPropagation()}>
            <p className="font-display text-2xl">Nudge {clientName}</p>
            <p className="text-sm text-ink-soft mt-1">They get a pop-up in NeoDreams and an alert on their phone, with a button to the right page.</p>
            <div className="mt-4 grid gap-2">
              {topics.map((t) => (
                <button key={t.key} onClick={() => setTopic(t.key)} className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-left text-sm transition ${topic === t.key ? 'border-pine-700 bg-pine-900/5 font-semibold' : 'border-paper-200 hover:border-pine-600/50'}`}>
                  <Glyph name={t.glyph} size={20} /> {t.label}
                </button>
              ))}
            </div>
            <textarea className="input mt-3 min-h-[72px]" maxLength={300} placeholder={topic === 'custom' ? 'What do you need? (required)' : 'Add a short note (optional)'} value={note} onChange={(e) => setNote(e.target.value)} />
            {msg && <p className={`text-sm mt-2 ${msg.startsWith('Nudge sent') ? 'text-signal-green' : 'text-signal-red'}`}>{msg}</p>}
            <div className="mt-4 flex gap-2 justify-end">
              <button onClick={() => setOpen(false)} className="btn-secondary !py-2 !px-4 text-sm">Cancel</button>
              <button onClick={send} disabled={busy || (topic === 'custom' && !note.trim())} className="btn-primary !py-2 !px-5 text-sm">{busy ? 'Sending…' : 'Send nudge'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function Stat({ label, value, sub, glyph, tone = 'white' }: { label: string; value: React.ReactNode; sub?: string; glyph?: GlyphName; tone?: 'white' | 'dark' }) {
  return (
    <div className={`rounded-2xl p-4 ${tone === 'dark' ? 'bg-pine-950 text-white' : 'card'}`}>
      <p className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${tone === 'dark' ? 'text-mint-300' : 'text-ink-faint'}`}>{glyph && <Glyph name={glyph} size={14} tone={tone === 'dark' ? 'dark' : 'light'} />}{label}</p>
      <p className="font-display text-2xl font-semibold mt-1 tabular-nums">{value}</p>
      {sub && <p className={`text-[11px] mt-0.5 ${tone === 'dark' ? 'text-white/60' : 'text-ink-faint'}`}>{sub}</p>}
    </div>
  );
}

export const ago = (d?: string | null) => {
  if (!d) return '';
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24); return days < 30 ? `${days} d ago` : new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = (name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return <span className="grid place-items-center rounded-full bg-pine-900 text-white font-bold shrink-0" style={{ width: size, height: size, fontSize: size * 0.34 }}>{initials}</span>;
}
