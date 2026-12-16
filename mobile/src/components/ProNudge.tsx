// D-100: every now and then, a friendly nudge from Plan / Student to Pro on Home — what they'd get, tied to what they use.
// At most once every 3 days (once a day when a monthly cap is nearly used up); never for Pro, demo or company seats.
// Store rules: no prices and no buy link in the app — the button opens the informational Plans screen.
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { LinearGradient } from 'expo-linear-gradient';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { C, R, SP } from '@/lib/theme';
import { Icon, Small, Txt } from './ui';
import { Glyph } from './Glyph';

const KEY = 'neodreams_pro_nudge_at';
const DAY = 24 * 3600 * 1000;
type Cap = { used: number; limit: number | null };
type Usage = { plan: string; chat: Cap; doc: Cap; voice: Cap };
const pct = (x: Cap) => (x.limit ? x.used / x.limit : 0);
const nearCap = (u: Usage) => pct(u.chat) >= 0.8 || pct(u.doc) >= 0.8 || (u.voice.limit ? pct(u.voice) >= 0.7 : false);

function headline(u: Usage, hi: boolean): string {
  if (u.voice.limit && u.voice.used >= u.voice.limit) return hi ? 'वॉइस जवाब ख़त्म? Pro में हर महीने 200 मिलते हैं।' : 'Out of voice replies? Pro has 200 a month.';
  if (u.voice.limit && pct(u.voice) >= 0.7) return hi ? `${u.voice.limit} में से ${u.voice.used} वॉइस जवाब इस्तेमाल हो गए` : `You've used ${u.voice.used} of ${u.voice.limit} voice replies`;
  if (pct(u.chat) >= 0.8) return hi ? `${u.chat.limit} में से ${u.chat.used} सवाल — Pro में असीमित` : `${u.chat.used} of ${u.chat.limit} questions used — Pro has no cap`;
  if (pct(u.doc) >= 0.8) return hi ? `${u.doc.limit} में से ${u.doc.used} AI रीड — Pro में 100` : `${u.doc.used} of ${u.doc.limit} AI reads used — Pro has 100`;
  if (u.voice.used > 0) return hi ? 'Neo से बोलकर बात पसंद आई? Pro में 20 गुना ज़्यादा।' : 'Enjoying talking to Neo? Pro has 20× more voice.';
  return hi ? 'Neo को अपना मनी-दोस्त बनाइए — बस बोलिए' : 'Make Neo your money friend on call — just talk';
}

export function ProNudge() {
  const { me } = useAuth();
  const { lang } = useLang();
  const hi = lang === 'hi';
  const [u, setU] = useState<Usage | null>(null);
  const eligible = !!me?.access?.active && me.access.reason === 'subscription' && me.plan !== 'pro';

  useEffect(() => {
    if (!eligible) return;
    let alive = true;
    (async () => {
      try {
        const x: Usage = await api('/billing/usage');
        if (!x || x.plan === 'pro') return;
        const last = Number((await SecureStore.getItemAsync(KEY)) || 0);
        if (Date.now() - last < (nearCap(x) ? DAY : 3 * DAY)) return;
        if (alive) setU(x);
      } catch { /* quiet */ }
    })();
    return () => { alive = false; };
  }, [eligible]);

  if (!u) return null;
  const dismiss = () => { SecureStore.setItemAsync(KEY, String(Date.now())).catch(() => {}); setU(null); };
  const perks = hi
    ? ['हर महीने 200 वॉइस जवाब', 'असीमित चैट (फ़ेयर यूज़)', '100 AI डॉक्यूमेंट रीड', 'प्रायोरिटी सपोर्ट']
    : ['200 voice replies a month', 'Unlimited chat (fair use)', '100 AI document reads', 'Priority support'];
  return (
    <View style={{ marginHorizontal: SP.lg, marginTop: SP.lg, borderRadius: R.xl, overflow: 'hidden' }}>
      <LinearGradient colors={['#F7D774', '#EDBE4E', '#D9A030']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: SP.lg }}>
        <Pressable onPress={dismiss} hitSlop={10} accessibilityLabel={hi ? 'बंद करें' : 'Close'} style={{ position: 'absolute', right: 10, top: 10, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.1)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size={16} color="#3F2D06" />
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Glyph name="crown" size={16} />
          <Txt noTr style={{ fontSize: 11, fontWeight: '800', letterSpacing: 2, color: '#5A3E05' }}>NEODREAMS PRO</Txt>
        </View>
        <Txt noTr style={{ fontSize: 19, fontWeight: '800', color: '#3F2D06', marginTop: 6, paddingRight: 30, lineHeight: 25 }}>{headline(u, hi)}</Txt>
        <View style={{ marginTop: 10, gap: 4 }}>
          {perks.map((p) => (
            <View key={p} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#5A3E05' }} />
              <Small noTr style={{ color: '#3F2D06' }}>{p}</Small>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <Pressable onPress={() => { dismiss(); router.push('/plans'); }} accessibilityRole="button"
            style={({ pressed }) => ({ flex: 1, minHeight: 44, borderRadius: 999, backgroundColor: C.pine950, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Txt noTr style={{ color: C.white, fontWeight: '800' }}>{hi ? 'Pro में क्या मिलता है' : 'What Pro includes'}</Txt>
          </Pressable>
          <Pressable onPress={dismiss} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' }}>
            <Txt noTr style={{ color: '#3F2D06', fontWeight: '800' }}>{hi ? 'अभी नहीं' : 'Not now'}</Txt>
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}
