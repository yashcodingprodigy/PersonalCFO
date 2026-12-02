'use client';
// Share a dream plan on WhatsApp (D-73): pre-drafted message + a link to a read-only plan page that invites the
// reader to get the app. Only first name + the dream's name/amount/date/monthly/progress are shared.
import { useState } from 'react';
import { post } from '@/lib/api';
import { useLang } from '@/lib/i18n';

export function ShareDream({ goalId, compact = false }: { goalId: string; compact?: boolean }) {
  const { lang } = useLang();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState('');
  async function share() {
    setBusy(true); setErr('');
    try {
      const r = await post('/share/plan', { goal_id: goalId, lang });
      setRes(r);
      window.open(r.whatsappUrl, '_blank', 'noopener');
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className={compact ? '' : 'mt-3'}>
      <button onClick={share} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] text-white px-3.5 py-1.5 text-xs font-bold hover:opacity-90 disabled:opacity-60">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>
        {busy ? 'Preparing…' : 'Share on WhatsApp'}
      </button>
      {res && (
        <button onClick={() => { navigator.clipboard?.writeText(res.text).catch(() => {}); }} className="ml-2 text-[11px] text-ink-soft underline">Copy message</button>
      )}
      {err && <p className="text-[11px] text-signal-red mt-1">{err}</p>}
    </div>
  );
}
