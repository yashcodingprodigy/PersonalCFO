// Paid from day 1 (D-73). Shown when the account has no active plan. Store rules: digital subscriptions are
// not sold inside the iOS/Android app and we don't link or point to outside purchase, so this screen only
// explains, lets a company-benefit user verify their work email, and re-checks the account.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { C, FONT, SP } from '@/lib/theme';
import { Button, Card, Screen, Small, Soft, Txt } from '@/components/ui';
import { WorkEmailVerify } from '@/components/growth';

export default function Paywall() {
  const { refreshMe, signOut, me } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <View style={{ marginTop: SP.xl }}>
        <Txt style={{ fontFamily: FONT.display, fontSize: 28 }}>Your plan isn’t active yet</Txt>
        <Soft style={{ marginTop: 8 }}>
          {me?.name ? `${me.name.split(' ')[0]}, your` : 'Your'} dream plan is saved. Neodreams is a paid service, and this account doesn’t have an active plan right now.
        </Soft>
      </View>
      <Card style={{ marginTop: SP.lg }}>
        <Small>Already have a plan on this account, or your company just added you? Check again.</Small>
        <Button title="Check again" onPress={async () => { setBusy(true); await refreshMe(); setBusy(false); }} loading={busy} style={{ marginTop: 10 }} />
      </Card>
      <View style={{ marginTop: SP.lg }}><WorkEmailVerify /></View>
      <Button title="Sign out" kind="ghost" onPress={signOut} style={{ marginTop: SP.lg }} />
      <Small style={{ marginTop: SP.md, color: C.inkFaint }}>Your data stays private and encrypted. You can export or delete it anytime.</Small>
    </Screen>
  );
}
