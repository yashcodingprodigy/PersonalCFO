// D-73 growth features for the native app: weekly check-in, save + loan path, WhatsApp share, work-email check.
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';
import { get, post, notifyDataChanged } from '@/lib/api';
import { inr, rupeesToPaise } from '@/lib/format';
import { useLang } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { C, FONT, R, SP } from '@/lib/theme';
import { Button, Card, Input, MoneyInput, Num, Select, Small, Tiny, Txt, H3 } from '@/components/ui';
import { Glyph, type GlyphName } from '@/components/Glyph';

const TONE: Record<string, string> = { comfortable: C.pine700, tight: C.amber, too_high: C.red, unknown: C.inkSoft };
const VERDICT: Record<string, string> = { comfortable: 'Comfortable', tight: 'Tight', too_high: 'Too high', unknown: '' };

/** Save part, borrow the rest — planning estimate only, never a loan offer. */
export function LoanMixView({ m }: { m: any }) {
  if (!m) return null;
  return (
    <View style={{ marginTop: 12, backgroundColor: C.paper50, borderRadius: R.md, padding: 12 }}>
      <Tiny style={{ fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 }}>Or: save part, borrow the rest</Tiny>
      <View style={{ flexDirection: 'row', marginTop: 8 }}>
        {[['Save yourself', inr(m.ownShare), `${inr(m.monthlyToSaveOwnShare)}/mo`], ['Loan', inr(m.loanAmount), `~${m.rate}% · ${m.years} yrs`], ['EMI', `${inr(m.emi)}/mo`, m.emiSharePct >= 0 ? `${m.emiSharePct}% of pay` : '']].map(([k, v, s], i) => (
          <View key={k} style={{ flex: 1, alignItems: 'center' }}>
            <Tiny>{k}</Tiny>
            <Num style={{ fontWeight: '700', fontSize: 14 }} numberOfLines={1} adjustsFontSizeToFit>{v}</Num>
            <Tiny noTr style={i === 2 ? { color: TONE[m.verdict], fontWeight: '700' } : undefined}>{s}{i === 2 && VERDICT[m.verdict] ? ` · ${VERDICT[m.verdict]}` : ''}</Tiny>
          </View>
        ))}
      </View>
      <Small noTr style={{ marginTop: 8 }}>Saving all of it would need {inr(m.saveOnlyMonthly)}/mo. A loan costs about {inr(m.totalInterest)} in interest over {m.years} years.</Small>
      <Tiny noTr style={{ marginTop: 4 }}>{m.note}</Tiny>
    </View>
  );
}

/** Opens WhatsApp with a pre-drafted message + link to the read-only plan page (falls back to the share sheet). */
export function ShareDreamButton({ goalId }: { goalId: string }) {
  const { lang } = useLang();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function go() {
    setBusy(true); setErr('');
    try {
      const r = await post<any>('/share/plan', { goal_id: goalId, lang });
      const wa = `whatsapp://send?text=${encodeURIComponent(r.text)}`;
      if (await Linking.canOpenURL(wa).catch(() => false)) await Linking.openURL(wa);
      else await Share.share({ message: r.text });
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <View style={{ marginTop: 10 }}>
      <Pressable onPress={go} disabled={busy} accessibilityRole="button" style={{ alignSelf: 'flex-start', backgroundColor: '#25D366', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, opacity: busy ? 0.6 : 1 }}>
        <Txt style={{ color: C.white, fontWeight: '700', fontSize: 13 }}>{busy ? 'Preparing…' : 'Share on WhatsApp'}</Txt>
      </Pressable>
      {!!err && <Tiny noTr style={{ color: C.red, marginTop: 4 }}>{err}</Tiny>}
    </View>
  );
}

/** Weekly check-in: "Did you put money aside this week?" */
export function CheckinCard() {
  const [s, setS] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    get<any>('/checkin').then((r) => {
      setS(r);
      if (r.goals?.[0]) { setGoal(r.goals[0].id); setAmount(String(Math.round((r.weeklyTarget || r.goals[0].weekly) / 100))); }
    }).catch(() => {});
  }, []);
  if (!s || !s.goals?.length) return null;
  async function submit(saved: boolean) {
    setBusy(true); setErr('');
    try { const r = await post<any>('/checkin', { saved, amount: saved ? rupeesToPaise(amount || '0') : 0, goal_id: saved ? goal || null : null }); setS(r); setEdit(false); notifyDataChanged(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const done = s.done && !edit;
  return (
    <Card style={{ marginHorizontal: SP.lg, marginTop: SP.lg }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Tiny style={{ fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, color: C.pine700 }}>Weekly check-in</Tiny>
          <Txt style={{ fontFamily: FONT.display, fontSize: 20, marginTop: 4 }}>{done ? (s.done.saved ? 'This week is logged ✓' : 'Logged. Fresh start next week.') : 'Did you put money aside this week?'}</Txt>
          {!done && <Small noTr style={{ marginTop: 4 }}>Your plan needs about {inr(s.weeklyTarget)} a week.</Small>}
        </View>
        <View style={{ alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Num style={{ fontFamily: FONT.display, fontSize: 30 }}>{s.streak}</Num><Glyph name="fire" size={28} /></View>
          <Tiny>week streak</Tiny>
        </View>
      </View>
      {!done ? (
        <View style={{ marginTop: 12, gap: 10 }}>
          <MoneyInput label="How much?" value={amount} onChange={setAmount} />
          <Select label="For which dream?" value={goal} onChange={setGoal} options={s.goals.map((g: any) => ({ v: g.id, label: `${g.name} · ${g.progressPct}%` }))} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Yes, I saved" onPress={() => submit(true)} loading={busy} disabled={!amount} style={{ flex: 1 }} />
            <Button title="Not this week" kind="secondary" onPress={() => submit(false)} disabled={busy} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <Pressable onPress={() => setEdit(true)} style={{ marginTop: 8 }}><Small style={{ textDecorationLine: 'underline' }}>Change</Small></Pressable>
      )}
      {s.history?.length > 1 && (
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 12 }}>
          {[...s.history].slice(0, 12).reverse().map((h: any) => <View key={h.week} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: h.saved ? C.mint500 : C.paper200 }} />)}
        </View>
      )}
      {!!err && <Tiny noTr style={{ color: C.red, marginTop: 6 }}>{err}</Tiny>}
    </Card>
  );
}

/** Company benefit: verify a work email at a recognised employer (sponsored seat or employee price). */
export function WorkEmailVerify() {
  const { refreshMe } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function send() { setBusy(true); setMsg(''); try { const r = await post<any>('/billing/work-email/send', { email }); setSent(true); setMsg(`Code sent (${r.employer}).`); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); } }
  async function verify() { setBusy(true); setMsg(''); try { const r = await post<any>('/billing/work-email/verify', { email, otp }); setMsg(r.message); await refreshMe(); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); } }
  return (
    <Card tone="paper">
      <H3 style={{ fontSize: 15 }}>Does your company give NeoDreams as a benefit?</H3>
      <Small style={{ marginTop: 4 }}>Verify your work email. If your company pays, you’re in; if it’s a partner, you get the employee price.</Small>
      <View style={{ marginTop: 10, gap: 8 }}>
        {!sent ? (
          <>
            <Input label="Work email" value={email} onChangeText={setEmail} placeholder="you@yourcompany.com" keyboardType="email-address" />
            <Button title="Send code" kind="secondary" onPress={send} loading={busy} disabled={!email.includes('@')} />
          </>
        ) : (
          <>
            <Input label="6-digit code" value={otp} onChangeText={(v: string) => setOtp(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" />
            <Button title="Verify" onPress={verify} loading={busy} disabled={otp.length !== 6} />
          </>
        )}
        {!!msg && <Small noTr>{msg}</Small>}
      </View>
    </Card>
  );
}
