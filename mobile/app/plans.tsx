// Plans — what each plan includes, which one you're on, and this month's usage. Paid from day 1 (D-73);
// pricing v2 (D-80): Plan · Pro (voice assistant) · Student (college email) · Enterprise (company seats).
// Store rule: digital subscriptions are not sold inside the iOS/Android app — no purchase buttons, links or
// prices pointing to an outside purchase. Paid features simply unlock if the account has a plan.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { get } from '@/lib/api';
import { C, FONT, SP } from '@/lib/theme';
import { Bullets, Card, Chip, Disclaimer, Screen, Soft, Txt, H3, Small } from '@/components/ui';
import { WorkEmailVerify } from '@/components/growth';

const PLANS = [
  { key: 'plan', name: 'Plan', tag: 'Everything you need to plan every dream', feats: [
    'Unlimited dreams, each with a date, a monthly amount and a save + loan plan',
    'Your tax in plain words · both regimes · ITR pack for your CA',
    'Insurance check · policy vault with renewal alerts',
    'Investing guidance by fund category · portfolio X-ray',
    'Weekly check-in, Money Quest and smart alerts',
    'Ask Neo by chat: 60 questions a month (English & हिंदी)',
    '10 AI document reads a month',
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
  ] },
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
          <Card key={p.key} style={current === p.key ? { borderWidth: 2, borderColor: C.pine700 } : p.key === 'plan' && !current ? { borderWidth: 2, borderColor: C.mint500 } : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Txt noTr style={{ fontFamily: FONT.display, fontSize: 22 }}>{p.name}</Txt>
              {current === p.key ? <Chip label="Your plan" /> : p.key === 'plan' && !current ? <Chip label="Most popular" /> : null}
            </View>
            <Small style={{ marginBottom: 10 }}>{p.tag}</Small>
            <Bullets items={p.feats} mark="✓" />
          </Card>
        ))}
      </View>
      {!a?.employer && <View style={{ marginTop: SP.lg }}><WorkEmailVerify /></View>}
      <Card tone="paper" style={{ marginTop: SP.lg }}><H3 style={{ fontSize: 15 }}>Changing plans</H3><Small style={{ marginTop: 4 }}>Plan changes aren’t available in the app. Everything included in your current plan works here.</Small></Card>
      <Disclaimer>NeoDreams is a financial education, organisation and tax-preparation tool — not investment, insurance or CA advice.</Disclaimer>
    </Screen>
  );
}
