// Rewards (D-85) — scratch cards from Money Quest, badges, and your won perks.
import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useApi } from '@/lib/hooks';
import { C, SP } from '@/lib/theme';
import { Button, Card, Disclaimer, Gap, H3, Loading, Screen, Small, Tiny, Txt } from '@/components/ui';
import { RewardTile, ScratchCardModal, Reward } from '@/components/ScratchCard';
import { Glyph } from '@/components/Glyph';
import { QUEST_WORLDS } from '@/lib/questWorlds';

const BADGES = QUEST_WORLDS.map((w) => ({ key: w.key, name: w.badge, world: w.name, glyph: w.glyph, tint: w.node[0] }));

export default function Rewards() {
  const q = useApi<any>('/rewards');
  const [open, setOpen] = useState<Reward | null>(null);
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - SP.lg * 2 - 24) / 3);
  if (!q.data) return <Screen><Loading /></Screen>;
  const rewards: Reward[] = q.data.rewards || [];
  const fresh = rewards.filter((r) => r.status === 'new');
  const rest = rewards.filter((r) => r.status !== 'new');
  const owned = new Set((q.data.badges || []).map((b: any) => b.world));
  const toGolden = Math.max(0, q.data.nextGoldenAt - q.data.levelsCleared);

  return (
    <Screen onRefresh={q.reload} refreshing={q.refreshing}>
      <Card tone="dark">
        <Tiny style={{ color: C.mint300, fontWeight: '800', letterSpacing: 2 }}>MONEY QUEST REWARDS</Tiny>
        <Txt style={{ color: C.white, fontSize: 24, fontWeight: '800', marginTop: 4 }}>Finish moves, win scratch cards</Txt>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {[[q.data.levelsCleared, 'levels'], [q.data.unscratched, 'to scratch'], [owned.size, 'badges']].map(([n, l], i) => (
            <View key={i} style={{ flex: 1, backgroundColor: i === 1 && Number(n) > 0 ? C.gold : 'rgba(255,255,255,0.1)', borderRadius: 16, padding: 10, alignItems: 'center' }}>
              <Txt noTr style={{ color: i === 1 && Number(n) > 0 ? C.pine950 : C.white, fontSize: 22, fontWeight: '800' }}>{String(n)}</Txt>
              <Tiny style={{ color: i === 1 && Number(n) > 0 ? C.pine900 : 'rgba(255,255,255,0.6)' }}>{String(l)}</Tiny>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
          <Glyph name="trophy" size={18} tone="dark" />
          <Small style={{ color: 'rgba(255,255,255,0.75)', flex: 1 }}>{toGolden === 0 ? 'Golden card unlocked!' : `${toGolden} more level${toGolden === 1 ? '' : 's'} to your next golden card`}</Small>
        </View>
      </Card>

      <Gap h={SP.lg} />
      <H3>{`Ready to scratch${fresh.length ? ` (${fresh.length})` : ''}`}</H3>
      {fresh.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>
          {fresh.map((r) => <RewardTile key={r.id} r={r} size={tile} onOpen={() => setOpen(r)} />)}
        </View>
      ) : (
        <Card style={{ marginTop: 10, alignItems: 'center' }}>
          <Glyph name="ticket" size={44} />
          <Small style={{ textAlign: 'center', marginTop: 6 }}>No cards waiting. Finish your next money move to win one.</Small>
          <Button small title="Go to my moves" onPress={() => router.push('/actions')} style={{ marginTop: 10 }} />
        </Card>
      )}

      <Gap h={SP.lg} />
      <H3>Badges</H3>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
        {BADGES.map((b) => {
          const has = owned.has(b.key);
          return (
            <View key={b.name} style={{ width: tile, padding: 10, borderRadius: 20, alignItems: 'center', backgroundColor: has ? C.gold100 : C.paper50, borderWidth: 1, borderColor: has ? C.gold : C.paper200 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: has ? b.tint : C.paper100, opacity: has ? 1 : 0.5 }}><Glyph name={has ? b.glyph : 'lock'} size={28} /></View>
              <Tiny style={{ fontWeight: '800', color: has ? C.ink : C.inkFaint, textAlign: 'center', marginTop: 4 }}>{b.name}</Tiny>
            </View>
          );
        })}
      </View>

      {rest.length ? (
        <>
          <Gap h={SP.lg} />
          <H3>Your rewards</H3>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>
            {rest.map((r) => <RewardTile key={r.id} r={r} size={tile} onOpen={() => setOpen(r)} />)}
          </View>
        </>
      ) : null}

      <Disclaimer>Rewards are NeoDreams perks (extra AI reads and questions, Pro for a week) and badges. Cards expire 30 days after you win them. Coupons marked “sample” are for the demo only and can’t be redeemed.</Disclaimer>
      <ScratchCardModal reward={open} onClose={() => { setOpen(null); q.reload(); }} />
    </Screen>
  );
}
