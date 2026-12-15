// Legal pages — Terms / Privacy Policy / Disclosures rendered natively from the same text as the website
// (src/lib/legalText.ts, generated from web/src/app/legal). Works offline; no web view.
import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { LEGAL } from '@/lib/legalText';
import { C, FONT, SP } from '@/lib/theme';
import { Card, Screen, Small, Txt, Tiny } from '@/components/ui';

const TITLES: Record<string, string> = { terms: 'Terms of use', privacy: 'Privacy policy', disclosures: 'Disclosures' };

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const key = (TITLES[String(doc)] ? String(doc) : 'terms') as keyof typeof LEGAL;
  const blocks = LEGAL[key];
  return (
    <Screen>
      <Stack.Screen options={{ title: TITLES[key] }} />
      <Card style={{ gap: 2 }}>
        {blocks.map((b, i) => {
          if (b.t === 'h1') return <Txt key={i} noTr style={{ fontFamily: FONT.display, fontSize: 26, lineHeight: 32, color: C.pine900 }}>{b.x}</Txt>;
          if (b.t === 'h2' || b.t === 'h3') return <Txt key={i} noTr style={{ fontWeight: '800', fontSize: 16, color: C.ink, marginTop: SP.lg, marginBottom: 2 }}>{b.x}</Txt>;
          if (b.t === 'li') return (
            <View key={i} style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.mint500, marginTop: 8 }} />
              <Small noTr style={{ flex: 1, lineHeight: 21 }}>{b.b ? <Txt noTr style={{ fontWeight: '700', color: C.ink, fontSize: 14 }}>{`${b.b} `}</Txt> : null}{b.x}</Small>
            </View>
          );
          return <Small key={i} noTr style={{ marginTop: 6, lineHeight: 21 }}>{b.b ? <Txt noTr style={{ fontWeight: '700', color: C.ink, fontSize: 14 }}>{`${b.b} `}</Txt> : null}{b.x}</Small>;
        })}
      </Card>
      <Tiny style={{ marginTop: SP.md, textAlign: 'center' }}>Questions? contact@neodreams.in</Tiny>
    </Screen>
  );
}
