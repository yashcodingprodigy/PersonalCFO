// Neo the dog (D-91) — our mascot, drawn from lib/neoMascot.ts (same geometry as the web).
// Idle: tail wags, eyes blink. `cheer` (a changing number) makes him hop. Tap → hop + a speech bubble + a light haptic.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Tiny } from '@/components/ui';
import {
  NEO_BODY, NEO_COLLAR, NEO_COLORS as C, NEO_EAR_L, NEO_EAR_R, NEO_EYES, NEO_HEAD, NEO_LINES, NEO_MOUTH, NEO_NOSE,
  NEO_OFFSET, NEO_STROKE, NEO_TAG, NEO_TAG_SPARK, NEO_TAIL, NEO_TONGUE,
} from '@/lib/neoMascot';

export function NeoMascot({ size = 64, cheer = 0, talk = true }: { size?: number; cheer?: number; talk?: boolean }) {
  const wag = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const [blink, setBlink] = useState(false);
  const [line, setLine] = useState<string | null>(null);

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(wag, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(wag, { toValue: 0, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    const b = setInterval(() => { setBlink(true); setTimeout(() => setBlink(false), 140); }, 4200);
    return () => { loop.stop(); clearInterval(b); };
  }, [wag]);

  const doHop = () => {
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 230, easing: Easing.bezier(0.32, 0.72, 0, 1), useNativeDriver: true }),
      Animated.spring(hop, { toValue: 0, friction: 4, tension: 140, useNativeDriver: true }),
    ]).start();
  };
  useEffect(() => { if (cheer) doHop(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [cheer]);
  useEffect(() => { if (!line) return; const t = setTimeout(() => setLine(null), 2600); return () => clearTimeout(t); }, [line]);

  const tailRot = wag.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '16deg'] });
  const lift = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.22] });
  const ink = { stroke: C.ink, strokeWidth: NEO_STROKE, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const, fill: 'none' };
  const off = `translate(${NEO_OFFSET} ${NEO_OFFSET})`;
  const part = (p: { d: string; fill: keyof typeof C; outline?: boolean }, i: number) => (
    <G key={i}>
      <Path d={p.d} transform={p.outline ? off : undefined} fill={C[p.fill]} />
      {p.outline ? <Path d={p.d} {...ink} /> : null}
    </G>
  );

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Neo, the NeoDreams dog" hitSlop={6}
      onPress={() => { doHop(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); if (talk) setLine(NEO_LINES[Math.floor(Math.random() * NEO_LINES.length)]); }}
      style={{ width: size, height: size }}>
      {line ? (
        <View pointerEvents="none" style={{ position: 'absolute', bottom: size + 4, left: size / 2 - 80, width: 160, alignItems: 'center', zIndex: 5 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 14, borderCurve: 'continuous', paddingHorizontal: 10, paddingVertical: 6, shadowColor: '#1A2421', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 }}>
            <Tiny noTr style={{ fontWeight: '800', color: '#0B2F2A', textAlign: 'center' }}>{line}</Tiny>
          </View>
        </View>
      ) : null}
      <Animated.View style={{ width: size, height: size, transform: [{ translateY: lift }] }}>
        <Animated.View style={{ position: 'absolute', width: size, height: size, transformOrigin: `${NEO_TAIL.pivot[0]}% ${NEO_TAIL.pivot[1]}%`, transform: [{ rotate: tailRot }] }}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Path d={NEO_TAIL.d} stroke={C.ink} strokeWidth={11} strokeLinecap="round" fill="none" />
            <Path d={NEO_TAIL.d} stroke={C.fur} strokeWidth={6} strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
          <Ellipse cx={50} cy={96} rx={24} ry={3.5} fill={C.ink} opacity={0.12} />
          {NEO_BODY.map(part)}
          <Path d={NEO_COLLAR} stroke={C.ink} strokeWidth={8} strokeLinecap="round" fill="none" />
          <Path d={NEO_COLLAR} stroke={C.collar} strokeWidth={4.5} strokeLinecap="round" fill="none" />
          <Circle cx={NEO_TAG.cx + 1.5} cy={NEO_TAG.cy + 1.5} r={NEO_TAG.r} fill={C.tag} />
          <Circle cx={NEO_TAG.cx} cy={NEO_TAG.cy} r={NEO_TAG.r} {...ink} />
          <Path d={NEO_TAG_SPARK} fill={C.ink} />
          {[NEO_EAR_L, NEO_EAR_R].map((e, i) => (
            <G key={`e${i}`}><Path d={e.d} transform={off} fill={C.furDark} /><Path d={e.d} {...ink} /></G>
          ))}
          {NEO_HEAD.map(part)}
          {NEO_EYES.map(([x, y], i) => blink
            ? <Path key={`y${i}`} d={`M${x - 3.5} ${y}H${x + 3.5}`} stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />
            : <G key={`y${i}`}><Circle cx={x} cy={y} r={3.8} fill={C.ink} /><Circle cx={x + 1.2} cy={y - 1.3} r={1.2} fill="#fff" /></G>)}
          <Path d={NEO_TONGUE} fill={C.tongue} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
          <Path d={NEO_NOSE} fill={C.ink} />
          <Path d={NEO_MOUTH} stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}
