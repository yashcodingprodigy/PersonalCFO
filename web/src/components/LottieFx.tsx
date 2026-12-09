'use client';
// Plays one of our generated Lottie animations from /public/lottie (brand/lottie/build_lottie.py, D-91).
// Lazy: the player and the JSON load only when an animation is actually shown. Respects "reduce motion".
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

const Lottie = dynamic<any>(() => import('lottie-react').then((m: any) => m.default ?? m), { ssr: false });
const cache: Record<string, any> = {};

export type LottieName = 'levelup' | 'confetti' | 'coin';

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
  return <Lottie animationData={data} loop={loop} autoplay onComplete={onDone} className={`pointer-events-none ${className}`} style={style} aria-hidden />;
}
