// Plans — what each plan includes and which one you're on. Paid from day 1 (D-73): there's no free plan.
// Store rule: digital subscriptions are not sold inside the iOS/Android app (no purchase buttons or links);
// paid features unlock if the account has a plan. Company-benefit users can verify their work email here.
import React from 'react';
import { View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { C, FONT, SP } from '@/lib/theme';
import { Bullets, Card, Chip, Disclaimer, Screen, Soft, Txt, H3, Small } from '@/components/ui';
import { WorkEmailVerify } from '@/components/growth';

const PLANS = [
  { key: 'starter', name: 'Starter', tag: 'Plan your dreams and stick to them', feats: ['Dream plans with dates, monthly amounts and save + loan options', 'Weekly check-in, streaks and Money Quest', 'Up to 3 dreams · share plans on WhatsApp', 'Your tax in plain words + self-filing guide', 'Alerts for deadlines and renewals', '30 Ask PayWatch questions a month'] },
  { key: 'cfo', name: 'CFO', tag: 'Everything, for family and the long run', feats: ['Everything in Starter, unlimited', 'Children’s education & retirement planning', 'CA tools: requests handled for you + one-click ITR pack', 'Full insurance check · policy vault', 'Monthly records, statement scan, portfolio X-ray', 'Year-round Tax Copilot'] },
];

export default function Plans() {
  const { me } = useAuth();
  const a = me?.access;
  const current = me?.plan_status === 'active' ? me?.plan : null;
  const pushed = me?.segment?.plan;
  return (
    <Screen>
      <Soft>
        {a?.reason === 'sponsored' ? `Your plan is paid for by ${a.employer?.name}.` : a?.reason === 'demo' ? 'Demo account — full access.' : 'Here’s what each plan includes.'}
      </Soft>
      <View style={{ gap: 12, marginTop: SP.lg }}>
        {PLANS.map((p) => (
          <Card key={p.key} style={current === p.key ? { borderWidth: 2, borderColor: C.pine700 } : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Txt noTr style={{ fontFamily: FONT.display, fontSize: 22 }}>{p.name}</Txt>
              {current === p.key ? <Chip label="Your plan" /> : pushed === p.key && !current ? <Chip label="Best for you" /> : null}
            </View>
            <Small style={{ marginBottom: 10 }}>{p.tag}</Small>
            <Bullets items={p.feats} mark="✓" />
          </Card>
        ))}
      </View>
      {!a?.employer && <View style={{ marginTop: SP.lg }}><WorkEmailVerify /></View>}
      <Card tone="paper" style={{ marginTop: SP.lg }}><H3 style={{ fontSize: 15 }}>Changing plans</H3><Small style={{ marginTop: 4 }}>Plan changes aren’t available in the app. Everything included in your current plan works here.</Small></Card>
      <Disclaimer>PayWatch is a financial education, organisation and tax-preparation tool — not investment, insurance or CA advice.</Disclaimer>
    </Screen>
  );
}
