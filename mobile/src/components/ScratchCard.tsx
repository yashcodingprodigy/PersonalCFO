// Scratch card (native, D-85). Drag your finger over the foil to reveal the prize — the foil is an SVG masked by the
// path you draw. Fetches the prize from the server as soon as you start scratching. "Reveal" button for accessibility.
import React, { useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import Svg, { Defs, G, LinearGradient, Mask, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { post } from '@/lib/api';
import { C } from '@/lib/theme';
import { Button, Txt, Tiny, Small } from './ui';
import { Glyph, type GlyphName } from './Glyph';
import { GLYPHS } from '@/lib/glyphs';

export interface Reward {
  id: string; level: number; tier: 'level' | 'golden'; status: 'new' | 'revealed' | 'used';
  world?: { key: string; name: string; glyph?: string; badge: string };
  kind?: string; title?: string; body?: string; value?: any; expires_at?: string | null;
}

const S = 280, CELLS = 12;

/** Which glyph shows a reward (new cards carry value.glyph; older ones fall back by kind). */
export function rewardGlyph(r: { kind?: string; tier?: string; value?: any }): GlyphName {
  const g = r.value?.glyph;
  if (g && g in GLYPHS) return g as GlyphName;
  return r.kind === 'ai_reads' ? 'doc' : r.kind === 'ai_chats' ? 'chat' : r.kind === 'pro_week' ? 'mic' : r.kind === 'coupon' ? 'ticket' : r.tier === 'golden' ? 'trophy' : 'gift';
}


export function ScratchCardModal({ reward, onClose, onChange }: { reward: Reward | null; onClose: () => void; onChange?: (r: Reward) => void }) {
  if (!reward) return null;
  return <Inner key={reward.id} reward={reward} onClose={onClose} onChange={onChange} />;
}

function Inner({ reward, onClose, onChange }: { reward: Reward; onClose: () => void; onChange?: (r: Reward) => void }) {
  const [r, setR] = useState<Reward>(reward);
  const [revealed, setRevealed] = useState(reward.status !== 'new');
  const [d, setD] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const golden = r.tier === 'golden';
  const pathRef = useRef('');
  const cells = useRef(new Set<number>());
  const fetching = useRef<Promise<void> | null>(null);
  const lastPaint = useRef(0);

  const fetchPrize = () => {
    if (r.status !== 'new' || fetching.current) return fetching.current;
    fetching.current = post<Reward>(`/rewards/${r.id}/scratch`, {}).then((x) => { setR(x); onChange?.(x); }).catch(() => {});
    return fetching.current;
  };
  const finish = async () => {
    await fetchPrize();
    setRevealed(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };
  const mark = (x: number, y: number) => {
    const rad = 22;
    for (let dx = -rad; dx <= rad; dx += 11) for (let dy = -rad; dy <= rad; dy += 11) {
      const cx = Math.floor(((x + dx) / S) * CELLS), cy = Math.floor(((y + dy) / S) * CELLS);
      if (cx >= 0 && cy >= 0 && cx < CELLS && cy < CELLS) cells.current.add(cy * CELLS + cx);
    }
  };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent;
      fetchPrize(); Haptics.selectionAsync().catch(() => {});
      pathRef.current += `M${x.toFixed(0)} ${y.toFixed(0)} L${(x + 0.1).toFixed(1)} ${y.toFixed(0)} `; mark(x, y); setD(pathRef.current);
    },
    onPanResponderMove: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent;
      pathRef.current += `L${x.toFixed(0)} ${y.toFixed(0)} `; mark(x, y);
      const now = Date.now();
      if (now - lastPaint.current > 32) { lastPaint.current = now; setD(pathRef.current); }
      if (cells.current.size / (CELLS * CELLS) > 0.5) finish();
    },
    onPanResponderRelease: () => setD(pathRef.current),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  async function use() {
    setBusy(true); setMsg('');
    try { const x = await post<Reward>(`/rewards/${r.id}/use`, {}); setR(x); onChange?.(x); setMsg(doneText(x)); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }

  const v = r.value || {};
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(7,33,29,0.88)', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {golden ? <Glyph name={(r.world?.glyph && r.world.glyph in GLYPHS ? r.world.glyph : 'trophy') as GlyphName} size={16} tone="dark" /> : null}
          <Tiny noTr style={{ color: C.mint300, fontWeight: '800', letterSpacing: 2.5 }}>{golden ? `${(r.world?.name || 'World').toUpperCase()} CLEARED!` : `LEVEL ${r.level} CLEARED`}</Tiny>
        </View>
        <Txt style={{ color: C.white, fontSize: 28, fontWeight: '800', marginTop: 4 }}>{revealed ? 'You won!' : 'Scratch to reveal'}</Txt>

        <View style={{ width: S, height: S, marginTop: 18, borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 4, borderColor: golden ? C.gold : 'rgba(78,204,174,0.5)', backgroundColor: C.white }}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            {r.title ? (
              <>
                <View style={{ width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: golden ? C.gold100 : C.mint100 }}>
                  <Glyph name={rewardGlyph(r)} size={48} />
                </View>
                <Txt style={{ fontSize: 21, fontWeight: '800', color: C.ink, textAlign: 'center', marginTop: 12 }}>{r.title}</Txt>
                <Small style={{ textAlign: 'center', marginTop: 6 }}>{r.body}</Small>
                {v.badge ? <Tiny style={{ marginTop: 8, color: C.gold700, fontWeight: '800' }}>{`Badge unlocked: ${v.badge}`}</Tiny> : null}
              </>
            ) : <Small>Getting your prize…</Small>}
          </View>
          {!revealed && (
            <View style={{ position: 'absolute', left: 0, top: 0, width: S, height: S }} {...pan.panHandlers}>
              <Svg width={S} height={S}>
                <Defs>
                  <LinearGradient id="foil" x1="0" y1="0" x2="1" y2="1">
                    {golden
                      ? [<Stop key="a" offset="0" stopColor="#F7D774" />, <Stop key="b" offset="0.45" stopColor="#E0A23B" />, <Stop key="c" offset="0.55" stopColor="#FBE7A1" />, <Stop key="d" offset="1" stopColor="#C08A1E" />]
                      : [<Stop key="a" offset="0" stopColor="#2FBC9B" />, <Stop key="b" offset="0.45" stopColor="#16544B" />, <Stop key="c" offset="0.55" stopColor="#4ECCAE" />, <Stop key="d" offset="1" stopColor="#0B2F2A" />]}
                  </LinearGradient>
                  <Mask id="scratched" x="0" y="0" width={S} height={S} maskUnits="userSpaceOnUse">
                    <Rect x="0" y="0" width={S} height={S} fill="#FFFFFF" />
                    <Path d={d || 'M-10 -10'} stroke="#000000" strokeWidth={46} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </Mask>
                </Defs>
                <G mask="url(#scratched)">
                  <Rect x="0" y="0" width={S} height={S} fill="url(#foil)" />
                  <SvgText x={S / 2} y={S / 2 - 4} fill="#FFFFFF" fontSize="22" fontWeight="800" textAnchor="middle">{golden ? 'GOLDEN CARD' : 'SCRATCH ME'}</SvgText>
                  <SvgText x={S / 2} y={S / 2 + 20} fill="rgba(255,255,255,0.85)" fontSize="13" fontWeight="600" textAnchor="middle">{`Level ${r.level} reward`}</SvgText>
                </G>
              </Svg>
            </View>
          )}
        </View>

        <View style={{ width: S, marginTop: 16, gap: 10 }}>
          {!revealed && <Pressable onPress={finish} accessibilityRole="button"><Txt style={{ color: 'rgba(255,255,255,0.8)', textAlign: 'center', textDecorationLine: 'underline' }}>Reveal without scratching</Txt></Pressable>}
          {revealed && r.kind === 'coupon' && (
            <View style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 16, padding: 14, alignItems: 'center' }}>
              <Tiny noTr style={{ color: 'rgba(255,255,255,0.6)' }}>{`${v.brand} · code`}</Tiny>
              <Pressable onPress={() => { Clipboard.setStringAsync(v.code).catch(() => {}); setMsg('Code copied'); }}>
                <Txt noTr style={{ color: C.white, fontSize: 22, fontWeight: '800', letterSpacing: 3, marginTop: 4 }}>{v.code}</Txt>
              </Pressable>
              {v.sample ? <Tiny style={{ color: C.gold, marginTop: 6, fontWeight: '700' }}>Sample coupon for the demo · not redeemable</Tiny> : null}
            </View>
          )}
          {revealed && r.kind && r.kind !== 'coupon' && r.status !== 'used' && <Button kind="mint" title="Use now" loading={busy} onPress={use} />}
          {revealed && r.status === 'used' && r.kind !== 'coupon' && <Txt style={{ color: C.mint300, textAlign: 'center', fontWeight: '700' }}>{`✓ ${msg || doneText(r)}`}</Txt>}
          {msg && (r.kind === 'coupon' || r.status !== 'used') ? <Small style={{ color: r.kind === 'coupon' ? C.mint300 : C.coral, textAlign: 'center' }}>{msg}</Small> : null}
          <Button kind="light" title={revealed && r.status !== 'used' && r.kind !== 'coupon' ? 'Save for later' : 'Close'} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function doneText(r: Reward): string {
  if (r.kind === 'ai_reads') return `${r.value?.amount} extra AI document reads added for this month`;
  if (r.kind === 'ai_chats') return `${r.value?.amount} extra Ask Neo questions added for this month`;
  if (r.kind === 'pro_week') { const d = Number(r.value?.days) || 1; return `Pro is on for ${d} day${d > 1 ? 's' : ''}. Try talking to Neo!`; }
  return 'Done';
}

/** Small tile for lists. */
export function RewardTile({ r, onOpen, size }: { r: Reward; onOpen: () => void; size: number }) {
  const golden = r.tier === 'golden'; const v = r.value || {};
  const covered = r.status === 'new';
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={covered ? `Scratch card, level ${r.level}` : r.title}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: 22, borderCurve: 'continuous', padding: 12, transform: [{ scale: pressed ? 0.96 : 1 }],
        backgroundColor: covered ? (golden ? C.gold : C.pine700) : C.white, borderWidth: covered ? 0 : 1, borderColor: golden ? C.gold : C.paper200, opacity: r.status === 'used' ? 0.7 : 1,
        alignItems: covered ? 'center' : 'flex-start', justifyContent: covered ? 'center' : 'space-between' })}>
      {covered ? (
        <>
          <Glyph name={golden ? 'trophy' : 'ticket'} size={36} tone="dark" />
          <Txt style={{ color: C.white, fontWeight: '800', marginTop: 4 }}>{golden ? 'Golden card' : 'Scratch me'}</Txt>
          <Tiny noTr style={{ color: 'rgba(255,255,255,0.8)' }}>{`Level ${r.level}`}</Tiny>
        </>
      ) : (
        <>
          <Glyph name={rewardGlyph(r)} size={30} />
          <View>
            <Txt numberOfLines={2} style={{ fontWeight: '800', color: C.ink, fontSize: 14 }}>{r.title}</Txt>
            <Tiny>{r.status === 'used' ? (r.kind === 'coupon' ? 'Code shown' : 'Used ✓') : r.kind === 'coupon' ? (v.sample ? 'Sample coupon' : 'Coupon') : 'Tap to use'}</Tiny>
          </View>
        </>
      )}
    </Pressable>
  );
}
