'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Wordmark } from '@/components/Logo';
import { AnimatedLogo } from '@/components/AnimatedLogo';

// "Good evening, Riya" + the animated logo, once per app-open (and right after every login).
// While it's up, the page underneath loads and paints in the background. On the Overview it waits for
// the page to say it's ready (OVERVIEW_READY), so the user never watches the heavy 3D page build itself:
// at least 1.6 s (the logo intro), at most 7 s, then it lifts away. Elsewhere it's a fixed ~2 s.
const KEY = 'neodreams_greeted';
export const OVERVIEW_READY = 'nd:overview-ready';
/** Fired when the greeting has fully gone (the Overview's orb intro waits for it). Same string in BrainScene. */
export const SPLASH_DONE = 'nd:splash-done';
const MIN_MS = 1600, MAX_MS = 7000, PLAIN_MS = 1950;

/** Called by the login page so the greeting plays again after signing in. */
export function resetGreeting() {
  try { sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
  if (typeof window !== 'undefined') (window as any).__ndOverviewReady = false;
}
/** Called by the Overview once its data is in and painted. */
export function markOverviewReady() {
  if (typeof window === 'undefined') return;
  (window as any).__ndOverviewReady = true;
  window.dispatchEvent(new Event(OVERVIEW_READY));
}

function greetWord(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  if (h >= 17 && h < 21) return 'Good evening';
  return 'Hello';
}

const LINES = ['Getting your money picture ready…', 'Checking on your dreams…', 'Lining up your next moves…'];

export function WelcomeSplash({ name }: { name?: string }) {
  const path = usePathname();
  const [active, setActive] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [phase, setPhase] = useState<'intro' | 'loader'>('intro');
  const [line, setLine] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || typeof window === 'undefined') return;
    try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1'); } catch { return; }
    started.current = true;
    setActive(true);
    (window as any).__ndSplashActive = true;
    const t0 = Date.now();
    const waitForOverview = (path || '').startsWith('/dashboard');
    const timers: ReturnType<typeof setTimeout>[] = [];
    let done = false;
    const lift = () => {
      if (done) return; done = true;
      setLeaving(true);
      timers.push(setTimeout(() => { setActive(false); (window as any).__ndSplashActive = false; window.dispatchEvent(new Event(SPLASH_DONE)); }, 600));
    };
    const liftWhenAllowed = () => { const wait = Math.max(0, MIN_MS - (Date.now() - t0)); timers.push(setTimeout(lift, wait)); };
    // After the intro, keep the logo moving as a loader while the page finishes.
    timers.push(setTimeout(() => setPhase('loader'), 1500));
    const lineTimer = setInterval(() => setLine((l) => (l + 1) % LINES.length), 1400);
    let onReady: (() => void) | null = null;
    if (waitForOverview) {
      if ((window as any).__ndOverviewReady) liftWhenAllowed();
      else { onReady = () => liftWhenAllowed(); window.addEventListener(OVERVIEW_READY, onReady, { once: true }); }
      timers.push(setTimeout(lift, MAX_MS));   // never block the user if something is slow
    } else {
      timers.push(setTimeout(lift, PLAIN_MS));
    }
    return () => {
      timers.forEach(clearTimeout); clearInterval(lineTimer); if (onReady) window.removeEventListener(OVERVIEW_READY, onReady);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!active) return null;
  const first = (name || '').trim().split(/[\s@]+/)[0] || 'there';

  return (
    <div
      className={`pw-splash fixed inset-0 z-[120] flex flex-col items-center justify-center gap-7 bg-pine-950 text-white no-print ${leaving ? 'pw-splash-leave' : ''}`}
      aria-hidden
    >
      <div className="absolute inset-0 pw-aurora opacity-60 pointer-events-none" />
      {/* Logo intro (bars rise, spark pops), then the logo loader while the page builds underneath */}
      <div className="relative">
        {phase === 'intro' ? <AnimatedLogo size={112} dark once /> : <AnimatedLogo size={112} dark mode="loader" />}
      </div>

      <div className="relative pw-greet-in text-center px-6">
        <p className="text-sm uppercase tracking-[0.2em] text-mint-300 font-bold">{greetWord()}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium mt-2">
          Hello, <span className="text-mint-300">{first}</span>
        </h1>
        <p key={line} className="text-sm text-white/55 mt-3 pw-fade-up">{LINES[line]}</p>
      </div>

      <div className="absolute bottom-10 pw-greet-in" style={{ animationDelay: '0.2s' }}>
        <Wordmark dark size="sm" />
      </div>
    </div>
  );
}
