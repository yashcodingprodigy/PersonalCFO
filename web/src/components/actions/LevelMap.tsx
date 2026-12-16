'use client';

// "Money Quest" (D-60 → D-85 → D-91). A game map for the action plan: every action is a level on a winding road that
// climbs through five money worlds — Safety Net, Protection, Tax Saver, Wealth Builder, Financial Freedom. Each world is
// a painted scene (code-drawn, glyph style). Done levels are gold
// coins, locked ones show their prize. Clearing a level plays our Lottie burst and earns a scratch card; every 5th level
// earns a golden card. Gestures: drag the map with the mouse (touch scrolls natively), tap a world chip to fly there,
// tap a level to open its move.

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Reward } from '@/components/rewards/ScratchCard';
import { Glyph } from '@/components/Glyph';
import { LottieFx } from '@/components/LottieFx';
import { PER_WORLD, QUEST_WORLDS, buildLevels, worldOf, type Level, type QuestWorld } from '@/lib/questWorlds';

export { buildLevels, worldOf };
export type { Level };

const GAP = 108, W = 300, AMP = 74, R = 25, TOP_PAD = 90, BOTTOM_PAD = 80, BLEED = 160;

export function LevelMap({ actions, onPick, celebrate, rewards = [], onOpenReward }: {
  actions: any[]; onPick: (id: string) => void; celebrate?: number; rewards?: Reward[]; onOpenReward?: (r: Reward) => void;
}) {
  const levels = useMemo(() => buildLevels(actions), [actions]);
  const scroller = useRef<HTMLDivElement>(null);
  const [burst, setBurst] = useState(0);
  const [rain, setRain] = useState(0);
  const current = levels.find((l) => !l.done);
  const doneCount = levels.filter((l) => l.done).length;
  const xpDone = Math.round(levels.reduce((s, l) => s + l.points * (l.done ? 1 : l.progress || 0), 0));   // D-100: part-done moves earn part of their points
  const xpAll = levels.reduce((s, l) => s + l.points, 0) || 1;
  const height = Math.max(levels.length - 1, 0) * GAP + TOP_PAD + BOTTOM_PAD;
  const byLevel = useMemo(() => new Map(rewards.map((r) => [r.level, r])), [rewards]);
  const unscratched = rewards.filter((r) => r.status === 'new');
  const worldCount = Math.max(1, Math.ceil(levels.length / PER_WORLD));
  // Level 1 at the bottom, climbing upward.
  const pos = (n: number) => ({ x: W / 2 + Math.sin((n - 1) * 1.1) * AMP, y: height - BOTTOM_PAD - (n - 1) * GAP });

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

  const scrollToY = (y: number, smooth = true) => {
    const el = scroller.current; if (!el) return;
    el.scrollTo({ top: Math.max(0, y - el.clientHeight * 0.55), behavior: smooth ? 'smooth' : 'auto' });
  };
  useEffect(() => { scrollToY(current ? pos(current.n).y : 0); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [current?.id, levels.length]);

  // A level was just cleared → burst on the new current level; confetti rain when a world was finished.
  useEffect(() => {
    if (!celebrate) return;
    setBurst((b) => b + 1);
    if (doneCount > 0 && doneCount % PER_WORLD === 0) setRain((r) => r + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrate]);

  // Drag-to-pan with a mouse (touch and trackpads scroll natively).
  useEffect(() => {
    const el = scroller.current; if (!el) return;
    let startY = 0, startTop = 0, dragging = false, moved = false;
    const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; dragging = true; moved = false; startY = e.clientY; startTop = el.scrollTop; };
    const move = (e: PointerEvent) => {
      if (!dragging) return; const dy = e.clientY - startY;
      if (Math.abs(dy) > 4) { moved = true; el.classList.add('cursor-grabbing'); }
      el.scrollTop = startTop - dy;
    };
    const up = () => { dragging = false; el.classList.remove('cursor-grabbing'); };
    const click = (e: MouseEvent) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } };
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    el.addEventListener('click', click, true);
    return () => { el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); el.removeEventListener('click', click, true); };
  }, []);

  const levelNo = current ? current.n : levels.length;
  const world = worldOf(Math.max(1, levelNo));
  const toGolden = current ? PER_WORLD - ((current.n - 1) % PER_WORLD) : 0;
  const pct = Math.round((xpDone / xpAll) * 100);
  const curPos = current ? pos(current.n) : null;

  return (
    <aside data-tour="quest" className="card overflow-hidden relative lg:sticky lg:top-6 !p-0">
      {/* Header — painted in the current world's colours */}
      <div className="p-5 relative overflow-hidden" style={{ background: `linear-gradient(160deg, ${world.node[1]} 0%, ${world.node[2]} 100%)`, color: '#fff' }}>
        <svg className="absolute -right-6 -bottom-8 opacity-25" width="170" height="120" viewBox="0 0 170 120" aria-hidden>
          <path d="M0 120 L50 40 L80 80 L110 20 L170 120Z" fill="#fff" />
        </svg>
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[.25em] text-white/75">Money Quest</p>
            <p className="font-display text-4xl font-semibold leading-none mt-1.5">{current ? `Level ${levelNo}` : levels.length ? 'Quest complete!' : 'Level 1'}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: 'rgba(255,255,255,.9)', color: world.ink }}>
              <Glyph name={world.glyph} size={16} /> {world.name}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-2xl font-extrabold tabular-nums">{doneCount}<span className="text-white/60 text-base">/{levels.length}</span></p>
            <p className="text-[11px] text-white/75 -mt-0.5">levels cleared</p>
          </div>
        </div>
        <div className="relative mt-4 h-3 rounded-full bg-black/15 overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700 relative overflow-hidden" style={{ width: `${Math.max(pct, 3)}%`, background: 'linear-gradient(90deg,#FFE08A,#FFB547)' }}>
            <span className="absolute inset-0 nd-foil-shine" aria-hidden />
          </div>
        </div>
        <div className="relative mt-1.5 flex justify-between gap-2 text-[11px] text-white/85">
          <span className="tabular-nums">{xpDone} / {xpAll} score points</span>
          {current && <span className="inline-flex items-center gap-1"><Glyph name="trophy" size={14} tone="dark" /> Golden card in {toGolden}</span>}
        </div>
        {unscratched.length > 0 && (
          <button onClick={() => onOpenReward?.(unscratched[0])}
            className="relative mt-4 w-full flex items-center gap-3 rounded-2xl bg-white px-3.5 py-2.5 text-left text-pine-950 font-bold shadow-lg active:scale-[0.97] transition">
            <span className="nd-bob"><Glyph name="ticket" size={30} /></span>
            <span className="flex-1 leading-tight">{unscratched.length} scratch card{unscratched.length > 1 ? 's' : ''} waiting<br /><span className="text-xs font-semibold opacity-70">Tap to scratch</span></span>
            <span aria-hidden>→</span>
          </button>
        )}
      </div>

      {/* World chips: tap to fly to a world */}
      {levels.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto px-3 py-2.5 bg-paper-50 border-b border-paper-100 pw-deck" role="tablist" aria-label="Worlds">
          {QUEST_WORLDS.slice(0, worldCount).map((w, i) => {
            const first = i * PER_WORLD + 1, last = Math.min(levels.length, first + PER_WORLD - 1);
            const cleared = levels.filter((l) => l.n >= first && l.n <= last && l.done).length;
            const here = world.key === w.key;
            return (
              <button key={w.key} role="tab" aria-selected={here} onClick={() => scrollToY((pos(first).y + pos(last).y) / 2)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full pl-1.5 pr-2.5 py-1 text-[11px] font-bold transition active:scale-[0.97] ${here ? 'bg-white shadow-sm' : 'opacity-75 hover:opacity-100'}`}
                style={{ color: w.ink }}>
                <Glyph name={w.glyph} size={18} /> {w.name}
                <span className="tabular-nums text-ink-faint font-semibold">{cleared}/{last - first + 1}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* The map */}
      <div ref={scroller} className="relative h-[440px] lg:h-[560px] overflow-y-auto overflow-x-hidden pw-deck cursor-grab select-none" aria-label="Level map">
        {levels.length === 0 ? (
          <div className="p-6 text-center">
            <span className="mx-auto grid place-items-center w-16 h-16 rounded-2xl bg-paper-100"><Glyph name="compass" size={40} /></span>
            <p className="text-sm text-ink-soft mt-2">Your levels appear here as NeoDreams finds steps for you.</p>
          </div>
        ) : (
          <div className="relative mx-auto" style={{ width: W, height }}>
            {Array.from({ length: worldCount }).map((_, w) => {
              const first = w * PER_WORLD + 1, last = Math.min(levels.length, first + PER_WORLD - 1);
              const top = w === worldCount - 1 ? 0 : pos(last).y - GAP / 2;
              const bottom = w === 0 ? height : pos(first).y + GAP / 2;
              return <WorldScene key={w} world={QUEST_WORLDS[Math.min(QUEST_WORLDS.length - 1, w)]} top={top} height={bottom - top} seed={w}
                pathX={(y) => W / 2 + Math.sin(((height - BOTTOM_PAD - (top + y)) / GAP) * 1.1) * AMP} />;
            })}
            <svg className="absolute inset-0 overflow-visible" width={W} height={height} aria-hidden>
              <defs>
                <linearGradient id="nd-road-done" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#FFB547" /><stop offset="1" stopColor="#FF7A5C" /></linearGradient>
              </defs>
              <path d={path.all} fill="none" stroke="rgba(26,36,33,.14)" strokeWidth={30} strokeLinecap="round" transform="translate(0,5)" />
              <path d={path.all} fill="none" stroke="#1A2421" strokeWidth={28} strokeLinecap="round" />
              <path d={path.all} fill="none" stroke="#FFF8EC" strokeWidth={23} strokeLinecap="round" />
              <path d={path.all} fill="none" stroke="#E9DFC9" strokeWidth={3.5} strokeDasharray="2 14" strokeLinecap="round" />
              <path d={path.done} fill="none" stroke="url(#nd-road-done)" strokeWidth={12} strokeLinecap="round" className="pw-quest-path" />
            </svg>
            {levels.map((l) => (
              <LevelNode key={l.id} l={l} p={pos(l.n)} isCur={current?.id === l.id} world={worldOf(l.n)} card={byLevel.get(l.n)}
                onPick={onPick} onOpenReward={onOpenReward} />
            ))}
            {curPos && (
              <div className="absolute z-20 -translate-x-1/2 pointer-events-none pw-quest-pin" style={{ left: curPos.x, top: curPos.y - 62, transition: 'left .9s cubic-bezier(.32,.72,0,1), top .9s cubic-bezier(.32,.72,0,1)' }}>
                <span className="relative block rounded-full bg-white px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[.12em] text-pine-800 shadow-lg whitespace-nowrap">
                  You are here<span className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-2 h-2 rotate-45 bg-white" />
                </span>
              </div>
            )}
            {burst > 0 && curPos && (
              <div key={`b${burst}`} className="absolute z-30 -translate-x-1/2 -translate-y-1/2" style={{ left: curPos.x, top: curPos.y, width: 240, height: 240 }}>
                <LottieFx name="levelup" />
              </div>
            )}
          </div>
        )}
      </div>
      {rain > 0 && <div key={`r${rain}`} className="absolute inset-0 z-40 pointer-events-none"><LottieFx name="confetti" style={{ width: '100%', height: '100%' }} /></div>}
      {current && (
        <div className="p-4 border-t border-paper-100 bg-paper-50">
          <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-ink-faint">{current.progress > 0 ? `Keep going · Level ${current.n} · ${Math.round(current.progress * 100)}% done` : `Next up · Level ${current.n}`}</p>
          <button onClick={() => onPick(current.id)} className="mt-1 text-sm font-bold text-left hover:text-pine-700">{current.title} →</button>
          <p className="text-[11px] text-ink-soft mt-1 inline-flex items-center gap-1">+{current.points} score points · wins a
            <Glyph name={current.n % PER_WORLD === 0 ? 'trophy' : 'ticket'} size={14} /> {current.n % PER_WORLD === 0 ? 'golden card' : 'scratch card'}</p>
        </div>
      )}
      <Link href="/rewards" className="flex items-center justify-center gap-1.5 text-xs font-bold text-pine-700 py-3 border-t border-paper-100 hover:bg-paper-50">
        <Glyph name="gift" size={16} /> My rewards & badges →
      </Link>
    </aside>
  );
}

function LevelNode({ l, p, isCur, world, card, onPick, onOpenReward }: {
  l: Level; p: { x: number; y: number }; isCur: boolean; world: QuestWorld; card?: Reward; onPick: (id: string) => void; onOpenReward?: (r: Reward) => void;
}) {
  const golden = l.n % PER_WORLD === 0;
  const size = isCur ? R * 2.7 : R * 2.15;
  const prizeLeft = p.x > W / 2;   // keep the prize on the open side of the road
  return (
    <div className="group/lvl absolute -translate-x-1/2 -translate-y-1/2 z-10" style={{ left: p.x, top: p.y }}>
      <button onClick={() => onPick(l.id)} title={`Level ${l.n}: ${l.title}`} className="group relative block focus:outline-none" aria-label={`Level ${l.n}: ${l.title}${l.done ? ' (done)' : l.progress > 0 ? ` (${Math.round(l.progress * 100)}% done)` : ''}`}>
        {isCur && <span className="absolute inset-0 rounded-full nd-ping" style={{ background: world.node[1] }} aria-hidden />}
        <span className={`relative grid place-items-center rounded-full font-display font-bold transition-transform duration-200 group-hover:scale-110 group-active:scale-95 ${isCur ? 'nd-node-bob' : ''}`}
          style={{
            width: size, height: size, fontSize: isCur ? 24 : 17, color: l.done || isCur ? '#fff' : '#9AA5A2',
            background: l.done ? 'radial-gradient(circle at 35% 28%, #FFE9A8, #FFB547 55%, #E08B1E)'
              : isCur ? `radial-gradient(circle at 35% 28%, ${world.node[0]}, ${world.node[1]} 58%, ${world.node[2]})`
              : 'radial-gradient(circle at 35% 28%, #FFFFFF, #EFEAE0)',
            boxShadow: l.done ? '0 5px 0 #A8600B, 0 10px 18px rgba(168,96,11,.3)' : isCur ? `0 6px 0 ${world.node[2]}, 0 12px 24px ${world.node[1]}66` : '0 5px 0 #D6CFBF, 0 8px 14px rgba(26,36,33,.10)',
            border: '3px solid #1A2421',
            textShadow: l.done || isCur ? '0 2px 0 rgba(0,0,0,.25)' : undefined,
          }}>
          {l.done ? <Glyph name="star" size={size * 0.5} /> : l.n}
        </span>
        {!l.done && l.progress > 0 && (
          // D-100: a part-done move — a gold ring fills as the reported amount grows
          <svg className="absolute pointer-events-none" style={{ left: -7, top: -7 }} width={size + 14} height={size + 14} aria-hidden>
            <circle cx={(size + 14) / 2} cy={(size + 14) / 2} r={size / 2 + 4} fill="none" stroke="rgba(26,36,33,.15)" strokeWidth={5} />
            <circle cx={(size + 14) / 2} cy={(size + 14) / 2} r={size / 2 + 4} fill="none" stroke="#FFB547" strokeWidth={5} strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * (size / 2 + 4) * l.progress} ${2 * Math.PI * (size / 2 + 4)}`} transform={`rotate(-90 ${(size + 14) / 2} ${(size + 14) / 2})`} />
          </svg>
        )}
        {!l.done && l.progress > 0 && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-[#FFB547] px-1.5 text-[10px] font-extrabold text-pine-950 shadow whitespace-nowrap">{Math.round(l.progress * 100)}%</span>}
        {!l.done && !isCur && !(l.progress > 0) && <span className="absolute -bottom-1.5 -right-1.5 rounded-full bg-white p-0.5 shadow" aria-hidden><Glyph name="lock" size={14} /></span>}
      </button>
      {card && card.status === 'new' ? (
        <button onClick={() => onOpenReward?.(card)} className={`absolute top-1/2 -translate-y-1/2 nd-bob drop-shadow-md ${prizeLeft ? '-left-12' : '-right-12'}`} title="Scratch your card">
          <Glyph name={golden ? 'trophy' : 'ticket'} size={34} />
        </button>
      ) : !l.done ? (
        <span className={`absolute top-1/2 -translate-y-1/2 ${prizeLeft ? '-left-10' : '-right-10'} ${golden ? '' : 'opacity-90'}`} title={golden ? 'Golden card' : 'Scratch card'} aria-hidden>
          <Glyph name={golden ? 'trophy' : 'gift'} size={golden ? 30 : 22} />
        </span>
      ) : null}
      <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full mt-2.5 w-44 text-center text-[10.5px] leading-tight font-semibold text-ink-soft bg-white/95 rounded-lg px-2 py-1 shadow opacity-0 transition-opacity group-hover/lvl:opacity-100 z-20">
        Level {l.n}: {l.title}
      </span>
    </div>
  );
}

/** A painted world band: sky, sun, drifting clouds, three hill layers and floating glyph props off the road. */
function WorldScene({ world, top, height, seed, pathX }: { world: QuestWorld; top: number; height: number; seed: number; pathX: (y: number) => number }) {
  const bw = W + BLEED * 2;
  const hill = (base: number, amp: number, phase: number) => {
    const y0 = height * base; let d = `M0 ${height} L0 ${y0}`;
    for (let x = 0; x <= bw; x += 40) d += ` L${x} ${y0 + Math.sin(x / 70 + phase) * amp + Math.sin(x / 23 + phase * 2) * amp * 0.25}`;
    return `${d} L${bw} ${height} Z`;
  };
  const props = world.props.map((g, i) => {
    const y = height * (0.08 + ((i + seed) % world.props.length) * 0.135);
    const rx = pathX(y);                                  // road x at this height (map coords)
    const side = rx > W / 2 ? -1 : 1;                     // put the prop on the open side
    const x = side < 0 ? 14 + (i % 3) * 10 : W - 42 - (i % 3) * 10;
    return { g, x, y, size: 26 + ((i * 7) % 12), delay: i * 0.6 };
  });
  return (
    <div className="absolute overflow-hidden pointer-events-none" style={{ top, height, left: -BLEED, width: bw, background: `linear-gradient(180deg, ${world.sky[0]}, ${world.sky[1]})` }} aria-hidden>
      <svg className="absolute inset-0" width={bw} height={height}>
        <circle cx={BLEED + W - 30} cy={height * 0.16} r={26} fill="#FFF3C4" />
        <circle cx={BLEED + W - 30} cy={height * 0.16} r={18} fill="#FFE08A" />
        <path d={hill(0.62, 16, seed)} fill={world.hills[0]} />
        <path d={hill(0.74, 12, seed + 1.7)} fill={world.hills[1]} opacity={0.85} />
        <path d={hill(0.86, 9, seed + 3.1)} fill={world.hills[2]} opacity={0.75} />
      </svg>
      {[0, 1].map((c) => (
        <svg key={c} className="absolute nd-cloud" width="76" height="30" viewBox="0 0 76 30" style={{ top: height * (0.08 + c * 0.3), left: BLEED + (c ? 170 : -10), animationDelay: `${c * -9}s` }}>
          <path d="M14 28C6 28 2 23 4 18C6 13 12 12 15 13C17 6 24 3 31 5C36 1 46 2 49 9C56 7 64 11 64 17C71 17 74 22 72 26C71 28 68 28 66 28Z" fill="#fff" opacity=".9" />
        </svg>
      ))}
      {props.map((p, i) => (
        <span key={i} className="absolute nd-float" style={{ left: BLEED + p.x, top: p.y, animationDelay: `${p.delay}s` }}>
          <Glyph name={p.g} size={p.size} />
        </span>
      ))}
      <span className="absolute left-1/2 -translate-x-1/2 bottom-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.14em] shadow-sm" style={{ color: world.ink }}>
        <Glyph name={world.glyph} size={14} /> {world.name}
      </span>
    </div>
  );
}
