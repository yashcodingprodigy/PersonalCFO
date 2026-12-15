// Launch intro (mobile port of web D-98): Neo's orb fills the screen with its rings spinning, each dream flies in,
// shows its name for ~1 s, then clips onto the rings with a little "gulp"; one fast spin; the orb shrinks up into the
// Home hero and the headline + numbers pop in with one shine. Once per app open, tap to skip, off for reduced motion.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Easing, Modal, Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Svg, { Ellipse } from 'react-native-svg';
import { C, FONT, KIND_ART, R } from '@/lib/theme';
import { Icon, Orb, Txt } from './ui';

let played = false;
const waiters: (() => void)[] = [];
/** True only the first time it's asked in this app process (and never when reduced motion is on — checked inside). */
export function shouldPlayIntro() { return !played; }
/** Run fn once the launch intro has finished (or after maxMs, in case Home never showed it). */
export function afterIntro(fn: () => void, maxMs = 12000) {
  if (played) return fn();
  let fired = false; const once = () => { if (!fired) { fired = true; fn(); } };
  waiters.push(once); setTimeout(once, maxMs);
}

type Dream = { id: string; name: string; kind?: string };

export function LaunchIntro({ dreams, ready, onDone, skipLabel = 'Tap to skip' }: { dreams: Dream[]; ready: boolean; onDone: () => void; skipLabel?: string }) {
  const { width: W, height: H } = Dimensions.get('window');
  const orb = Math.min(W * 0.42, 180);
  const rx = orb * 0.98, ry = orb * 0.32;
  const list = useMemo(() => dreams.slice(0, 5), [dreams]);

  const [visible, setVisible] = useState(true);
  const [current, setCurrent] = useState(-1);
  const [attached, setAttached] = useState(0);
  const done = useRef(false);

  const bg = useRef(new Animated.Value(1)).current;
  const slow = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const gulp = useRef(new Animated.Value(1)).current;
  const shrink = useRef(new Animated.Value(0)).current;
  const cardX = useRef(new Animated.Value(0)).current;
  const cardY = useRef(new Animated.Value(0)).current;
  const cardS = useRef(new Animated.Value(1)).current;
  const cardO = useRef(new Animated.Value(0)).current;
  const hint = useRef(new Animated.Value(0)).current;

  const finish = () => {
    if (done.current) return; done.current = true; played = true;
    setVisible(false); onDone();
    waiters.splice(0).forEach((f) => setTimeout(f, 600));
  };

  // Reduced motion → skip straight to the Home screen.
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then((r) => { if (r) finish(); }).catch(() => {}); }, []);

  // Rings spin slowly the whole time.
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(slow, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    Animated.timing(hint, { toValue: 1, duration: 400, delay: 900, useNativeDriver: true }).start();
    return () => loop.stop();
  }, []);

  // Wait for the brain (max ~2.5 s), then run the sequence.
  const [go, setGo] = useState(false);
  useEffect(() => { if (ready) setGo(true); const t = setTimeout(() => setGo(true), 2500); return () => clearTimeout(t); }, [ready]);

  useEffect(() => {
    if (!go || done.current) return;
    let cancelled = false;
    const run = (a: Animated.CompositeAnimation) => new Promise<void>((res) => a.start(() => res()));
    const slot = (i: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, list.length); return { x: Math.cos(a) * rx, y: Math.sin(a) * ry }; };

    (async () => {
      await new Promise((r) => setTimeout(r, 350));
      for (let i = 0; i < list.length && !cancelled; i++) {
        const from = [{ x: -W, y: -H * 0.25 }, { x: W, y: -H * 0.15 }, { x: 0, y: H * 0.6 }, { x: -W, y: H * 0.2 }, { x: W, y: H * 0.3 }][i % 5];
        cardX.setValue(from.x); cardY.setValue(from.y); cardS.setValue(0.8); cardO.setValue(0);
        setCurrent(i);
        // fly in to just above the orb, show the name
        await run(Animated.parallel([
          Animated.spring(cardX, { toValue: 0, useNativeDriver: true, friction: 8, tension: 50 }),
          Animated.spring(cardY, { toValue: -orb * 0.95, useNativeDriver: true, friction: 8, tension: 50 }),
          Animated.timing(cardO, { toValue: 1, duration: 220, useNativeDriver: true }),
          Animated.spring(cardS, { toValue: 1, useNativeDriver: true, friction: 6 }),
        ]));
        await new Promise((r) => setTimeout(r, 850));
        if (cancelled) return;
        // clip onto the ring
        const s = slot(i);
        await run(Animated.parallel([
          Animated.timing(cardX, { toValue: s.x, duration: 380, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(cardY, { toValue: s.y, duration: 380, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(cardS, { toValue: 0.15, duration: 380, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(cardO, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ]));
        setAttached(i + 1);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        await run(Animated.sequence([
          Animated.timing(gulp, { toValue: 1.12, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(gulp, { toValue: 1, friction: 4, useNativeDriver: true }),
        ]));
      }
      if (cancelled) return;
      setCurrent(-1);
      // one fast spin
      await run(Animated.timing(burst, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }));
      if (cancelled) return;
      // shrink up into the hero and let Home show through
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      await run(Animated.parallel([
        Animated.timing(shrink, { toValue: 1, duration: 560, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.timing(bg, { toValue: 0, duration: 560, delay: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]));
      if (!cancelled) finish();
    })();
    return () => { cancelled = true; };
  }, [go]);

  if (!visible) return null;
  const rotate = Animated.add(slow, burst).interpolate({ inputRange: [0, 2], outputRange: ['0deg', '720deg'] });
  const scale = Animated.multiply(gulp, shrink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }));
  const lift = shrink.interpolate({ inputRange: [0, 1], outputRange: [0, -H * 0.26] });
  const d = current >= 0 ? list[current] : null;
  const art = d ? KIND_ART[d.kind || 'experience'] || KIND_ART.experience : null;
  const ringBox = { width: rx * 2 + 24, height: rx * 2 + 24 };

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={finish}>
      <Pressable style={{ flex: 1 }} onPress={finish} accessibilityRole="button" accessibilityLabel={skipLabel}>
        <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.pine950, opacity: bg }} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
          <Animated.View style={{ alignItems: 'center', justifyContent: 'center', transform: [{ translateY: lift }, { scale }] }}>
            <Orb size={orb} />
            {/* rings + attached dreams */}
            <Animated.View style={{ position: 'absolute', ...ringBox, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-16deg' }, { rotate }] }}>
              <Svg width={ringBox.width} height={ringBox.height}>
                <Ellipse cx={ringBox.width / 2} cy={ringBox.height / 2} rx={rx} ry={ry} stroke={C.mint300} strokeOpacity={0.55} strokeWidth={2} fill="none" />
                <Ellipse cx={ringBox.width / 2} cy={ringBox.height / 2} rx={rx * 0.82} ry={ry * 1.9} stroke={C.mint400} strokeOpacity={0.25} strokeWidth={1.5} fill="none" />
              </Svg>
              {list.slice(0, attached).map((x, i) => {
                const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, list.length);
                const k = KIND_ART[x.kind || 'experience'] || KIND_ART.experience;
                return <View key={x.id} style={{ position: 'absolute', left: ringBox.width / 2 + Math.cos(a) * rx - 9, top: ringBox.height / 2 + Math.sin(a) * ry - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: k.from, borderWidth: 2, borderColor: C.white }} />;
              })}
            </Animated.View>
            {/* the dream that's flying in */}
            {d && art && (
              <Animated.View style={{ position: 'absolute', opacity: cardO, transform: [{ translateX: cardX }, { translateY: cardY }, { scale: cardS }] }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: R.pill, paddingVertical: 8, paddingLeft: 8, paddingRight: 18, maxWidth: W * 0.78, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
                  <LinearGradient colors={[art.from, art.to]} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={art.icon as any} size={22} color={C.white} />
                  </LinearGradient>
                  <Txt noTr numberOfLines={1} style={{ fontFamily: FONT.display, fontSize: 18, color: C.ink, flexShrink: 1 }}>{d.name}</Txt>
                </View>
              </Animated.View>
            )}
          </Animated.View>
        </View>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 54, left: 0, right: 0, alignItems: 'center', opacity: Animated.multiply(hint, bg) }}>
          <Txt noTr style={{ color: 'rgba(255,255,255,0.45)', fontSize: 13 }}>{skipLabel}</Txt>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

/** One shine sweep across its parent (put it inside a View with overflow: 'hidden'). */
export function ShineOnce({ play, width }: { play: boolean; width: number }) {
  const x = useRef(new Animated.Value(-1)).current;
  useEffect(() => {
    if (!play) return;
    x.setValue(-1);
    Animated.timing(x, { toValue: 1, duration: 1100, delay: 250, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
  }, [play]);
  if (!play) return null;
  const tx = x.interpolate({ inputRange: [-1, 1], outputRange: [-width * 0.6, width * 1.1] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: width * 0.45, transform: [{ translateX: tx }, { skewX: '-18deg' }] }}>
      <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
    </Animated.View>
  );
}
