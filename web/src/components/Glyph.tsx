// NeoDreams Glyphs — our own emoji set (brand rule D-91, brand/BRAND.md §8). Use these instead of OS emoji everywhere.
// Shapes come from the generated lib/glyphs.ts (brand/glyphs/build_glyphs.py) — never hand-draw a glyph here.
import { GLYPHS, GLYPH_INK, GLYPH_OFFSET, GLYPH_PALETTE, GLYPH_STROKE, type GlyphName } from '@/lib/glyphs';

export type { GlyphName } from '@/lib/glyphs';

type Tone = 'light' | 'dark' | 'current';

/** `tone`: light = ink outline on light surfaces (default) · dark = paper outline on pine/dark · current = follows text colour. */
export function Glyph({ name, size = 20, tone = 'light', className = '', title, style }: {
  name: GlyphName; size?: number; tone?: Tone; className?: string; title?: string; style?: React.CSSProperties;
}) {
  const g = GLYPHS[name];
  if (!g) return null;
  const ink = tone === 'current' ? 'currentColor' : GLYPH_INK[tone];
  const acc = (k?: string) => GLYPH_PALETTE[(k || g.a) as keyof typeof GLYPH_PALETTE];
  const off = `translate(${GLYPH_OFFSET} ${GLYPH_OFFSET})`;
  const line = { stroke: ink, strokeWidth: GLYPH_STROKE, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={`inline-block shrink-0 align-[-0.18em] ${className}`}
      style={style} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {g.h?.map((d, i) => <path key={`h${i}`} d={d} transform={off} stroke={acc()} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
      {g.s?.map(([d, c], i) => <path key={`s${i}`} d={d} fill={acc(c)} />)}
      {g.b?.map(([d, c], i) => (
        <g key={`b${i}`}>
          <path d={d} transform={off} fill={acc(c)} />
          <path d={d} {...line} />
        </g>
      ))}
      {g.l?.map((d, i) => <path key={`l${i}`} d={d} {...line} />)}
      {g.d?.map((d, i) => <path key={`d${i}`} d={d} fill={ink} />)}
    </svg>
  );
}

/** A glyph sitting on a soft tinted tile (continuous corners) — for list rows, cards and empty states. */
export function GlyphTile({ name, size = 40, tone = 'light', className = '' }: { name: GlyphName; size?: number; tone?: Tone; className?: string }) {
  const g = GLYPHS[name];
  const tint = g ? GLYPH_PALETTE[g.a] : '#4ECCAE';
  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size, borderRadius: size * 0.3, background: `${tint}26` }}>
      <Glyph name={name} size={Math.round(size * 0.62)} tone={tone} />
    </span>
  );
}
