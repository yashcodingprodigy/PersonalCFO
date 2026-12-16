// Tax — full computation (every income head, both regimes), old vs new, plan-ahead copilot,
// ways to reduce tax, deduction tracker, calendar, and terms. Prepare & self-file; works alongside your CA.
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApi } from '@/lib/hooks';
import { groupIN, inr, prettyDate } from '@/lib/format';
import { shareText, openProtectedFile } from '@/lib/files';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { C, FONT, R, SP } from '@/lib/theme';
import { ItrDocPrep } from '@/components/ItrDocPrep';
import { Bar, Bullets, Button, Card, Chip, Disclaimer, Disclosure, ErrorBox, Label, Loading, Num, Row, Screen, Small, Soft, Tiny, Txt, H3 } from '@/components/ui';

const TABS = [
  { id: 'story', label: 'Your tax' }, { id: 'computation', label: 'For your CA' }, { id: 'regime', label: 'Old vs new' }, { id: 'copilot', label: 'Plan ahead' },
  { id: 'reduce', label: 'Reduce tax' }, { id: 'deductions', label: 'Deductions' }, { id: 'file', label: 'File my ITR' }, { id: 'calendar', label: 'Calendar' }, { id: 'terms', label: 'Learn' },
];
const R_ = (v: number) => `₹${groupIN((v || 0) / 100)}`;
const Line = ({ k, v, bold, color }: { k: string; v: string; bold?: boolean; color?: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
    <Small style={[{ flex: 1 }, bold && { color: C.ink, fontWeight: '700' }]}>{k}</Small>
    <Num style={{ fontSize: 14, fontWeight: bold ? '800' : '500', color: color || C.ink }}>{v}</Num>
  </View>
);

export default function Tax() {
  const { me } = useAuth();
  const tax = useApi<any>('/tax');
  const full = useApi<any>('/tax/full');
  const story = useApi<any>('/tax/story');
  const params = useLocalSearchParams<{ tab?: string }>();
  const wanted = params.tab === 'ca' ? 'computation' : params.tab === 'learn' ? 'terms' : String(params.tab || '');   // web tab names → ours
  const [tab, setTab] = useState(TABS.some((x) => x.id === wanted) ? wanted : 'story');
  const t = tax.data;
  if (tax.loading && !t) return <Screen><Loading /></Screen>;
  if (!t) return <Screen><ErrorBox message={tax.error || 'Could not load'} onRetry={tax.reload} /></Screen>;
  const c = t.comparison, d = t.deductions, rp = t.reductionPlan;
  const noTax = c && c.oldRegime.tax === 0 && c.newRegime.tax === 0;
  const maxTax = c ? Math.max(c.oldRegime.tax, c.newRegime.tax, 1) : 1;

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, borderBottomWidth: 1, borderBottomColor: C.paper200 }} contentContainerStyle={{ paddingHorizontal: SP.lg, paddingVertical: 10, gap: 8 }}>
        {TABS.map((x) => (
          <Pressable key={x.id} onPress={() => setTab(x.id)} accessibilityRole="tab" accessibilityState={{ selected: tab === x.id }}
            style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, backgroundColor: tab === x.id ? C.pine900 : C.white, borderWidth: 1, borderColor: tab === x.id ? C.pine900 : C.paper200 }}>
            <Txt style={{ fontSize: 13, fontWeight: '700', color: tab === x.id ? C.white : C.inkSoft }}>{x.label}</Txt>
          </Pressable>
        ))}
      </ScrollView>
      <Screen onRefresh={() => { tax.reload(); full.reload(); story.reload(); }} refreshing={tax.refreshing}>
        <Small noTr>{`Financial year ${t.fy}`}</Small>

        {tab === 'story' && (story.data ? <Story s={story.data} goto={setTab} /> : <Loading />)}

        {tab === 'computation' && <>
          <PackButtons caLinkId={story.data?.caLinkId || null} />
          {full.data ? <Full f={full.data} /> : full.loading ? <Loading /> : null}
          {noTax && <Card style={{ marginTop: SP.md, borderLeftWidth: 4, borderLeftColor: C.green }}><Small><Txt style={{ color: C.green, fontWeight: '700', fontSize: 13 }}>Good news — you owe no income tax yet. </Txt>At your income, the new regime’s rebate covers you fully.</Small></Card>}
        </>}

        {tab === 'regime' && c && <View style={{ gap: 12, marginTop: SP.md }}>
          {[c.oldRegime, c.newRegime].map((r: any) => (
            <Card key={r.regime} style={c.recommended === r.regime ? { borderWidth: 2, borderColor: C.pine700 } : undefined}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Label>{`${r.regime} regime`}</Label>{c.recommended === r.regime && <Chip label="Saves you more" />}</View>
              <Num style={{ fontFamily: FONT.display, fontSize: 30, marginTop: 6 }}>{inr(r.tax)}</Num>
              <Tiny>estimated tax this FY</Tiny>
              <View style={{ marginVertical: 10 }}><Bar value={r.tax / maxTax} color={c.recommended === r.regime ? C.pine700 : C.inkFaint} /></View>
              <Line k="Gross income" v={inr(r.grossIncome)} /><Line k="Deductions" v={`−${inr(r.totalDeductions)}`} />
              <Line k="Taxable income" v={inr(r.taxableIncome)} bold /><Line k="Effective rate" v={`${(r.effectiveRate * 100).toFixed(1)}%`} />
            </Card>
          ))}
          <Card tone="mint"><Small>{c.reasoning}</Small></Card>
        </View>}

        {tab === 'copilot' && t.copilot && <Copilot c={t.copilot} />}

        {tab === 'reduce' && rp && <View style={{ gap: 10, marginTop: SP.md }}>
          <Soft>{`Each extra ₹100 of deduction saves about ₹${rp.marginalRatePct}.${rp.totalPotentialSaving > 0 ? ` Up to ${inr(rp.totalPotentialSaving)} in total.` : ''}`}</Soft>
          {rp.newRegimeNote ? <Card tone="paper"><Small>{rp.newRegimeNote}</Small></Card> : null}
          {rp.steps.map((s: any, i: number) => (
            <Disclosure key={i} title={s.title} subtitle={s.section} right={s.taxSaved > 0 ? <Num style={{ color: C.green, fontWeight: '700' }}>{`−${inr(s.taxSaved)}`}</Num> : undefined}>
              <Small>{s.whatItMeans}</Small><Small style={{ color: C.pine800, marginTop: 8 }}>{`How: ${s.howTo}`}</Small>
            </Disclosure>
          ))}
          {rp.capitalGains && <Disclosure title={rp.capitalGains.title} subtitle="Tax on investment profits — the basics"><Bullets items={rp.capitalGains.points} /></Disclosure>}
          <Tiny>Update amounts in Settings → Tax data to make these exact.</Tiny>
        </View>}

        {tab === 'deductions' && d && <Card style={{ gap: 14, marginTop: SP.md }}>
          <Small>How much of each limit you’ve used (old regime).</Small>
          {d.items.map((i: any) => { const p = Math.min(1, i.used / (i.limit || 1)); return (
            <View key={i.section}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}><Txt noTr style={{ fontWeight: '700', fontSize: 14 }}>{i.section}</Txt><Num style={{ fontSize: 13, color: C.inkSoft }}>{`${inr(i.used)} of ${inr(i.limit)}`}</Num></View>
              <Bar value={p} color={p >= 1 ? C.green : C.pine700} />
            </View>
          ); })}
        </Card>}

        {tab === 'file' && <View style={{ gap: 12, marginTop: SP.md }}>
          {(() => {
            // Both paths always shown; we push one by segment (D-73): 31+ → CA, under 31 → file yourself.
            const self = <Card key="self" onPress={() => router.push('/tax/file')} style={me?.segment?.filing !== 'ca' ? { borderWidth: 2, borderColor: C.pine700 } : undefined}>{me?.segment?.filing !== 'ca' && <Chip label="Recommended for you" />}<H3>File your ITR yourself →</H3><Small>Step-by-step guide for the government portal, using your computed numbers.</Small></Card>;
            const ca = <Card key="ca" onPress={() => router.push('/ca')} style={me?.segment?.filing === 'ca' ? { borderWidth: 2, borderColor: C.pine700 } : undefined}>{me?.segment?.filing === 'ca' && <Chip label="Recommended for you" />}<H3>Hand it to your CA →</H3><Small>Connect your own CA and share documents securely.</Small></Card>;
            return me?.segment?.filing === 'ca' ? [ca, self] : [self, ca];
          })()}
          <H3 style={{ marginTop: SP.sm }}>Gather your documents</H3>
          <ItrDocPrep />
          <PackButtons caLinkId={story.data?.caLinkId || null} />
        </View>}

        {tab === 'calendar' && <Card style={{ marginTop: SP.md }}>
          {(t.calendar || []).map((e: any, i: number) => (
            <View key={e.month} style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.paper100 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.pine700, marginTop: 6 }} />
              <View style={{ flex: 1 }}><Txt style={{ fontWeight: '700', color: C.pine800 }}>{e.month}</Txt><Small>{e.message}</Small></View>
            </View>
          ))}
        </Card>}

        {tab === 'terms' && rp && <View style={{ gap: 12, marginTop: SP.md }}>
          <Card style={{ paddingVertical: 4 }}>
            <Label style={{ marginTop: 10 }}>Make a document</Label>
            <Row icon="receipt-outline" color={C.amber} title="Rent receipts" subtitle="A year of HRA receipts as a PDF" onPress={() => router.push('/rent-receipts')} />
            <Row icon="heart-outline" color={C.berry} title="80G donation receipt" subtitle="Proof for your donation deduction" onPress={() => router.push('/donation-receipts')} />
            <Row icon="document-outline" color={C.pine700} title="Net worth statement" subtitle="For a visa, loan or your CA" onPress={() => router.push('/networth-statement')} last />
          </Card>
          {rp.checklist?.length > 0 && <Card><Label>Documents to keep ready</Label><View style={{ marginTop: 8 }}><Bullets items={rp.checklist} /></View></Card>}
          {rp.glossary?.length > 0 && <Card style={{ gap: 10 }}><Label>Glossary</Label>{rp.glossary.map((g: any, i: number) => <View key={i}><Txt style={{ fontWeight: '700', fontSize: 14 }}>{g.term}</Txt><Small>{g.meaning}</Small></View>)}</Card>}
        </View>}
        <Disclaimer>Estimates for planning and self-filing, based on current rules and your data. Cross-check with Form 26AS / AIS before filing. Audits and certain certifications need a Chartered Accountant.</Disclaimer>
      </Screen>
    </View>
  );
}

function Full({ f }: { f: any }) {
  const i = f.inputs, rec = f.recommendedRegime === 'old' ? f.old : f.new, other = f.recommendedRegime === 'old' ? f.new : f.old;
  const income = ([['Salary (gross)', i.grossSalary], ['Interest income', i.interestIncome], ['House property', i.housePropertyIncome], ['Other (dividends, etc.)', i.otherIncome],
    ['Business / profession', i.businessIncome], ['Short-term capital gains (equity)', i.stcgEquity], ['Long-term capital gains (equity)', i.ltcgEquity], ['Other capital gains', i.otherCapitalGains]] as [string, number][]).filter(([, v]) => v);
  const ded = ((f.recommendedRegime === 'old' ? [['80C', i.ded80C], ['80CCD(1B) NPS', i.ded80CCD1B], ['80D health', i.ded80D], ['24(b) home-loan interest', i.ded24b],
    ['80G donations', i.ded80G], ['80E education loan', i.ded80E], ['HRA exemption', i.hraExempt], ['Employer NPS 80CCD(2)', i.employerNps]] : [['Employer NPS 80CCD(2)', i.employerNps]]) as [string, number][]).filter(([, v]) => v);
  const refund = rec.refundOrPayable;
  const cf = f.carryForward || {};
  const hasCf = (cf.businessLoss || cf.housePropertyLoss || cf.stcl || cf.ltcl) > 0;
  const share = () => shareText(`neodreams-tax-computation-${f.fy}.txt`, [
    `NeoDreams — Full Tax Computation (FY ${f.fy})`, `ITR form: ${f.form.code} (${f.form.name}) — ${f.form.why}`, `Recommended regime: ${String(f.recommendedRegime).toUpperCase()}`, '',
    'INCOME', ...income.map(([l, v]) => `  ${l}: ${R_(v)}`), `  Gross total income: ${R_(rec.grossTotalIncome)}`, '',
    'DEDUCTIONS', ...ded.map(([l, v]) => `  ${l}: ${R_(v)}`), `  Total deductions: ${R_(rec.deductions)}`, '',
    `Taxable income (slab): ${R_(rec.totalIncome)}`, `Tax on slab income: ${R_(rec.slabTax)}`, `Less 87A rebate: ${R_(rec.rebate)}`,
    `Capital-gains tax: ${R_(rec.capitalGainsTax)}`, `Surcharge: ${R_(rec.surcharge)}`, `Cess (4%): ${R_(rec.cess)}`, `TOTAL TAX: ${R_(rec.totalTax)}`, '',
    `Taxes already paid: ${R_(rec.taxesPaid)}`, `${refund >= 0 ? 'REFUND DUE' : 'TAX PAYABLE'}: ${R_(Math.abs(refund))}`, '',
    f.needsCA?.required ? `NOTE: ${f.needsCA.reason}` : '', 'Estimate for self-filing — cross-check against Form 26AS / AIS before filing.',
  ].join('\n')).catch(() => {});
  return (
    <View style={{ gap: 12, marginTop: SP.md }}>
      <Card tone="dark">
        <Txt noTr style={{ color: C.mint300, fontWeight: '700' }}>{`${f.form.code} · ${f.form.name}`}</Txt>
        <Small style={{ color: 'rgba(255,255,255,0.75)', marginTop: 4 }}>{f.form.why}</Small>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
          <View><Tiny style={{ color: 'rgba(255,255,255,0.5)' }}>REGIME</Tiny><Txt noTr style={{ color: C.white, fontFamily: FONT.display, fontSize: 20, textTransform: 'capitalize' }}>{f.recommendedRegime}</Txt></View>
          <View><Tiny style={{ color: 'rgba(255,255,255,0.5)' }}>{refund >= 0 ? 'REFUND DUE' : 'TAX PAYABLE'}</Tiny><Num style={{ color: C.mint300, fontFamily: FONT.display, fontSize: 20 }}>{inr(Math.abs(refund))}</Num></View>
        </View>
      </Card>
      <Card>
        <Label style={{ marginBottom: 6 }}>Income</Label>
        {income.length ? income.map(([l, v]) => <Line key={l} k={l} v={inr(v)} />) : <Small>No income recorded yet — upload your payslip / Form 16 under Monthly records.</Small>}
        <Line k="Gross total income" v={inr(rec.grossTotalIncome)} bold />
        {ded.length > 0 && <><Label style={{ marginTop: 12, marginBottom: 6 }}>{`Deductions (${f.recommendedRegime} regime)`}</Label>
          {ded.map(([l, v]) => <Line key={l} k={l} v={`−${inr(v)}`} />)}<Line k="Total deductions" v={`−${inr(rec.deductions)}`} bold /></>}
      </Card>
      <Card>
        <Label style={{ marginBottom: 6 }}>{`Tax (${f.recommendedRegime} regime)`}</Label>
        <Line k="Taxable income (slab)" v={inr(rec.totalIncome)} /><Line k="Tax on slab income" v={inr(rec.slabTax)} />
        {rec.rebate > 0 && <Line k="Less: 87A rebate" v={`−${inr(rec.rebate)}`} color={C.green} />}
        {rec.capitalGainsTax > 0 && <Line k="Capital-gains tax" v={inr(rec.capitalGainsTax)} />}
        {rec.surcharge > 0 && <Line k="Surcharge" v={inr(rec.surcharge)} />}
        <Line k="Health & education cess" v={inr(rec.cess)} /><Line k="Total tax" v={inr(rec.totalTax)} bold />
        <Line k="Taxes paid (TDS + advance)" v={`−${inr(rec.taxesPaid)}`} />
        <View style={{ marginTop: 10, borderRadius: R.md, padding: 12, backgroundColor: refund >= 0 ? '#E2F3E5' : '#F8E3DF' }}>
          <Tiny>{refund >= 0 ? 'REFUND DUE' : 'TAX PAYABLE'}</Tiny>
          <Num style={{ fontFamily: FONT.display, fontSize: 24, color: refund >= 0 ? C.green : C.red }}>{inr(Math.abs(refund))}</Num>
        </View>
        <Tiny noTr style={{ marginTop: 6 }}>{`Other regime tax ${inr(other.totalTax)} · ${f.recommendedRegime} saves ${inr(Math.abs(other.totalTax - rec.totalTax))}.`}</Tiny>
      </Card>
      {(f.setOffNotes?.length > 0 || hasCf) && <Card>
        <Label style={{ marginBottom: 6 }}>Losses & set-off</Label>
        {f.setOffNotes?.length > 0 && <Bullets items={f.setOffNotes} />}
        {hasCf && <><Small style={{ marginTop: 8, fontWeight: '700' }}>Carried forward to next year:</Small>
          {cf.stcl > 0 && <Line k="Short-term capital loss" v={inr(cf.stcl)} />}{cf.ltcl > 0 && <Line k="Long-term capital loss" v={inr(cf.ltcl)} />}
          {cf.housePropertyLoss > 0 && <Line k="House-property loss" v={inr(cf.housePropertyLoss)} />}{cf.businessLoss > 0 && <Line k="Business loss" v={inr(cf.businessLoss)} />}</>}
      </Card>}
      {f.needsCA?.required && <Card style={{ borderLeftWidth: 4, borderLeftColor: C.amber }}><Small>{f.needsCA.reason}</Small></Card>}
      <Button title="Prepare & file my ITR" icon="arrow-forward" onPress={() => router.push('/tax/file')} />
      <Button kind="secondary" title="Share computation (for you or your CA)" icon="share-outline" onPress={share} />
    </View>
  );
}

function Copilot({ c }: { c: any }) {
  const ST: Record<string, { label: string; bg: string; fg: string }> = { due_soon: { label: 'Due now', bg: '#F8E3DF', fg: C.red }, upcoming: { label: 'Upcoming', bg: '#FBF0DF', fg: C.amber }, paid_window: { label: 'Later', bg: C.paper100, fg: C.inkSoft }, passed: { label: 'Passed', bg: '#E2F3E5', fg: C.green } };
  const p = c.readyPack;
  const share = () => shareText(`neodreams-tax-pack-${p.fy}.txt`, [
    `NeoDreams — Tax Ready Pack (FY ${p.fy})`, '', `Recommended regime: ${String(p.recommendedRegime).toUpperCase()}`, `Gross income: ${R_(p.grossIncome)}`,
    `Total deductions: ${R_(p.totalDeductions)}`, `Taxable income: ${R_(p.taxableIncome)}`, `Estimated tax: ${R_(p.estimatedTax)} (${p.effectiveRatePct}% effective)`, '',
    'Deductions used:', ...p.deductionItems.map((d: any) => `  • ${d.section}: ${R_(d.used)} of ${R_(d.limit)}`), '', 'Documents to share with your CA:',
    ...p.documentsNeeded.map((d: string) => `  • ${d}`), '', 'Estimates for planning. Verify with your CA / the Income Tax portal before filing.',
  ].join('\n')).catch(() => {});
  return (
    <View style={{ gap: 12, marginTop: SP.md }}>
      <Card tone="mint"><Small>{c.season}</Small></Card>
      <Card>
        <Label>Advance tax</Label><Small style={{ marginTop: 4 }}>{c.advanceTax.reason}</Small>
        {c.advanceTax.applicable && c.advanceTax.instalments.map((x: any, i: number) => { const s = ST[x.status] || ST.upcoming; return (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.paper100, marginTop: i ? 0 : 8 }}>
            <View style={{ flex: 1 }}><Txt noTr style={{ fontWeight: '700', fontSize: 14 }}>{x.label}</Txt><Tiny noTr>{`due ${prettyDate(x.dueDate)} · ${inr(x.cumulativeAmount)} (${x.cumulativePct}%)`}</Tiny></View>
            <Chip label={s.label} bg={s.bg} color={s.fg} />
          </View>
        ); })}
      </Card>
      <Card><Label>Proof collection calendar</Label>{c.proofChecklist.map((x: any, i: number) => <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 8 }}><Small style={{ flex: 1 }}>{x.item}</Small><Tiny>{x.when}</Tiny></View>)}</Card>
      <Card><Label>Capital-gains harvesting</Label><Num style={{ fontFamily: FONT.display, fontSize: 20, marginTop: 4 }}>{`${inr(c.harvesting.ltcgFreeLimit)} tax-free/yr`}</Num><Small style={{ marginTop: 4 }}>{c.harvesting.note}</Small></Card>
      <Card tone="dark">
        <Txt style={{ color: C.mint300, fontWeight: '700', fontSize: 12, letterSpacing: 1 }}>CA-READY PACK</Txt>
        <Small style={{ color: 'rgba(255,255,255,0.8)', marginTop: 6 }}>Your regime, income, deductions, estimated tax and document checklist — ready to hand to a CA.</Small>
        <Button kind="mint" small title="Share my tax pack" icon="share-outline" style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={share} />
      </Card>
    </View>
  );
}

// "Your tax" in plain words (D-70): the answer, what NeoDreams saves, how sure it is, the steps, regime, next moves.
function PackButtons({ caLinkId }: { caLinkId: string | null }) {
  const [busy, setBusy] = useState(''); const [msg, setMsg] = useState('');
  async function send() { if (!caLinkId) return router.push('/ca'); setBusy('s'); try { const r = await post(`/user/ca/links/${caLinkId}/itr-pack`, {}); setMsg(`Sent to your CA — ${r.included.length} sections.${r.missing.length ? ` Missing: ${r.missing.join(', ')}.` : ''}`); } catch (e: any) { setMsg(e.message); } finally { setBusy(''); } }
  async function dl() { setBusy('d'); try { await openProtectedFile('/user/itr-pack', 'ITR-pack.zip'); } catch (e: any) { setMsg(e.message); } finally { setBusy(''); } }
  return (
    <Card tone="dark" style={{ marginTop: SP.md }}>
      <Txt style={{ color: C.mint300, fontWeight: '800', fontSize: 14 }}>Your ITR pack, in one tap</Txt>
      <Small style={{ color: 'rgba(255,255,255,0.75)', marginTop: 4 }}>Tax computation + Form 16, 26AS, payslips, proofs and policies in one zip.</Small>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <Button small kind="mint" title={caLinkId ? 'Send to my CA' : 'Connect my CA'} loading={busy === 's'} onPress={send} />
        <Button small kind="light" title="Download zip" loading={busy === 'd'} onPress={dl} />
      </View>
      {!!msg && <Small noTr style={{ color: C.mint300, marginTop: 6 }}>{msg}</Small>}
    </Card>
  );
}

function Story({ s, goto }: { s: any; goto: (t: string) => void }) {
  const [open, setOpen] = useState('');
  const h = s.headline;
  const earned = Math.max(1, s.steps.find((x: any) => x.key === 'earned')?.amount || 1);
  const status = h.status === 'refund' ? `Refund · ${R_(h.refundOrPayable)}` : h.status === 'payable' ? `To pay · ${R_(-h.refundOrPayable)}` : h.status === 'no_tax' ? 'No tax due' : 'All settled';
  const rc = s.regimeCompare, maxR = Math.max(1, rc.oldTax, rc.newTax);
  const confDots = s.confidence.level === 'verified' ? 3 : s.confidence.level === 'partly_verified' ? 2 : 1;
  const bands = (s.slabs || []).filter((b: any) => b.taxedAmount > 0);
  const maxBand = Math.max(1, ...bands.map((b: any) => b.taxedAmount));
  return (
    <View style={{ gap: 12, marginTop: SP.md }}>
      <Card tone="dark">
        <Tiny noTr style={{ color: C.mint300, fontWeight: '800' }}>{`FY ${s.fy} · ${s.regime.toUpperCase()} REGIME · ${s.ca.form.code}`}</Tiny>
        <Small style={{ color: 'rgba(255,255,255,0.7)', marginTop: 8 }}>Your income tax this year</Small>
        <Num style={{ fontFamily: FONT.display, fontSize: 40, color: C.white }}>{R_(h.totalTax)}</Num>
        <Small noTr style={{ color: 'rgba(255,255,255,0.8)' }}>{`≈ ${R_(h.monthly)} a month · ${h.effectiveRatePct}% of income`}</Small>
        <Chip label={status} noTr style={{ marginTop: 8 }} />
        <Small style={{ color: C.white, marginTop: 10 }}>{h.sentence}</Small>
      </Card>
      <Card style={{ borderLeftWidth: 4, borderLeftColor: C.green }}>
        <Label>Already saving you</Label>
        <Num style={{ fontFamily: FONT.display, fontSize: 28, color: C.green }}>{R_(s.saving.total)}</Num>
        <Line k={`Choosing the ${s.regime} regime`} v={R_(s.saving.regime)} /><Line k="Deductions you claim" v={R_(s.saving.deductions)} />
      </Card>
      <Card>
        <Label>How sure is this?</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
          {[1, 2, 3].map((d) => <View key={d} style={{ height: 8, width: 34, borderRadius: 4, backgroundColor: d <= confDots ? C.pine700 : C.paper200 }} />)}
          <Txt style={{ fontWeight: '700', fontSize: 14, marginLeft: 6 }}>{s.confidence.level === 'verified' ? 'Verified' : s.confidence.level === 'partly_verified' ? 'Partly verified' : 'Estimate'}</Txt>
        </View>
        <Small style={{ marginTop: 8 }}>{s.confidence.sentence}</Small>
        {s.confidence.missingDocs.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {s.confidence.missingDocs.map((m: any) => <Chip key={m.type} label={`+ ${m.label}`} bg={C.paper100} color={C.ink} onPress={() => router.push('/records')} />)}
        </View>}
      </Card>
      <Card>
        <H3>From your income to your tax</H3>
        <Tiny style={{ marginBottom: 8 }}>Tap a line to see what it means.</Tiny>
        {s.steps.map((x: any) => (
          <Pressable key={x.key} onPress={() => setOpen(open === x.key ? '' : x.key)} style={{ paddingVertical: 5, borderTopWidth: x.sign === '=' ? 1 : 0, borderTopColor: C.paper200, marginTop: x.sign === '=' ? 4 : 0 }}>
            <Line k={x.label} v={`${x.sign === '-' ? '−' : ''}${R_(x.amount)}`} bold={x.sign === '='} color={x.key === 'result' ? (h.refundOrPayable >= 0 ? C.green : C.red) : x.sign === '-' ? C.green : undefined} />
            <Bar value={x.amount / earned} height={4} color={x.sign === '-' ? C.green : C.pine700} />
            {open === x.key && <Tiny style={{ marginTop: 4 }}>{x.explain}</Tiny>}
          </Pressable>
        ))}
      </Card>
      <Card>
        <H3>Where your tax comes from</H3>
        <Tiny style={{ marginBottom: 6 }}>Each slice of your income is taxed at its own rate — only the top slices pay the higher rates.</Tiny>
        {bands.length ? bands.map((b: any, k: number) => (
          <View key={k} style={{ marginTop: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Small noTr style={{ flex: 1 }} numberOfLines={1}>{`${R_(b.from)} – ${b.to ? R_(b.to) : 'above'} · ${b.ratePct}%`}</Small>
              <Num style={{ fontSize: 13, fontWeight: '700' }}>{R_(b.tax)}</Num>
            </View>
            <Bar value={b.taxedAmount / maxBand} height={6} color={b.ratePct === 0 ? C.mint400 : b.ratePct >= 20 ? C.pine900 : C.pine600} />
          </View>
        )) : <Small>No slab tax — your income sits inside the tax-free slice.</Small>}
      </Card>
      <Card>
        <H3>Old or new regime?</H3>
        {[['old', rc.oldTax], ['new', rc.newTax]].map(([r, v]: any) => (
          <View key={r} style={{ marginTop: 8 }}><Line k={`${r === 'old' ? 'Old' : 'New'} regime${rc.recommended === r ? ' · best for you' : ''}`} v={R_(v)} bold={rc.recommended === r} /><Bar value={v / maxR} color={rc.recommended === r ? C.pine700 : C.inkFaint} /></View>
        ))}
        <Small style={{ marginTop: 10 }}>{rc.sentence}</Small>
      </Card>
      {s.moves.length > 0 && <Card>
        <H3>Do these next</H3>
        {s.moves.slice(0, 3).map((m: any, k: number) => (
          <View key={k} style={{ paddingVertical: 8, borderTopWidth: k ? 1 : 0, borderTopColor: C.paper100 }}>
            <Line k={m.title} v={`−${R_(m.taxSaved)}`} color={C.green} bold /><Tiny>{m.how}</Tiny>
          </View>
        ))}
        <Button small kind="ghost" title="All ways to save →" onPress={() => goto('reduce')} />
      </Card>}
      <PackButtons caLinkId={s.caLinkId} />
    </View>
  );
}
