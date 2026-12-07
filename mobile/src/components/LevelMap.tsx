// "Money Quest" (native, redesigned D-85) — the action plan as a game-style path through five themed worlds.
// Gold coins = done, bouncing "you are here" = current level, 🎁 = a scratch card waiting at each level,
// 🏆 = a golden card at the end of each world, 🎟️ bouncing = a card you won but haven't scratched yet.
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { C } from '@/lib/theme';
import { Txt, Tiny } from '@/components/ui';
import type { Reward } from '@/components/ScratchCard';

export interface Level { id: string; title: string; done: boolean; points: number; n: number }
const WORLDS = [
  { name: 'Sprout Valley', emoji: '🌱', bg: '#D8F3E4', deco: ['🌿', '🌼', '🐝'] },
  { name: 'Shield Fort', emoji: '🛡️', bg: '#DCEAF9', deco: ['🏰', '☁️', '🚩'] },
  { name: 'Tax Canyon', emoji: '🏜️', bg: '#F9E3CC', deco: ['🌵', '☀️', '🪨'] },
  { name: 'Wealth Woods', emoji: '🌳', bg: '#E4F0CC', deco: ['🌳', '🍄', '🦉'] },
  { name: 'Freedom Peak', emoji: '🏔️', bg: '#E7DFF8', deco: ['🏔️', '❄️', '🦅'] },
];
const PER_WORLD = 5;

export function buildLevels(actions: any[]): Level[] {
  const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const done = actions.filter((a) => a.status === 'done').sort((a, b) => String(a.completed_at || '').localeCompare(String(b.completed_at || '')));
  const open = actions.filter((a) => ['pending', 'in_progress', 'deferred'].includes(a.status))
    .sort((a, b) => (rank[a.priority || 'medium'] - rank[b.priority || 'medium']) || (b.impact_score - a.impact_score));
  return [...done, ...open].map((a, i) => ({ id: a.action_id, title: a.title, done: a.status === 'done', points: Number(a.impact_score) || 0, n: i + 1 }));
}

const GAP = 92, H = 220, AMP = 50, R = 24;

export function LevelMap({ actions, onPick, rewards = [], onOpenReward }: {
  actions: any[]; onPick: (id: string) => void; rewards?: Reward[]; onOpenReward?: (r: Reward) => void;
}) {
  const levels = useMemo(() => buildLevels(actions), [actions]);
  const current = levels.find((l) => !l.done);
  const done = levels.filter((l) => l.done).length;
  const xpDone = levels.filter((l) => l.done).reduce((s, l) => s + l.points, 0);
  const xpAll = levels.reduce((s, l) => s + l.points, 0) || 1;
  const byLevel = useMemo(() => new Map(rewards.map((r) => [r.level, r])), [rewards]);
  const unscratched = rewards.filter((r) => r.status === 'new');
  const width = Math.max(levels.length, 1) * GAP + 80;
  const pos = (n: number) => ({ x: 50 + (n - 1) * GAP, y: H / 2 + 8 + Math.sin((n - 1) * 1.15) * AMP });
  const pts = levels.map((l) => pos(l.n));
  const seg = (k: number) => pts.slice(0, k).reduce((d, p, i) => {
    if (i === 0) return `M${p.x},${p.y}`;
    const q = pts[i - 1]; const mx = (q.x + p.x) / 2;
    return `${d} C${mx},${q.y} ${mx},${p.y} ${p.x},${p.y}`;
  }, '');
  const scroll = useRef<any>(null);
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: true }),
    ]));
    loop.start(); return () => loop.stop();
  }, [pulse]);
  useEffect(() => {
    if (current) setTimeout(() => scroll.current?.scrollTo({ x: Math.max(0, pos(current.n).x - 150), animated: true }), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, levels.length]);
  const levelNo = current ? current.n : levels.length;
  const world = WORLDS[Math.min(WORLDS.length - 1, Math.floor((Math.max(1, levelNo) - 1) / PER_WORLD))];
  const bob = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const toGolden = current ? PER_WORLD - ((current.n - 1) % PER_WORLD) : 0;

  return (
    <View style={{ borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: C.white, borderWidth: 1, borderColor: C.paper200 }}>
      <View style={{ backgroundColor: C.pine900, padding: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View>
            <Tiny style={{ color: C.mint300, fontWeight: '800', letterSpacing: 2 }}>MONEY QUEST</Tiny>
            <Txt style={{ color: C.white, fontSize: 30, fontWeight: '800', marginTop: 2 }}>{current ? `Level ${levelNo}` : levels.length ? 'Quest complete!' : 'Level 1'}</Txt>
            <View style={{ alignSelf: 'flex-start', marginTop: 6, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Tiny noTr style={{ color: C.white, fontWeight: '700' }}>{`${world.emoji} ${world.name}`}</Tiny>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt noTr style={{ color: C.white, fontSize: 22, fontWeight: '800' }}>{`${done}/${levels.length}`}</Txt>
            <Tiny style={{ color: 'rgba(255,255,255,.6)' }}>levels cleared</Tiny>
          </View>
        </View>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,.15)', marginTop: 12, overflow: 'hidden' }}>
          <View style={{ height: 10, borderRadius: 5, width: `${Math.max(3, Math.round((xpDone / xpAll) * 100))}%`, backgroundColor: C.gold }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
          <Tiny noTr style={{ color: 'rgba(255,255,255,.7)' }}>{`${xpDone} / ${xpAll} score points`}</Tiny>
          {current ? <Tiny noTr style={{ color: 'rgba(255,255,255,.7)' }}>{`🏆 Golden card in ${toGolden}`}</Tiny> : null}
        </View>
        {unscratched.length > 0 && (
          <Pressable onPress={() => onOpenReward?.(unscratched[0])} accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.mint400, borderRadius: 16, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 10, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Animated.View style={{ transform: [{ translateY: bob }] }}><Txt noTr style={{ fontSize: 24 }}>🎟️</Txt></Animated.View>
            <View style={{ flex: 1 }}>
              <Txt style={{ fontWeight: '800', color: C.pine950 }}>{`${unscratched.length} scratch card${unscratched.length > 1 ? 's' : ''} waiting`}</Txt>
              <Tiny style={{ color: C.pine900 }}>Tap to scratch</Tiny>
            </View>
            <Txt noTr style={{ color: C.pine950, fontWeight: '800' }}>→</Txt>
          </Pressable>
        )}
      </View>
      {levels.length ? (
        <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ width, height: H }}>
            {Array.from({ length: Math.ceil(levels.length / PER_WORLD) }).map((_, w) => {
              const wd = WORLDS[Math.min(WORLDS.length - 1, w)];
              const left = w === 0 ? 0 : pos(w * PER_WORLD + 1).x - GAP / 2;
              const right = w === Math.ceil(levels.length / PER_WORLD) - 1 ? width : pos(Math.min(levels.length, w * PER_WORLD + PER_WORLD)).x + GAP / 2;
              return (
                <View key={w} style={{ position: 'absolute', left, width: right - left, top: 0, bottom: 0, backgroundColor: wd.bg }}>
                  {wd.deco.map((d, i) => (
                    <Txt key={i} noTr style={{ position: 'absolute', fontSize: 20, opacity: 0.5, left: `${15 + i * 30}%` as any, top: i % 2 ? H - 40 : 8 }}>{d}</Txt>
                  ))}
                  <View style={{ position: 'absolute', left: 8, bottom: 6, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Tiny noTr style={{ fontWeight: '800', fontSize: 10, letterSpacing: 1 }}>{`${wd.emoji} ${wd.name.toUpperCase()}`}</Tiny>
                  </View>
                </View>
              );
            })}
            <Svg width={width} height={H} style={{ position: 'absolute' }}>
              <Defs>
                <LinearGradient id="road" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={C.mint500} /><Stop offset="1" stopColor={C.gold} /></LinearGradient>
              </Defs>
              <Path d={seg(pts.length)} stroke="#FFFFFF" strokeWidth={20} fill="none" strokeLinecap="round" />
              <Path d={seg(Math.max(1, done + (current ? 1 : 0)))} stroke="url(#road)" strokeWidth={12} fill="none" strokeLinecap="round" />
            </Svg>
            {levels.map((l) => {
              const p = pos(l.n); const cur = current?.id === l.id; const size = cur ? R * 2.5 : R * 2;
              const golden = l.n % PER_WORLD === 0; const card = byLevel.get(l.n);
              return (
                <View key={l.id} style={{ position: 'absolute', left: p.x - size / 2, top: p.y - size / 2, width: size, height: size }}>
                  {cur && (
                    <Animated.View style={{ position: 'absolute', top: -36, left: size / 2 - 34, width: 68, alignItems: 'center', transform: [{ translateY: bob }] }}>
                      <View style={{ backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                        <Tiny noTr style={{ fontWeight: '800', color: C.pine800, fontSize: 10 }}>You are here</Tiny>
                      </View>
                    </Animated.View>
                  )}
                  <Pressable onPress={() => onPick(l.id)} accessibilityLabel={`Level ${l.n}: ${l.title}`}
                    style={({ pressed }) => ({ flex: 1, borderRadius: size / 2, borderWidth: 3, borderColor: C.white, alignItems: 'center', justifyContent: 'center',
                      backgroundColor: l.done ? C.gold : cur ? C.mint500 : C.paper50, transform: [{ scale: pressed ? 0.92 : 1 }],
                      shadowColor: l.done ? '#9A6B12' : cur ? C.pine900 : '#1A2421', shadowOpacity: 0.3, shadowRadius: 0, shadowOffset: { width: 0, height: 4 }, elevation: 4 })}>
                    <Txt noTr style={{ color: l.done || cur ? C.white : C.inkFaint, fontWeight: '800', fontSize: cur ? 20 : 15 }}>{l.done ? '★' : String(l.n)}</Txt>
                  </Pressable>
                  {l.done && <Txt noTr style={{ position: 'absolute', top: -14, alignSelf: 'center', fontSize: 10 }}>⭐⭐⭐</Txt>}
                  {card && card.status === 'new' ? (
                    <Pressable onPress={() => onOpenReward?.(card)} hitSlop={8} style={{ position: 'absolute', right: -30, top: size / 2 - 16 }}>
                      <Animated.View style={{ transform: [{ translateY: bob }] }}><Txt noTr style={{ fontSize: 24 }}>{golden ? '🏆' : '🎟️'}</Txt></Animated.View>
                    </Pressable>
                  ) : !l.done ? (
                    <Txt noTr style={{ position: 'absolute', right: -24, top: size / 2 - 12, fontSize: golden ? 22 : 15, opacity: golden ? 1 : 0.8 }}>{golden ? '🏆' : '🎁'}</Txt>
                  ) : null}
                </View>
              );
            })}
          </View>
        </ScrollView>
      ) : <Tiny style={{ padding: 16 }}>Your levels appear here as NeoDreams finds steps for you.</Tiny>}
      {current ? (
        <Pressable onPress={() => onPick(current.id)} style={{ padding: 14, borderTopWidth: 1, borderTopColor: C.paper100, backgroundColor: C.paper50 }}>
          <Tiny noTr style={{ fontWeight: '800', letterSpacing: 1.5 }}>{`NEXT UP · LEVEL ${current.n}`}</Tiny>
          <Txt style={{ fontWeight: '700', color: C.ink, marginTop: 2 }}>{`${current.title} →`}</Txt>
          <Tiny noTr>{`+${current.points} score points · wins a ${current.n % PER_WORLD === 0 ? '🏆 golden card' : '🎟️ scratch card'}`}</Tiny>
        </Pressable>
      ) : null}
    </View>
  );
}
