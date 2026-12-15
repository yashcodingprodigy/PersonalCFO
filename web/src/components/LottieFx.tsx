'use client';
// Plays one of our generated Lottie animations from /public/lottie (brand/lottie/build_lottie.py, D-91).
// Lazy: the player and the JSON load only when an animation is actually shown. Respects "reduce motion".
//
// lottie-react v3 API: named export `Lottie` (no default export), `src` instead of `animationData`, events through
// `subscriptions`. It's decoration, so it sits inside an error boundary: if the player ever fails, the animation is
// skipped and the page keeps working (it used to crash the Actions page when a level was cleared).
import dynamic from 'next/dynamic';
import { Component, useEffect, useState, type ReactNode } from 'react';

const Lottie = dynamic<any>(() => import('lottie-react').then((m: any) => m.Lottie ?? m.default?.Lottie ?? m.default ?? (() => null)), { ssr: false });
const cache: Record<string, any> = {};

export type LottieName = 'levelup' | 'confetti' | 'coin';

class Quiet extends Component<{ children: ReactNode; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.warn('[LottieFx] animation skipped:', e); this.props.onFail?.(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function LottieFx({ name, loop = false, className = '', style, onDone }: {
  name: LottieName; loop?: boolean; className?: string; style?: React.CSSProperties; onDone?: () => void;
}) {
  const [data, setData] = useState<any>(cache[name] || null);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    setReduced(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (cache[name]) { setData(cache[name]); return; }
    let live = true;
    fetch(`/lottie/${name}.json`).then((r) => r.json()).then((j) => { cache[name] = j; if (live) setData(j); }).catch(() => onDone?.());
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);
  useEffect(() => { if (reduced && onDone) { const t = setTimeout(onDone, 600); return () => clearTimeout(t); } }, [reduced, onDone]);
  if (!data || reduced) return null;
  return (
    <Quiet onFail={onDone}>
      <Lottie src={data} loop={loop} autoplay subscriptions={onDone ? { complete: onDone } : undefined}
        className={`pointer-events-none ${className}`} style={{ width: '100%', height: '100%', ...style }} aria-hidden />
    </Quiet>
  );
}
