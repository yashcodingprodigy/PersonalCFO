'use client';
// My rewards (D-85) — every Money Quest level cleared earns a scratch card; every world cleared earns a golden card
// and a badge. Scratch the new ones, use perks, see sample coupons and the badge shelf.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { get } from '@/lib/api';
import { LoadingScreen } from '@/components/Skeleton';
import { ScratchCardModal, RewardTile, Reward } from '@/components/rewards/ScratchCard';
import { Glyph } from '@/components/Glyph';
import { QUEST_WORLDS } from '@/lib/questWorlds';

const ALL_BADGES = QUEST_WORLDS.map((w) => ({ name: w.badge, glyph: w.glyph, world: w.name, tint: w.node[0] }));

export default function RewardsPage() {
  const [data, setData] = useState<any>(null);
  const [open, setOpen] = useState<Reward | null>(null);
  async function load() { setData(await get('/rewards')); }
  useEffect(() => { load().catch(() => setData({ rewards: [], unscratched: 0, levelsCleared: 0, nextGoldenAt: 5, badges: [] })); }, []);

  if (!data) return <div className="relative min-h-[60vh]"><LoadingScreen loading quips={['Polishing your scratch cards…', 'Counting your stars…', 'Checking the prize vault…']} /></div>;
  const rewards: Reward[] = data.rewards || [];
  const fresh = rewards.filter((r) => r.status === 'new');
  const rest = rewards.filter((r) => r.status !== 'new');
  const owned = new Set((data.badges || []).map((b: any) => b.world));
  const toGolden = Math.max(0, data.nextGoldenAt - data.levelsCleared);

  const update = (x: Reward) => setData((d: any) => ({ ...d, rewards: d.rewards.map((r: Reward) => (r.id === x.id ? x : r)), unscratched: d.rewards.filter((r: Reward) => (r.id === x.id ? x : r).status === 'new').length }));

  return (
    <div className="space-y-8 pw-page-in">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white" style={{ background: 'radial-gradient(120% 120% at 100% 0%, #2FBC9B 0%, #16544B 40%, #07211D 100%)' }}>
        <div className="absolute inset-0 opacity-30 nd-stars" aria-hidden />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[.3em] text-mint-300">Money Quest rewards</p>
            <h1 className="font-display text-4xl font-medium mt-2">Finish moves, win scratch cards</h1>
            <p className="text-sm text-white/70 mt-2 max-w-lg">Every level you clear on the Actions map earns a scratch card. Clear a whole world (Safety Net, Protection, Tax Saver, Wealth Builder, Financial Freedom) for a golden card and its badge.</p>
          </div>
          <div className="flex gap-3">
            <Stat n={data.levelsCleared} label="levels cleared" />
            <Stat n={data.unscratched} label="to scratch" glow={data.unscratched > 0} />
            <Stat n={owned.size} label="badges" />
          </div>
        </div>
        <div className="relative mt-6 rounded-2xl bg-white/10 p-4 flex items-center gap-4">
          <Glyph name="trophy" size={36} tone="dark" />
          <div className="flex-1">
            <p className="text-sm font-bold">{toGolden === 0 ? 'Golden card unlocked!' : `${toGolden} more level${toGolden === 1 ? '' : 's'} to your next golden card`}</p>
            <div className="mt-2 h-2.5 rounded-full bg-white/15 overflow-hidden">
              <div className="h-full rounded-full relative overflow-hidden" style={{ width: `${((5 - toGolden) / 5) * 100}%`, background: 'linear-gradient(90deg,#4ECCAE,#E0A23B)' }}><span className="absolute inset-0 nd-foil-shine" /></div>
            </div>
          </div>
          <Link href="/actions" className="rounded-full bg-white text-pine-950 px-4 py-2 text-sm font-bold whitespace-nowrap active:scale-95 transition">Play next level →</Link>
        </div>
      </section>

      {/* New cards */}
      <section>
        <h2 className="font-display text-2xl font-medium">Ready to scratch {fresh.length > 0 && <span className="ml-2 chip bg-mint-100 text-pine-800 align-middle">{fresh.length}</span>}</h2>
        {fresh.length === 0 ? (
          <div className="card p-8 mt-4 text-center">
            <Glyph name="ticket" size={52} />
            <p className="text-sm text-ink-soft mt-2">No cards waiting. Finish your next money move to win one.</p>
            <Link href="/actions" className="btn-primary mt-4">Go to my moves</Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {fresh.map((r) => <RewardTile key={r.id} r={r} onOpen={() => setOpen(r)} />)}
          </div>
        )}
      </section>

      {/* Badges */}
      <section>
        <h2 className="font-display text-2xl font-medium">Badges</h2>
        <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-3">
          {ALL_BADGES.map((b) => {
            const has = owned.has(QUEST_WORLDS.find((w) => w.badge === b.name)?.key);
            return (
              <div key={b.name} className={`rounded-3xl p-4 text-center border ${has ? 'bg-gradient-to-b from-gold-100 to-white border-gold-500/40 shadow-card' : 'bg-paper-50 border-paper-200'}`}>
                <div className={`mx-auto w-14 h-14 rounded-full grid place-items-center ${has ? 'shadow' : 'bg-paper-100 grayscale opacity-50'}`} style={has ? { background: b.tint } : undefined}><Glyph name={has ? b.glyph : 'lock'} size={32} /></div>
                <p className={`text-xs font-bold mt-2 ${has ? 'text-ink' : 'text-ink-faint'}`}>{b.name}</p>
                <p className="text-[10px] text-ink-faint">{b.world}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* History */}
      {rest.length > 0 && (
        <section>
          <h2 className="font-display text-2xl font-medium">Your rewards</h2>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {rest.map((r) => <RewardTile key={r.id} r={r} onOpen={() => setOpen(r)} />)}
          </div>
        </section>
      )}

      <p className="text-[11px] text-ink-faint max-w-2xl">Rewards are NeoDreams perks (extra AI reads and questions, Pro for a week) and badges. Perks last until the end of the month you use them and cards expire 30 days after you win them. Coupons marked “sample” are for the demo only and can’t be redeemed. NeoDreams never takes money from brands or financial companies for rewards.</p>

      {open && <ScratchCardModal reward={open} onClose={() => { setOpen(null); load().catch(() => {}); }} onChange={update} />}
    </div>
  );
}

function Stat({ n, label, glow }: { n: number; label: string; glow?: boolean }) {
  return (
    <div className={`rounded-2xl px-4 py-3 text-center min-w-[84px] ${glow ? 'bg-gold-500 text-pine-950 shadow-lg' : 'bg-white/10'}`}>
      <p className="text-2xl font-extrabold tabular-nums">{n}</p>
      <p className={`text-[11px] ${glow ? 'text-pine-950/70' : 'text-white/60'}`}>{label}</p>
    </div>
  );
}
