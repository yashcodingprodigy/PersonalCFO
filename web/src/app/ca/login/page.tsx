'use client';
// NeoDreams for CAs — log in / sign up (D-100). Email code first (works without SMS), mobile OTP for older accounts,
// and one-tap demo practices for showing the portal. Left: what the portal does; right: the form.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Wordmark } from '@/components/Logo';
import { Glyph, type GlyphName } from '@/components/Glyph';
import { caGet, caPost, setCaTokens } from '@/lib/caApi';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/v1';
type Step = 'email' | 'code' | 'signup' | 'mobile' | 'mobile_code';

const PERKS: { g: GlyphName; t: string; s: string }[] = [
  { g: 'calculator', t: 'Tax computed for you', s: 'Every income head, both regimes, ITR form — and a what-if to try changes.' },
  { g: 'clipboard', t: 'Ask for documents in one tap', s: 'Clients’ NeoDreams sends what it already holds: Form 16, 26AS, proofs.' },
  { g: 'bell', t: 'Nudge a client', s: 'A pop-up and a phone alert when you need them to act.' },
  { g: 'doc', t: 'Reports ready to print', s: 'Computation sheet, client summary and a full ITR pack zip.' },
];

export default function CaLogin() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [signupToken, setSignupToken] = useState('');
  const [name, setName] = useState(''); const [icai, setIcai] = useState(''); const [city, setCity] = useState(''); const [firm, setFirm] = useState('');
  const [mobile, setMobile] = useState('');
  const [busy, setBusy] = useState(''); const [err, setErr] = useState('');
  const [demos, setDemos] = useState<any[]>([]);
  useEffect(() => { caGet('/ca/auth/demo').then((d) => setDemos(Array.isArray(d) ? d : [])).catch(() => {}); }, []);

  const done = (r: any) => { setCaTokens(r.access_token, r.refresh_token); router.push('/ca'); };
  const run = async (key: string, fn: () => Promise<void>) => { setErr(''); setBusy(key); try { await fn(); } catch (e: any) { setErr(e.message || 'Something went wrong'); } finally { setBusy(''); } };

  const sendEmail = (e: React.FormEvent) => { e.preventDefault(); run('send', async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');
    await caPost('/ca/auth/email/send', { email }); setStep('code'); setCode('');
  }); };
  const verifyEmail = (e: React.FormEvent) => { e.preventDefault(); run('verify', async () => {
    const r = await caPost('/ca/auth/email/verify', { email, otp: code });
    if (r.needs_signup) { setSignupToken(r.signup_token); setStep('signup'); return; }
    done(r);
  }); };
  const register = (e: React.FormEvent) => { e.preventDefault(); run('signup', async () => {
    if (name.trim().length < 2) throw new Error('Please enter your full name.');
    if (icai.trim().length < 3) throw new Error('Please enter your ICAI membership number.');
    if (!city.trim()) throw new Error('Please enter your city.');
    done(await caPost('/ca/auth/email/register', { signup_token: signupToken, name: name.trim(), icai_number: icai.trim(), city: city.trim(), firm_name: firm.trim() || undefined }));
  }); };
  const sendMobile = (e: React.FormEvent) => { e.preventDefault(); run('send', async () => {
    if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error('Enter a valid 10-digit mobile number.');
    const res = await fetch(`${API}/auth/otp/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mobile: `+91${mobile}` }) });
    if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.message || 'Could not send the code'); }
    setStep('mobile_code'); setCode('');
  }); };
  const verifyMobile = (e: React.FormEvent) => { e.preventDefault(); run('verify', async () => done(await caPost('/ca/auth/login', { mobile: `+91${mobile}`, otp: code }))); };
  const demo = (key: string) => run(`demo:${key}`, async () => done(await caPost('/ca/auth/demo', { ca: key })));

  return (
    <main className="min-h-screen bg-pine-950 text-white lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Story */}
      <section className="relative overflow-hidden px-6 sm:px-10 pt-8 pb-10 lg:py-14 flex flex-col">
        <div className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-mint-500/10 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-2"><Link href="/" aria-label="NeoDreams home" className="inline-flex hover:opacity-80"><Wordmark dark size="md" /></Link><span className="chip bg-mint-500 text-pine-950 text-[10px]">For CAs</span></div>
        <div className="relative mt-10 lg:mt-auto max-w-xl">
          <p className="text-[11px] font-extrabold uppercase tracking-[.3em] text-mint-300">The CA desk</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.05] mt-3">Your clients’ numbers, documents and chat — in one place.</h1>
          <p className="mt-4 text-white/70 text-[15px] leading-relaxed">Your clients already keep their money in NeoDreams. Connect with their code and everything you need to file is ready — you just check it and sign.</p>
          <ul className="mt-8 grid sm:grid-cols-2 gap-3">
            {PERKS.map((p) => (
              <li key={p.t} className="rounded-2xl bg-white/[0.06] border border-white/10 p-4">
                <Glyph name={p.g} size={26} tone="dark" />
                <p className="font-semibold mt-2">{p.t}</p>
                <p className="text-xs text-white/60 mt-1 leading-relaxed">{p.s}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[11px] text-white/40 leading-relaxed">A private tool between you and the clients who invite you. NeoDreams never lists CAs, never takes a fee or commission from you, and never shows you to anyone who hasn’t connected with you.</p>
        </div>
      </section>

      {/* Form */}
      <section className="bg-paper text-ink lg:rounded-l-[40px] px-5 sm:px-10 py-10 lg:py-14 flex flex-col justify-center">
        <div className="w-full max-w-md mx-auto">
          <h2 className="font-display text-3xl font-medium">{step === 'signup' ? 'Set up your CA desk' : 'Log in to your CA desk'}</h2>
          <p className="text-sm text-ink-soft mt-1">{step === 'signup' ? `Signing up as ${email}` : 'New here? Enter your email — we’ll set you up in a minute.'}</p>

          <div className="card p-6 mt-6">
            {step === 'email' && (
              <form onSubmit={sendEmail} className="space-y-3">
                <label className="label" htmlFor="ca-email">Work email</label>
                <input id="ca-email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} placeholder="you@yourfirm.in" />
                {err && <p className="text-sm text-signal-red">{err}</p>}
                <button className="btn-primary w-full" disabled={busy === 'send'}>{busy === 'send' ? 'Sending…' : 'Email me a code'}</button>
                <button type="button" onClick={() => { setStep('mobile'); setErr(''); }} className="w-full text-xs text-ink-faint underline">Use my mobile number instead</button>
              </form>
            )}
            {step === 'code' && (
              <form onSubmit={verifyEmail} className="space-y-3">
                <p className="text-sm text-ink-soft">We sent a 6-digit code to <strong>{email}</strong>.</p>
                <input className="input tracking-[0.45em] text-center text-lg" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="------" />
                {err && <p className="text-sm text-signal-red">{err}</p>}
                <button className="btn-primary w-full" disabled={busy === 'verify' || code.length !== 6}>{busy === 'verify' ? 'Checking…' : 'Continue'}</button>
                <button type="button" onClick={() => { setStep('email'); setErr(''); }} className="w-full text-xs text-ink-faint underline">Use a different email</button>
              </form>
            )}
            {step === 'signup' && (
              <form onSubmit={register} className="space-y-3">
                <div><label className="label">Full name *</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="CA Jane Doe" autoComplete="name" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label">ICAI membership no. *</label><input className="input" value={icai} onChange={(e) => setIcai(e.target.value)} placeholder="123456" /></div>
                  <div><label className="label">City *</label><input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Pune" /></div>
                </div>
                <div><label className="label">Firm / practice (optional)</label><input className="input" value={firm} onChange={(e) => setFirm(e.target.value)} placeholder="Doe & Associates" /></div>
                <p className="text-[11px] text-ink-faint">Your ICAI number is checked before clients see a “verified” badge.</p>
                {err && <p className="text-sm text-signal-red">{err}</p>}
                <button className="btn-primary w-full" disabled={busy === 'signup'}>{busy === 'signup' ? 'Setting up…' : 'Create my CA desk'}</button>
              </form>
            )}
            {step === 'mobile' && (
              <form onSubmit={sendMobile} className="space-y-3">
                <label className="label">Mobile number</label>
                <div className="flex"><span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-paper-200 bg-paper-50 text-sm text-ink-soft">+91</span>
                  <input className="input rounded-l-none" inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9876543210" /></div>
                {err && <p className="text-sm text-signal-red">{err}</p>}
                <button className="btn-primary w-full" disabled={busy === 'send'}>{busy === 'send' ? 'Sending…' : 'Send OTP'}</button>
                <button type="button" onClick={() => { setStep('email'); setErr(''); }} className="w-full text-xs text-ink-faint underline">Use email instead</button>
              </form>
            )}
            {step === 'mobile_code' && (
              <form onSubmit={verifyMobile} className="space-y-3">
                <p className="text-sm text-ink-soft">Code sent to <strong>+91{mobile}</strong>.</p>
                <input className="input tracking-[0.45em] text-center text-lg" inputMode="numeric" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="------" />
                {err && <p className="text-sm text-signal-red">{err}</p>}
                <button className="btn-primary w-full" disabled={busy === 'verify' || code.length !== 6}>{busy === 'verify' ? 'Checking…' : 'Log in'}</button>
                <button type="button" onClick={() => { setStep('mobile'); setErr(''); }} className="w-full text-xs text-ink-faint underline">Change number</button>
              </form>
            )}
          </div>

          {demos.length > 0 && (step === 'email' || step === 'mobile') && (
            <div className="mt-8">
              <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-ink-faint">Just looking? Open a demo practice</p>
              <div className="mt-3 grid gap-2">
                {demos.map((d) => (
                  <button key={d.key} onClick={() => demo(d.key)} disabled={!!busy}
                    className="group flex items-center gap-3 rounded-2xl bg-white border border-paper-200 p-3.5 text-left hover:border-pine-600 transition active:scale-[0.99] disabled:opacity-60">
                    <span className="grid place-items-center w-11 h-11 rounded-full bg-pine-900 text-white font-bold text-sm shrink-0">{d.name.replace(/^CA\s+/i, '').split(' ').map((w: string) => w[0]).join('').slice(0, 2)}</span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold text-sm">{d.name} <span className="text-ink-faint font-normal">· {d.firm}</span></span>
                      <span className="block text-xs text-ink-faint truncate">{d.city} · {d.blurb} · {d.clients} demo clients</span></span>
                    <span className="text-pine-700 text-sm font-bold">{busy === `demo:${d.key}` ? '…' : '→'}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-ink-faint mt-2">Demo clients are made-up people with sample data. Each demo login resets the practice.</p>
            </div>
          )}

          <p className="text-sm text-ink-soft mt-8">Not a CA? <Link href="/login" className="text-pine-700 font-semibold underline">Log in as a user</Link></p>
        </div>
      </section>
    </main>
  );
}
