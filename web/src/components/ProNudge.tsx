'use client';
// D-100: every now and then, a friendly nudge from Plan / Student to Pro — what they would get, tied to what they use.
// Shown at most once every 3 days (or once a day when a monthly cap is nearly used up), never in the first minute of a
// session, never to Pro, demo or company seats. Dismiss = "Not now" (resets the clock). One card, bottom-left, no modal.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { get } from '@/lib/api';
import { Glyph } from '@/components/Glyph';
import { useLang } from '@/lib/i18n';

const KEY = 'neodreams_pro_nudge_at';
const DAY = 24 * 3600 * 1000;

type Usage = { plan: string; chat: { used: number; limit: number | null }; doc: { used: number; limit: number | null }; voice: { used: number; limit: number | null } };

export function ProNudge({ eligible }: { eligible: boolean }) {
  const { lang } = useLang();
  const [u, setU] = useState<Usage | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!eligible) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    get<Usage>('/billing/usage').then((x) => {
      if (!x || x.plan === 'pro') return;
      setU(x);
      const last = Number(localStorage.getItem(KEY) || 0);
      const tight = nearCap(x);
      const gap = tight ? DAY : 3 * DAY;
      if (Date.now() - last < gap) return;
      t = setTimeout(() => setShow(true), tight ? 8000 : 60000);   // never the moment the app opens
    }).catch(() => {});
    return () => clearTimeout(t);
  }, [eligible]);

  if (!show || !u) return null;
  const hi = lang === 'hi';
  const dismiss = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private mode */ } setShow(false); };
  const head = headline(u, hi);
  const perks = hi
    ? ['हर महीने 200 वॉइस जवाब — English और हिंदी में Neo से बोलकर बात', 'असीमित चैट (फ़ेयर यूज़)', '100 AI डॉक्यूमेंट रीड', 'प्रायोरिटी सपोर्ट, 2 घंटे में जवाब']
    : ['200 voice replies a month — talk to Neo in English & हिंदी', 'Unlimited chat with Neo (fair use)', '100 AI document reads a month', 'Priority support, first reply within 2 hours'];

  return (
    <div className="fixed z-[65] bottom-24 left-4 right-4 md:right-auto md:left-[calc(16rem+1.5rem)] md:bottom-6 md:w-[380px] no-print pw-pop-in" role="dialog" aria-label="Pro">
      <div className="pw-gold-card rounded-3xl p-5 shadow-lift relative overflow-hidden">
        <button onClick={dismiss} aria-label={hi ? 'बंद करें' : 'Close'} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/10 hover:bg-black/15 grid place-items-center text-[#3F2D06]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3 1.4 1.4Z" /></svg>
        </button>
        <p className="text-[10px] font-extrabold uppercase tracking-[.25em] text-[#5A3E05] inline-flex items-center gap-1.5"><Glyph name="crown" size={14} /> NeoDreams Pro</p>
        <p className="font-display text-xl font-semibold text-[#3F2D06] mt-1.5 pr-8 leading-snug">{head}</p>
        <ul className="mt-3 space-y-1.5 text-[13px] text-[#3F2D06]">
          {perks.map((p) => <li key={p} className="flex gap-2"><span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#5A3E05] shrink-0" />{p}</li>)}
        </ul>
        <p className="mt-3 text-xs text-[#5A3E05]">{hi ? '₹4,200/साल (₹350/महीना) या ₹499/महीना · 30 दिन मनी-बैक गारंटी' : '₹4,200/year (₹350/month) or ₹499/month · 30-day money-back guarantee'}</p>
        <div className="mt-4 flex gap-2">
          <Link href="/plans" onClick={dismiss} className="flex-1 text-center rounded-full bg-pine-950 text-white px-4 py-2.5 text-sm font-bold hover:bg-pine-900">{hi ? 'Pro देखें' : 'See Pro'}</Link>
          <button onClick={dismiss} className="rounded-full px-4 py-2.5 text-sm font-bold text-[#3F2D06] hover:bg-black/5">{hi ? 'अभी नहीं' : 'Not now'}</button>
        </div>
      </div>
    </div>
  );
}

const pct = (x: { used: number; limit: number | null }) => (x.limit ? x.used / x.limit : 0);
function nearCap(u: Usage) { return pct(u.chat) >= 0.8 || pct(u.doc) >= 0.8 || (u.voice.limit ? pct(u.voice) >= 0.7 : false); }

/** The headline speaks to what this person actually uses, so the nudge feels useful, not salesy. */
export function headline(u: Usage, hi: boolean): string {
  if (u.voice.limit && u.voice.used >= u.voice.limit) return hi ? 'वॉइस जवाब ख़त्म? Pro में हर महीने 200 मिलते हैं।' : 'Out of voice replies? Pro gives you 200 a month.';
  if (u.voice.limit && pct(u.voice) >= 0.7) return hi ? `${u.voice.limit} में से ${u.voice.used} वॉइस जवाब इस्तेमाल हो गए` : `You've used ${u.voice.used} of your ${u.voice.limit} voice replies`;
  if (pct(u.chat) >= 0.8) return hi ? `${u.chat.limit} में से ${u.chat.used} सवाल पूछ लिए — Pro में असीमित` : `${u.chat.used} of ${u.chat.limit} questions used — Pro has no cap`;
  if (pct(u.doc) >= 0.8) return hi ? `${u.doc.limit} में से ${u.doc.used} AI रीड — Pro में 100` : `${u.doc.used} of ${u.doc.limit} AI reads used — Pro gives you 100`;
  if (u.voice.used > 0) return hi ? 'Neo से बोलकर बात करना पसंद आया? Pro में 40 गुना ज़्यादा।' : 'Enjoying talking to Neo? Pro gives you 40× more voice.';
  return hi ? 'Neo को अपना मनी-दोस्त बनाइए — बोलकर, कभी भी' : 'Make Neo your money friend on call — just talk';
}
