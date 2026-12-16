// "Money Quest" (native, D-60 → D-85 → D-91) — the action plan as a game path through five money worlds:
// Safety Net → Protection → Tax Saver → Wealth Builder → Financial Freedom. Each world is a painted scene (sky, sun,
// hills, floating glyphs). Gestures: swipe the path sideways, tap a world chip to fly there, tap a level to open it
// (light haptic), long-press a level to peek at it. Clearing a level plays our Lottie burst.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import LottieView from 'lottie-react-native';
import * as Haptics from 'expo-haptics';
import { C } from '@/lib/theme';
import { Txt, Tiny } from '@/components/ui';
import { Glyph, GlyphTile } from '@/components/Glyph';
import type { Reward } from '@/components/ScratchCard';
import { PER_WORLD, QUEST_WORLDS, buildLevels, worldOf, type Level, type QuestWorld } from '@/lib/questWorlds';

export { buildLevels };
export type { Level };

const GAP = 96, H = 260, AMP = 54, R = 24, LEFT = 60;
const LEVELUP = require('../../assets/lottie/levelup.json');
const CONFETTI = require('../../assets/lottie/confetti.json');

export function LevelMap({ actions, onPick, rewards = [], onOpenReward, celebrate = 0 }: {
  actions: any[]; onPick: (id: string) => void; rewards?: Reward[]; onOpenReward?: (r: Reward) => void; celebrate?: number;
}) {
  const levels = useMemo(() => buildLevels(actions), [actions]);
  const current = levels.find((l) => !l.done);
  const done = levels.filter((l) => l.done).length;
  const xpDone = Math.round(levels.reduce((s, l) => s + l.points * (l.done ? 1 : l.progress || 0), 0));   // D-100: part-done moves earn part of their points
  const xpAll = levels.reduce((s, l) => s + l.points, 0) || 1;
  const byLevel = useMemo(() => new Map(rewards.map((r) => [r.level, r])), [rewards]);
  const unscratched = rewards.filter((r) => r.status === 'new');
  const worldCount = Math.max(1, Math.ceil(levels.length / PER_WORLD));
  const width = Math.max(levels.length, 1) * GAP + LEFT * 2;
  const pos = (n: number) => ({ x: LEFT + (n - 1) * GAP, y: H / 2 + 6 + Math.sin((n - 1) * 1.1) * AMP });
  const pts = levels.map((l) => pos(l.n));
  const seg = (k: number) => pts.slice(0, k).reduce((d, p, i) => {
    if (i === 0) return `M${p.x},${p.y}`;
    const q = pts[i - 1]; const mx = (q.x + p.x) / 2;
    return `${d} C${mx},${q.y} ${mx},${p.y} ${p.x},${p.y}`;
  }, '');
  const scroll = useRef<any>(null);
  const [viewW, setViewW] = useState(340);
  const [peek, setPeek] = useState<Level | null>(null);
  const [burst, setBurst] = useState(0);
  const [rain, setRain] = useState(0);
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 800, useNativeDriver: true }),
    ]));
    loop.start(); return () => loop.stop();
  }, [pulse]);
  const flyTo = (x: number) => scroll.current?.scrollTo({ x: Math.max(0, x - viewW / 2), animated: true });
  useEffect(() => {
    if (current) setTimeout(() => flyTo(pos(current.n).x), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, levels.length, viewW]);
  useEffect(() => {
    if (!celebrate) return;
    setBurst((b) => b + 1);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (done > 0 && done % PER_WORLD === 0) setRain((r) => r + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrate]);

  const levelNo = current ? current.n : levels.length;
  const world = worldOf(Math.max(1, levelNo));
  const bob = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const toGolden = current ? PER_WORLD - ((current.n - 1) % PER_WORLD) : 0;
  const curP = current ? pos(current.n) : null;

  return (
    <View style={{ borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: C.white, borderWidth: 1, borderColor: C.paper200 }}>
      {/* Header in the current world's colours */}
      <View style={{ backgroundColor: world.node[2], padding: 16 }}>
        <View style={{ position: 'absolute', right: -10, bottom: -6, opacity: 0.22 }}>
          <Svg width={150} height={90} viewBox="0 0 170 120"><Path d="M0 120 L50 40 L80 80 L110 20 L170 120Z" fill="#fff" /></Svg>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Tiny style={{ color: 'rgba(255,255,255,.75)', fontWeight: '800', letterSpacing: 2 }}>MONEY QUEST</Tiny>
            <Txt style={{ color: C.white, fontSize: 30, fontWeight: '800', marginTop: 2 }}>{current ? `Level ${levelNo}` : levels.length ? 'Quest complete!' : 'Level 1'}</Txt>
            <View style={{ alignSelf: 'flex-start', marginTop: 6, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Glyph name={world.glyph} size={16} />
              <Tiny noTr style={{ color: world.ink, fontWeight: '800' }}>{world.name}</Tiny>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt noTr style={{ color: C.white, fontSize: 22, fontWeight: '800' }}>{`${done}/${levels.length}`}</Txt>
            <Tiny style={{ color: 'rgba(255,255,255,.75)' }}>levels cleared</Tiny>
          </View>
        </View>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: 'rgba(0,0,0,.18)', marginTop: 12, overflow: 'hidden' }}>
          <View style={{ height: 10, borderRadius: 5, width: `${Math.max(3, Math.round((xpDone / xpAll) * 100))}%`, backgroundColor: '#FFB547' }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, gap: 8 }}>
          <Tiny noTr style={{ color: 'rgba(255,255,255,.85)' }}>{`${xpDone} / ${xpAll} score points`}</Tiny>
          {current ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Glyph name="trophy" size={14} tone="dark" />
              <Tiny noTr style={{ color: 'rgba(255,255,255,.85)' }}>{`Golden card in ${toGolden}`}</Tiny>
            </View>
          ) : null}
        </View>
        {unscratched.length > 0 && (
          <Pressable onPress={() => onOpenReward?.(unscratched[0])} accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: 16, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 10, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Animated.View style={{ transform: [{ translateY: bob }] }}><Glyph name="ticket" size={30} /></Animated.View>
            <View style={{ flex: 1 }}>
              <Txt style={{ fontWeight: '800', color: C.pine950 }}>{`${unscratched.length} scratch card${unscratched.length > 1 ? 's' : ''} waiting`}</Txt>
              <Tiny style={{ color: C.pine900 }}>Tap to scratch</Tiny>
            </View>
            <Txt noTr style={{ color: C.pine950, fontWeight: '800' }}>→</Txt>
          </Pressable>
        )}
      </View>

      {/* World chips */}
      {levels.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 10, paddingVertical: 8 }} style={{ backgroundColor: C.paper50, borderBottomWidth: 1, borderBottomColor: C.paper100 }}>
          {QUEST_WORLDS.slice(0, worldCount).map((w, i) => {
            const first = i * PER_WORLD + 1, last = Math.min(levels.length, first + PER_WORLD - 1);
            const cleared = levels.filter((l) => l.n >= first && l.n <= last && l.done).length;
            const here = w.key === world.key;
            return (
              <Pressable key={w.key} onPress={() => { Haptics.selectionAsync().catch(() => {}); flyTo((pos(first).x + pos(last).x) / 2); }} accessibilityRole="tab" accessibilityState={{ selected: here }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, paddingRight: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: here ? C.white : 'transparent', opacity: here ? 1 : 0.75, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <Glyph name={w.glyph} size={18} />
                <Tiny noTr style={{ fontWeight: '800', color: w.ink }}>{`${w.name} ${cleared}/${last - first + 1}`}</Tiny>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {levels.length ? (
        <View onLayout={(e) => setViewW(e.nativeEvent.layout.width)}>
          <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast">
            <View style={{ width, height: H }}>
              {Array.from({ length: worldCount }).map((_, w) => {
                const left = w === 0 ? 0 : pos(w * PER_WORLD + 1).x - GAP / 2;
                const right = w === worldCount - 1 ? width : pos(Math.min(levels.length, w * PER_WORLD + PER_WORLD)).x + GAP / 2;
                return <WorldScene key={w} world={QUEST_WORLDS[Math.min(QUEST_WORLDS.length - 1, w)]} left={left} width={right - left} seed={w}
                  roadY={(x) => H / 2 + 6 + Math.sin(((left + x - LEFT) / GAP) * 1.1) * AMP} />;
              })}
              <Svg width={width} height={H} style={{ position: 'absolute' }}>
                <Defs>
                  <LinearGradient id="road" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#FFB547" /><Stop offset="1" stopColor="#FF7A5C" /></LinearGradient>
                </Defs>
                <Path d={seg(pts.length)} stroke="#1A2421" strokeWidth={26} fill="none" strokeLinecap="round" />
                <Path d={seg(pts.length)} stroke="#FFF8EC" strokeWidth={21} fill="none" strokeLinecap="round" />
                <Path d={seg(pts.length)} stroke="#E9DFC9" strokeWidth={3} strokeDasharray="2 13" fill="none" strokeLinecap="round" />
                <Path d={seg(Math.max(1, done + (current ? 1 : 0)))} stroke="url(#road)" strokeWidth={11} fill="none" strokeLinecap="round" />
              </Svg>
              {levels.map((l) => (
                <LevelNode key={l.id} l={l} p={pos(l.n)} cur={current?.id === l.id} world={worldOf(l.n)} card={byLevel.get(l.n)} bob={bob}
                  onPick={(id) => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); onPick(id); }}
                  onPeek={(lv) => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); setPeek(lv); }}
                  onOpenReward={onOpenReward} />
              ))}
              {curP ? (
                <Animated.View pointerEvents="none" style={{ position: 'absolute', left: curP.x - 50, width: 100, alignItems: 'center', top: curP.y < H / 2 ? curP.y + 36 : curP.y - 62, transform: [{ translateY: bob }] }}>
                  <View style={{ backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, shadowColor: '#1A2421', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 }}>
                    <Tiny noTr style={{ fontWeight: '800', fontSize: 10, letterSpacing: 1, color: C.pine800 }}>YOU ARE HERE</Tiny>
                  </View>
                </Animated.View>
              ) : null}
              {burst > 0 && curP ? (
                <LottieView key={`b${burst}`} source={LEVELUP} autoPlay loop={false} style={{ position: 'absolute', width: 220, height: 220, left: curP.x - 110, top: curP.y - 110 }} />
              ) : null}
            </View>
          </ScrollView>
          {rain > 0 ? <LottieView key={`r${rain}`} source={CONFETTI} autoPlay loop={false} resizeMode="cover" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
          {peek ? (
            <Pressable onPress={() => setPeek(null)} style={{ position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: C.white, borderRadius: 16, borderCurve: 'continuous', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#1A2421', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
              <Glyph name={peek.done ? 'star' : peek.n % PER_WORLD === 0 ? 'trophy' : 'gift'} size={28} />
              <View style={{ flex: 1 }}>
                <Tiny noTr style={{ fontWeight: '800', letterSpacing: 1 }}>{`LEVEL ${peek.n}${peek.done ? ' · DONE' : ''}`}</Tiny>
                <Txt noTr style={{ fontWeight: '700', color: C.ink }}>{peek.title}</Txt>
              </View>
              <Pressable onPress={() => { const id = peek.id; setPeek(null); onPick(id); }} hitSlop={8}><Txt style={{ color: C.pine700, fontWeight: '800' }}>Open →</Txt></Pressable>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={{ alignItems: 'center', padding: 18, gap: 6 }}>
          <GlyphTile name="compass" size={56} />
          <Tiny style={{ textAlign: 'center' }}>Your levels appear here as NeoDreams finds steps for you.</Tiny>
        </View>
      )}
      {current ? (
        <Pressable onPress={() => onPick(current.id)} style={{ padding: 14, borderTopWidth: 1, borderTopColor: C.paper100, backgroundColor: C.paper50 }}>
          <Tiny noTr style={{ fontWeight: '800', letterSpacing: 1.5 }}>{`NEXT UP · LEVEL ${current.n}`}</Tiny>
          <Txt style={{ fontWeight: '700', color: C.ink, marginTop: 2 }}>{`${current.title} →`}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
            <Tiny noTr>{`+${current.points} score points · wins a`}</Tiny>
            <Glyph name={current.n % PER_WORLD === 0 ? 'trophy' : 'ticket'} size={14} />
            <Tiny noTr>{current.n % PER_WORLD === 0 ? 'golden card' : 'scratch card'}</Tiny>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

function LevelNode({ l, p, cur, world, card, bob, onPick, onPeek, onOpenReward }: {
  l: Level; p: { x: number; y: number }; cur: boolean; world: QuestWorld; card?: Reward; bob: Animated.AnimatedInterpolation<number>;
  onPick: (id: string) => void; onPeek: (l: Level) => void; onOpenReward?: (r: Reward) => void;
}) {
  const size = cur ? R * 2.5 : R * 2;
  const golden = l.n % PER_WORLD === 0;
  const prizeAbove = p.y > H / 2;
  return (
    <View style={{ position: 'absolute', left: p.x - size / 2, top: p.y - size / 2, width: size, height: size }}>
      <Animated.View style={{ flex: 1, transform: cur ? [{ translateY: bob }] : [] }}>
        <Pressable onPress={() => onPick(l.id)} onLongPress={() => onPeek(l)} delayLongPress={300} accessibilityRole="button" accessibilityLabel={`Level ${l.n}: ${l.title}${l.done ? ', done' : l.progress > 0 ? `, ${Math.round(l.progress * 100)}% done` : ''}`}
          style={({ pressed }) => ({ flex: 1, borderRadius: size / 2, borderWidth: 3, borderColor: '#1A2421', alignItems: 'center', justifyContent: 'center',
            backgroundColor: l.done ? '#FFB547' : cur ? world.node[1] : '#FBF8F2', transform: [{ scale: pressed ? 0.92 : 1 }],
            shadowColor: l.done ? '#A8600B' : cur ? world.node[2] : '#B9B09C', shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 0, height: 4 }, elevation: 4 })}>
          {l.done ? <Glyph name="star" size={size * 0.52} /> : <Txt noTr style={{ color: cur ? C.white : C.inkFaint, fontWeight: '800', fontSize: cur ? 20 : 15 }}>{String(l.n)}</Txt>}
        </Pressable>
      </Animated.View>
      {!l.done && l.progress > 0 ? (
        // D-100: a part-done move — a gold ring fills as the reported amount grows
        <View pointerEvents="none" style={{ position: 'absolute', left: -7, top: -7 }}>
          <Svg width={size + 14} height={size + 14}>
            <Circle cx={(size + 14) / 2} cy={(size + 14) / 2} r={size / 2 + 4} fill="none" stroke="rgba(26,36,33,0.15)" strokeWidth={5} />
            <Circle cx={(size + 14) / 2} cy={(size + 14) / 2} r={size / 2 + 4} fill="none" stroke="#FFB547" strokeWidth={5} strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * (size / 2 + 4) * l.progress} ${2 * Math.PI * (size / 2 + 4)}`} transform={`rotate(-90 ${(size + 14) / 2} ${(size + 14) / 2})`} />
          </Svg>
        </View>
      ) : null}
      {!l.done && l.progress > 0 ? <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center', bottom: -10, backgroundColor: '#FFB547', borderRadius: 8, paddingHorizontal: 5 }}><Txt noTr style={{ fontSize: 10, fontWeight: '800', color: C.pine950 }}>{`${Math.round(l.progress * 100)}%`}</Txt></View> : null}
      {!l.done && !cur && !(l.progress > 0) ? <View style={{ position: 'absolute', right: -6, bottom: -6, backgroundColor: C.white, borderRadius: 10, padding: 1 }}><Glyph name="lock" size={14} /></View> : null}
      {card && card.status === 'new' ? (
        <Pressable onPress={() => onOpenReward?.(card)} hitSlop={8} style={{ position: 'absolute', left: size / 2 - 17, [prizeAbove ? 'top' : 'bottom']: -40 } as any}>
          <Animated.View style={{ transform: [{ translateY: bob }] }}><Glyph name={golden ? 'trophy' : 'ticket'} size={34} /></Animated.View>
        </Pressable>
      ) : !l.done ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: size / 2 - (golden ? 14 : 11), [prizeAbove ? 'top' : 'bottom']: golden ? -34 : -28 } as any}>
          <Glyph name={golden ? 'trophy' : 'gift'} size={golden ? 28 : 22} />
        </View>
      ) : null}
    </View>
  );
}

/** A painted world: sky gradient, sun, three hill layers and floating glyph props off the road. */
function WorldScene({ world, left, width, seed, roadY }: { world: QuestWorld; left: number; width: number; seed: number; roadY: (x: number) => number }) {
  const hill = (base: number, amp: number, phase: number) => {
    const y0 = H * base; let d = `M0 ${H} L0 ${y0}`;
    for (let x = 0; x <= width + 20; x += 24) d += ` L${x} ${(y0 + Math.sin(x / 60 + phase) * amp + Math.sin(x / 19 + phase * 2) * amp * 0.25).toFixed(1)}`;
    return `${d} L${width + 20} ${H} Z`;
  };
  const props = world.props.slice(0, Math.max(2, Math.floor(width / 80))).map((g, i, arr) => {
    const x = (width / arr.length) * (i + 0.5) - 14;
    const ry = roadY(x + 14);
    const y = ry > H / 2 ? 18 + (i % 2) * 14 : H - 64 - (i % 2) * 10;   // the open side of the road
    return { g, x, y };
  });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left, width, top: 0, height: H, overflow: 'hidden' }}>
      <Svg width={width} height={H} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={`sky${seed}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={world.sky[0]} /><Stop offset="1" stopColor={world.sky[1]} /></LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={H} fill={`url(#sky${seed})`} />
        <Circle cx={width - 34} cy={34} r={22} fill="#FFF3C4" />
        <Circle cx={width - 34} cy={34} r={15} fill="#FFE08A" />
        <Path d={hill(0.66, 12, seed)} fill={world.hills[0]} />
        <Path d={hill(0.78, 9, seed + 1.7)} fill={world.hills[1]} opacity={0.85} />
        <Path d={hill(0.9, 7, seed + 3.1)} fill={world.hills[2]} opacity={0.75} />
      </Svg>
      {props.map((p, i) => <View key={i} style={{ position: 'absolute', left: p.x, top: p.y }}><Glyph name={p.g} size={28} /></View>)}
      <View style={{ position: 'absolute', left: 8, bottom: 6, backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Glyph name={world.glyph} size={14} />
        <Tiny noTr style={{ fontWeight: '800', fontSize: 10, letterSpacing: 1, color: world.ink }}>{world.name.toUpperCase()}</Tiny>
      </View>
    </View>
  );
}
