'use client';
// First-run app tour (D-93). Intro with Neo → 10 chapters that open each page and spotlight the right spot (sidebar item
// on desktop, bottom bar / page section on phones) → finish with confetti and two "start here" buttons.
// Shows once per device (TOUR_KEY) or for a fresh signup (?welcome=1). Replay any time: startTour() (Settings).
// Keys: → / Enter next, ← back, Esc skip. Content lives in lib/tourSteps.ts (shared with the mobile app).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Glyph } from '@/components/Glyph';
import { NeoMascot } from '@/components/NeoMascot';
import { LottieFx } from '@/components/LottieFx';
import { useLang } from '@/lib/i18n';
import { TOUR_INTRO, TOUR_KEY, TOUR_OUTRO, TOUR_STEPS, TOUR_UI } from '@/lib/tourSteps';

const EVENT = 'neodreams:tour';
/** Replay the tour from anywhere (e.g. Settings). */
export function startTour() {
  try { localStorage.removeItem(TOUR_KEY); } catch {}
  window.dispatchEvent(new Event(EVENT));
}

type Phase = 'off' | 'intro' | 'step' | 'outro';
type Box = { x: number; y: number; w: number; h: number } | null;

export function Walkthrough({ name, ready = true, preview }: { name?: string; ready?: boolean; preview?: { phase: Phase; step?: number } }) {
  const router = useRouter();
  const { lang } = useLang();
  const L = (v: { en: string; hi: string }) => (lang === 'hi' ? v.hi : v.en);
  const [phase, setPhase] = useState<Phase>(preview?.phase || 'off');
  const [i, setI] = useState(preview?.step || 0);
  const [box, setBox] = useState<Box>(null);
  const [isDesktop, setIsDesktop] = useState(true);
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(320);

  // Decide whether to show: fresh signup (?welcome=1) or never toured on this device.
  useEffect(() => {
    if (!ready) return;
    let welcome = false, toured = false;
    try { welcome = new URLSearchParams(window.location.search).get('welcome') === '1'; } catch {}
    try { toured = !!localStorage.getItem(TOUR_KEY) || !!localStorage.getItem('neodreams_toured_v2'); } catch {}
    if (welcome) { try { window.history.replaceState({}, '', '/dashboard'); } catch {} }
    // Wait for the welcome splash to lift before saying hello.
    if (welcome || !toured) { const t = setTimeout(() => setPhase('intro'), 2200); return () => clearTimeout(t); }
  }, [ready]);
  useEffect(() => {
    const go = () => { setI(0); setPhase('intro'); };
    window.addEventListener(EVENT, go);
    return () => window.removeEventListener(EVENT, go);
  }, []);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 768px)');
    const f = () => setIsDesktop(m.matches); f();
    m.addEventListener('change', f); return () => m.removeEventListener('change', f);
  }, []);

  const finish = useCallback((to?: string) => {
    try { localStorage.setItem(TOUR_KEY, new Date().toISOString()); } catch {}
    setPhase('off'); setBox(null);
    router.push(to || '/dashboard');
  }, [router]);

  const step = TOUR_STEPS[i];
  const goStep = useCallback((n: number) => {
    if (n < 0) { setPhase('intro'); return; }
    if (n >= TOUR_STEPS.length) { setPhase('outro'); setBox(null); router.push('/dashboard'); return; }
    setI(n); setPhase('step'); setBox(null);
    const s = TOUR_STEPS[n];
    if (s.href) router.push(s.href);
  }, [router]);

  // Find and follow the spotlight target (waits for the page to render; follows resize/scroll).
  useEffect(() => {
    if (phase !== 'step') return;
    let raf = 0, tries = 0, stopped = false, scrolled = false;
    const pick = () => {
      const sel = Array.from(new Set([step.target, step.href ? `nav-${step.href}` : ''].filter(Boolean))) as string[];
      for (const s of sel) {
        const els = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${s}"]`));
        const el = els.find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
        if (el) return el;
      }
      return null;
    };
    const measure = () => {
      if (stopped) return;
      const el = pick();
      if (el) {
        const r = el.getBoundingClientRect();
        const inSidebar = r.left < 250 && isDesktop && r.width < 260;
        // Page sections: bring them into view once, above the card on phones.
        if (!scrolled && !inSidebar && (r.top < 60 || r.bottom > window.innerHeight - (isDesktop ? 40 : cardH + 20))) {
          scrolled = true;
          window.scrollTo({ top: Math.max(0, window.scrollY + r.top - (isDesktop ? 90 : 70)), behavior: 'smooth' });
        }
        const pad = 6;
        setBox({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: Math.min(r.height + pad * 2, isDesktop ? window.innerHeight - 40 : window.innerHeight - cardH - 40) });
      } else if (tries++ < 40) { raf = window.setTimeout(measure, 100) as unknown as number; return; }
      else setBox(null);
    };
    measure();
    const onMove = () => { tries = 0; measure(); };
    window.addEventListener('resize', onMove); window.addEventListener('scroll', onMove, true);
    const t = window.setInterval(onMove, 600);   // late layout shifts (charts, images)
    return () => { stopped = true; clearTimeout(raf); clearInterval(t); window.removeEventListener('resize', onMove); window.removeEventListener('scroll', onMove, true); };
  }, [phase, i, step, isDesktop, cardH]);

  useLayoutEffect(() => { if (cardRef.current) setCardH(cardRef.current.offsetHeight); }, [phase, i, lang]);

  // Keyboard.
  useEffect(() => {
    if (phase === 'off') return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
      else if (phase === 'intro' && e.key === 'Enter') goStep(0);
      else if (phase === 'step' && (e.key === 'ArrowRight' || e.key === 'Enter')) goStep(i + 1);
      else if (phase === 'step' && e.key === 'ArrowLeft') goStep(i - 1);
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [phase, i, goStep, finish]);

  if (phase === 'off') return null;

  // ── Intro ──
  if (phase === 'intro') {
    const first = (name || '').trim().split(' ')[0];
    return (
      <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 no-print" role="dialog" aria-modal="true" aria-label="Welcome tour">
        <div className="absolute inset-0 bg-pine-950/70 backdrop-blur-sm pw-login-in" onClick={() => finish()} />
        <div className="relative w-full max-w-md overflow-hidden rounded-[28px] text-white shadow-2xl nd-tour-pop" style={{ background: 'radial-gradient(120% 90% at 100% 0%, #2FBC9B 0%, #16544B 42%, #07211D 100%)' }}>
          <div className="absolute inset-0 opacity-25 nd-stars" aria-hidden />
          <div className="relative px-6 pt-7 pb-6 text-center">
            <div className="mx-auto w-fit"><NeoMascot size={120} mood="cheer" talk={false} /></div>
            <h2 className="font-display text-3xl font-medium mt-3 text-balance">{L(TOUR_INTRO.hello).replace('{name}', first ? `, ${first}` : '')}</h2>
            <p className="text-sm text-white/80 mt-2 leading-relaxed text-pretty">{L(TOUR_INTRO.lead)}</p>
            <div className="mt-5 grid gap-2 text-left">
              {TOUR_INTRO.promises.map((p, k) => (
                <div key={k} className="flex items-center gap-3 rounded-2xl bg-white/10 px-3.5 py-2.5 nd-tour-rise" style={{ animationDelay: `${150 + k * 90}ms` }}>
                  <span className="grid place-items-center w-9 h-9 rounded-xl bg-white shrink-0"><Glyph name={p.glyph} size={24} /></span>
                  <span className="text-sm font-semibold"><span className="text-mint-300 mr-1.5 tabular-nums">{k + 1}.</span>{L(p)}</span>
                </div>
              ))}
            </div>
            <button autoFocus onClick={() => goStep(0)} className="mt-6 w-full rounded-full bg-mint-400 text-pine-950 py-3 text-sm font-extrabold hover:bg-mint-300 active:scale-[0.97] transition min-h-[44px]">
              {L(TOUR_INTRO.start)} →
            </button>
            <button onClick={() => finish()} className="mt-2 w-full py-2 text-xs font-semibold text-white/60 hover:text-white min-h-[44px]">{L(TOUR_INTRO.skip)}</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Outro ──
  if (phase === 'outro') {
    return (
      <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 no-print" role="dialog" aria-modal="true" aria-label="Tour finished">
        <div className="absolute inset-0 bg-pine-950/60 backdrop-blur-sm" onClick={() => finish()} />
        <div className="absolute inset-0 pointer-events-none"><LottieFx name="confetti" style={{ width: '100%', height: '100%' }} /></div>
        <div className="relative w-full max-w-sm rounded-[28px] bg-white p-6 text-center shadow-2xl nd-tour-pop">
          <div className="mx-auto w-fit -mt-16"><NeoMascot size={110} mood="cheer" talk={false} /></div>
          <h2 className="font-display text-3xl font-medium mt-2">{L(TOUR_OUTRO.title)}</h2>
          <p className="text-sm text-ink-soft mt-2 leading-relaxed text-pretty">{L(TOUR_OUTRO.body)}</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button onClick={() => finish('/goals')} className="rounded-2xl border border-paper-200 px-3 py-3 text-sm font-bold hover:border-pine-700 active:scale-[0.97] transition flex flex-col items-center gap-1.5">
              <Glyph name="plane" size={28} />{L(TOUR_OUTRO.dream)}
            </button>
            <button autoFocus onClick={() => finish('/actions')} className="rounded-2xl bg-pine-900 text-white px-3 py-3 text-sm font-bold hover:bg-pine-800 active:scale-[0.97] transition flex flex-col items-center gap-1.5">
              <Glyph name="trophy" size={28} tone="dark" />{L(TOUR_OUTRO.move)}
            </button>
          </div>
          <button onClick={() => finish()} className="mt-3 text-xs font-semibold text-ink-faint hover:text-ink">{L(TOUR_UI.done)}</button>
        </div>
      </div>
    );
  }

  // ── Steps ──
  const n = TOUR_STEPS.length;
  const inSidebar = !!box && isDesktop && box.x < 250;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  let cardStyle: React.CSSProperties;
  let arrow: 'left' | null = null;
  if (isDesktop && inSidebar && box) {
    cardStyle = { left: box.x + box.w + 18, top: Math.max(16, Math.min(vh - cardH - 16, box.y + box.h / 2 - 60)), width: 380 };
    arrow = 'left';
  } else if (isDesktop) {
    cardStyle = { right: 28, bottom: 28, width: 400 };
  } else {
    cardStyle = { left: 12, right: 12, bottom: 12 };
  }
  const arrowTop = box && inSidebar ? Math.max(18, Math.min(cardH - 30, box.y + box.h / 2 - (cardStyle.top as number) - 8)) : 0;

  return (
    <div className="fixed inset-0 z-[95] no-print pointer-events-none" aria-live="polite">
      {/* Spotlight: a hole in a dim layer, eased between targets. Clicks pass through to the app. */}
      {box ? (
        <div className="absolute rounded-2xl nd-tour-spot" style={{ left: box.x, top: box.y, width: box.w, height: box.h, boxShadow: '0 0 0 9999px rgba(7,33,29,.55), 0 0 0 3px #4ECCAE, 0 0 24px 6px rgba(78,204,174,.55)' }} />
      ) : (
        <div className="absolute inset-0 bg-pine-950/45" />
      )}

      <div ref={cardRef} key={step.id} role="dialog" aria-label={L(step.title)}
        className="absolute pointer-events-auto rounded-[24px] bg-white shadow-2xl nd-tour-card overflow-visible"
        style={{ ...cardStyle, maxWidth: vw - 24, boxShadow: '0 2px 6px rgba(26,36,33,.12), 0 24px 60px rgba(26,36,33,.28)' }}>
        {arrow && <span className="absolute -left-2 w-4 h-4 rotate-45 bg-white" style={{ top: arrowTop }} aria-hidden />}
        {/* top band */}
        <div className="relative rounded-t-[24px] px-5 pt-4 pb-3 overflow-hidden" style={{ background: `${step.tint}22` }}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10.5px] font-extrabold uppercase tracking-[.18em] text-ink-faint tabular-nums">{L(TOUR_UI.step)} {i + 1} {L(TOUR_UI.of)} {n}</span>
            <button onClick={() => finish()} className="text-xs font-semibold text-ink-faint hover:text-ink underline-offset-2 hover:underline min-h-[32px]">{L(TOUR_UI.skip)}</button>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <span className="grid place-items-center w-12 h-12 rounded-2xl bg-white shadow-sm shrink-0 nd-tour-glyph"><Glyph name={step.glyph} size={32} /></span>
            <h2 className="font-display text-[22px] leading-tight font-medium text-balance">{L(step.title)}</h2>
          </div>
          <div className="absolute -right-3 -bottom-3 opacity-90 hidden sm:block" aria-hidden><NeoMascot size={58} talk={false} /></div>
        </div>
        <div className="px-5 pt-3 pb-4">
          <p className="text-sm text-ink-soft leading-relaxed text-pretty">{L(step.body)}</p>
          <ul className="mt-3 space-y-1.5">
            {step.points.map((p, k) => (
              <li key={k} className="flex gap-2 text-[13px] text-ink nd-tour-rise" style={{ animationDelay: `${120 + k * 70}ms` }}>
                <span className="mt-[3px] w-4 h-4 rounded-full grid place-items-center shrink-0 text-[10px] font-extrabold text-pine-950" style={{ background: step.tint }}>✓</span>
                <span className="text-pretty">{L(p)}</span>
              </li>
            ))}
          </ul>
          {/* progress */}
          <div className="mt-4 flex items-center gap-1" aria-hidden>
            {TOUR_STEPS.map((s, k) => (
              <button key={s.id} onClick={() => goStep(k)} tabIndex={-1} className="h-1.5 rounded-full transition-all duration-300 pointer-events-auto"
                style={{ width: k === i ? 22 : 8, background: k <= i ? '#16544B' : '#E7E2D6' }} title={L(s.title)} />
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2">
            <button onClick={() => goStep(i - 1)} className="rounded-full border border-paper-200 px-4 py-2 text-sm font-semibold hover:bg-paper-50 active:scale-[0.97] transition min-h-[44px]">{L(TOUR_UI.back)}</button>
            <button autoFocus onClick={() => goStep(i + 1)} className="flex-1 rounded-full bg-pine-900 text-white px-5 py-2 text-sm font-bold hover:bg-pine-800 active:scale-[0.97] transition min-h-[44px]">
              {i === n - 1 ? L(TOUR_UI.done) : `${L(TOUR_UI.next)} →`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
