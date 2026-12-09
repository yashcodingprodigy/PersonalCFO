// Quick onboarding (D-73): 3 short questions + one dream → a real plan in ~2 minutes. No uploads, no long forms.
// Assets, loans and insurance can be added later in Settings. onboarding_status is only marked complete on the
// last tap, because that flips the app gate (to the paywall if the account has no plan — paid from day 1).
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { get, patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { inr, prettyMonth, rupeesToPaise } from '@/lib/format';
import { useLang } from '@/lib/i18n';
import { C, FONT, R, SP } from '@/lib/theme';
import { Bar, Bullets, Button, Card, Check, Chip, H1, Input, MoneyInput, Screen, Small, Soft, Tiny, Txt, Gap } from '@/components/ui';
import { PriceGuide } from '@/components/brain';
import { LoanMixView } from '@/components/growth';
import { DreamPick, orderedPicks, PICKS } from '@/lib/dreamPicks';
import { Glyph, type GlyphName } from '@/components/Glyph';

const WORK = [
  { k: 'salaried', label: 'I have a job' }, { k: 'student', label: 'I’m a student' },
  { k: 'self_employed', label: 'Self-employed' }, { k: 'business', label: 'I run a business' },
];
const WHEN = [{ m: 6, label: '6 months' }, { m: 12, label: '1 year' }, { m: 24, label: '2 years' }, { m: 36, label: '3 years' }, { m: 60, label: '5 years' }, { m: 120, label: '10 years' }];
const addMonths = (n: number) => { const d = new Date(); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10); };

function Pill({ on, label, onPress, glyph }: { on: boolean; label: string; onPress: () => void; glyph?: GlyphName }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: R.pill, borderWidth: 1, borderColor: on ? C.pine900 : C.paper200, backgroundColor: on ? C.pine900 : C.white }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {glyph ? <Glyph name={glyph} size={18} tone={on ? 'dark' : 'light'} /> : null}
        <Txt noTr style={{ fontSize: 14, fontWeight: '600', color: on ? C.white : C.ink }}>{label}</Txt>
      </View>
    </Pressable>
  );
}

export default function Onboarding() {
  const { refreshMe, me } = useAuth();
  const { lang } = useLang();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const [name, setName] = useState(me?.name || '');
  const [age, setAge] = useState(me?.age ? String(me.age) : '');
  const [work, setWork] = useState(me?.employment_type || 'salaried');
  const [consent, setConsent] = useState(false);
  const [takeHome, setTakeHome] = useState('');
  const [spend, setSpend] = useState('');
  const [picks, setPicks] = useState<DreamPick[]>(orderedPicks(me?.segment?.dreamOrder));
  const [pick, setPick] = useState<DreamPick | null>(null);
  const [dreamName, setDreamName] = useState('');
  const [cost, setCost] = useState('');
  const [months, setMonths] = useState(12);
  const [item, setItem] = useState<any>(null);

  useEffect(() => { if (me?.segment?.dreamOrder) setPicks(orderedPicks(me.segment.dreamOrder)); }, [me?.segment?.dreamOrder]);
  const student = work === 'student';
  const spare = Number(takeHome) && Number(spend) ? Number(takeHome) - Number(spend) : null;

  async function run(fn: () => Promise<void>) { setBusy(true); setErr(''); try { await fn(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } }

  const s1 = () => run(async () => {
    await patch('/user/me', { name: name.trim() || undefined, age: Number(age), employment_type: work });
    await post('/consents', { consent_type: 'data_processing', granted: true, meta: { at: 'quick_onboarding', platform: 'app' } }).catch(() => {});
    const u: any = await get('/user/me');
    setPicks(orderedPicks(u?.segment?.dreamOrder));
    setStep(2);
  });
  const s2 = () => run(async () => {
    const th = rupeesToPaise(takeHome);
    await patch('/user/me', { monthly_take_home: th, annual_gross_income: student ? th * 12 : Math.round(th * 12 * 1.25) });
    if (spend) await patch('/user/profile/assets', { monthly_expenses: rupeesToPaise(spend) });
    setStep(3);
  });
  const s3 = () => run(async () => {
    if (!pick) return;
    const g: any = await post('/goals', {
      goal_type: pick.goal_type, name: (dreamName || pick.name || 'My dream').slice(0, 100), target_amount: rupeesToPaise(cost),
      target_date: addMonths(months), current_amount: 0, monthly_contribution: 0, meta: { kind: pick.kind, priority: 1, source: 'onboarding' },
    });
    const brain: any = await get(`/brain?lang=${lang}`);
    setItem(brain?.plan?.items?.find((x: any) => x.id === String(g.goal_id)) || { name: g.name, summary: brain?.plan?.summary });
    setStep(4);
  });
  const finish = () => run(async () => {
    await patch('/user/me', { onboarding_status: { session_1: 'complete', session_2: 'deferred', session_3: 'deferred', quick: 'complete' } });
    await refreshMe(); // flips the gate: into the app, or to the paywall if there's no active plan
  });

  return (
    <Screen>
      <View style={{ marginTop: SP.lg }}>
        <Tiny>{step < 4 ? `Step ${step} of 3 · about 2 minutes` : 'Your plan is ready'}</Tiny>
        <Bar value={step / 4} />
      </View>

      {step === 1 && (
        <View style={{ marginTop: SP.lg, gap: 14 }}>
          <H1>Hi! Let’s plan your dream.</H1>
          <Soft>Three quick questions. No documents, no bank uploads.</Soft>
          <Input label="Your first name" value={name} onChangeText={setName} placeholder="Riya" />
          <Input label="Age" value={age} onChangeText={(v: string) => setAge(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" placeholder="26" />
          {age !== '' && Number(age) < 18 && <Small style={{ color: C.amber }}>NeoDreams is for people aged 18 and over.</Small>}
          <Small style={{ fontWeight: '700' }}>What do you do?</Small>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{WORK.map((w) => <Pill key={w.k} on={work === w.k} label={w.label} onPress={() => setWork(w.k)} />)}</View>
          <Check checked={consent} onChange={setConsent}>I agree to NeoDreams securely processing the details I give to build my plan. I can export or delete my data anytime.</Check>
          {!!err && <Small noTr style={{ color: C.red }}>{err}</Small>}
          <Button title="Next" onPress={s1} loading={busy} disabled={!consent || !age || Number(age) < 18} />
        </View>
      )}

      {step === 2 && (
        <View style={{ marginTop: SP.lg, gap: 14 }}>
          <H1>Your money in a month</H1>
          <Soft>Rough numbers are perfect.</Soft>
          <MoneyInput label={student ? 'Money you get each month' : 'What lands in your account each month'} hint={student ? 'Allowance, stipend, part-time — add it up.' : 'Take-home, after tax and PF.'} value={takeHome} onChange={setTakeHome} placeholder={student ? '10,000' : '60,000'} />
          <MoneyInput label="What you spend in a month" hint="Rent, food, bills, EMIs, outings — a guess is fine." value={spend} onChange={setSpend} placeholder={student ? '7,000' : '40,000'} />
          {spare != null && (
            <Card tone={spare > 0 ? 'mint' : 'paper'}>
              <Small noTr>{spare > 0 ? `You have about ${inr(spare * 100)} a month to make dreams happen.` : 'You spend about everything you earn — we’ll help you find room.'}</Small>
            </Card>
          )}
          {!!err && <Small noTr style={{ color: C.red }}>{err}</Small>}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Back" kind="secondary" onPress={() => setStep(1)} style={{ flex: 1 }} />
            <Button title="Next" onPress={s2} loading={busy} disabled={!takeHome} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {step === 3 && (
        <View style={{ marginTop: SP.lg, gap: 14 }}>
          <H1>What’s your dream?</H1>
          <Soft>Pick one to start. You can add more later.</Soft>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {picks.map((p) => <Pill key={p.key} on={pick?.key === p.key} glyph={p.glyph} label={p.label} onPress={() => { setPick(p); setDreamName(p.name); }} />)}
          </View>
          {pick && (
            <>
              <Input label="Name it" value={dreamName} onChangeText={setDreamName} placeholder="e.g. Bali with friends" />
              <MoneyInput label="Roughly what will it cost?" value={cost} onChange={setCost} placeholder="1,50,000" />
              {dreamName.trim().length >= 3 && <PriceGuide text={dreamName} onPick={setCost} />}
              <Small style={{ fontWeight: '700' }}>When do you want it?</Small>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{WHEN.map((w) => <Pill key={w.m} on={months === w.m} label={w.label} onPress={() => setMonths(w.m)} />)}</View>
            </>
          )}
          {!!err && <Small noTr style={{ color: C.red }}>{err}</Small>}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Back" kind="secondary" onPress={() => setStep(2)} style={{ flex: 1 }} />
            <Button title="Show my plan" onPress={s3} loading={busy} disabled={!pick || !cost} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {step === 4 && item && (
        <View style={{ marginTop: SP.lg, gap: 14 }}>
          <Card tone="dark">
            <Tiny style={{ color: C.mint300, fontWeight: '700', textTransform: 'uppercase' }}>Your plan{name ? `, ${name.split(' ')[0]}` : ''}</Tiny>
            <Txt noTr style={{ fontFamily: FONT.display, fontSize: 26, color: C.white, marginTop: 6 }}>{item.name}</Txt>
            {item.adjustedTarget != null ? (
              <>
                <Small noTr style={{ color: 'rgba(255,255,255,0.75)', marginTop: 4 }}>{inr(item.adjustedTarget)} · done by {item.status === 'achieved' ? 'now' : prettyMonth(item.projectedDate || item.targetDate, lang)}</Small>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: R.md, padding: 12 }}><Tiny style={{ color: 'rgba(255,255,255,0.6)' }}>Put aside</Tiny><Txt noTr style={{ fontFamily: FONT.display, fontSize: 22, color: C.mint300 }}>{inr(item.allocated || item.need)}/mo</Txt></View>
                  <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: R.md, padding: 12 }}><Tiny style={{ color: 'rgba(255,255,255,0.6)' }}>Each week</Tiny><Txt noTr style={{ fontFamily: FONT.display, fontSize: 22, color: C.mint300 }}>{inr(Math.round(((item.allocated || item.need) * 12) / 52 / 1000) * 1000)}</Txt></View>
                </View>
                {item.status !== 'on_track' && item.levers?.[0] && <Small noTr style={{ color: 'rgba(255,255,255,0.8)', marginTop: 10 }}>→ {item.levers[0].label}</Small>}
              </>
            ) : <Small noTr style={{ color: 'rgba(255,255,255,0.8)' }}>{item.summary}</Small>}
          </Card>
          {item.loanMix && <LoanMixView m={item.loanMix} />}
          <Card>
            <Txt style={{ fontWeight: '700' }}>What NeoDreams does from here</Txt>
            <Gap />
            <Bullets items={['A 2-minute weekly check-in that moves your dream forward', 'Alerts before tax deadlines, renewals and when a dream slips', 'Tax, insurance and investing handled in the background, in plain words', 'Ask anything, in English or Hindi']} mark="✓" />
          </Card>
          {!!err && <Small noTr style={{ color: C.red }}>{err}</Small>}
          <Button title="Continue" onPress={finish} loading={busy} />
          <Tiny style={{ textAlign: 'center' }}>Educational planning — not investment advice.</Tiny>
        </View>
      )}
    </Screen>
  );
}
