'use client';
// Animated NeoDreams logo (D-83). Bars grow up from the baseline, then the spark pops and twinkles.
// Same timing as brand/logo/animation (Lottie, animated SVG, videos). Pure CSS — no animation library.
//   <AnimatedLogo />                       mark, intro then a twinkle every 3 s
//   <AnimatedLogo mode="loader" />         loading spinner (bars dip in a wave, spark twinkles)
//   <AnimatedLogo mode="idle" />           static mark, spark twinkles every 3 s
//   <AnimatedLogo lockup dark height={48}/> mark + wordmark slides in
//   replayKey={n}                          change it to play the intro again
import { BRAND_MARK as B } from '@/lib/brandMark';

export function AnimatedLogo({ mode = 'intro', size = 64, lockup = false, dark = false, height, once = false, replayKey, className = '', label = 'NeoDreams' }: {
  mode?: 'intro' | 'idle' | 'loader'; size?: number; lockup?: boolean; dark?: boolean; height?: number; once?: boolean;
  replayKey?: string | number; className?: string; label?: string;
}) {
  const L = B.lockup;
  const h = height ?? size;
  const w = lockup ? (h * L.width) / L.height : h;
  return (
    <svg key={replayKey} width={w} height={h} viewBox={`0 0 ${lockup ? L.width : 100} 100`} role={mode === 'loader' ? 'progressbar' : 'img'} aria-label={label}
      className={`nd-anim nd-${mode} ${once ? 'nd-once' : ''} ${className}`} style={{ display: 'block', overflow: 'visible' }} shapeRendering="geometricPrecision">
      <g className="nd-tile">
        <path d={B.tile} fill={B.colors.pine} />
        {dark && <path d={B.tile} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={h < 48 ? 2 : 1} />}
      </g>
      {B.bars.map((d, i) => <path key={i} className={`nd-bar nd-b${i + 1}`} d={d} fill={B.ramp.dark[i]} />)}
      <path className="nd-spark" d={B.sparkPath} fill={B.spark.dark} />
      {lockup && (
        <g className="nd-word">
          <path d={L.neo} fill={dark ? '#FFFFFF' : B.colors.pine} />
          <path d={L.dreams} fill={dark ? B.colors.mint : B.colors.pine} />
        </g>
      )}
    </svg>
  );
}
