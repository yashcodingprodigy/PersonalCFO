// Personal investment advisor — PREVIEW for demo accounts (native, D-92). Same flow as the web: today → target (maths
// shown) → rupee gap → monthly plan in named direct funds → dreams → projection → connect a broker and buy (simulated).
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useApi } from '@/lib/hooks';
import { post } from '@/lib/api';
import { inr } from '@/lib/format';
import { C, FONT, SP } from '@/lib/theme';
import { Button, Card, Chip, Disclaimer, Loading, ErrorBox, Small, Soft, Tiny, Txt, Bar, Segmented } from '@/components/ui';
import { Donut } from '@/components/charts';
import { Glyph, GlyphTile, type GlyphName } from '@/components/Glyph';

const CLS: Record<string, { label: string; color: string; glyph: GlyphName }> = {
  equity: { label: 'Equity', color: '#16544B', glyph: 'chartUp' },
  debt: { label: 'Debt', color: '#5AB0FF', glyph: 'shield' },
  gold: { label: 'Gold', color: '#FFB547', glyph: 'gold' },
  cash: { label: 'Cash', color: '#C9C2B2', glyph: 'cash' },
};
const RISK: Record<string, string> = { conservative: 'Play it safe', moderate: 'Balanced', aggressive: 'Go for growth' };
type Step = 'idle' | 'pick' | 'consent' | 'connecting' | 'basket' | 'placing' | 'done';

export function InvestAdvisor({ onShowEducation }: { onShowEducation?: () => void }) {
  const { data: d, loading, error, reload } = useApi<any>('/invest/advisor');
  const [step, setStep] = useState<Step>('idle');
  const [broker, setBroker] = useState<any>(null);
  const [conn, setConn] = useState<any>(null);
  const [basket, setBasket] = useState<Record<string, { on: boolean; amount: number }>>({});
  const [sipDate, setSipDate] = useState(5);
  const [result, setResult] = useState<any>(null);
  const [horizon, setHorizon] = useState<number>(20);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!d) return;
    const b: typeof basket = {};
    for (const l of d.plan.lines) b[l.fund.id + (l.goal || '')] = { on: true, amount: l.monthly };
    setBasket(b);
  }, [d]);
  const proj = useMemo(() => d?.projection?.find((p: any) => p.year === horizon), [d, horizon]);

  if (loading && !d) return <Loading />;
  if (!d) return <ErrorBox message={error || 'Could not load'} onRetry={reload} />;
  const chosen = d.plan.lines.filter((l: any) => basket[l.fund.id + (l.goal || '')]?.on);
  const basketTotal = chosen.reduce((s: number, l: any) => s + (basket[l.fund.id + (l.goal || '')]?.amount || 0), 0);
  const tgt: Record<string, number> = { equity: d.target.equity, debt: d.target.debt, gold: d.target.gold, cash: d.target.cash };

  async function connect(b: any) {
    setBroker(b); setStep('connecting'); setErr('');
    try { const r = await post('/invest/advisor/connect', { brokerId: b.id }); await new Promise((x) => setTimeout(x, 1200)); setConn(r); setStep('basket'); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }
    catch (e: any) { setErr(e.message); setStep('pick'); }
  }
  async function place() {
    setStep('placing'); setErr('');
    const merged: Record<string, any> = {};
    for (const l of chosen) {
      const it = { fundId: l.fund.id, amount: basket[l.fund.id + (l.goal || '')].amount, type: 'sip', sipDate };
      merged[it.fundId] = merged[it.fundId] ? { ...merged[it.fundId], amount: merged[it.fundId].amount + it.amount } : it;
    }
    try { const r = await post('/invest/advisor/orders', { brokerId: broker.id, basket: Object.values(merged) }); await new Promise((x) => setTimeout(x, 1400)); setResult(r); setStep('done'); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }
    catch (e: any) { setErr(e.message); setStep('basket'); }
  }

  return (
    <View style={{ gap: SP.lg }}>
      <Card style={{ backgroundColor: '#ECE3FA', borderColor: '#C9B5EE' }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Glyph name="eye" size={22} />
          <Small style={{ flex: 1, color: '#5B3A8E' }}>{`Investor preview. ${d.preview}`}</Small>
        </View>
        {onShowEducation ? <Pressable onPress={onShowEducation} hitSlop={8}><Tiny style={{ color: '#5B3A8E', fontWeight: '800', marginTop: 8, textDecorationLine: 'underline' }}>See today’s education view</Tiny></Pressable> : null}
      </Card>

      <Card tone="dark">
        <Tiny style={{ color: C.mint300, fontWeight: '800', letterSpacing: 2 }}>YOUR INVESTMENT PLAN</Tiny>
        <Txt style={{ color: C.white, fontFamily: FONT.display, fontSize: 26, marginTop: 6 }}>{`Invest ${inr(d.plan.total)} a month across ${new Set(d.plan.lines.map((l: any) => l.fund.id)).size} funds`}</Txt>
        <Small style={{ color: 'rgba(255,255,255,.75)', marginTop: 6 }}>{`From ${inr(d.cashflow.takeHome)} take-home, ${inr(d.cashflow.expenses)} goes on living costs. Of the ${inr(d.cashflow.free)} left we invest 80% and keep 20% as breathing room.`}</Small>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          {[['Investor type', RISK[d.profile.risk], `Risk ${d.profile.riskScore}/100`], ['Invested now', inr(d.holdings.investable, { compact: true }), `+${inr(d.cashflow.currentSip)}/mo`], ['In 20 years', inr(d.projection.find((p: any) => p.year === 20)?.plan, { compact: true }), `~${d.rates.plan}%/yr assumed`]].map(([l, v, s]) => (
            <View key={l} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,.1)', borderRadius: 14, padding: 8 }}>
              <Tiny style={{ color: 'rgba(255,255,255,.6)', fontSize: 9, fontWeight: '800' }}>{String(l).toUpperCase()}</Tiny>
              <Txt noTr numberOfLines={1} style={{ color: C.white, fontWeight: '800', marginTop: 2 }}>{v}</Txt>
              <Tiny noTr numberOfLines={1} style={{ color: 'rgba(255,255,255,.6)', fontSize: 10 }}>{s}</Tiny>
            </View>
          ))}
        </View>
      </Card>

      <View style={{ gap: 8 }}>
        {d.checks.map((c: any) => (
          <Card key={c.label} style={c.ok ? undefined : { borderLeftWidth: 4, borderLeftColor: C.amber }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Glyph name={c.ok ? 'check' : 'warning'} size={24} />
              <View style={{ flex: 1 }}><Txt style={{ fontWeight: '700' }}>{c.label}</Txt><Small noTr>{c.note}</Small></View>
            </View>
          </Card>
        ))}
      </View>

      <Block n={1} title="Where your money is today" hint="Your home and car are listed separately — you don’t sell those to rebalance.">
        <View style={{ alignItems: 'center' }}>
          <Donut data={d.holdings.byClass.filter((c: any) => c.value > 0).map((c: any) => ({ label: CLS[c.cls].label, value: c.value, color: CLS[c.cls].color }))} size={160}>
            <Tiny style={{ fontWeight: '800' }}>TOTAL</Tiny>
            <Txt noTr style={{ fontFamily: FONT.display, fontSize: 18 }}>{inr(d.holdings.investable, { compact: true })}</Txt>
          </Donut>
        </View>
        {d.holdings.rows.map((r: any) => (
          <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.paper100 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: r.cls === 'real_estate' ? '#258274' : CLS[r.cls]?.color }} />
            <View style={{ flex: 1 }}><Txt style={{ fontWeight: '600' }}>{r.label}</Txt>{r.note ? <Tiny noTr>{r.note}</Tiny> : null}</View>
            <View style={{ alignItems: 'flex-end' }}><Txt noTr style={{ fontVariant: ['tabular-nums'] }}>{inr(r.value)}</Txt><Tiny noTr>{r.cls === 'real_estate' ? 'not counted' : `${r.pct}%`}</Tiny></View>
          </View>
        ))}
      </Block>

      <Block n={2} title="Where it should be" hint="Worked out from your age, risk score and life stage.">
        {(['equity', 'debt', 'gold', 'cash'] as const).map((k) => {
          const c = d.holdings.byClass.find((x: any) => x.cls === k);
          return (
            <View key={k} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Glyph name={CLS[k].glyph} size={18} /><Txt style={{ fontWeight: '700' }}>{CLS[k].label}</Txt></View>
                <Small noTr>{`${c?.pct ?? 0}% → ${tgt[k]}%`}</Small>
              </View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: C.paper100, marginTop: 4, overflow: 'hidden' }}>
                <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(100, c?.pct || 0)}%`, backgroundColor: CLS[k].color, opacity: 0.35 }} />
                <View style={{ position: 'absolute', top: 0, bottom: 0, width: 2, left: `${tgt[k]}%`, backgroundColor: C.ink }} />
              </View>
            </View>
          );
        })}
        <Card tone="paper" style={{ marginTop: 6 }}>
          <Tiny style={{ fontWeight: '800', letterSpacing: 1 }}>HOW WE GOT YOUR TARGET</Tiny>
          {d.target.steps.map((s: string, i: number) => <Small key={s} noTr style={{ marginTop: 4 }}>{`${i + 1}. ${s}`}</Small>)}
          <Tiny style={{ fontWeight: '800', letterSpacing: 1, marginTop: 12 }}>{`RISK SCORE ${d.profile.riskScore}/100`}</Tiny>
          {d.profile.riskFactors.map((f: any) => (
            <View key={f.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <Tiny style={{ width: 96, fontWeight: '700' }}>{f.label}</Tiny>
              <View style={{ flex: 1 }}><Bar value={f.points / f.max} /></View>
              <Tiny noTr style={{ width: 36, textAlign: 'right' }}>{`${f.points}/${f.max}`}</Tiny>
            </View>
          ))}
        </Card>
      </Block>

      <Block n={3} title="The gap, in rupees" hint="Fixed with new money only — no selling, so no capital-gains tax.">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {d.gaps.map((g: any) => (
            <View key={g.cls} style={{ width: '48%', flexGrow: 1, borderWidth: 1, borderColor: C.paper200, borderRadius: 16, padding: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><GlyphTile name={CLS[g.cls].glyph} size={30} /><Txt style={{ fontWeight: '700' }}>{CLS[g.cls].label}</Txt></View>
              <Txt noTr style={{ fontFamily: FONT.display, fontSize: 20, marginTop: 8, color: g.gap > 0 ? C.pine700 : C.inkSoft }}>{`${g.gap > 0 ? '+' : '−'}${inr(Math.abs(g.gap))}`}</Txt>
              <Tiny>{g.gap > 0 ? 'to add this year' : g.cls === 'cash' ? 'more than needed' : 'over target — pause'}</Tiny>
            </View>
          ))}
        </View>
      </Block>

      <Block n={4} title="Your monthly plan" hint="Direct plans only — lowest cost, no commission to anyone.">
        {d.plan.lines.map((l: any) => (
          <View key={l.fund.id + (l.goal || '')} style={{ borderWidth: 1, borderColor: C.paper200, borderRadius: 16, padding: 12, marginBottom: 8, gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <GlyphTile name={CLS[l.cls]?.glyph || 'coin'} size={38} />
              <View style={{ flex: 1 }}>
                <Txt noTr style={{ fontWeight: '800' }}>{l.fund.name}</Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                  <Chip noTr label={l.fund.category} bg={C.paper100} color={C.inkSoft} />
                  <Chip noTr label={l.fund.plan} bg={C.paper100} color={C.inkSoft} />
                  {l.goal ? <Chip noTr label={`For ${l.goal}`} /> : null}
                  {l.fund.lockIn !== 'None' ? <Chip noTr label={`Lock-in ${l.fund.lockIn}`} bg={C.gold100} color={C.gold700} /> : null}
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Txt noTr style={{ fontFamily: FONT.display, fontSize: 20 }}>{inr(l.monthly)}</Txt>
                <Tiny>a month</Tiny>
              </View>
            </View>
            <Small noTr>{`${l.fund.why} ${l.reason}`}</Small>
            <Tiny noTr>{`Riskometer: ${l.fund.riskometer}`}</Tiny>
            {l.fund.note ? <Tiny noTr style={{ color: C.amber }}>{l.fund.note}</Tiny> : null}
          </View>
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.pine900, borderRadius: 16, padding: 12 }}>
          <Txt style={{ color: C.white, fontWeight: '700' }}>Total new SIPs</Txt>
          <Txt noTr style={{ color: C.white, fontFamily: FONT.display, fontSize: 20 }}>{`${inr(d.plan.total)}/mo`}</Txt>
        </View>
        {d.stp ? (
          <Card tone="mint" style={{ marginTop: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Glyph name="swap" size={20} /><Txt style={{ fontWeight: '800', flex: 1 }}>{`Idle cash: ${inr(d.stp.amount)} in 3 steps`}</Txt></View>
            <Small noTr style={{ marginTop: 4 }}>{d.stp.why}</Small>
          </Card>
        ) : null}
      </Block>

      {d.goals.length ? (
        <Block n={5} title="Your dreams, funded" hint="Near goals sit somewhere calm; far goals ride equity.">
          {d.goals.map((g: any) => (
            <View key={g.id} style={{ borderWidth: 1, borderColor: C.paper200, borderRadius: 16, padding: 12, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1 }}><Txt style={{ fontWeight: '800' }} noTr>{g.name}</Txt><Tiny noTr>{`${inr(g.target)} · in ${g.years} yrs`}</Tiny></View>
                <View style={{ alignItems: 'flex-end' }}><Txt noTr style={{ fontFamily: FONT.display, fontSize: 18 }}>{inr(g.monthlyNeeded)}</Txt><Tiny>a month</Tiny></View>
              </View>
              <View style={{ marginTop: 8 }}><Bar value={g.target ? Math.min(1, g.saved / g.target) : 0} /></View>
              <Small noTr style={{ marginTop: 6 }}>{`${g.mix} · ~${g.assumedReturn}%/yr assumed`}</Small>
              <Tiny noTr>{g.why}</Tiny>
            </View>
          ))}
        </Block>
      ) : null}

      <Block n={d.goals.length ? 6 : 5} title="What this does for future-you" hint={d.projectionNote}>
        <Segmented value={horizon} onChange={(v) => { Haptics.selectionAsync().catch(() => {}); setHorizon(v); }} options={[5, 10, 15, 20, 25].map((y) => ({ v: y, label: `${y}y` }))} />
        {proj ? (
          <View style={{ gap: 8, marginTop: 12 }}>
            {[['If nothing changes', proj.today, false], ['With this plan', proj.plan, true], ['Plan + 10% yearly step-up', proj.planStepUp, false]].map(([l, v, a]) => (
              <View key={String(l)} style={{ borderRadius: 14, padding: 12, backgroundColor: a ? C.pine900 : C.paper50, borderWidth: a ? 0 : 1, borderColor: C.paper200, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Small style={{ color: a ? C.mint300 : C.inkSoft, fontWeight: '700', flex: 1 }}>{String(l)}</Small>
                <Txt noTr style={{ fontFamily: FONT.display, fontSize: 20, color: a ? C.white : C.ink }}>{inr(Number(v))}</Txt>
              </View>
            ))}
          </View>
        ) : null}
      </Block>

      <Block n={d.goals.length ? 7 : 6} title="Tax-smart moves">
        {d.tax.map((t: string) => <View key={t} style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}><Glyph name="receipt" size={18} /><Small noTr style={{ flex: 1 }}>{t}</Small></View>)}
      </Block>

      {/* Buy with your broker */}
      <Card style={{ borderWidth: 2, borderColor: C.pine900 }}>
        <Tiny style={{ fontWeight: '800', letterSpacing: 2 }}>LAST STEP</Tiny>
        <Txt style={{ fontFamily: FONT.display, fontSize: 22, marginTop: 2 }}>Buy it with your broker</Txt>
        <Small style={{ marginTop: 4 }}>Connect once. You approve every order. Money goes from your bank to the fund house — never through NeoDreams.</Small>
        {conn && step !== 'idle' ? <View style={{ marginTop: 8, flexDirection: 'row' }}><Chip noTr label={`${conn.broker.name} · ${conn.account}`} /></View> : null}
        {err ? <Small style={{ color: C.red, marginTop: 6 }}>{err}</Small> : null}
        {step === 'idle' ? <Button title="Connect a broker" icon="link" style={{ marginTop: 12 }} onPress={() => setStep('pick')} /> : null}

        {step === 'pick' ? (
          <View style={{ gap: 8, marginTop: 12 }}>
            {d.brokers.map((b: any) => (
              <Pressable key={b.id} onPress={() => { setBroker(b); setStep('consent'); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: C.paper200, borderRadius: 16, padding: 12, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: b.color, alignItems: 'center', justifyContent: 'center' }}><Txt noTr style={{ color: C.white, fontWeight: '800' }}>{b.initials}</Txt></View>
                <View style={{ flex: 1 }}><Txt noTr style={{ fontWeight: '800' }}>{b.name}</Txt><Tiny noTr>{b.tag}</Tiny></View>
                <Tiny style={{ color: C.pine700, fontWeight: '800' }}>Connect →</Tiny>
              </Pressable>
            ))}
            <Tiny>Demo brokers with made-up names. Real partners replace them after the tie-ups.</Tiny>
          </View>
        ) : null}

        {step === 'consent' && broker ? (
          <Card tone="paper" style={{ marginTop: 12 }}>
            <Txt style={{ fontWeight: '800' }}>{`NeoDreams wants to connect to ${broker.name}`}</Txt>
            <Tiny style={{ fontWeight: '800', marginTop: 10 }}>IT CAN</Tiny>
            {['See your holdings and orders', 'Place orders you approve, one basket at a time', 'Set up SIP mandates you approve'].map((x) => <View key={x} style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}><Glyph name="check" size={16} /><Small style={{ flex: 1 }}>{x}</Small></View>)}
            <Tiny style={{ fontWeight: '800', marginTop: 10 }}>IT CAN NEVER</Tiny>
            {['Move money out of your account', 'Place an order without your tap', 'Share your data with anyone else'].map((x) => <View key={x} style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}><Glyph name="lock" size={16} /><Small style={{ flex: 1 }}>{x}</Small></View>)}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Button small title="Allow and log in" onPress={() => connect(broker)} />
              <Button small kind="secondary" title="Back" onPress={() => setStep('pick')} />
            </View>
          </Card>
        ) : null}

        {step === 'connecting' || step === 'placing' ? <View style={{ marginTop: 12 }}><Loading label={step === 'connecting' ? `Logging in to ${broker?.name}… (simulated)` : `Sending orders to ${broker?.name}… (simulated)`} /></View> : null}

        {step === 'basket' ? (
          <View style={{ marginTop: 12, gap: 8 }}>
            <Txt style={{ fontWeight: '800' }}>Your order basket</Txt>
            {d.plan.lines.map((l: any) => {
              const k = l.fund.id + (l.goal || ''); const b = basket[k]; if (!b) return null;
              return (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: C.paper200, borderRadius: 14, padding: 10, opacity: b.on ? 1 : 0.5 }}>
                  <Pressable onPress={() => setBasket({ ...basket, [k]: { ...b, on: !b.on } })} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: b.on }}>
                    <Glyph name={b.on ? 'check' : 'lock'} size={22} />
                  </Pressable>
                  <View style={{ flex: 1 }}><Txt noTr numberOfLines={2} style={{ fontWeight: '700', fontSize: 13 }}>{l.fund.name}</Txt><Tiny>Monthly SIP</Tiny></View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.paper200, borderRadius: 10, paddingHorizontal: 8 }}>
                    <Txt noTr>₹</Txt>
                    <TextInput keyboardType="number-pad" value={String(Math.round(b.amount / 100))} onChangeText={(v) => setBasket({ ...basket, [k]: { ...b, amount: (Number(v.replace(/\D/g, '')) || 0) * 100 } })} style={{ minWidth: 56, paddingVertical: 6, textAlign: 'right', color: C.ink }} />
                  </View>
                </View>
              );
            })}
            <Segmented value={sipDate} onChange={setSipDate} options={d.plan.sipDates.map((x: number) => ({ v: x, label: `${x}th` }))} />
            <Button title={`Place orders · ${inr(basketTotal)}/mo`} disabled={!chosen.length} onPress={place} />
          </View>
        ) : null}

        {step === 'done' && result ? (
          <View style={{ marginTop: 12, gap: 8 }}>
            <Card tone="mint"><View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Glyph name="party" size={30} /><View style={{ flex: 1 }}><Txt style={{ fontWeight: '800' }}>{`Orders sent to ${result.broker}`}</Txt><Tiny>Simulated for the demo — no real order was placed.</Tiny></View></View></Card>
            {result.slips.map((s: any, i: number) => (
              <View key={i} style={{ borderWidth: 1, borderColor: C.paper200, borderRadius: 14, padding: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Txt noTr style={{ fontWeight: '800', flex: 1 }}>{s.fund || s.fundId}</Txt>
                  <Chip noTr label={String(s.status).replace('_', ' ')} bg={s.status === 'rejected' ? '#FBE3DE' : s.status === 'handoff' ? C.paper100 : C.mint100} color={s.status === 'rejected' ? C.red : C.pine800} />
                </View>
                {s.orderId ? <Tiny noTr>{`Order ${s.orderId} · ${inr(s.amount)}`}</Tiny> : null}
                {s.timeline ? s.timeline.map((t: string, j: number) => <Small key={t} noTr style={{ marginTop: 3 }}>{`${j + 1}. ${t}`}</Small>) : null}
                {s.reason ? <Small noTr style={{ marginTop: 3 }}>{s.reason}</Small> : null}
              </View>
            ))}
            <Button kind="secondary" small title="Back to basket" onPress={() => { setStep('basket'); setResult(null); }} />
          </View>
        ) : null}
      </Card>

      <Disclaimer>{d.disclaimer}</Disclaimer>
    </View>
  );
}

function Block({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 12 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.pine900, alignItems: 'center', justifyContent: 'center' }}><Txt noTr style={{ color: C.white, fontWeight: '800' }}>{String(n)}</Txt></View>
        <View style={{ flex: 1 }}><Txt style={{ fontFamily: FONT.display, fontSize: 19 }}>{title}</Txt>{hint ? <Soft style={{ fontSize: 12, marginTop: 2 }}>{hint}</Soft> : null}</View>
      </View>
      {children}
    </Card>
  );
}
