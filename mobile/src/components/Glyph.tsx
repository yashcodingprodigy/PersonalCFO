// NeoDreams Glyphs — our own emoji set (brand rule D-91, brand/BRAND.md §8). Use these instead of OS emoji everywhere.
// Shapes come from the generated lib/glyphs.ts (brand/glyphs/build_glyphs.py) — never hand-draw a glyph here.
import React from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { GLYPHS, GLYPH_INK, GLYPH_OFFSET, GLYPH_PALETTE, GLYPH_STROKE, type GlyphName } from '@/lib/glyphs';

export type { GlyphName } from '@/lib/glyphs';

/** `tone`: light = ink outline on light surfaces (default) · dark = paper outline on pine/dark surfaces. */
export function Glyph({ name, size = 20, tone = 'light', ink: inkOverride, style }: {
  name: GlyphName; size?: number; tone?: 'light' | 'dark'; ink?: string; style?: ViewStyle;
}) {
  const g = GLYPHS[name];
  if (!g) return null;
  const ink = inkOverride || GLYPH_INK[tone];
  const acc = (k?: string) => GLYPH_PALETTE[(k || g.a) as keyof typeof GLYPH_PALETTE];
  const off = `translate(${GLYPH_OFFSET} ${GLYPH_OFFSET})`;
  return (
    <View style={[{ width: size, height: size }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        {g.h?.map((d, i) => <Path key={`h${i}`} d={d} transform={off} stroke={acc()} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
        {g.s?.map(([d, c], i) => <Path key={`s${i}`} d={d} fill={acc(c)} />)}
        {g.b?.map(([d, c], i) => (
          <G key={`b${i}`}>
            <Path d={d} transform={off} fill={acc(c)} />
            <Path d={d} stroke={ink} strokeWidth={GLYPH_STROKE} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </G>
        ))}
        {g.l?.map((d, i) => <Path key={`l${i}`} d={d} stroke={ink} strokeWidth={GLYPH_STROKE} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
        {g.d?.map((d, i) => <Path key={`d${i}`} d={d} fill={ink} />)}
      </Svg>
    </View>
  );
}

/** A glyph on a soft tinted tile (continuous corners) — list rows, cards, empty states. */
export function GlyphTile({ name, size = 40, tone = 'light' }: { name: GlyphName; size?: number; tone?: 'light' | 'dark' }) {
  const g = GLYPHS[name];
  const tint = g ? GLYPH_PALETTE[g.a] : '#4ECCAE';
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, borderCurve: 'continuous', backgroundColor: `${tint}26`, alignItems: 'center', justifyContent: 'center' }}>
      <Glyph name={name} size={Math.round(size * 0.62)} tone={tone} />
    </View>
  );
}
