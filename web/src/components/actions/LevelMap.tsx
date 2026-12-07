'use client';

// "Money Quest" (D-60, redesigned D-85) — a game-style level map for the action plan. Every action is a level on a
// winding road through five themed worlds. Done levels are gold coins with stars, the current level bounces with a
// "you are here" Neo pin, locked levels wait with a gift on top. Every level cleared earns a scratch card; every 5th
// (the end of a world) earns a golden card. Unscratched cards bounce on the map until you open them.

import Link from 'next/link';
import { useEffect, useMemo, useRef } from 'react';
import type { Reward } from '@/components/rewards/ScratchCard';

export interface Level { id: string; title: string; done: boolean; points: number; n: number }

const WORLDS = [
  { name: 'Sprout Valley', emoji: '🌱', from: '#DDF6E8', to: '#BFEBD3', ink: '#16544B', deco: ['🌿', '🌼', '🐝', '🍃', '🌱', '🌷'] },
  { name: 'Shield Fort', emoji: '🛡️', from: '#E1EEFB', to: '#C5DCF5', ink: '#1B4F72', deco: ['🏰', '☁️', '⚔️', '🛡️', '🚩', '☁️'] },
  { name: 'Tax Canyon', emoji: '🏜️', from: '#FBEBD9', to: '#F5D3B0', ink: '#9A4F12', deco: ['🌵', '☀️', '🪨', '📜', '🌵', '🦎'] },
  { name: 'Wealth Woods', emoji: '🌳', from: '#E9F3D6', to: '#D2E7AE', ink: '#4E6B12', deco: ['🌳', '🍄', '🦉', '🌲', '🪙', '🍂'] },
  { name: 'Freedom Peak', emoji: '🏔️', from: '#EEE8FB', to: '#D9CDF5', ink: '#5B3A8E', deco: ['🏔️', '❄️', '🦅', '⭐', '🚩', '✨'] },
];
const PER_WORLD = 5;
export const worldOf = (n: number) => WORLDS[Math.min(WORLDS.length - 1, Math.floor((n - 1) / PER_WORLD))];

/** Done actions first (oldest completion = level 1), then open ones in the order you should do them. */
export function buildLevels(actions: any[]): Level[] {
  const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const done = actions.filter((a) => a.status === 'done')
    .sort((a, b) => String(a.completed_at || '').localeCompare(String(b.completed_at || '')));
  const open = actions.filter((a) => ['pending', 'in_progress', 'deferred'].includes(a.status))
    .sort((a, b) => (rank[a.priority || 'medium'] - rank[b.priority || 'medium']) || (b.impact_score - a.impact_score));
  return [...done, ...open].map((a, i) => ({ id: a.action_id, title: a.title, done: a.status === 'done', points: Number(a.impact_score) || 0, n: i + 1 }));
}

const GAP = 104, W = 300, AMP = 78, R = 26, TOP_PAD = 70, BOTTOM_PAD = 70;

export function LevelMap({ actions, onPick, celebrate, rewards = [], onOpenReward }: {
  actions: any[]; onPick: (id: string) => void; celebrate?: number; rewards?: Reward[]; onOpenReward?: (r: Reward) => void;
}) {
  const levels = useMemo(() => buildLevels(actions), [actions]);
  const scroller = useRef<HTMLDivElement>(null);
  const current = levels.find((l) => !l.done);
  const doneCount = levels.filter((l) => l.done).length;
  const xpDone = levels.filter((l) => l.done).reduce((s, l) => s + l.points, 0);
  const xpAll = levels.reduce((s, l) => s + l.points, 0) || 1;
  const height = Math.max(levels.length - 1, 0) * GAP + TOP_PAD + BOTTOM_PAD;
  const byLevel = useMemo(() => new Map(rewards.map((r) => [r.level, r])), [rewards]);
  const unscratched = rewards.filter((r) => r.status === 'new');
  // Level 1 at the bottom, climbing upward.
  const pos = (n: number) => ({ x: W / 2 + Math.sin((n - 1) * 1.15) * AMP, y: height - BOTTOM_PAD - (n - 1) * GAP });

  const path = useMemo(() => {
    if (!levels.length) return { all: '', done: '' };
    const pts = levels.map((l) => pos(l.n));
    const seg = (to: number) => pts.slice(0, to).reduce((d, p, i) => {
      if (i === 0) return `M${p.x},${p.y}`;
      const q = pts[i - 1]; const my = (q.y + p.y) / 2;
      return `${d} C${q.x},${my} ${p.x},${my} ${p.x},${p.y}`;
    }, '');
    return { all: seg(pts.length), done: seg(Math.max(1, doneCount + (current ? 1 : 0))) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levels, doneCount, height]);

  useEffect(() => {
    const el = scroller.current; if (!el) return;
    const target = current ? pos(current.n).y : 0;
    el.scrollTo({ top: Math.max(0, target - el.clientHeight * 0.55), behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, levels.length]);

  const levelNo = current ? current.n : levels.length;
  const world = worldOf(Math.max(1, levelNo));
  const toGolden = current ? PER_WORLD - ((current.n - 1) % PER_WORLD) : 0;
  const pct = Math.round((xpDone / xpAll) * 100);

  return (
    <aside className="card overflow-hidden relative lg:sticky lg:top-6 !p-0">
      {/* Header */}
      <div className="p-5 text-white relative overflow-hidden" style={{ background: 'radial-gradient(120% 90% at 100% 0%, #2FBC9B 0%, #16544B 38%, #07211D 100%)' }}>
        <div className="absolute inset-0 opacity-30 nd-stars" aria-hidden />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.25em] text-mint-300">Money Quest</p>
            <p className="font-display text-4xl font-semibold leading-none mt-1.5">{current ? `Level ${levelNo}` : levels.length ? 'Quest complete!' : 'Level 1'}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-xs font-bold backdrop-blur" style={{ background: 'rgba(255,255,255,.12)' }}>{world.emoji} {world.name}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold tabular-nums">{doneCount}<span className="text-white/50 text-base">/{levels.length}</span></p>
            <p className="text-[11px] text-white/60 -mt-0.5">levels cleared</p>
          </div>
        </div>
        <div className="relative mt-4 h-3 rounded-full bg-white/15 overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700 relative overflow-hidden" style={{ width: `${Math.max(pct, 3)}%`, background: 'linear-gradient(90deg,#4ECCAE,#E0A23B)' }}>
            <span className="absolute inset-0 nd-foil-shine" aria-hidden />
          </div>
        </div>
        <div className="relative mt-1.5 flex justify-between text-[11px] text-white/70">
          <span>{xpDone} / {xpAll} score points</span>
          {current && <span>🏆 Golden card in {toGolden} level{toGolden === 1 ? '' : 's'}</span>}
        </div>
        {unscratched.length > 0 && (
          <button onClick={() => onOpenReward?.(unscratched[0])}
            className="relative mt-4 w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-pine-950 font-bold shadow-lg pw-shimmer-cta active:scale-[0.98] transition">
            <span className="text-2xl nd-bob">🎟️</span>
            <span className="flex-1 leading-tight">{unscratched.length} scratch card{unscratched.length > 1 ? 's' : ''} waiting<br /><span className="text-xs font-semibold opacity-75">Tap to scratch</span></span>
            <span aria-hidden>→</span>
          </button>
        )}
      </div>

      {/* The map */}
      <div ref={scroller} className="relative h-[420px] lg:h-[560px] overflow-y-auto overflow-x-hidden pw-deck" aria-label="Level map">
        {levels.length === 0 ? (
          <p className="p-6 text-sm text-ink-soft text-center">Your levels appear here as NeoDreams finds steps for you.</p>
        ) : (
          <div className="relative mx-auto" style={{ width: W, height }}>
            {/* world bands with scenery */}
            {Array.from({ length: Math.ceil(levels.length / PER_WORLD) }).map((_, w) => {
              const first = w * PER_WORLD + 1, last = Math.min(levels.length, first + PER_WORLD - 1);
              const top = w === Math.ceil(levels.length / PER_WORLD) - 1 ? 0 : pos(last).y - GAP / 2;
              const bottom = w === 0 ? height : pos(first).y + GAP / 2;
              const wd = WORLDS[Math.min(WORLDS.length - 1, w)];
              return (
                <div key={w} className="absolute -left-40 -right-40 overflow-hidden" style={{ top, height: bottom - top, background: `linear-gradient(180deg, ${wd.to}, ${wd.from})` }}>
                  {wd.deco.map((d, i) => (
                    <span key={i} className="absolute text-2xl select-none nd-float" aria-hidden
                      style={{ left: `calc(50% + ${(i % 2 ? 1 : -1) * (150 + (i * 23) % 40)}px)`, top: `${12 + ((i * 37) % 76)}%`, opacity: 0.55, animationDelay: `${i * 0.7}s` }}>{d}</span>
                  ))}
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-2 rounded-full bg-white/85 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.16em] shadow-sm" style={{ color: wd.ink }}>{wd.emoji} {wd.name}</span>
                </div>
              );
            })}
            <svg className="absolute inset-0 overflow-visible" width={W} height={height} aria-hidden>
              <defs>
                <linearGradient id="nd-road-done" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#2FBC9B" /><stop offset="1" stopColor="#E0A23B" /></linearGradient>
              </defs>
              <path d={path.all} fill="none" stroke="rgba(11,47,42,.10)" strokeWidth={26} strokeLinecap="round" transform="translate(0,4)" />
              <path d={path.all} fill="none" stroke="#FFFFFF" strokeWidth={22} strokeLinecap="round" />
              <path d={path.all} fill="none" stroke="#E7E2D6" strokeWidth={4} strokeDasharray="1 14" strokeLinecap="round" />
              <path d={path.done} fill="none" stroke="url(#nd-road-done)" strokeWidth={14} strokeLinecap="round" className="pw-quest-path" />
            </svg>
            {levels.map((l) => {
              const p = pos(l.n);
              const isCur = current?.id === l.id;
              const golden = l.n % PER_WORLD === 0;
              const card = byLevel.get(l.n);
              const size = isCur ? R * 2.6 : R * 2.1;
              return (
                <div key={l.id} className="group/lvl absolute -translate-x-1/2 -translate-y-1/2" style={{ left: p.x, top: p.y }}>
                  {isCur && (
                    <span className="absolute left-1/2 -translate-x-1/2 -top-14 pw-quest-pin z-10" aria-hidden>
                      <span className="relative block rounded-full bg-white px-2 py-1 text-[10px] font-extrabold text-pine-800 shadow-lg whitespace-nowrap">You are here
                        <span className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-2 h-2 rotate-45 bg-white" /></span>
                    </span>
                  )}
                  <button onClick={() => onPick(l.id)} title={`Level ${l.n}: ${l.title}`} className="group relative focus:outline-none">
                    {isCur && <span className="absolute inset-0 rounded-full nd-ping" aria-hidden />}
                    <span className={`relative grid place-items-center rounded-full font-display font-bold transition-transform group-hover:scale-110 group-active:scale-95
                      ${l.done ? 'text-white' : isCur ? 'text-white pw-quest-cur' : 'text-ink-faint'}`}
                      style={{
                        width: size, height: size, fontSize: isCur ? 22 : 16,
                        background: l.done ? 'radial-gradient(circle at 35% 30%, #FDE68A, #E0A23B 55%, #B7791F)' : isCur ? 'radial-gradient(circle at 35% 30%, #83DEC7, #2FBC9B 50%, #16544B)' : 'radial-gradient(circle at 35% 30%, #FFFFFF, #F2EFE8)',
                        boxShadow: l.done ? '0 6px 0 #9A6B12, 0 10px 18px rgba(154,107,18,.35)' : isCur ? '0 6px 0 #0B2F2A, 0 12px 24px rgba(47,188,155,.45)' : '0 5px 0 #D9D3C4, 0 8px 14px rgba(26,36,33,.10)',
                        border: '3px solid rgba(255,255,255,.9)',
                      }}>
                      {l.done ? '★' : l.n}
                    </span>
                    {l.done && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-0.5 text-[11px] drop-shadow" aria-hidden>
                        <span className="-rotate-12 translate-y-0.5">⭐</span><span>⭐</span><span className="rotate-12 translate-y-0.5">⭐</span>
                      </span>
                    )}
                    {!l.done && !isCur && <span className="absolute -bottom-1 -right-1 text-[12px]" aria-hidden>🔒</span>}
                  </button>
                  {/* rewards on the map */}
                  {card && card.status === 'new' ? (
                    <button onClick={() => onOpenReward?.(card)} className="absolute -right-11 top-1/2 -translate-y-1/2 text-2xl nd-bob drop-shadow-md" title="Scratch your card">{golden ? '🏆' : '🎟️'}</button>
                  ) : !l.done ? (
                    <span className={`absolute -right-9 top-1/2 -translate-y-1/2 ${golden ? 'text-2xl' : 'text-base opacity-80'}`} title={golden ? 'Golden card' : 'Scratch card'} aria-hidden>{golden ? '🏆' : '🎁'}</span>
                  ) : null}
                  <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full mt-2 w-44 text-center text-[10.5px] leading-tight font-semibold text-ink-soft bg-white/95 rounded-lg px-2 py-1 shadow opacity-0 transition-opacity group-hover/lvl:opacity-100">
                    Level {l.n}: {l.title}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {celebrate ? <Confetti key={celebrate} /> : null}
      {current && (
        <div className="p-4 border-t border-paper-100 bg-paper-50">
          <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-ink-faint">Next up · Level {current.n}</p>
          <button onClick={() => onPick(current.id)} className="mt-1 text-sm font-bold text-left hover:text-pine-700">{current.title} →</button>
          <p className="text-[11px] text-ink-soft mt-1">+{current.points} score points · wins a {current.n % PER_WORLD === 0 ? '🏆 golden card' : '🎟️ scratch card'}</p>
        </div>
      )}
      <Link href="/rewards" className="block text-center text-xs font-bold text-pine-700 py-3 border-t border-paper-100 hover:bg-paper-50">🎁 My rewards & badges →</Link>
    </aside>
  );
}

function Confetti() {
  const bits = Array.from({ length: 32 });
  const colors = ['#2FBC9B', '#E0A23B', '#E5484D', '#2E86C1', '#8E5FD0'];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {bits.map((_, i) => (
        <span key={i} className="pw-confetti absolute top-0 w-2 h-3 rounded-sm"
          style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 7) * 60}ms`, transform: `rotate(${i * 29}deg)` }} />
      ))}
    </div>
  );
}
