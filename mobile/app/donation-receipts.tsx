// 80G donation receipt — a clean record of a donation for the Section 80G deduction, saved as a PDF.
// (The charity issues the official receipt and reports it in Form 10BD; this keeps the donor's record tidy.)
import React, { useState } from 'react';
import { View } from 'react-native';
import { inr } from '@/lib/format';
import { useAuth } from '@/lib/auth';
import { esc, htmlDoc, inWords, sharePdf } from '@/lib/pdf';
import { C, FONT, SP } from '@/lib/theme';
import { Button, Card, Disclaimer, H3, Input, MoneyInput, Screen, Select, Small, Soft, Tiny, Txt, Segmented } from '@/components/ui';
import { GlyphTile } from '@/components/Glyph';

const MODES = ['Bank transfer', 'UPI', 'Cheque', 'Cash'];
const today = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
function prettyDMY(s: string) {
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (!m) return s;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return isNaN(d.getTime()) ? s : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function DonationReceipts() {
  const { me } = useAuth();
  const [f, setF] = useState({ donor: me?.name || '', donorPan: '', donee: '', doneePan: '', reg80g: '', amount: '', date: today(), mode: 'Bank transfer', purpose: '' });
  const [step, setStep] = useState<'form' | 'preview'>('form');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const amt = Number(f.amount) || 0;
  const cashTooBig = f.mode === 'Cash' && amt > 2000;
  const dateOk = /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(f.date);
  const ready = !!f.donor.trim() && !!f.donee.trim() && amt > 0 && dateOk;
  const rows: [string, string][] = ([
    ['Received from', f.donor], ['Donor PAN', f.donorPan.toUpperCase()], ['Amount', `${inr(amt * 100)} (Rupees ${inWords(amt)} only)`],
    ['Date', prettyDMY(f.date)], ['Mode of payment', f.mode], ['Purpose', f.purpose || 'General donation'],
    ['Organisation PAN', f.doneePan.toUpperCase()], ['80G registration', f.reg80g],
  ] as [string, string][]).filter(([, v]) => !!v);

  async function save() {
    setBusy(true); setErr('');
    try {
      const html = htmlDoc('80G donation receipt', `
        <div class="card" style="padding:24pt">
          <div style="text-align:center;border-bottom:1px solid #DCE5E2;padding-bottom:10pt;margin-bottom:12pt">
            <h1>${esc(f.donee || 'Donation receipt')}</h1>
            <div class="muted">Receipt for a donation under Section 80G of the Income-tax Act, 1961</div>
          </div>
          <table>${rows.map(([k, v]) => `<tr><td class="muted" style="width:45%">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table>
          <div style="display:flex;justify-content:flex-end;margin-top:30pt"><div style="text-align:center"><div class="sign"></div><div class="tiny">Authorised signatory</div></div></div>
          <p class="tiny" style="margin-top:18pt">Keep this with your tax records. The organisation must also report your donation in Form 10BD — check it shows in your AIS before you claim 80G. Made with <span class="brand">Neo<i>Dreams</i></span>.</p>
        </div>`);
      await sharePdf(html, `80G-receipt-${(f.donee || 'donation').replace(/\s+/g, '-')}.pdf`);
    } catch (e: any) { setErr(e?.message || 'Could not make the PDF.'); } finally { setBusy(false); }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <GlyphTile name="heart" size={48} />
        <Soft style={{ flex: 1 }}>Record a donation for your Section 80G deduction and save it as a PDF.</Soft>
      </View>
      <Segmented style={{ marginTop: SP.lg }} value={step} onChange={(v) => (v === 'preview' && !ready ? null : setStep(v))}
        options={[{ v: 'form', label: '1 · Details' }, { v: 'preview', label: '2 · Receipt' }]} />

      {step === 'form' ? (
        <Card style={{ marginTop: SP.lg }}>
          <Input label="Your name (donor)" value={f.donor} onChangeText={set('donor')} autoComplete="name" />
          <Input label="Your PAN" value={f.donorPan} onChangeText={(v) => set('donorPan')(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))} autoCapitalize="none" placeholder="ABCDE1234F" />
          <Input label="Organisation you gave to" value={f.donee} onChangeText={set('donee')} />
          <Input label="Organisation's PAN" value={f.doneePan} onChangeText={(v) => set('doneePan')(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))} autoCapitalize="none" />
          <Input label="80G registration number" value={f.reg80g} onChangeText={set('reg80g')} autoCapitalize="none" placeholder="AAAAA0000A / 12345" />
          <MoneyInput label="Amount" value={f.amount} onChange={set('amount')} />
          <Input label="Date of donation" value={f.date} onChangeText={set('date')} keyboardType="numbers-and-punctuation" placeholder="DD/MM/YYYY" error={f.date && !dateOk ? 'Use DD/MM/YYYY, e.g. 15/08/2026' : undefined} />
          <Select label="Paid by" value={f.mode} onChange={set('mode')} options={MODES.map((m) => ({ v: m, label: m }))} />
          <Input label="Purpose (optional)" value={f.purpose} onChangeText={set('purpose')} placeholder="General donation / relief fund" />
          {cashTooBig && <Card tone="paper" style={{ marginBottom: 12, borderLeftWidth: 4, borderLeftColor: C.amber }}><Small>Cash donations over ₹2,000 don’t qualify for 80G — pay by bank, UPI or cheque to claim it.</Small></Card>}
          <Button title="Make the receipt" disabled={!ready} onPress={() => setStep('preview')} />
        </Card>
      ) : (
        <View style={{ marginTop: SP.lg, gap: 12 }}>
          <Card>
            <View style={{ alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.paper100, paddingBottom: 10, marginBottom: 8 }}>
              <H3 noTr style={{ fontFamily: FONT.display, textAlign: 'center' }}>{f.donee}</H3>
              <Tiny style={{ textAlign: 'center' }}>Receipt for a donation under Section 80G</Tiny>
            </View>
            {rows.map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.paper50 }}>
                <Small style={{ width: '40%' }}>{k}</Small><Txt noTr style={{ flex: 1, fontWeight: '700', fontSize: 14 }}>{v}</Txt>
              </View>
            ))}
          </Card>
          <Button title={busy ? 'Making your PDF…' : 'Save as PDF / share'} icon="document-outline" loading={busy} onPress={save} />
          <Button kind="secondary" title="Edit details" icon="create-outline" onPress={() => setStep('form')} />
          {!!err && <Small noTr style={{ color: C.red }}>{err}</Small>}
        </View>
      )}
      <Disclaimer>Your own record of a donation. The organisation issues the official receipt and reports it in Form 10BD; check your AIS before claiming 80G.</Disclaimer>
    </Screen>
  );
}
