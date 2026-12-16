'use client';

// Hands-free voice conversation with the money brain (ChatGPT-voice style):
// tap once → it listens, notices when you stop talking, thinks, answers out loud
// in a natural voice, then listens again. Tap the orb to interrupt or pause.
// Replies in the language you spoke (English or Hindi).

import { useEffect, useRef, useState } from 'react';
import { post, api } from '@/lib/api';
import { listen, speak, stopSpeaking, voiceStatus, resetVoiceStatus, cleanForSpeech, ListenHandle, VoiceLang, ListenError, releaseMic, readyChime, watchBargeIn } from '@/lib/voice';
import type { TKey } from '@/lib/i18n';
import { ReplyVisuals } from './Visuals';

const ERR_KEY: Record<ListenError, TKey> = {
  denied: 'vo.err.denied', 'no-mic': 'vo.err.noMic', unsupported: 'vo.err.unsupported', network: 'vo.err.network',
  'dictation-off': 'vo.err.dictation', 'no-speech': 'vo.didntCatch', 'stt-failed': 'vo.err.stt',
};
import { useLang } from '@/lib/i18n';

type Phase = 'idle' | 'starting' | 'listening' | 'thinking' | 'speaking';

export function VoiceMode({ onClose, onSwitchToChat, onDataChanged, conversationId, onConversation, onActions }: {
  onClose: () => void; onSwitchToChat: () => void; onDataChanged?: () => void;
  conversationId?: string | null; onConversation?: (id: string) => void;
  /** Apply assistant actions; returns true when it navigated to another page. */
  onActions?: (a: any[]) => boolean;
}) {
  const { lang, setLang, t } = useLang();
  const [phase, setPhase] = useState<Phase>('idle');
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('');
  const [visuals, setVisuals] = useState<any[] | null>(null);
  const [proposal, setProposal] = useState<any | null>(null);
  const [note, setNote] = useState('');
  const [engine, setEngine] = useState<'human' | 'browser'>('browser');
  const [opening, setOpening] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);
  const [outOfReplies, setOutOfReplies] = useState(false);   // D-100: Plan used its 10 voice replies this month
  const [vusage, setVusage] = useState<{ used: number; limit: number | null; left: number | null; plan: string } | null>(null); // voice is a Pro feature (D-80) // "Opening Insurance…" while the answer is written
  const convRef = useRef<string | null>(conversationId || null);
  const handleRef = useRef<ListenHandle | null>(null);
  const alive = useRef(true);
  const phaseRef = useRef<Phase>('idle');
  const retriedStt = useRef(false);
  const retriedFirst = useRef(false); // one silent retry if the very first turn hears nothing
  const chimed = useRef(false); // chime only on the first turn — after that the conversation just flows
  const replyRef = useRef<HTMLDivElement>(null);
  // Each new answer starts at the top, then the box follows the voice as it reads.
  useEffect(() => { const el = replyRef.current; if (el) el.scrollTo({ top: 0 }); }, [reply]);
  const follow = (r: number) => {
    const el = replyRef.current; if (!el) return;
    const max = el.scrollHeight - el.clientHeight; if (max <= 0) return;
    el.scrollTo({ top: Math.max(0, max * r - el.clientHeight * 0.25), behavior: 'smooth' });
  };
  const setP = (p: Phase) => { phaseRef.current = p; setPhase(p); };

  useEffect(() => {
    alive.current = true;
    let t0: ReturnType<typeof setTimeout> | undefined;
    voiceStatus().then((s) => {
      if (!alive.current) return;
      if (s.usage) setVusage(s.usage);
      if (s.allowed === false) { setOutOfReplies(!!s.usage && s.usage.left === 0); setLocked(s.upgrade || 'The voice assistant comes with Pro.'); return; }
      setEngine((lang === 'hi' ? (s.ttsHi || s.tts) : s.tts) !== 'browser' ? 'human' : 'browser');
      t0 = setTimeout(() => turn(), 350); // start listening right away
    });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', esc);
    return () => { alive.current = false; clearTimeout(t0); window.removeEventListener('keydown', esc); handleRef.current?.stop(); stopSpeaking(); releaseMic(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close() { alive.current = false; handleRef.current?.stop(); stopSpeaking(); releaseMic(); onClose(); }

  async function turn() {
    if (!alive.current) return;
    // "Getting ready" until the recogniser is really live — then a chime says "talk now",
    // so the first words are never lost.
    setNote(''); setHeard(''); setP('starting');
    const h = listen(lang as VoiceLang, (v) => setLevel(v), (partial) => setHeard(partial), () => {
      if (!alive.current) return;
      setP('listening');
      if (!chimed.current) { chimed.current = true; readyChime(); }
    });
    handleRef.current = h;
    const { text, language, error } = await h.result;
    handleRef.current = null;
    if (!alive.current) return;
    if (!text && error === 'stt-failed' && !retriedStt.current) {
      // The server couldn't transcribe — switch to the device recogniser and listen again straight away.
      retriedStt.current = true;
      const msg = lang === 'hi' ? 'फिर से बोलिए — अब डिवाइस से सुन रहा हूँ।' : 'Please say that again — listening with your device now.';
      setTimeout(() => { turn(); setNote(msg); }, 300);
      return;
    }
    if (!text && error === 'no-speech' && !retriedFirst.current) {
      // First turn missed you (mic still waking up, or you started after a pause): listen again once, quietly.
      retriedFirst.current = true;
      setTimeout(() => { turn(); setNote(lang === 'hi' ? 'सुनाई नहीं दिया — बोलिए, मैं सुन रहा हूँ।' : "Didn't catch that — go ahead, I'm listening."); }, 200);
      return;
    }
    if (!text) { setP('idle'); setHeard(''); setNote(t(ERR_KEY[error || 'no-speech'])); return; }
    retriedFirst.current = true; // after one good turn, a miss shows the normal "tap to talk" note
    await respond(text);
  }

  /** Send what the user said (or tapped) and play the answer. */
  async function respond(text: string) {
    setProposal(null);
    setHeard(text); setReply(''); setVisuals(null); setOpening(null); setP('thinking');
    // D-57: the app language decides; only Hindi in Devanagari (what speech-to-text gives for spoken Hindi) switches it.
    // (The speech engine's own language guess is ignored — it often tags accented English as Hindi.)
    const replyLang: VoiceLang = /[ऀ-ॿ]/.test(text) ? 'hi' : (lang as VoiceLang);
    // Instant intent preview: if this is "take me to…", go there now and show a skeleton
    // instead of a long "Thinking…" while the full answer is written.
    const openedPaths = new Set<string>();
    api('/qa/intent', { method: 'POST', body: JSON.stringify({ content: text, lang: replyLang }) }).then((r: any) => {
      if (!alive.current || phaseRef.current !== 'thinking') return;
      const nav = (r?.actions || []).find((a: any) => a.type === 'navigate');
      if (!nav) return;
      setOpening(nav.label);
      openedPaths.add(nav.path);
      onActions?.(r.actions);
    }).catch(() => {});
    try {
      const body = { content: text, lang: replyLang, mode: 'voice' };
      const res = convRef.current ? await post(`/qa/conversations/${convRef.current}/messages`, body) : await post('/qa/conversations', body);
      setOpening(null);
      if (res.conversation_id && res.conversation_id !== convRef.current) { convRef.current = res.conversation_id; onConversation?.(res.conversation_id); }
      const answer: string = res.message?.content || '';
      if (res.voice_usage) setVusage(res.voice_usage);
      const lastReply = !!res.voice_usage && res.voice_usage.plan !== 'pro' && res.voice_usage.left === 0;
      if (res.data_changed || /✨|✅/.test(answer)) onDataChanged?.();
      // Actions (open a page, pin a guide, update a dream…) happen right away, behind this screen.
      const fresh = (res.actions || []).filter((a: any) => !(a.type === 'navigate' && openedPaths.has(a.path)));
      const navigated = openedPaths.size > 0 || (fresh.length ? !!onActions?.(fresh) : false);
      if (!alive.current) return;
      setReply(cleanForSpeech(answer)); setVisuals(res.message?.visuals || null); setProposal(res.proposedAction?.kind === 'add_dream' ? res.proposedAction : null); setP('speaking');
      // Speak in the language the answer is actually in (the server answers in the language you used).
      const spokenLang: VoiceLang = res.reply_lang === 'hi' || res.reply_lang === 'en' ? res.reply_lang : /[ऀ-ॿ]/.test(answer) ? 'hi' : replyLang;
      // Barge-in: start talking over Neo and it stops and listens, like a person would.
      const unwatch = watchBargeIn(() => { if (phaseRef.current === 'speaking') stopSpeaking(); });
      await speak(answer, spokenLang, follow);
      unwatch();
      if (!alive.current) return;
      if (navigated) { close(); return; } // step aside so the page (and its guide) is visible
      if (lastReply) { resetVoiceStatus(); setOutOfReplies(true); setLocked('out'); return; }   // that was the 10th: show the Pro nudge
      if (phaseRef.current === 'speaking') turn(); // keep the conversation going
    } catch (e: any) {
      setOpening(null);
      if (e?.code === 'plan_limit' || e?.code === 'plan_feature') { resetVoiceStatus(); setOutOfReplies(e.code === 'plan_limit'); setLocked(e.message || 'out'); return; }
      setP('idle'); setNote(e.message || 'Something went wrong.');
    }
  }

  function tapOrb() {
    if (phase === 'listening' || phase === 'starting') { handleRef.current?.stop(); return; }
    if (phase === 'speaking') { stopSpeaking(); setP('idle'); setTimeout(turn, 150); return; }
    if (phase === 'idle') turn();
  }

  const label = phase === 'starting' ? t('vo.starting') : phase === 'listening' ? t('vo.listening') : phase === 'thinking' ? (opening ? `${t('vo.opening')} ${opening}…` : t('vo.thinking')) : phase === 'speaking' ? t('vo.speaking') : t('vo.tapToTalk');
  const scale = 1 + (phase === 'listening' ? level * 0.35 : phase === 'speaking' ? 0.06 : 0);
  if (locked) {
    return (
      <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center text-white pw-voice-bg px-6" role="dialog" aria-label="Neo voice">
        <button onClick={close} aria-label={t('as.close')} className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3 1.4 1.4Z" /></svg>
        </button>
        <span className="relative w-36 h-36 rounded-full pw-orb opacity-60" />
        <h2 className="mt-8 font-display text-3xl text-center">{outOfReplies
          ? (lang === 'hi' ? `इस महीने के ${vusage?.limit ?? 10} वॉइस जवाब पूरे हो गए` : `You've used this month's ${vusage?.limit ?? 10} voice replies`)
          : (lang === 'hi' ? 'Neo से बात करना Plan और Pro में मिलता है' : 'Talking to Neo comes with Plan and Pro')}</h2>
        <p className="mt-3 text-white/70 text-center max-w-md">{outOfReplies
          ? (lang === 'hi' ? 'Pro में हर महीने 200 वॉइस जवाब (20 गुना), 1,000 सवाल और 100 AI डॉक्यूमेंट रीड मिलते हैं — ₹4,200/साल (₹350/महीना)। आपके वॉइस जवाब 1 तारीख़ को फिर मिलेंगे।' : 'Pro gives you 200 voice replies a month (20× Plan), 1,000 questions and 100 AI document reads: ₹4,200/year (₹350/month) or ₹499/month. Your free voice replies come back on the 1st.')
          : (lang === 'hi' ? 'English और हिंदी में वॉइस असिस्टेंट, असीमित चैट और 100 AI डॉक्यूमेंट रीड — ₹4,200/साल (₹350/महीना)।' : 'Voice assistant in English & हिंदी, unlimited chat and 100 AI document reads a month: ₹4,200/year (₹350/month) or ₹499/month.')}</p>
        {outOfReplies && (
          <ul className="mt-5 grid gap-1.5 text-sm text-white/85">
            {(lang === 'hi' ? ['हर महीने 200 वॉइस जवाब', 'असीमित चैट (फ़ेयर यूज़)', '100 AI डॉक्यूमेंट रीड', 'प्रायोरिटी सपोर्ट'] : ['200 voice replies a month', 'Unlimited chat (fair use)', '100 AI document reads', 'Priority support']).map((x) => (
              <li key={x} className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-mint-400" />{x}</li>
            ))}
          </ul>
        )}
        <div className="mt-8 flex flex-wrap gap-3 justify-center">
          <a href="/plans" className="rounded-full bg-mint-500 text-pine-950 px-6 py-3 text-sm font-bold hover:bg-mint-400">{lang === 'hi' ? 'Pro पर अपग्रेड करें' : 'Upgrade to Pro'}</a>
          <button onClick={onSwitchToChat} className="rounded-full bg-white/10 px-6 py-3 text-sm font-bold hover:bg-white/20">{lang === 'hi' ? 'टाइप करके पूछें' : 'Type to Neo instead'}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[80] flex flex-col items-center text-white pw-voice-bg" role="dialog" aria-label="Neo voice">
      <div className="w-full shrink-0 flex items-center justify-between px-5 pt-5">
        <div className="inline-flex rounded-full bg-white/10 p-1 text-xs font-bold">
          {(['en', 'hi'] as const).map((l) => (
            <button key={l} onClick={() => setLang(l)} className={`rounded-full px-3 py-1 ${lang === l ? 'bg-white text-pine-950' : 'text-white/70'}`}>{l === 'en' ? 'English' : 'हिंदी'}</button>
          ))}
        </div>
        {vusage && vusage.plan !== 'pro' && vusage.limit ? (
          // D-100: Plan's 10 voice replies, counting down
          <a href="/plans" className="flex flex-col items-center gap-1 text-[11px] text-white/70 hover:text-white" title={lang === 'hi' ? 'ज़्यादा के लिए Pro' : 'Get more with Pro'}>
            <span className="font-semibold tabular-nums">{lang === 'hi' ? `${vusage.left ?? 0}/${vusage.limit} वॉइस जवाब बाक़ी` : `${vusage.left ?? 0} of ${vusage.limit} voice replies left`}</span>
            <span className="block w-32 h-1.5 rounded-full bg-white/15 overflow-hidden"><span className="block h-full rounded-full transition-all duration-500" style={{ width: `${Math.round(((vusage.left ?? 0) / vusage.limit) * 100)}%`, background: (vusage.left ?? 0) <= 2 ? '#FFB547' : '#4ECCAE' }} /></span>
          </a>
        ) : <span className="text-[11px] text-white/50">{engine === 'human' ? t('vo.human') : t('vo.device')}</span>}
        <button onClick={close} aria-label={t('as.close')} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3 1.4 1.4Z" /></svg>
        </button>
      </div>

      <div className="flex-1 min-h-0 w-full max-w-2xl flex flex-col items-center px-5 pt-4">
        <button onClick={tapOrb} aria-label={phase === 'idle' ? t('vo.tapToTalk') : t('vo.tapToStop')}
          className={`relative shrink-0 rounded-full focus:outline-none transition-all duration-500 ${reply ? 'w-28 h-28 sm:w-32 sm:h-32' : 'w-52 h-52 sm:w-64 sm:h-64 mt-[6vh]'}`}>
          <span className={`absolute inset-0 rounded-full pw-orb ${phase === 'thinking' ? 'pw-orb-think' : ''} ${phase === 'speaking' ? 'pw-orb-speak' : ''}`} style={{ transform: `scale(${scale})`, transition: 'transform 90ms linear' }} />
          <span className="absolute -inset-6 rounded-full pw-orb-halo" style={{ opacity: phase === 'idle' ? 0.35 : 0.8 }} />
        </button>
        <p className="mt-5 shrink-0 text-sm font-semibold tracking-wide text-mint-300">{label}</p>
        {heard && <p className="mt-3 shrink-0 text-white/55 text-sm text-center max-w-lg line-clamp-2">“{heard}”</p>}
        {note && <p className="mt-4 shrink-0 text-sm text-gold-500 text-center max-w-md leading-relaxed">{note}</p>}
        {phase === 'thinking' && !reply && (
          <div className="mt-6 w-full max-w-lg rounded-3xl bg-white/[0.06] border border-white/10 px-5 py-5 pw-fade-in" aria-busy="true" aria-label={opening || t('vo.thinking')}>
            {opening && <p className="text-[11px] font-bold uppercase tracking-widest text-mint-300 mb-3">{t('vo.opening')} {opening}</p>}
            <div className="space-y-2.5">
              {[92, 78, 85, 60].map((w, i) => (
                <div key={i} className="h-3 rounded-full bg-white/10 overflow-hidden" style={{ width: `${w}%` }}>
                  <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-white/20 to-transparent pw-voice-shimmer" />
                </div>
              ))}
            </div>
          </div>
        )}
        {reply && (
          <div ref={replyRef} className="mt-5 w-full flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-3xl bg-white/[0.06] border border-white/10 px-5 py-4 sm:px-7 sm:py-5 pw-fade-in">
            <p className="text-[15px] sm:text-base leading-7 text-white/90 whitespace-pre-line">{reply}</p>
            {proposal && (
              <div className="mt-4 rounded-2xl bg-white/10 border border-white/15 p-4">
                <p className="text-sm text-white/90" dangerouslySetInnerHTML={{ __html: String(proposal.summary).replace(/[<>&]/g, '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') }} />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => { stopSpeaking(); respond(proposal.confirmText); }} className="rounded-full bg-white text-pine-950 px-4 py-2 text-sm font-bold">{t('as.addDream')}</button>
                  <button onClick={() => setProposal(null)} className="rounded-full bg-white/10 text-white px-4 py-2 text-sm font-bold">{t('as.changeDream')}</button>
                </div>
              </div>
            )}
            <div className="text-ink"><ReplyVisuals visuals={visuals} /></div>
          </div>
        )}
      </div>

      <div className="shrink-0 py-6">
        <button onClick={() => { close(); onSwitchToChat(); }} className="rounded-full bg-white/10 hover:bg-white/15 px-5 py-2.5 text-sm font-bold">{t('vo.switchChat')}</button>
      </div>
    </div>
  );
}
