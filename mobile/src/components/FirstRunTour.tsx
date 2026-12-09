// First-run app tour (native, D-93). A swipeable deck: Neo says hello → one card per part of the app (glyph scene, what
// it does, 2–3 "you can" lines, "Show me" opens that screen) → confetti finish with two "start here" buttons.
// Shows once per install (SecureStore TOUR_KEY). Replay: startTour() from Settings. Content = lib/tourSteps.ts (shared).
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LottieView from 'lottie-react-native';
import { C, FONT } from '@/lib/theme';
import { useLang } from '@/lib/i18n';
import { Txt, Tiny, Small } from '@/components/ui';
import { Glyph, type GlyphName } from '@/components/Glyph';
import { NeoMascot } from '@/components/NeoMascot';
import { TOUR_INTRO, TOUR_KEY, TOUR_OUTRO, TOUR_STEPS, TOUR_UI, type TourStep } from '@/lib/tourSteps';

const CONFETTI = require('../../assets/lottie/confetti.json');
const listeners = new Set<() => void>();
/** Replay the tour (Settings → App). */
export function startTour() {
  SecureStore.deleteItemAsync(TOUR_KEY).catch(() => {});
  listeners.forEach((f) => f());
}

export function FirstRunTour({ enabled, name }: { enabled: boolean; name?: string }) {
  const { lang } = useLang();
  const L = (v: { en: string; hi: string }) => (lang === 'hi' ? v.hi : v.en);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const scroll = useRef<any>(null);
  const total = TOUR_STEPS.length + 2;   // intro + steps + outro

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    SecureStore.getItemAsync(TOUR_KEY).then((v) => { if (alive && !v) setTimeout(() => alive && setOpen(true), 900); }).catch(() => {});
    const f = () => { setPage(0); setOpen(true); };
    listeners.add(f);
    return () => { alive = false; listeners.delete(f); };
  }, [enabled]);

  const close = (to?: string) => {
    SecureStore.setItemAsync(TOUR_KEY, new Date().toISOString()).catch(() => {});
    setOpen(false); setPage(0);
    if (to) setTimeout(() => router.push(to as any), 250);
  };
  const go = (p: number) => {
    const n = Math.max(0, Math.min(total - 1, p));
    Haptics.selectionAsync().catch(() => {});
    scroll.current?.scrollTo({ x: n * width, animated: true });
    setPage(n);
  };

  if (!open) return null;
  const first = (name || '').trim().split(' ')[0];
  const isLast = page === total - 1;

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={() => close()} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: page === 0 ? C.pine950 : C.paper, paddingTop: insets.top }}>
        {/* top bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, height: 48 }}>
          <Tiny noTr style={{ fontWeight: '800', letterSpacing: 1.5, color: page === 0 ? 'rgba(255,255,255,.6)' : C.inkFaint }}>
            {page > 0 && page < total - 1 ? `${L(TOUR_UI.step).toUpperCase()} ${page} ${L(TOUR_UI.of)} ${TOUR_STEPS.length}` : ''}
          </Tiny>
          {!isLast ? (
            <Pressable onPress={() => close()} hitSlop={12} accessibilityRole="button">
              <Small style={{ fontWeight: '700', color: page === 0 ? 'rgba(255,255,255,.7)' : C.inkSoft }}>{L(TOUR_UI.skip)}</Small>
            </Pressable>
          ) : <View />}
        </View>

        <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false} bounces={false}
          onMomentumScrollEnd={(e) => { const p = Math.round(e.nativeEvent.contentOffset.x / width); if (p !== page) { setPage(p); Haptics.selectionAsync().catch(() => {}); } }}>
          {/* Intro */}
          <View style={{ width, paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center' }}>
            <NeoMascot size={150} cheer={page === 0 ? 1 : 0} talk={false} />
            <Txt style={{ color: C.white, fontFamily: FONT.display, fontSize: 30, textAlign: 'center', marginTop: 12 }}>
              {L(TOUR_INTRO.hello).replace('{name}', first ? `, ${first}` : '')}
            </Txt>
            <Small style={{ color: 'rgba(255,255,255,.8)', textAlign: 'center', marginTop: 8, lineHeight: 21 }}>{L(TOUR_INTRO.lead)}</Small>
            <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 20 }}>
              {TOUR_INTRO.promises.map((p, k) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,.1)', borderRadius: 18, borderCurve: 'continuous', padding: 12 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><Glyph name={p.glyph} size={24} /></View>
                  <Txt style={{ color: C.white, fontWeight: '700', flex: 1 }}>{`${k + 1}. ${L(p)}`}</Txt>
                </View>
              ))}
            </View>
          </View>

          {TOUR_STEPS.map((s) => <StepPage key={s.id} s={s} width={width} height={height} L={L} onShow={() => s.route && close(s.route)} />)}

          {/* Outro */}
          <View style={{ width, paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center' }}>
            <NeoMascot size={140} cheer={isLast ? 1 : 0} talk={false} />
            <Txt style={{ fontFamily: FONT.display, fontSize: 30, textAlign: 'center', marginTop: 10 }}>{L(TOUR_OUTRO.title)}</Txt>
            <Small style={{ textAlign: 'center', marginTop: 8, lineHeight: 21 }}>{L(TOUR_OUTRO.body)}</Small>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' }}>
              <Pressable onPress={() => close('/(tabs)/dreams')} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.paper200, backgroundColor: C.white, borderRadius: 20, borderCurve: 'continuous', paddingVertical: 16, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <Glyph name="plane" size={30} /><Txt style={{ fontWeight: '800' }}>{L(TOUR_OUTRO.dream)}</Txt>
              </Pressable>
              <Pressable onPress={() => close('/actions')} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, backgroundColor: C.pine900, borderRadius: 20, borderCurve: 'continuous', paddingVertical: 16, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <Glyph name="trophy" size={30} tone="dark" /><Txt style={{ fontWeight: '800', color: C.white }}>{L(TOUR_OUTRO.move)}</Txt>
              </Pressable>
            </View>
          </View>
        </ScrollView>

        {isLast ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}><LottieView source={CONFETTI} autoPlay loop={false} resizeMode="cover" style={{ flex: 1 }} /></View> : null}

        {/* bottom controls */}
        <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14, paddingTop: 10, gap: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
            {Array.from({ length: total }).map((_, k) => (
              <View key={k} style={{ height: 6, width: k === page ? 20 : 6, borderRadius: 3, backgroundColor: k <= page ? (page === 0 ? C.mint400 : C.pine700) : page === 0 ? 'rgba(255,255,255,.2)' : C.paper200 }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {page > 0 ? (
              <Pressable onPress={() => go(page - 1)} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 50, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1, borderColor: C.paper200, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <Txt style={{ fontWeight: '700' }}>{L(TOUR_UI.back)}</Txt>
              </Pressable>
            ) : null}
            <Pressable onPress={() => (isLast ? close() : go(page + 1))} accessibilityRole="button"
              style={({ pressed }) => ({ flex: 1, minHeight: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: page === 0 ? C.mint400 : C.pine900, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Txt style={{ fontWeight: '800', color: page === 0 ? C.pine950 : C.white }}>{page === 0 ? `${L(TOUR_INTRO.start)} →` : isLast ? L(TOUR_UI.done) : `${L(TOUR_UI.next)} →`}</Txt>
            </Pressable>
          </View>
          {page === 0 ? <Pressable onPress={() => close()} hitSlop={8} style={{ alignItems: 'center' }}><Small style={{ color: 'rgba(255,255,255,.6)', fontWeight: '600' }}>{L(TOUR_INTRO.skip)}</Small></Pressable> : null}
        </View>
      </View>
    </Modal>
  );
}

/** One chapter: a little glyph scene on a tinted stage, then the words. */
function StepPage({ s, width, height, L, onShow }: { s: TourStep; width: number; height: number; L: (v: { en: string; hi: string }) => string; onShow: () => void }) {
  const stage = Math.min(220, height * 0.26);
  const orbit: GlyphName[] = SCENE[s.id] || ['sparkle', 'coin', 'star'];
  return (
    <ScrollView style={{ width }} contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
      <View style={{ height: stage, borderRadius: 28, borderCurve: 'continuous', backgroundColor: `${s.tint}2E`, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', width: stage * 1.3, height: stage * 1.3, borderRadius: stage, backgroundColor: `${s.tint}26`, top: -stage * 0.4, right: -stage * 0.4 }} />
        <View style={{ width: 96, height: 96, borderRadius: 30, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', shadowColor: '#1A2421', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}>
          <Glyph name={s.glyph} size={64} />
        </View>
        {orbit.map((g, k) => (
          <View key={k} style={{ position: 'absolute', left: [0.14, 0.72, 0.2][k] * (width - 44), top: [0.16, 0.2, 0.66][k] * stage, transform: [{ rotate: `${[-10, 8, 6][k]}deg` }] }}>
            <Glyph name={g} size={[34, 30, 28][k]} />
          </View>
        ))}
      </View>
      <Txt style={{ fontFamily: FONT.display, fontSize: 27, marginTop: 20 }}>{L(s.title)}</Txt>
      <Small style={{ marginTop: 8, lineHeight: 21, color: C.inkSoft }}>{L(s.body)}</Small>
      <View style={{ gap: 9, marginTop: 14 }}>
        {s.points.map((p, k) => (
          <View key={k} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: s.tint, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}><Tiny noTr style={{ color: C.pine950, fontWeight: '900', fontSize: 11 }}>✓</Tiny></View>
            <Txt style={{ flex: 1, fontSize: 14.5 }}>{L(p)}</Txt>
          </View>
        ))}
      </View>
      {s.route ? (
        <Pressable onPress={onShow} hitSlop={8} style={{ alignSelf: 'flex-start', marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 }}>
          <Glyph name="compass" size={20} /><Txt style={{ color: C.pine700, fontWeight: '800' }}>{`${L(TOUR_UI.showMe)} →`}</Txt>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const SCENE: Record<string, GlyphName[]> = {
  overview: ['chartUp', 'sparkle', 'coin'],
  dreams: ['home', 'bike', 'heart'],
  ask: ['mic', 'sparkle', 'globe'],
  quest: ['star', 'ticket', 'medal'],
  alerts: ['calendar', 'warning', 'clock'],
  tax: ['calculator', 'doc', 'coin'],
  invest: ['pie', 'sprout', 'gold'],
  insurance: ['health', 'umbrella', 'heart'],
  docs: ['doc', 'lock', 'upload'],
  settings: ['globe', 'lock', 'user'],
};
