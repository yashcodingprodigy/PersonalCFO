// The NeoDreams logo (brand rule D-82 — see brand/BRAND.md). Draw it ONLY from BRAND_MARK: never redraw,
// recolour, stretch or fade it. Change the logo in brand/logo/build_logo.py, which regenerates brandMark.ts.
import React from 'react';
import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { BRAND_MARK as B } from '@/lib/brandMark';
import { FONT } from '@/lib/theme';
import { Txt } from './ui';

/** The mark on its pine tile. `dark` = sitting on a pine background → 12% white hairline. Spark dropped only below 20 px. */
export function BrandMark({ size = 32, dark = false }: { size?: number; dark?: boolean }) {
  const small = size < 20;
  const t = small ? `translate(${B.favicon.dx} ${B.favicon.dy}) scale(${B.favicon.scale})` : undefined;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={B.tile} fill={B.colors.pine} />
      <G transform={t}>
        {B.bars.map((d, i) => <Path key={i} d={d} fill={B.ramp.dark[i]} />)}
        {!small && <Path d={B.sparkPath} fill={B.spark.dark} />}
      </G>
      {dark && <Path d={B.tile} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={size < 48 ? 2 : 1} />}
    </Svg>
  );
}

/** Mark + "Neo" (bold) + "Dreams" (display italic, 1.04×). Mark = 1.5× text, gap = 0.5× text. */
export function BrandLockup({ size = 20, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.5 }} accessible accessibilityLabel="NeoDreams">
      <BrandMark size={Math.round(size * 1.5)} dark={dark} />
      <Txt noTr style={{ fontSize: size, fontWeight: '800', letterSpacing: -0.4, color: dark ? '#FFFFFF' : B.colors.pine }}>
        Neo<Txt noTr style={{ fontFamily: FONT.display, fontStyle: 'italic', fontSize: size * 1.04, color: dark ? B.colors.mint : B.colors.pine }}>Dreams</Txt>
      </Txt>
    </View>
  );
}
