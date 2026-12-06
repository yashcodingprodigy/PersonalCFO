// Legal pages — the full Terms / Privacy Policy / Disclosures live on neodreams.in and open in an in-app browser.
import React, { useEffect } from 'react';
import { router, useLocalSearchParams, Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { WEB_URL } from '@/lib/api';
import { Button, Card, Screen, Soft, H3 } from '@/components/ui';

const TITLES: Record<string, string> = { terms: 'Terms of use', privacy: 'Privacy policy', disclosures: 'Disclosures' };
const SUMMARY: Record<string, string> = {
  terms: 'NeoDreams is a financial education, organisation and tax-preparation tool. It does not give SEBI-registered investment advice, sell insurance itself, or replace a Chartered Accountant.',
  privacy: 'Your data is used only to run NeoDreams for you. Saved documents are encrypted and stored in India; AI, voice and email providers process only what each feature needs. We never sell your data, and you can export or delete everything from Settings at any time. Full policy: neodreams.in/legal/privacy.',
  disclosures: 'Investment guidance is at asset-class / fund-category level only. NeoDreams earns only from your subscription — no commissions or referral fees from insurers, fund houses or brokers. Projections are illustrations, not guarantees.',
};

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const key = TITLES[String(doc)] ? String(doc) : 'terms';
  const open = () => WebBrowser.openBrowserAsync(`${WEB_URL}/legal/${key}`).catch(() => {});
  useEffect(() => { open(); }, [key]);
  return (
    <Screen>
      <Stack.Screen options={{ title: TITLES[key] }} />
      <Card>
        <H3>{TITLES[key]}</H3>
        <Soft style={{ marginTop: 8 }}>{SUMMARY[key]}</Soft>
        <Button title="Read the full document" icon="open-outline" style={{ marginTop: 16 }} onPress={open} />
        <Button kind="ghost" title="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </Card>
    </Screen>
  );
}
