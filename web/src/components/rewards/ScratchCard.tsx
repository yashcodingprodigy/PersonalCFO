'use client';
// Scratch card (D-85). Drag a finger or the mouse across the foil to reveal what you won. The prize is fetched
// from the server the moment you start scratching (it's decided when the card is earned, hidden until now).
// "Reveal" button for keyboard / accessibility. Perks are applied with "Use now"; sample coupons show a code.
import { useCallback, useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { Glyph, type GlyphName } from '@/components/Glyph';
import { GLYPHS } from '@/lib/glyphs';

export interface Reward {
  id: string; level: number; tier: 'level' | 'golden'; status: 'new' | 'revealed' | 'used';
  world?: { key: string; name: string; glyph?: string; badge: string };
  kind?: string; title?: string; body?: string; value?: any; expires_at?: string | null;
}

const W = 300, H = 300;

/** Which glyph shows a reward (new cards carry value.glyph; older ones fall back by kind). */
export function rewardGlyph(r: { kind?: string; tier?: string; value?: any }): GlyphName {
  const g = r.value?.glyph;
  if (g && g in GLYPHS) return g as GlyphName;
  return r.kind === 'ai_reads' ? 'doc' : r.kind === 'ai_chats' ? 'chat' : r.kind === 'pro_week' ? 'mic' : r.kind === 'coupon' ? 'ticket' : r.tier === 'golden' ? 'trophy' : 'gift';
}


export function ScratchCardModal({ reward, onClose, onChange }: { reward: Reward; onClose: () => void; onChange?: (r: Reward) => void }) {
  const [r, setR] = useState<Reward>(reward);
  const [revealed, setRevealed] = useState(reward.status !== 'new');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const fetching = useRef<Promise<void> | null>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moves = useRef(0);
  const golden = r.tier === 'golden';

  useEffect(() => { const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [onClose]);

  // Paint the foil.
  useEffect(() => {
    if (revealed) return;
    const c = canvas.current; if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = W * dpr; c.height = H * dpr;
    const ctx = c.getContext('2d')!; ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, W, H);
    if (golden) { g.addColorStop(0, '#F7D774'); g.addColorStop(0.45, '#E0A23B'); g.addColorStop(0.55, '#FBE7A1'); g.addColorStop(1, '#C08A1E'); }
    else { g.addColorStop(0, '#2FBC9B'); g.addColorStop(0.45, '#16544B'); g.addColorStop(0.55, '#4ECCAE'); g.addColorStop(1, '#0B2F2A'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // sparkle pattern
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let y = 18; y < H; y += 36) for (let x = (y / 36) % 2 ? 18 : 36; x < W; x += 36) star(ctx, x, y, 5);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = '800 22px Manrope, system-ui, sans-serif'; ctx.fillText(golden ? 'GOLDEN CARD' : 'SCRATCH ME', W / 2, H / 2 - 6);
    ctx.font = '600 13px Manrope, system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`Level ${r.level} reward`, W / 2, H / 2 + 18);
    ctx.globalCompositeOperation = 'destination-out';
  }, [revealed, golden, r.level]);

  const fetchPrize = useCallback(() => {
    if (r.status !== 'new' || fetching.current) return fetching.current;
    fetching.current = post(`/rewards/${r.id}/scratch`, {}).then((x: Reward) => { setR(x); onChange?.(x); }).catch(() => {});
    return fetching.current;
  }, [r, onChange]);

  const finish = useCallback(async () => {
    await fetchPrize();
    setRevealed(true);
    try { navigator.vibrate?.([20, 40, 30]); } catch {}
  }, [fetchPrize]);

  const at = (e: React.PointerEvent) => { const b = canvas.current!.getBoundingClientRect(); return { x: (e.clientX - b.left) * (W / b.width), y: (e.clientY - b.top) * (H / b.height) }; };
  const scratch = (p: { x: number; y: number }) => {
    const ctx = canvas.current!.getContext('2d')!;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 44;
    ctx.beginPath(); const l = last.current || p; ctx.moveTo(l.x, l.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, Math.PI * 2); ctx.fill();
    last.current = p;
    if (++moves.current % 8 === 0 && clearedShare(canvas.current!) > 0.45) finish();
  };

  async function use() {
    setBusy(true); setMsg('');
    try { const x = await post(`/rewards/${r.id}/use`, {}); setR(x); onChange?.(x); setMsg(doneText(x)); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }

  const v = r.value || {};
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-pine-950/80 backdrop-blur-sm pw-login-in" role="dialog" aria-modal="true" aria-label="Scratch card" onClick={onClose}>
      <div className="relative w-full max-w-sm text-center" onClick={(e) => e.stopPropagation()}>
        <p className="text-[11px] font-extrabold uppercase tracking-[.3em] text-mint-300 inline-flex items-center gap-1.5">{golden ? <><Glyph name={(r.world?.glyph && r.world.glyph in GLYPHS ? r.world.glyph : 'trophy') as GlyphName} size={16} tone="dark" /> {r.world?.name || 'World'} cleared!</> : `Level ${r.level} cleared`}</p>
        <h2 className="font-display text-3xl text-white mt-1">{revealed ? 'You won!' : 'Scratch to reveal'}</h2>

        <div className={`relative mx-auto mt-5 rounded-[28px] overflow-hidden shadow-2xl ${golden ? 'ring-4 ring-gold-500/70' : 'ring-4 ring-mint-400/40'}`} style={{ width: W, height: H, maxWidth: '100%' }}>
          {/* The prize underneath */}
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-white">
            {r.title ? (
              <>
                <div className="w-20 h-20 rounded-3xl grid place-items-center shadow-inner" style={{ background: v.color ? `${v.color}22` : golden ? '#FAEFD6' : '#DFF5EE' }}><Glyph name={rewardGlyph(r)} size={48} /></div>
                <p className="font-display text-2xl font-semibold mt-4 leading-tight text-ink">{r.title}</p>
                <p className="text-xs text-ink-soft mt-2 leading-relaxed">{r.body}</p>
                {v.badge && <p className="mt-3 chip bg-gold-100 text-gold-700 inline-flex items-center gap-1"><Glyph name="medal" size={14} /> Badge unlocked: {v.badge}</p>}
              </>
            ) : <span className="w-8 h-8 rounded-full border-4 border-mint-100 border-t-mint-500 animate-spin" aria-label="Loading" />}
          </div>
          {/* The foil */}
          {!revealed && (
            <canvas ref={canvas} className="absolute inset-0 w-full h-full touch-none cursor-grab active:cursor-grabbing" style={{ width: '100%', height: '100%' }}
              onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); drawing.current = true; last.current = null; fetchPrize(); scratch(at(e)); }}
              onPointerMove={(e) => drawing.current && scratch(at(e))}
              onPointerUp={() => { drawing.current = false; last.current = null; }}
              onPointerCancel={() => { drawing.current = false; }} />
          )}
          {revealed && <Burst golden={golden} />}
        </div>

        <div className="mt-5 space-y-3">
          {!revealed && <button onClick={finish} className="text-sm font-semibold text-white/80 underline underline-offset-4">Reveal without scratching</button>}
          {revealed && r.kind === 'coupon' && (
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 text-white">
              <p className="text-xs text-white/60">{v.brand} · code</p>
              <div className="mt-1 flex items-center justify-center gap-2">
                <code className="font-mono text-xl font-bold tracking-widest">{v.code}</code>
                <button onClick={() => { navigator.clipboard?.writeText(v.code); setMsg('Code copied'); }} className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">Copy</button>
              </div>
              {v.sample && <p className="text-[11px] text-gold-500 mt-2 font-semibold">Sample coupon for the demo · not redeemable</p>}
            </div>
          )}
          {revealed && r.kind && r.kind !== 'coupon' && r.status !== 'used' && (
            <button onClick={use} disabled={busy} className="w-full min-h-[52px] rounded-2xl font-bold text-pine-950 pw-shimmer-cta transition active:scale-[0.97] disabled:opacity-60">
              {busy ? 'Adding…' : 'Use now'}
            </button>
          )}
          {revealed && r.status === 'used' && r.kind !== 'coupon' && <p className="text-sm font-semibold text-mint-300">✓ {msg || doneText(r)}</p>}
          {msg && r.kind === 'coupon' && <p className="text-sm text-mint-300">{msg}</p>}
          {msg && r.status !== 'used' && r.kind !== 'coupon' && <p className="text-sm text-coral-500">{msg}</p>}
          <button onClick={onClose} className="w-full rounded-2xl py-3 text-sm font-bold text-white/85 hover:bg-white/10">{revealed && r.status !== 'used' && r.kind !== 'coupon' ? 'Save for later' : 'Close'}</button>
        </div>
      </div>
    </div>
  );
}

function doneText(r: Reward): string {
  if (r.kind === 'ai_reads') return `${r.value?.amount} extra AI document reads added for this month`;
  if (r.kind === 'ai_chats') return `${r.value?.amount} extra Ask Neo questions added for this month`;
  if (r.kind === 'pro_week') { const d = Number(r.value?.days) || 1; return `Pro is on for ${d} day${d > 1 ? 's' : ''}. Try talking to Neo!`; }
  return 'Done';
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
}

/** Share of foil already scratched off (samples every 8th pixel). */
function clearedShare(c: HTMLCanvasElement): number {
  const ctx = c.getContext('2d')!; const { data } = ctx.getImageData(0, 0, c.width, c.height);
  let clear = 0, total = 0;
  for (let i = 3; i < data.length; i += 32) { total++; if (data[i] < 40) clear++; }
  return total ? clear / total : 0;
}

function Burst({ golden }: { golden: boolean }) {
  const colors = golden ? ['#E0A23B', '#F7D774', '#fff', '#2FBC9B'] : ['#2FBC9B', '#4ECCAE', '#E0A23B', '#E5705F', '#8E5FD0'];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: 30 }).map((_, i) => (
        <span key={i} className="pw-confetti absolute top-0 w-2 h-3 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 6) * 70}ms`, transform: `rotate(${i * 31}deg)` }} />
      ))}
    </div>
  );
}

/** Small tile for lists: covered foil or a revealed summary. */
export function RewardTile({ r, onOpen }: { r: Reward; onOpen: () => void }) {
  const golden = r.tier === 'golden';
  if (r.status === 'new') {
    return (
      <button onClick={onOpen} className={`relative aspect-square rounded-3xl overflow-hidden text-white shadow-lift transition active:scale-[0.97] hover:-translate-y-0.5 nd-foil ${golden ? 'nd-foil-gold' : ''}`}>
        <span className="absolute inset-0 nd-foil-shine" aria-hidden />
        <span className="relative flex h-full flex-col items-center justify-center gap-1 p-3">
          <span className="nd-bob"><Glyph name={golden ? 'trophy' : 'ticket'} size={40} tone="dark" /></span>
          <span className="text-sm font-extrabold tracking-wide">{golden ? 'Golden card' : 'Scratch me'}</span>
          <span className="text-[11px] text-white/80">Level {r.level}</span>
        </span>
      </button>
    );
  }
  const v = r.value || {};
  return (
    <button onClick={onOpen} className={`relative aspect-square rounded-3xl bg-white border p-3 text-left flex flex-col shadow-card transition hover:-translate-y-0.5 ${golden ? 'border-gold-500/50' : 'border-paper-200'} ${r.status === 'used' ? 'opacity-70' : ''}`}>
      <Glyph name={rewardGlyph(r)} size={32} />
      <span className="mt-auto text-sm font-bold leading-tight text-ink line-clamp-2">{r.title}</span>
      <span className="text-[11px] text-ink-faint mt-1">{r.status === 'used' ? (r.kind === 'coupon' ? 'Code shown' : 'Used ✓') : r.kind === 'coupon' ? (v.sample ? 'Sample coupon' : 'Coupon') : 'Tap to use'}</span>
    </button>
  );
}
