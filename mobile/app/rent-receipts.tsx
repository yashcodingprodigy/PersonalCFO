// Rent receipts — a year of HRA receipts in one go, saved as a PDF you can send to your landlord to sign
// or to your employer. Same rules as the web generator (landlord PAN above ₹1 lakh a year, revenue stamp for cash > ₹5,000).
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { inr } from '@/lib/format';
import { useAuth } from '@/lib/auth';
import { currentFyMonths, esc, htmlDoc, inWords, monthLabel, monthOptions, monthsBetween, sharePdf } from '@/lib/pdf';
import { C, FONT, SP } from '@/lib/theme';
import { Button, Card, Disclaimer, H3, Input, MoneyInput, Screen, Select, Small, Soft, Tiny, Txt, Segmented } from '@/components/ui';
import { GlyphTile } from '@/components/Glyph';

const MODES = ['Bank transfer', 'UPI', 'Cheque', 'Cash'];

export default function RentReceipts() {
  const { me } = useAuth();
  const fy = currentFyMonths();
  const [f, setF] = useState({ tenant: me?.name || '', landlord: '', pan: '', address: '', rent: '', from: fy.from, to: fy.to, mode: 'Bank transfer' });
  const [step, setStep] = useState<'form' | 'preview'>('form');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const rent = Number(f.rent) || 0;
  const months = useMemo(() => monthsBetween(f.from, f.to), [f.from, f.to]);
  const annual = rent * months.length;
  const needsPan = annual > 100000;
  const ready = !!f.tenant.trim() && !!f.landlord.trim() && rent > 0 && months.length > 0 && (!needsPan || f.pan.trim().length >= 10);
  const opts = monthOptions(24, 12);

  async function save() {
    setBusy(true); setErr('');
    try {
      const cards = months.map((m, i) => `
        <div class="card">
          <div class="row" style="border-bottom:1px solid #DCE5E2;padding-bottom:8pt;margin-bottom:10pt">
            <div><h1 style="font-size:15pt">Rent Receipt</h1><div class="muted">${esc(monthLabel(m))}</div></div>
            <div class="muted">No. ${String(i + 1).padStart(3, '0')}</div>
          </div>
          <p>Received with thanks from <b>${esc(f.tenant)}</b> the sum of <b>${esc(inr(rent * 100))}</b> (Rupees ${esc(inWords(rent))} only)
          towards rent for the month of <b>${esc(monthLabel(m))}</b> for the property at <b>${esc(f.address || '—')}</b>, paid via ${esc(f.mode)}.</p>
          <div class="row" style="margin-top:18pt">
            <div class="muted">Landlord: <b style="color:#1A2421">${esc(f.landlord)}</b>${f.pan ? `<br/>PAN: <b style="color:#1A2421">${esc(f.pan.toUpperCase())}</b>` : ''}</div>
            <div style="text-align:center"><div class="sign"></div><div class="tiny">Landlord's signature${rent > 5000 && f.mode === 'Cash' ? ' (affix revenue stamp)' : ''}</div></div>
          </div>
        </div>`).join('');
      const html = htmlDoc('Rent receipts', `${cards}<p class="tiny">Generated with <span class="brand">Neo<i>Dreams</i></span> for an HRA claim. Get each receipt signed by the landlord; give the landlord's PAN to your employer if yearly rent is over ₹1,00,000.</p>`);
      await sharePdf(html, `Rent-receipts-${f.from}-to-${f.to}.pdf`);
    } catch (e: any) { setErr(e?.message || 'Could not make the PDF.'); } finally { setBusy(false); }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <GlyphTile name="receipt" size={48} />
        <Soft style={{ flex: 1 }}>Make a year of HRA rent receipts in one go, then save them as a PDF to sign and submit.</Soft>
      </View>
      <Segmented style={{ marginTop: SP.lg }} value={step} onChange={(v) => (v === 'preview' && !ready ? null : setStep(v))}
        options={[{ v: 'form', label: '1 · Details' }, { v: 'preview', label: `2 · ${months.length || ''} receipts` }]} />

      {step === 'form' ? (
        <Card style={{ marginTop: SP.lg }}>
          <Input label="Your name (tenant)" value={f.tenant} onChangeText={set('tenant')} autoComplete="name" />
          <Input label="Landlord's name" value={f.landlord} onChangeText={set('landlord')} />
          <MoneyInput label="Monthly rent" value={f.rent} onChange={set('rent')} placeholder="25,000" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Select label="From" value={f.from} onChange={set('from')} options={opts} /></View>
            <View style={{ flex: 1 }}><Select label="To" value={f.to} onChange={set('to')} options={opts} /></View>
          </View>
          <Input label={`Landlord's PAN${needsPan ? ' (required)' : ' (optional)'}`} value={f.pan} onChangeText={(v) => set('pan')(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
            autoCapitalize="none" placeholder="ABCDE1234F" error={needsPan && f.pan.length > 0 && f.pan.length < 10 ? 'A PAN has 10 characters.' : undefined}
            hint={needsPan ? 'Yearly rent is over ₹1,00,000, so your employer needs the landlord’s PAN for HRA.' : undefined} />
          <Input label="Property address" value={f.address} onChangeText={set('address')} placeholder="Flat, building, area, city" multiline />
          <Select label="Paid by" value={f.mode} onChange={set('mode')} options={MODES.map((m) => ({ v: m, label: m }))} />
          <Button title={months.length ? `Make ${months.length} receipts` : 'Pick the months'} disabled={!ready} onPress={() => setStep('preview')} />
          {rent > 0 && months.length > 0 && <Tiny noTr style={{ marginTop: 8, textAlign: 'center' }}>{`${months.length} months × ${inr(rent * 100)} = ${inr(annual * 100)} this year`}</Tiny>}
        </Card>
      ) : (
        <View style={{ marginTop: SP.lg, gap: 12 }}>
          <Button title={busy ? 'Making your PDF…' : 'Save as PDF / share'} icon="document-outline" loading={busy} onPress={save} />
          <Button kind="secondary" title="Edit details" icon="create-outline" onPress={() => setStep('form')} />
          {!!err && <Small noTr style={{ color: C.red }}>{err}</Small>}
          {months.map((m, i) => (
            <Card key={m}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: C.paper100, paddingBottom: 8, marginBottom: 8 }}>
                <View><H3 style={{ fontFamily: FONT.display }}>Rent receipt</H3><Tiny noTr>{monthLabel(m)}</Tiny></View>
                <Tiny noTr>{`No. ${String(i + 1).padStart(3, '0')}`}</Tiny>
              </View>
              <Small noTr>{`Received with thanks from ${f.tenant} the sum of ${inr(rent * 100)} (Rupees ${inWords(rent)} only) towards rent for ${monthLabel(m)} for the property at ${f.address || '—'}, paid via ${f.mode}.`}</Small>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 14 }}>
                <View style={{ flex: 1 }}><Tiny noTr>{`Landlord: ${f.landlord}`}</Tiny>{!!f.pan && <Tiny noTr>{`PAN: ${f.pan}`}</Tiny>}</View>
                <View style={{ alignItems: 'center' }}><View style={{ width: 110, borderBottomWidth: 1, borderBottomColor: C.inkFaint, height: 22 }} /><Tiny>Landlord’s signature</Tiny></View>
              </View>
            </Card>
          ))}
        </View>
      )}
      <Disclaimer>Generated for your HRA claim. Get each receipt signed by your landlord. If yearly rent is over ₹1,00,000, give the landlord’s PAN to your employer.</Disclaimer>
    </Screen>
  );
}
