// ITR document gathering (port of web ItrDocPrep): 10 documents, upload / fetch from vault / remove / send to your CA.
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useApi } from '@/lib/hooks';
import { del, post } from '@/lib/api';
import { pickFile, TYPES } from '@/lib/files';
import { C, R, SP } from '@/lib/theme';
import { Bar, Card, Icon, Row, Sheet, Small, Tiny, Txt } from '@/components/ui';
import { GlyphTile } from '@/components/Glyph';
import type { GlyphName } from '@/lib/glyphs';

const DOCS: { key: string; icon: GlyphName; name: string; who: string; how: string }[] = [
  { key: 'pan', icon: 'idCard', name: 'PAN card', who: 'You', how: 'Your 10-character PAN — make sure it’s linked with Aadhaar.' },
  { key: 'aadhaar', icon: 'idCard', name: 'Aadhaar', who: 'You', how: 'Used for e-verification (OTP) when you file.' },
  { key: 'form16', icon: 'doc', name: 'Form 16', who: 'Employer', how: 'Your employer gives it after the year ends (by mid-June) — from your payroll/HR portal.' },
  { key: 'form26as_ais', icon: 'receipt', name: 'Form 26AS & AIS', who: 'You', how: 'On incometax.gov.in — 26AS under e-File → View 26AS; AIS under Services → AIS.' },
  { key: 'bank_interest', icon: 'bank', name: 'Bank interest certificate', who: 'Bank', how: 'From net-banking → interest/TDS certificate (savings + FD interest).' },
  { key: 'capital_gains', icon: 'chartUp', name: 'Capital-gains statement', who: 'Broker / Fund', how: 'Download the realised P&L for the year from your broker or AMC.' },
  { key: 'deduction_proofs', icon: 'calculator', name: '80C / 80D / NPS proofs', who: 'You', how: 'ELSS/PPF/LIC receipts, NPS statement, health-insurance premium receipts.' },
  { key: 'home_loan', icon: 'home', name: 'Home-loan interest certificate', who: 'Lender', how: 'From your bank — shows the principal (80C) and interest (24b) split.' },
  { key: 'rent_hra', icon: 'receipt', name: 'Rent receipts + landlord PAN', who: 'You', how: 'For HRA. Landlord PAN needed if annual rent is over ₹1 lakh.' },
  { key: 'bank_for_refund', icon: 'card', name: 'Bank account for refund', who: 'You', how: 'Account number + IFSC, pre-validated on the portal so refunds land safely.' },
];

export function ItrDocPrep() {
  const vault = useApi<any[]>('/documents');
  const ca = useApi<any>('/user/ca');
  const [menu, setMenu] = useState<(typeof DOCS)[number] | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const docs = vault.data || [];
  const cas = (ca.data?.links || []).filter((l: any) => l.status === 'active');
  const vaultFor = (key: string) => docs.find((v: any) => v.slot === key && v.file_name);
  const vaultFiles = docs.filter((v: any) => v.file_name);

  const total = DOCS.length;
  const done = DOCS.filter((d) => vaultFor(d.key)).length;
  const pct = Math.round((done / total) * 100);
  const cheer = done === 0 ? 'Quicker than it looks — let’s gather your docs one tap at a time.'
    : done >= total ? 'All set! Everything’s ready to send to your CA.'
    : done >= total / 2 ? 'Almost there — you’re crushing it.' : 'Nice start! Keep going.';

  async function run(key: string, fn: () => Promise<void>) {
    setErr(''); setBusy(key); setMenu(null);
    try { await fn(); vault.reload(); } catch (e: any) { setErr(e.message || 'Something went wrong'); } finally { setBusy(''); }
  }
  const upload = (d: (typeof DOCS)[number]) => run(d.key, async () => {
    const f = await pickFile(TYPES.any); if (!f) return;
    let ex = docs.find((v: any) => v.slot === d.key);
    if (!ex) ex = await post('/documents', { slot: d.key, label: d.name, status: 'have' });
    await post(`/documents/${ex.id}/file`, { file_name: f.name, mime_type: f.mime, data: f.base64 });
  });
  const fetchFrom = (d: (typeof DOCS)[number], sourceId: string) => run(d.key, async () => { await post(`/documents/${sourceId}/copy`, { to_slot: d.key, to_label: d.name }); });
  const remove = (d: (typeof DOCS)[number]) => {
    const vf = vaultFor(d.key); if (!vf) return;
    setMenu(null);
    Alert.alert('Remove this file?', vf.file_name, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => run(d.key, async () => { await del(`/documents/${vf.id}`); }) }]);
  };
  const send = (d: (typeof DOCS)[number], linkId: string) => run(d.key, async () => {
    const vf = vaultFor(d.key); if (!vf) return;
    await post(`/user/ca/links/${linkId}/documents/from-vault`, { vault_id: vf.id, checklist_key: d.key });
    router.push(`/ca/${linkId}` as any);
  });

  const active = menu ? vaultFor(menu.key) : null;
  return (
    <View>
      <Card tone="dark">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
          <Txt noTr style={{ color: C.white, fontWeight: '800', fontSize: 14 }}>{`${done} of ${total} ready`}</Txt>
          <Txt noTr style={{ color: C.mint300, fontWeight: '800', fontSize: 13 }}>{`${pct}%`}</Txt>
        </View>
        <Bar value={pct / 100} track="rgba(255,255,255,0.15)" color={C.mint500} />
        <Small style={{ color: 'rgba(255,255,255,0.7)', marginTop: 8 }}>{cheer}</Small>
      </Card>
      {err ? <Small noTr style={{ color: C.red, marginTop: 8 }}>{err}</Small> : null}
      <View style={{ gap: 8, marginTop: SP.md }}>
        {DOCS.map((d) => {
          const vf = vaultFor(d.key);
          return (
            <Pressable key={d.key} onPress={() => setMenu(d)} disabled={busy === d.key} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: R.lg, borderCurve: 'continuous',
                borderWidth: 1, borderColor: vf ? C.mint400 : C.paper200, backgroundColor: vf ? '#F1FBF7' : C.white, opacity: busy === d.key ? 0.5 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              {vf ? <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.mint500, alignItems: 'center', justifyContent: 'center' }}><Icon name="checkmark" size={22} color={C.pine950} /></View>
                : <GlyphTile name={d.icon} size={40} />}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt style={{ fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{d.name}</Txt>
                <Tiny noTr={!!vf} numberOfLines={2} style={{ marginTop: 2, color: vf ? C.pine700 : C.inkFaint }}>{vf ? vf.file_name : `From ${d.who} · ${d.how}`}</Tiny>
              </View>
              <Icon name={busy === d.key ? 'hourglass-outline' : vf ? 'ellipsis-horizontal' : 'add-circle'} size={24} color={C.pine800} />
            </Pressable>
          );
        })}
      </View>
      <Tiny style={{ marginTop: 10 }}>Every file is AES-256 encrypted. Sending one to your CA ticks it off in your shared checklist.</Tiny>

      <Sheet visible={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        {menu && <View style={{ paddingHorizontal: SP.lg }}>
          <Small style={{ marginBottom: 8 }}>{menu.how}</Small>
          <Card style={{ paddingVertical: 4 }}>
            <Row icon="cloud-upload-outline" title={active ? 'Replace file' : 'Upload a file'} onPress={() => upload(menu)} last={!active} />
            {active && <Row icon="trash-outline" color={C.red} title="Remove file" onPress={() => remove(menu)} last />}
          </Card>
          {active && <>
            <Tiny style={{ marginTop: 14, marginBottom: 6, fontWeight: '700' }}>SEND TO YOUR CA</Tiny>
            <Card style={{ paddingVertical: 4 }}>
              {cas.length ? cas.map((c: any, i: number) => <Row key={c.link_id} icon="paper-plane-outline" noTr title={`Send to ${c.ca_name}`} onPress={() => send(menu, c.link_id)} last={i === cas.length - 1} />)
                : <Row icon="people-outline" title="Connect a CA first" onPress={() => { setMenu(null); router.push('/ca'); }} last />}
            </Card>
          </>}
          <Tiny style={{ marginTop: 14, marginBottom: 6, fontWeight: '700' }}>FETCH FROM YOUR VAULT</Tiny>
          <Card style={{ paddingVertical: 4 }}>
            {vaultFiles.length ? vaultFiles.slice(0, 12).map((v: any, i: number) => <Row key={v.id} icon="folder-outline" noTr title={v.label || v.file_name} subtitle={v.file_name} onPress={() => fetchFrom(menu, v.id)} last={i === Math.min(vaultFiles.length, 12) - 1} />)
              : <Small style={{ paddingVertical: 12 }}>No files in your vault yet.</Small>}
          </Card>
        </View>}
      </Sheet>
    </View>
  );
}
