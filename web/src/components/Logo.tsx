// The NeoDreams logo (brand rule D-82 — see brand/BRAND.md). Draw it ONLY from BRAND_MARK: never redraw,
// recolour, stretch, add effects or use opacity on it. Change the logo in brand/logo/build_logo.py instead.
import { BRAND_MARK as B } from '@/lib/brandMark';

type Variant = 'tile' | 'plain-dark' | 'plain-light' | 'mono-black' | 'mono-white';

/**
 * The mark. Default = the pine tile, which works on any background.
 * `dark` = the tile is sitting on a pine/dark background → adds the 12% white hairline so its edge stays visible.
 * Only below 20 px is the spark dropped and the bars enlarged (the 16 px favicon rule) — every UI size shows the spark.
 */
export function LogoMark({ size = 32, dark = false, variant = 'tile', title }: { size?: number; dark?: boolean; variant?: Variant; title?: string }) {
  const small = size < 20 && variant === 'tile';
  const ramp = variant === 'plain-light' ? B.ramp.light : variant === 'mono-black' ? ['#000000', '#000000', '#000000'] : variant === 'mono-white' ? ['#FFFFFF', '#FFFFFF', '#FFFFFF'] : B.ramp.dark;
  const spark = variant === 'plain-light' ? B.spark.light : variant === 'mono-black' ? '#000000' : variant === 'mono-white' ? '#FFFFFF' : B.spark.dark;
  const t = small ? `translate(${B.favicon.dx} ${B.favicon.dy}) scale(${B.favicon.scale})` : undefined;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      shapeRendering="geometricPrecision" style={{ flexShrink: 0, display: 'block' }}>
      {variant === 'tile' && <path d={B.tile} fill={B.colors.pine} />}
      <g transform={t}>
        {B.bars.map((d, i) => <path key={i} d={d} fill={ramp[i]} />)}
        {!small && <path d={B.sparkPath} fill={spark} />}
      </g>
      {variant === 'tile' && dark && <path d={B.tile} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={size < 48 ? 2 : 1} />}
    </svg>
  );
}

/**
 * The lockup = the generated, outlined lockup (same geometry as brand/logo/neodreams-lockup-*.svg): tile + "Neo"
 * (Manrope 800) + "Dreams" (Fraunces italic). Never retype the wordmark in CSS fonts next to the mark.
 * On dark: "Neo" white, "Dreams" mint #4ECCAE, tile hairline. On light: both pine #0B2F2A.
 */
export function Wordmark({ dark = false, size = 'md', plus = false, height }: { dark?: boolean; size?: 'sm' | 'md' | 'lg'; plus?: boolean; height?: number }) {
  const h = height ?? (size === 'lg' ? 44 : size === 'sm' ? 30 : 36);
  const L = B.lockup;
  const w = (h * L.width) / L.height;
  return (
    <span className="inline-flex items-center gap-2" style={{ lineHeight: 0 }}>
      <svg width={w} height={h} viewBox={`0 0 ${L.width} ${L.height}`} role="img" aria-label="NeoDreams" shapeRendering="geometricPrecision" style={{ display: 'block', flexShrink: 0 }}>
        <path d={B.tile} fill={B.colors.pine} />
        {B.bars.map((d, i) => <path key={i} d={d} fill={B.ramp.dark[i]} />)}
        <path d={B.sparkPath} fill={B.spark.dark} />
        {dark && <path d={B.tile} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={h < 48 ? 2 : 1} />}
        <path d={L.neo} fill={dark ? '#FFFFFF' : B.colors.pine} />
        <path d={L.dreams} fill={dark ? B.colors.mint : B.colors.pine} />
      </svg>
      {plus && <span className="rounded bg-mint-500 text-pine-950 text-[10px] font-extrabold leading-none px-1.5 py-1">PLUS</span>}
    </span>
  );
}
