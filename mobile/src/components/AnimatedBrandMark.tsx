// Animated NeoDreams logo for the native app (D-83). Same timing as brand/logo/animation and web AnimatedLogo:
// tile fades in → bars grow up from the baseline one after another (tiny overshoot) → spark pops and twinkles.
//   <AnimatedBrandMark />                 intro, then a twinkle every 3 s
//   <AnimatedBrandMark mode="loader" />   loading spinner (bars dip in a wave)
//   <AnimatedBrandMark mode="idle" />     static mark, spark twinkles
// Uses the native driver (transform + opacity only). Respects the system "Reduce motion" setting.
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BRAND_MARK as B } from '@/lib/brandMark';

const IOS = Easing.bezier(0.32, 0.72, 0, 1);
const BAR_CX = [27, 48.5, 70];          // bar centres on the 100-grid (from brand tokens geometry)
const BASELINE = 83;
const t = (v: Animated.Value, toValue: number, duration: number, delay = 0) =>
  Animated.timing(v, { toValue, duration, delay, easing: IOS, useNativeDriver: true });

export function AnimatedBrandMark({ size = 72, mode = 'intro', dark = false }: { size?: number; mode?: 'intro' | 'idle' | 'loader'; dark?: boolean }) {
  const intro = mode === 'intro';
  const tileO = useRef(new Animated.Value(intro ? 0 : 1)).current;
  const tileS = useRef(new Animated.Value(intro ? 0.92 : 1)).current;
  const bars = useRef([0, 1, 2].map(() => new Animated.Value(intro ? 0 : 1))).current;
  const spark = useRef(new Animated.Value(intro ? 0 : 1)).current;
  const rot = useRef(new Animated.Value(intro ? -60 : 0)).current;
  const [reduce, setReduce] = useState(false);

  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {}); }, []);

  useEffect(() => {
    if (reduce) { [tileO, tileS, spark, ...bars].forEach((v) => v.setValue(1)); rot.setValue(0); return; }
    const twinkle = Animated.loop(Animated.sequence([
      Animated.parallel([t(spark, 0.85, 100), t(rot, 0, 100)]),
      Animated.parallel([t(spark, 1.12, 117), t(rot, 12, 117)]),
      Animated.parallel([t(spark, 1, 150), t(rot, 0, 150)]),
      Animated.delay(2633),
    ]));
    let anim: Animated.CompositeAnimation;
    if (mode === 'loader') {
      const wave = (v: Animated.Value, d: number) => Animated.loop(Animated.sequence([
        Animated.delay(d), t(v, 0.55, 200), t(v, 1, 200), Animated.delay(800 - d),
      ]));
      const tw = Animated.loop(Animated.sequence([
        Animated.delay(500), Animated.parallel([t(spark, 1.25, 167), t(rot, 15, 167)]), Animated.parallel([t(spark, 1, 200), t(rot, 0, 200)]), Animated.delay(333),
      ]));
      anim = Animated.parallel([wave(bars[0], 0), wave(bars[1], 133), wave(bars[2], 267), tw]);
    } else if (mode === 'idle') {
      anim = twinkle;
    } else {
      anim = Animated.sequence([
        Animated.parallel([
          t(tileO, 1, 150), t(tileS, 1, 200),
          ...bars.map((v, i) => Animated.sequence([Animated.delay(150 + i * 83), t(v, 1.06, 303), t(v, 1, 130)])),
          Animated.sequence([Animated.delay(600), Animated.parallel([t(spark, 1.15, 183), t(rot, 0, 183)]), t(spark, 1, 117)]),
        ]),
        Animated.delay(100),
        twinkle,
      ]);
    }
    anim.start();
    return () => anim.stop();
  }, [mode, reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const layer = (children: React.ReactNode) => (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>{children}</Svg>
  );
  const spin = rot.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] });

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole={mode === 'loader' ? 'progressbar' : 'image'} accessibilityLabel="NeoDreams">
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: tileO, transform: [{ scale: tileS }] }]}>
        {layer(<>
          <Path d={B.tile} fill={B.colors.pine} />
          {dark && <Path d={B.tile} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={size < 48 ? 2 : 1} />}
        </>)}
      </Animated.View>
      {B.bars.map((d, i) => (
        <Animated.View key={i} style={[StyleSheet.absoluteFill, { transformOrigin: `${BAR_CX[i]}% ${BASELINE}%`, transform: [{ scaleY: bars[i] }] }]}>
          {layer(<Path d={d} fill={B.ramp.dark[i]} />)}
        </Animated.View>
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: '70% 22%', transform: [{ rotate: spin }, { scale: spark }] }]}>
        {layer(<Path d={B.sparkPath} fill={B.spark.dark} />)}
      </Animated.View>
    </View>
  );
}
