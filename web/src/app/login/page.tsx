'use client';
// Login (Dec 2026 rebuild). One clear path: email → 6-digit code → you're in. Demo and CA are secondary.
// Email is the primary login until SMS OTP is live (Indian SMS OTP needs TRAI DLT registration, which needs an
// incorporated company). Mobile stays available for existing accounts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Wordmark } from '@/components/Logo';
import { AnimatedLogo } from '@/components/AnimatedLogo';
import { resetGreeting } from '@/components/WelcomeSplash';
import { api, setTokens, getTokens, clearCache } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { Glyph, type GlyphName } from '@/components/Glyph';

type Method = 'email' | 'mobile';
type Step = 'enter' | 'otp' | 'done';

const COPY = {
  en: {
    ca: 'I’m a CA', step: 'Step {n} of 2',
    hello: 'Let’s plan your', words: ['Goa trip', 'first home', 'own café', 'new bike', 'MacBook', 'parents’ cover'],
    sub: 'Sign in or create your account with one code. No password, ever.',
    emailLabel: 'Your email', emailPh: 'you@example.com', mobileLabel: 'Your mobile number', mobilePh: '98765 43210',
    send: 'Send my code', sending: 'Sending…', useMobile: 'Use my mobile number instead', useEmail: 'Use my email instead',
    smsNote: 'SMS codes are rolling out — if yours doesn’t arrive, use email.',
    trust: ['Encrypted', 'No bank passwords', 'Data stays in India'],
    terms1: 'By continuing you agree to our', terms: 'Terms', and: 'and', privacy: 'Privacy Policy',
    inbox: 'Check your inbox', inboxMobile: 'Check your messages', sentTo: 'We sent a 6-digit code to', change: 'Change',
    verifying: 'Checking your code…', verify: 'Let me in', resendIn: 'Resend code in {s}s', resend: 'Resend code', spam: 'Can’t see it? Check spam or promotions.',
    done: 'You’re in!', doneSub: 'Opening your dreams…',
    looking: 'Just looking around?', demo: 'Try the live demo', demoSub: 'One tap, no sign-up · example data, fresh every time', pick: 'or pick someone like you',
    opening: 'Opening demo…', foot: 'Educational tool · Not SEBI investment advice',
  },
  hi: {
    ca: 'मैं CA हूँ', step: 'स्टेप {n} / 2',
    hello: 'चलिए प्लान करें आपका', words: ['गोवा ट्रिप', 'पहला घर', 'अपना कैफ़े', 'नई बाइक', 'MacBook', 'माता-पिता का कवर'],
    sub: 'एक कोड से साइन इन करें या अकाउंट बनाएँ। कोई पासवर्ड नहीं।',
    emailLabel: 'आपका ईमेल', emailPh: 'you@example.com', mobileLabel: 'आपका मोबाइल नंबर', mobilePh: '98765 43210',
    send: 'मेरा कोड भेजें', sending: 'भेज रहे हैं…', useMobile: 'मोबाइल नंबर से करें', useEmail: 'ईमेल से करें',
    smsNote: 'SMS कोड शुरू हो रहे हैं — न आए तो ईमेल इस्तेमाल करें।',
    trust: ['एन्क्रिप्टेड', 'बैंक पासवर्ड नहीं', 'डेटा भारत में'],
    terms1: 'आगे बढ़कर आप हमारी', terms: 'शर्तें', and: 'और', privacy: 'प्राइवेसी पॉलिसी',
    inbox: 'अपना इनबॉक्स देखें', inboxMobile: 'अपने मैसेज देखें', sentTo: 'हमने 6 अंकों का कोड भेजा है:', change: 'बदलें',
    verifying: 'कोड जाँच रहे हैं…', verify: 'अंदर चलें', resendIn: '{s} सेकंड में दोबारा भेजें', resend: 'कोड दोबारा भेजें', spam: 'नहीं दिखा? स्पैम या प्रमोशन फ़ोल्डर देखें।',
    done: 'आप अंदर हैं!', doneSub: 'आपके सपने खुल रहे हैं…',
    looking: 'बस देख रहे हैं?', demo: 'लाइव डेमो देखें', demoSub: 'एक टैप, कोई साइन-अप नहीं · उदाहरण डेटा', pick: 'या अपने जैसा कोई चुनें',
    opening: 'डेमो खुल रहा है…', foot: 'शैक्षिक टूल · SEBI निवेश सलाह नहीं',
  },
};

const PERSONAS: { k?: string; emoji: GlyphName; name: string; en: string; hi: string }[] = [
  { emoji: 'laptop', name: 'Riya', en: '25 · first job', hi: '25 · पहली नौकरी' },
  { k: 'aarav', emoji: 'rocket', name: 'Aarav', en: '26 · techie', hi: '26 · टेकी' },
  { k: 'sneha', emoji: 'gradCap', name: 'Sneha', en: '22 · student', hi: '22 · स्टूडेंट' },
  { k: 'priya', emoji: 'people', name: 'Priya', en: '34 · family', hi: '34 · परिवार' },
  { k: 'arjun', emoji: 'sunrise', name: 'Arjun', en: '52 · retiring soon', hi: '52 · रिटायरमेंट क़रीब' },
];

// Floating dream cards behind the form (desktop) — the "why" of signing in.
const FLOATERS: { t: string; e: GlyphName; p: number; pos: string; d: string; dur: string }[] = [
  { t: 'Goa trip', e: 'plane', p: 72, pos: 'left-[6%] top-[18%]', d: '0s', dur: '7s' },
  { t: 'Parents’ health cover', e: 'heart', p: 48, pos: 'left-[9%] bottom-[18%]', d: '1.2s', dur: '8s' },
  { t: 'First home', e: 'home', p: 22, pos: 'right-[7%] top-[22%]', d: '.6s', dur: '9s' },
  { t: 'My own café', e: 'coffee', p: 35, pos: 'right-[10%] bottom-[16%]', d: '1.8s', dur: '7.5s' },
  { t: 'Royal Enfield', e: 'bike', p: 88, pos: 'left-[20%] top-[52%]', d: '2.4s', dur: '8.5s' },
];

export default function Login() {
  const router = useRouter();
  const { lang, setLang } = useLang();
  const c = COPY[lang === 'hi' ? 'hi' : 'en'];
  const [method, setMethod] = useState<Method>('email');
  const [step, setStep] = useState<Step>('enter');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [wordIx, setWordIx] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const otpRef = useRef<HTMLInputElement>(null);

  // Already signed in (e.g. app re-opened) → resume the session.
  useEffect(() => { if (getTokens().access) router.replace('/dashboard'); }, [router]);
  // Rotating dream word in the headline.
  useEffect(() => { const t = setInterval(() => setWordIx((i) => (i + 1) % c.words.length), 2200); return () => clearInterval(t); }, [c.words.length]);
  // Resend countdown.
  useEffect(() => { if (cooldown <= 0) return; const t = setTimeout(() => setCooldown((s) => s - 1), 1000); return () => clearTimeout(t); }, [cooldown]);

  const fullMobile = `+91${mobile}`;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const canSend = method === 'email' ? emailOk : mobile.length === 10;
  const target = method === 'email' ? email.trim().toLowerCase() : `+91 ${mobile}`;

  function fail(m: string) { setErr(m); setShake((s) => s + 1); }
  function switchMethod() { setMethod((m) => (m === 'email' ? 'mobile' : 'email')); setErr(''); }

  async function sendOtp(e?: React.FormEvent) {
    e?.preventDefault();
    if (!canSend || busy) return;
    setErr(''); setBusy(true);
    try {
      if (method === 'email') await api('/auth/email/send', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase() }) });
      else await api('/auth/otp/send', { method: 'POST', body: JSON.stringify({ mobile: fullMobile }) });
      setOtp(''); setStep('otp'); setCooldown(30);
      setTimeout(() => otpRef.current?.focus(), 60);
    } catch (e: any) { fail(e.message); } finally { setBusy(false); }
  }

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
    if (otp.length !== 6 || busy) return;
    setErr(''); setBusy(true);
    try {
      const res = method === 'email'
        ? await api('/auth/email/verify', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), otp }) })
        : await api('/auth/otp/verify', { method: 'POST', body: JSON.stringify({ mobile: fullMobile, otp }) });
      clearCache(); // fresh session — don't show a previous account's cached data
      setTokens(res.access_token, res.refresh_token);
      resetGreeting();
      const ob = res.user?.onboarding_status || {};
      setStep('done');
      setTimeout(() => router.push(res.is_new_user || ob.session_1 !== 'complete' ? '/onboarding' : '/dashboard'), 450);
    } catch (e: any) { setOtp(''); fail(e.message); setTimeout(() => otpRef.current?.focus(), 80); } finally { setBusy(false); }
  }
  // Auto-submit as soon as all 6 digits are in (typed, pasted or autofilled).
  useEffect(() => { if (step === 'otp' && otp.length === 6) verify(); }, [otp]); // eslint-disable-line react-hooks/exhaustive-deps

  // One-tap demo: logs into a sample account (fake data) — no OTP needed.
  async function tryDemo(persona?: string) {
    setErr(''); setDemoBusy(persona || 'riya');
    try {
      const res = await api('/auth/demo', { method: 'POST', body: JSON.stringify(persona ? { persona } : {}) });
      clearCache();
      setTokens(res.access_token, res.refresh_token);
      resetGreeting();
      setStep('done');
      setTimeout(() => router.push('/dashboard'), 350);
    } catch (e: any) { fail(e.message); setDemoBusy(null); }
  }

  const confetti = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    left: `${(i * 37) % 100}%`, delay: `${(i % 7) * 0.06}s`, color: ['#2FBC9B', '#4ECCAE', '#83DEC7', '#E0A23B', '#46A6C2', '#E5705F'][i % 6], size: 6 + (i % 4) * 2,
  })), []);

  return (
    <main className="relative min-h-[100svh] overflow-hidden bg-pine-950 text-white">
      {/* Background: aurora, slow blobs, floating dreams */}
      <div className="absolute inset-0 pw-aurora pointer-events-none" aria-hidden />
      <div className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-mint-500/20 blur-3xl pw-blob pointer-events-none" aria-hidden />
      <div className="absolute -bottom-32 -right-24 w-[480px] h-[480px] rounded-full bg-sky-500/15 blur-3xl pw-blob pointer-events-none" style={{ animationDelay: '-6s' }} aria-hidden />
      <div className="hidden lg:block absolute inset-0 pointer-events-none" aria-hidden>
        {FLOATERS.map((f) => (
          <div key={f.t} className={`absolute ${f.pos} pw-float2`} style={{ animationDelay: f.d, animationDuration: f.dur }}>
            <div className="pw-glass rounded-2xl px-4 py-3 w-56 shadow-2xl shadow-black/20">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-white/90 grid place-items-center"><Glyph name={f.e} size={24} /></span>
                <span className="text-sm font-bold">{f.t}</span>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-mint-400 pw-login-grow" style={{ width: `${f.p}%`, animationDelay: f.d }} /></div>
                <span className="text-[11px] font-bold text-mint-300 tabular-nums">{f.p}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Top bar */}
      <header className="relative z-10 max-w-7xl mx-auto px-6 py-5 flex items-center justify-between">
        <Link href="/" aria-label="NeoDreams home" className="flex items-center transition-opacity hover:opacity-80"><Wordmark dark height={36} /></Link>
        <div className="flex items-center gap-3 text-sm">
          <div className="inline-flex rounded-full bg-white/10 p-0.5 text-xs font-bold">
            {(['en', 'hi'] as const).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} className={`rounded-full px-2.5 py-1 transition-colors ${lang === l ? 'bg-white text-pine-950' : 'text-white/70 hover:text-white'}`}>{l === 'en' ? 'EN' : 'हिं'}</button>
            ))}
          </div>
          <Link href="/ca/login" className="rounded-full border border-white/20 px-4 py-1.5 font-semibold text-white/80 hover:bg-white/10 transition-colors">{c.ca}</Link>
        </div>
      </header>

      <section className="relative z-10 flex flex-col items-center px-5 pt-4 pb-12 sm:pt-10">
        {/* The card */}
        <div key={shake} className={`relative w-full max-w-[440px] rounded-[28px] bg-white text-ink shadow-2xl shadow-black/40 p-7 sm:p-9 overflow-hidden pw-login-card ${shake ? 'pw-login-shake' : ''}`}>
          {step === 'done' && (
            <div className="absolute inset-0 pointer-events-none" aria-hidden>
              {confetti.map((p, i) => <span key={i} className="absolute top-0 rounded-sm pw-confetti" style={{ left: p.left, width: p.size, height: p.size * 0.6, background: p.color, animationDelay: p.delay }} />)}
            </div>
          )}

          {step !== 'done' && (
            <div className="flex items-center gap-2 mb-6">
              {[1, 2].map((n) => <span key={n} className={`h-1.5 rounded-full transition-all duration-500 ${(step === 'otp' ? 2 : 1) >= n ? 'w-8 bg-mint-500' : 'w-4 bg-paper-200'}`} />)}
              <span className="ml-1 text-[11px] font-bold uppercase tracking-wider text-ink-faint">{c.step.replace('{n}', step === 'otp' ? '2' : '1')}</span>
            </div>
          )}

          {step === 'enter' && (
            <form onSubmit={sendOtp} className="pw-login-in">
              <h1 className="font-display text-[2rem] leading-[1.1] font-medium">
                {c.hello}<br />
                <span key={wordIx} className="inline-block pw-login-word text-pine-700 italic">{c.words[wordIx]}</span>
              </h1>
              <p className="text-sm text-ink-soft mt-3">{c.sub}</p>

              <label className="block mt-7 text-xs font-bold uppercase tracking-wider text-ink-soft" htmlFor="id">{method === 'email' ? c.emailLabel : c.mobileLabel}</label>
              <div className="mt-2 flex items-stretch rounded-2xl border-2 border-paper-200 bg-paper-50 focus-within:border-mint-500 focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(47,188,155,0.15)] transition">
                {method === 'email'
                  ? <span className="pl-4 grid place-items-center" aria-hidden><Glyph name="mail" size={22} /></span>
                  : <span className="pl-4 pr-1 grid place-items-center text-sm font-bold text-ink-soft">+91</span>}
                {method === 'email' ? (
                  <input id="id" type="email" autoComplete="email" autoFocus placeholder={c.emailPh}
                    className="flex-1 min-w-0 bg-transparent px-3 py-4 text-base outline-none placeholder:text-ink-faint"
                    value={email} onChange={(e) => setEmail(e.target.value.slice(0, 160))} />
                ) : (
                  <input id="id" type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus placeholder={c.mobilePh}
                    className="flex-1 min-w-0 bg-transparent px-3 py-4 text-base outline-none placeholder:text-ink-faint tracking-wide"
                    value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} />
                )}
                {canSend && <span className="pr-4 grid place-items-center text-mint-500 font-bold pw-login-pop" aria-hidden>✓</span>}
              </div>
              {method === 'mobile' && <p className="text-xs text-ink-faint mt-2">{c.smsNote}</p>}
              {err && <p className="text-sm text-signal-red mt-3" role="alert">{err}</p>}

              <button disabled={busy || !canSend}
                className="mt-5 w-full min-h-[54px] rounded-2xl font-bold text-base text-pine-950 pw-shimmer-cta shadow-lg shadow-mint-500/25 transition active:scale-[0.97] disabled:opacity-50 disabled:shadow-none disabled:active:scale-100 inline-flex items-center justify-center gap-2">
                {busy ? <><span className="w-4 h-4 rounded-full border-2 border-pine-950/30 border-t-pine-950 animate-spin" />{c.sending}</> : <>{c.send} <span aria-hidden>→</span></>}
              </button>
              <button type="button" onClick={switchMethod} className="mt-3 w-full text-sm font-semibold text-pine-700 hover:text-pine-900 py-2">
                {method === 'email' ? c.useMobile : c.useEmail}
              </button>

              <div className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] font-semibold text-ink-faint">
                {c.trust.map((t, i) => <span key={t} className="inline-flex items-center gap-1"><Glyph name={(['lock', 'shield', 'pin'] as GlyphName[])[i]} size={14} />{t}</span>)}
              </div>
              <p className="text-[11px] text-ink-faint text-center mt-3 leading-relaxed">
                {c.terms1} <Link className="underline" href="/legal/terms">{c.terms}</Link> {c.and} <Link className="underline" href="/legal/privacy">{c.privacy}</Link>.
              </p>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={verify} className="pw-login-in">
              <h1 className="font-display text-[2rem] leading-[1.1] font-medium">{method === 'email' ? c.inbox : c.inboxMobile}</h1>
              <p className="text-sm text-ink-soft mt-3">
                {c.sentTo} <strong className="text-ink break-all">{target}</strong>{' '}
                <button type="button" className="text-pine-700 font-semibold underline underline-offset-2" onClick={() => { setStep('enter'); setOtp(''); setErr(''); }}>{c.change}</button>
              </p>

              {/* Six boxes over one real input (works with paste and SMS/email autofill) */}
              <div className="relative mt-7" onClick={() => otpRef.current?.focus()}>
                <div className="grid grid-cols-6 gap-2 sm:gap-2.5" aria-hidden>
                  {Array.from({ length: 6 }).map((_, i) => {
                    const ch = otp[i];
                    const active = i === Math.min(otp.length, 5) && !busy;
                    return (
                      <div key={i} className={`h-14 sm:h-16 rounded-2xl border-2 grid place-items-center text-2xl font-extrabold tabular-nums transition-all duration-200
                        ${ch ? 'border-mint-500 bg-mint-100/60 text-pine-900 pw-login-pop' : active ? 'border-pine-700 bg-white' : 'border-paper-200 bg-paper-50'}`}>
                        {ch || (active ? <span className="w-0.5 h-6 bg-pine-700 pw-login-caret" /> : '')}
                      </div>
                    );
                  })}
                </div>
                <input ref={otpRef} id="otp" aria-label={c.sentTo + ' ' + target} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-text" value={otp} disabled={busy}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} />
              </div>

              {err && <p className="text-sm text-signal-red mt-3" role="alert">{err}</p>}
              <button disabled={busy || otp.length !== 6}
                className="mt-6 w-full min-h-[54px] rounded-2xl font-bold text-base bg-pine-900 text-white transition active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100 inline-flex items-center justify-center gap-2">
                {busy ? <><span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />{c.verifying}</> : <>{c.verify} <Glyph name="rocket" size={20} tone="dark" /></>}
              </button>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-xs text-ink-faint">{method === 'email' ? c.spam : ''}</span>
                <button type="button" disabled={busy || cooldown > 0} onClick={() => sendOtp()} className="font-semibold text-pine-700 disabled:text-ink-faint whitespace-nowrap tabular-nums">
                  {cooldown > 0 ? c.resendIn.replace('{s}', String(cooldown)) : c.resend}
                </button>
              </div>
            </form>
          )}

          {step === 'done' && (
            <div className="py-10 flex flex-col items-center text-center pw-login-in">
              <AnimatedLogo size={96} once />
              <h1 className="font-display text-3xl font-medium mt-6">{c.done}</h1>
              <p className="text-sm text-ink-soft mt-2">{c.doneSub}</p>
              <div className="mt-6 h-1.5 w-40 rounded-full bg-paper-100 overflow-hidden"><div className="h-full bg-mint-500 rounded-full pw-login-load" /></div>
            </div>
          )}
        </div>

        {/* Demo — secondary path, clearly separate */}
        {step !== 'done' && (
          <div className="w-full max-w-[440px] mt-6 pw-login-in" style={{ animationDelay: '.15s' }}>
            <div className="flex items-center gap-3 text-xs text-white/50 font-semibold"><span className="h-px flex-1 bg-white/15" />{c.looking}<span className="h-px flex-1 bg-white/15" /></div>
            <button type="button" onClick={() => tryDemo()} disabled={!!demoBusy}
              className="mt-4 w-full rounded-2xl pw-glass px-5 py-4 text-left hover:bg-white/10 transition active:scale-[0.98] disabled:opacity-60 flex items-center gap-4">
              <span className="w-11 h-11 rounded-2xl bg-white/90 grid place-items-center shrink-0"><Glyph name="eye" size={28} /></span>
              <span className="flex-1">
                <span className="block font-bold">{demoBusy ? c.opening : c.demo} <span aria-hidden>→</span></span>
                <span className="block text-xs text-white/60 mt-0.5">{c.demoSub}</span>
              </span>
            </button>
            <p className="text-[11px] text-white/45 text-center mt-4 mb-2">{c.pick}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {PERSONAS.map((p) => (
                <button key={p.name} type="button" disabled={!!demoBusy} onClick={() => tryDemo(p.k)}
                  className={`group rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 inline-flex items-center gap-1.5 disabled:opacity-60
                    ${demoBusy === (p.k || 'riya') ? 'border-mint-400 bg-mint-500/20 text-white' : 'border-white/15 text-white/75 hover:border-mint-400 hover:text-white'}`}>
                  <span className="group-hover:scale-125 transition-transform inline-flex"><Glyph name={p.emoji} size={18} tone="dark" /></span>{p.name} · {lang === 'hi' ? p.hi : p.en}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="mt-10 text-[11px] text-white/35">{c.foot}</p>
      </section>
    </main>
  );
}
