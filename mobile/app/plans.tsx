// Plans — what each plan includes, which one you're on, and this month's usage. Paid from day 1 (D-73);
// pricing v2 (D-80): Plan · Pro (voice assistant) · Student (college email) · Enterprise (company seats).
// Store rule: digital subscriptions are not sold inside the iOS/Android app — no purchase buttons, links or
// prices pointing to an outside purchase. Paid features simply unlock if the account has a plan.
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { get } from '@/lib/api';
import { C, FONT, SP } from '@/lib/theme';
import { Bullets, Card, Chip, Disclaimer, Screen, Sheet, Soft, Txt, H3, Small, Tiny } from '@/components/ui';
import { Glyph, type GlyphName } from '@/components/Glyph';
import { COMPARE_ROWS } from '@/lib/planCompare';
import { WorkEmailVerify } from '@/components/growth';

const PLANS = [
  { key: 'plan', name: 'Plan', tag: 'Everything you need to plan every dream', feats: [
    'Unlimited dreams, each with a date, a monthly amount and a save + loan plan',
    'Your tax in plain words · both regimes · ITR pack for your CA',
    'Insurance check · policy vault with renewal alerts',
    'Investing guidance by fund category · portfolio X-ray',
    'Weekly check-in, Money Quest and smart alerts',
    'Ask Neo by chat: 60 questions a month (English & हिंदी)',
    '20 AI document reads a month',
  ], missing: [
    'Voice assistant (talk to Neo out loud)',
    'Unlimited chat — Plan stops at 60 questions a month',
    'More AI document reads — Plan stops at 20 a month',
    'Priority support',
  ] },
  { key: 'pro', name: 'Pro', tag: 'Talk to Neo like a money friend on call', feats: [
    'Everything in Plan',
    'Voice assistant in English & हिंदी (up to 200 voice replies a month)',
    'Ask Neo by chat: unlimited (fair use)',
    '100 AI document reads a month',
    'Priority support',
  ] },
  { key: 'student', name: 'Student', tag: 'For college students, with a verified college email', feats: [
    'The Plan features, sized for students',
    'Up to 5 dreams',
    '40 Ask Neo questions and 5 AI document reads a month',
  ], missing: ['Voice assistant', 'More than 5 dreams', 'More than 40 questions or 5 document reads a month'] },
  { key: 'enterprise', name: 'Enterprise', tag: 'NeoDreams as a company benefit', feats: [
    'Company-paid seats for employees and new joiners',
    'Or an employee discount on any plan',
    'Verify your work email below to see if your company is a partner',
  ] },
];

type Usage = { plan: string; name: string; voiceAllowed: boolean; chat: { used: number; limit: number | null }; doc: { used: number; limit: number | null }; voice: { used: number; limit: number | null } };

export default function Plans() {
  const { me } = useAuth();
  const a = me?.access;
  const [usage, setUsage] = useState<Usage | null>(null);
  const [compare, setCompare] = useState(false);
  useEffect(() => { if (a?.active) get<Usage>('/billing/usage').then(setUsage).catch(() => {}); }, [a?.active]);
  const legacy: Record<string, string> = { starter: 'plan', cfo: 'pro', family: 'pro' };
  const current = a?.reason === 'sponsored' || a?.reason === 'granted' ? 'plan' : a?.active ? (legacy[me?.plan || ''] || me?.plan) : null;
  const row = (label: string, u?: { used: number; limit: number | null }, off?: boolean) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Small>{label}</Small>
      <Txt noTr style={{ fontWeight: '700' }}>{off ? 'Pro only' : !u ? '—' : u.limit == null ? `${u.used} · unlimited` : `${u.used} of ${u.limit}`}</Txt>
    </View>
  );
  return (
    <Screen>
      <Soft>
        {a?.reason === 'sponsored' ? `Your plan is paid for by ${a.employer?.name}.` : a?.reason === 'demo' ? 'Demo account — every Pro feature is on.' : 'Here’s what each plan includes.'}
      </Soft>
      {usage && (
        <Card style={{ marginTop: SP.lg }}>
          <H3 style={{ fontSize: 15 }}>This month on {usage.name}</H3>
          {row('Ask Neo questions', usage.chat)}
          {row('AI document reads', usage.doc)}
          {row('Voice replies', usage.voice, !usage.voiceAllowed)}
          <Small style={{ color: C.inkFaint }}>Resets on the 1st of every month.</Small>
        </Card>
      )}
      <View style={{ gap: 12, marginTop: SP.lg }}>
        {PLANS.map((p) => (
          <React.Fragment key={p.key}>
          <Card style={current === p.key ? { borderWidth: 2, borderColor: C.pine700 } : p.key === 'plan' && !current ? { borderWidth: 2, borderColor: C.mint500 } : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Txt noTr style={{ fontFamily: FONT.display, fontSize: 22 }}>{p.name}</Txt>
              {current === p.key ? <Chip label="Your plan" /> : p.key === 'plan' && !current ? <Chip label="Most popular" /> : null}
            </View>
            <Small style={{ marginBottom: 10 }}>{p.tag}</Small>
            <Bullets items={p.feats} mark="✓" />
            {(p as any).missing ? (
              <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.paper100 }}>
                <Tiny style={{ fontWeight: '800', letterSpacing: 1.2, marginBottom: 4 }}>NOT INCLUDED</Tiny>
                <Bullets items={(p as any).missing} mark="✕" color={C.inkFaint} />
              </View>
            ) : null}
          </Card>
          {p.key === 'plan' ? (
            <Pressable onPress={() => setCompare(true)} accessibilityRole="button" accessibilityLabel="Compare Plan and Pro"
              style={({ pressed }) => ({ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.white, borderRadius: 999, borderWidth: 2, borderColor: C.mint400, paddingHorizontal: 16, paddingVertical: 9, transform: [{ scale: pressed ? 0.97 : 1 }], shadowColor: '#1A2421', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 })}>
              <Glyph name="scale" size={20} />
              <Txt style={{ fontWeight: '800', color: C.pine900 }}>Compare Plan and Pro</Txt>
            </Pressable>
          ) : null}
          </React.Fragment>
        ))}
      </View>
      {!a?.employer && <View style={{ marginTop: SP.lg }}><WorkEmailVerify /></View>}
      <Card tone="paper" style={{ marginTop: SP.lg }}><H3 style={{ fontSize: 15 }}>Changing plans</H3><Small style={{ marginTop: 4 }}>Plan changes aren’t available in the app. Everything included in your current plan works here.</Small></Card>
      <Sheet visible={compare} onClose={() => setCompare(false)} title="Plan vs Pro" full>
        <Small style={{ marginBottom: 10 }}>Same NeoDreams. Pro adds voice and more AI.</Small>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
          <View style={{ flex: 1.2 }} />
          <View style={{ flex: 1, backgroundColor: C.pine900, borderRadius: 12, padding: 8 }}><Txt noTr style={{ color: C.white, fontWeight: '800' }}>Plan</Txt></View>
          <View style={{ flex: 1, backgroundColor: C.paper50, borderWidth: 1, borderColor: C.paper200, borderRadius: 12, padding: 8 }}><Txt noTr style={{ fontWeight: '800' }}>Pro</Txt></View>
        </View>
        {COMPARE_ROWS.map((r, i) => {
          const cell = (v: any, strong: boolean) => v === false ? <Small style={{ color: C.inkFaint }}>✕ Not included</Small> : v === true ? <Txt style={{ color: C.pine800, fontWeight: '800' }}>✓</Txt> : <Small style={strong ? { fontWeight: '800', color: C.ink } : undefined}>{v.en}</Small>;
          return (
            <View key={i} style={{ flexDirection: 'row', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.paper100, alignItems: 'center' }}>
              <View style={{ flex: 1.2, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Glyph name={r.glyph as GlyphName} size={20} />
                <View style={{ flex: 1 }}>
                  <Small style={{ fontWeight: '700', color: C.ink }}>{r.label.en}</Small>
                  {r.diff === 'pro' ? <Tiny style={{ color: '#6C3FB0', fontWeight: '800' }}>Pro only</Tiny> : r.diff === 'more' ? <Tiny style={{ color: C.gold700, fontWeight: '800' }}>{r.x ? `${r.x}× more` : 'More in Pro'}</Tiny> : null}
                </View>
              </View>
              <View style={{ flex: 1, backgroundColor: r.diff !== 'same' ? C.paper50 : 'transparent', borderRadius: 10, padding: 6 }}>{cell(r.plan, false)}</View>
              <View style={{ flex: 1, backgroundColor: r.diff !== 'same' ? C.mint100 : 'transparent', borderRadius: 10, padding: 6 }}>{cell(r.pro, r.diff !== 'same')}</View>
            </View>
          );
        })}
      </Sheet>
      <Disclaimer>NeoDreams is a financial education, organisation and tax-preparation tool — not investment, insurance or CA advice.</Disclaimer>
    </Screen>
  );
}
