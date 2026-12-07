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
 * UI lockup: mark + "Neo" (Manrope 800) + "Dreams" (Fraunces italic 500, 1.04× size).
 * Mark = 1.5× the text size; gap = 0.5× the text size. On dark backgrounds "Neo" is white and "Dreams" is mint #4ECCAE.
 */
export function Wordmark({ dark = false, size = 'md', plus = false }: { dark?: boolean; size?: 'sm' | 'md' | 'lg'; plus?: boolean }) {
  const px = size === 'lg' ? 24 : size === 'sm' ? 16 : 18;
  return (
    <span className="inline-flex items-center" style={{ gap: px * 0.5, fontSize: px, lineHeight: 1 }}>
      <LogoMark size={Math.round(px * 1.5)} dark={dark} />
      <span className="inline-flex items-baseline" style={{ color: dark ? '#FFFFFF' : B.colors.pine }}>
        <span className="font-sans" style={{ fontWeight: 800, letterSpacing: '-0.02em' }}>Neo</span>
        <span className="font-display italic" style={{ fontWeight: 500, fontSize: '1.04em', marginLeft: '0.04em', color: dark ? B.colors.mint : B.colors.pine }}>Dreams</span>
        {plus && <span className="ml-1.5 self-center rounded bg-mint-500 text-pine-950 text-[10px] font-extrabold leading-none px-1.5 py-0.5 not-italic">PLUS</span>}
      </span>
    </span>
  );
}
