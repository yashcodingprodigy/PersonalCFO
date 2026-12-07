// The NeoDreams logo (brand rule D-82 — see brand/BRAND.md). Draw it ONLY from BRAND_MARK: never redraw,
// recolour, stretch or fade it. Change the logo in brand/logo/build_logo.py, which regenerates brandMark.ts.
import React from 'react';
import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { BRAND_MARK as B } from '@/lib/brandMark';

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

/** The generated outlined lockup (same as brand/logo/neodreams-lockup-*.svg). `height` = tile height in pt. */
export function BrandLockup({ height = 32, dark = false }: { height?: number; dark?: boolean }) {
  const L = B.lockup;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="NeoDreams">
      <Svg width={(height * L.width) / L.height} height={height} viewBox={`0 0 ${L.width} ${L.height}`}>
        <Path d={B.tile} fill={B.colors.pine} />
        {B.bars.map((d, i) => <Path key={i} d={d} fill={B.ramp.dark[i]} />)}
        <Path d={B.sparkPath} fill={B.spark.dark} />
        {dark && <Path d={B.tile} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={2} />}
        <Path d={L.neo} fill={dark ? '#FFFFFF' : B.colors.pine} />
        <Path d={L.dreams} fill={dark ? B.colors.mint : B.colors.pine} />
      </Svg>
    </View>
  );
}
