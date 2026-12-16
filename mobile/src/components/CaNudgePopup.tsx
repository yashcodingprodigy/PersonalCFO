// D-100: when the user's CA taps "Nudge", this pops up in the app (plus an urgent alert and a phone push).
// Checks on launch, when the app comes back to the front, and every minute while it's open. Each nudge shows once.
import React, { useEffect, useState } from 'react';
import { AppState, Modal, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { api } from '@/lib/api';
import { nativeRoute } from '@/lib/routes';
import { C, R, SP } from '@/lib/theme';
import { Button, Small, Txt } from './ui';
import { GlyphTile } from './Glyph';

type Nudge = { id: string; title: string; body: string; action_label: string | null; action_href: string | null };

export function CaNudgePopup({ enabled }: { enabled: boolean }) {
  const [n, setN] = useState<Nudge | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const check = () => api('/alerts/ca-nudges').then((rows: any) => {
      if (alive && Array.isArray(rows) && rows.length) setN((cur) => { if (!cur) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); return cur || rows[0]; });
    }).catch(() => {});
    check();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    const t = setInterval(() => { if (AppState.currentState === 'active') check(); }, 60000);
    return () => { alive = false; sub.remove(); clearInterval(t); };
  }, [enabled]);
  if (!n) return null;
  const done = () => { api(`/alerts/${n.id}/read`, { method: 'PATCH', body: '{}' }).catch(() => {}); setN(null); };
  const open = () => {
    const r = n.action_href ? nativeRoute(n.action_href) : null;
    done();
    if (r?.route) setTimeout(() => router.push(r.route as any), 150);
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={done}>
      <Pressable onPress={done} style={{ flex: 1, backgroundColor: 'rgba(7,33,29,0.45)', justifyContent: 'flex-end', padding: SP.lg }} accessibilityLabel="Close">
        <Pressable onPress={() => {}} style={{ backgroundColor: C.white, borderRadius: R.xl, padding: SP.xl, marginBottom: SP.xl }}>
          <GlyphTile name="bell" size={48} />
          <Small style={{ marginTop: 14, fontWeight: '800', letterSpacing: 2, color: C.pine700 }}>FROM YOUR CA</Small>
          <Txt noTr style={{ fontSize: 20, fontWeight: '800', marginTop: 4, lineHeight: 26 }}>{n.title}</Txt>
          {n.body ? <Small noTr style={{ marginTop: 8 }}>{n.body}</Small> : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
            {n.action_href ? <View style={{ flex: 1 }}><Button title={n.action_label || 'Take a look'} onPress={open} /></View> : null}
            <Button kind="secondary" title="Later" onPress={done} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
