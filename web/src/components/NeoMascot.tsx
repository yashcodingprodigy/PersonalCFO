'use client';
// Neo the dog (D-91) — our mascot, drawn from lib/neoMascot.ts. Idle: tail wags, eyes blink, gentle breathing.
// `mood="cheer"` hops and flaps the ears (used on level-up). Click/tap → a hop + a speech bubble.
import { useEffect, useState } from 'react';
import {
  NEO_BODY, NEO_COLLAR, NEO_COLORS as C, NEO_EAR_L, NEO_EAR_R, NEO_EYES, NEO_HEAD, NEO_LINES, NEO_MOUTH, NEO_NOSE,
  NEO_OFFSET, NEO_STROKE, NEO_TAG, NEO_TAG_SPARK, NEO_TAIL, NEO_TONGUE,
} from '@/lib/neoMascot';

export function NeoMascot({ size = 72, mood = 'idle', talk = true, className = '' }: {
  size?: number; mood?: 'idle' | 'cheer'; talk?: boolean; className?: string;
}) {
  const [hop, setHop] = useState(0);
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => { if (mood === 'cheer') setHop((h) => h + 1); }, [mood]);
  useEffect(() => { if (!line) return; const t = setTimeout(() => setLine(null), 2600); return () => clearTimeout(t); }, [line]);

  const outline = { stroke: C.ink, strokeWidth: NEO_STROKE, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const, fill: 'none' };
  const off = `translate(${NEO_OFFSET} ${NEO_OFFSET})`;
  const part = (p: { d: string; fill: keyof typeof C; outline?: boolean }, i: number) => (
    <g key={i}>
      <path d={p.d} transform={p.outline ? off : undefined} fill={C[p.fill]} />
      {p.outline && <path d={p.d} {...outline} />}
    </g>
  );
  const ear = (e: { d: string; pivot: readonly number[] }, side: 'l' | 'r') => (
    <g className={`nd-neo-ear nd-neo-ear-${side}`} style={{ transformOrigin: `${e.pivot[0]}px ${e.pivot[1]}px` }}>
      <path d={e.d} transform={off} fill={C.furDark} /><path d={e.d} {...outline} />
    </g>
  );

  return (
    <button type="button" aria-label="Neo, the NeoDreams dog" onClick={() => { setHop((h) => h + 1); if (talk) setLine(NEO_LINES[Math.floor(Math.random() * NEO_LINES.length)]); }}
      className={`relative inline-block select-none focus:outline-none active:scale-[0.97] transition-transform ${className}`} style={{ width: size, height: size }}>
      {line && (
        <span className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1 z-20 w-max max-w-[170px] rounded-2xl bg-white px-3 py-1.5 text-[11px] font-bold leading-snug text-pine-900 shadow-lg nd-neo-say">
          {line}<span className="absolute left-1/2 -translate-x-1/2 -bottom-1 h-2 w-2 rotate-45 bg-white" />
        </span>
      )}
      <svg key={hop} viewBox="0 0 100 100" width={size} height={size} className={`overflow-visible ${hop ? 'nd-neo-hop' : 'nd-neo-breathe'}`} aria-hidden>
        <ellipse cx="50" cy="96" rx="24" ry="3.5" fill={C.ink} opacity="0.12" className="nd-neo-shadow" />
        <g className="nd-neo-tail" style={{ transformOrigin: `${NEO_TAIL.pivot[0]}px ${NEO_TAIL.pivot[1]}px` }}>
          <path d={NEO_TAIL.d} stroke={C.ink} strokeWidth={11} strokeLinecap="round" fill="none" />
          <path d={NEO_TAIL.d} stroke={C.fur} strokeWidth={6} strokeLinecap="round" fill="none" />
        </g>
        {NEO_BODY.map(part)}
        <path d={NEO_COLLAR} stroke={C.ink} strokeWidth={8} strokeLinecap="round" fill="none" />
        <path d={NEO_COLLAR} stroke={C.collar} strokeWidth={4.5} strokeLinecap="round" fill="none" />
        <circle cx={NEO_TAG.cx + 1.5} cy={NEO_TAG.cy + 1.5} r={NEO_TAG.r} fill={C.tag} />
        <circle cx={NEO_TAG.cx} cy={NEO_TAG.cy} r={NEO_TAG.r} {...outline} />
        <path d={NEO_TAG_SPARK} fill={C.ink} />
        {ear(NEO_EAR_L, 'l')}{ear(NEO_EAR_R, 'r')}
        {NEO_HEAD.map(part)}
        <g className="nd-neo-eyes" style={{ transformOrigin: '50px 36px' }}>
          {NEO_EYES.map(([x, y], i) => (
            <g key={i}><circle cx={x} cy={y} r={3.8} fill={C.ink} /><circle cx={x + 1.2} cy={y - 1.3} r={1.2} fill="#fff" /></g>
          ))}
        </g>
        <path d={NEO_TONGUE} fill={C.tongue} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
        <path d={NEO_NOSE} fill={C.ink} />
        <path d={NEO_MOUTH} stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    </button>
  );
}
