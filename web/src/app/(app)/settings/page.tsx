'use client';
import { PageSkeleton } from '@/components/Skeleton';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { get, post, patch, put, del, api, clearTokens } from '@/lib/api';
import { inr, rupeesToPaise, groupDigits } from '@/lib/format';
import { STATES, citiesForState } from '@/lib/india';
import { useLang } from '@/lib/i18n';
import { startTour } from '@/components/Walkthrough';
import { GlyphTile } from '@/components/Glyph';
import { TOUR_UI } from '@/lib/tourSteps';

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [billing, setBilling] = useState<any>(null);
  const [aa, setAa] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState<'personal' | 'profile' | 'data' | 'plan' | 'privacy'>('personal');

  // editable money fields (rupees)
  const [fields, setFields] = useState<Record<string, string>>({});
  // personal details (non-money)
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [employment, setEmployment] = useState('salaried');
  const [dependents, setDependents] = useState('0');
  const [stateName, setStateName] = useState('');
  const [city, setCity] = useState('');
  const [risk, setRisk] = useState('');
  const [email, setEmail] = useState('');
  // Work & benefits (personalization context)
  const [ctx, setCtx] = useState<any>({ benefits: [] });
  const [ben, setBen] = useState({ type: 'group_health', label: '', value_base: '', value_boosted_to: '', rule: '' });
  const [selKey, setSelKey] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);

  async function load() {
    const [u, p, b, a, c] = await Promise.all([get('/user/me'), get('/user/profile'), get('/billing/subscription'), get('/aa/status'), get('/context').catch(() => ({}))]);
    setUser(u); setProfile(p); setBilling(b); setAa(a); setCtx(c && typeof c === 'object' ? c : { benefits: [] });
    loadSuggestions();
    setName(u.name || ''); setAge(u.age ? String(u.age) : ''); setEmployment(u.employment_type || 'salaried');
    setDependents(u.dependents_count != null ? String(u.dependents_count) : '0');
    setStateName(u.state || ''); setCity(u.city || ''); setRisk(u.risk_appetite || ''); setEmail(u.email || '');
    setFields({
      take_home: String(Math.round((u.monthly_take_home || 0) / 100)),
      expenses: String(Math.round((p.assets?.monthly_expenses || 0) / 100)),
      savings: String(Math.round((p.assets?.savings_balance || 0) / 100)),
      vehicle: String(Math.round((p.assets?.vehicle || 0) / 100)),
      epf: String(Math.round((p.assets?.epf || 0) / 100)),
      mf: String(Math.round((p.assets?.mutual_funds?.value || 0) / 100)),
      sip: String(Math.round((p.assets?.mutual_funds?.monthly_sip || 0) / 100)),
      term: String(Math.round((p.insurance?.term?.[0]?.sum_assured || 0) / 100)),
      health: String(Math.round((p.insurance?.health?.[0]?.sum_insured || 0) / 100)),
      epf_80c: String(Math.round((p.tax_data?.epf_contribution_annual || 0) / 100)),
      ppf_80c: String(Math.round((p.tax_data?.ppf_annual || 0) / 100)),
      elss: String(Math.round((p.tax_data?.elss_annual || 0) / 100)),
      nps: String(Math.round((p.tax_data?.nps_80ccd1b_annual || 0) / 100)),
      health_prem: String(Math.round((p.tax_data?.health_premium_self_annual || 0) / 100)),
      hl_interest: String(Math.round((p.tax_data?.home_loan_interest_annual || 0) / 100)),
      rent: String(Math.round((p.tax_data?.rent_paid_monthly || 0) / 100)),
      hra: String(Math.round((p.tax_data?.hra_received_annual || 0) / 100)),
    });
  }
  useEffect(() => { load().catch(() => {}); }, []);

  function flash(m: string) { setMsg(m); setTimeout(() => setMsg(''), 3500); }
  const F = (k: string) => ({ value: groupDigits(fields[k] ?? ''), onChange: (e: any) => setFields((f) => ({ ...f, [k]: e.target.value.replace(/[^\d]/g, '') })) });

  async function savePersonal() {
    await patch('/user/me', {
      ...(name ? { name } : {}),
      ...(email ? { email } : {}),
      ...(age ? { age: Number(age) } : {}),
      employment_type: employment,
      dependents_count: Number(dependents) || 0,
      ...(stateName ? { state: stateName } : {}),
      ...(city ? { city } : {}),
      ...(risk ? { risk_appetite: risk } : {}),
    });
    flash('Personal details saved — your score has been recalculated.');
    load();
  }

  async function saveProfile() {
    await patch('/user/me', {
      monthly_take_home: rupeesToPaise(fields.take_home || '0'),
    });
    await patch('/user/profile/assets', {
      monthly_expenses: rupeesToPaise(fields.expenses || '0'),
      savings_balance: rupeesToPaise(fields.savings || '0'),
      vehicle: rupeesToPaise(fields.vehicle || '0'),
      epf: rupeesToPaise(fields.epf || '0'),
      mutual_funds: { value: rupeesToPaise(fields.mf || '0'), monthly_sip: rupeesToPaise(fields.sip || '0') },
    });
    await patch('/user/profile/insurance', {
      term: fields.term && fields.term !== '0' ? [{ sum_assured: rupeesToPaise(fields.term) }] : [],
      health: fields.health && fields.health !== '0' ? [{ sum_insured: rupeesToPaise(fields.health) }] : [],
    });
    flash('Saved — your score has been recalculated.');
  }

  async function saveTax() {
    await patch('/user/profile/tax_data', {
      epf_contribution_annual: rupeesToPaise(fields.epf_80c || '0'),
      ppf_annual: rupeesToPaise(fields.ppf_80c || '0'),
      elss_annual: rupeesToPaise(fields.elss || '0'),
      nps_80ccd1b_annual: rupeesToPaise(fields.nps || '0'),
      health_premium_self_annual: rupeesToPaise(fields.health_prem || '0'),
      home_loan_interest_annual: rupeesToPaise(fields.hl_interest || '0'),
      rent_paid_monthly: rupeesToPaise(fields.rent || '0'),
      hra_received_annual: rupeesToPaise(fields.hra || '0'),
    });
    flash('Tax data saved.');
  }

  function loadSuggestions() { get('/context/suggestions').then((s) => setSuggestions(Array.isArray(s) ? s : [])).catch(() => setSuggestions([])); }
  async function saveWork() {
    await put('/context', {
      occupation: ctx.occupation || undefined,
      employer: ctx.employer || undefined,
      sector: ctx.sector || undefined,
      employment_nature: ctx.employment_nature || undefined,
    });
    flash('Work details saved — your guidance now reflects them.'); load();
  }
  // Clicking a suggestion pre-fills the add form (the user still confirms/edits before saving).
  function pickSuggestion(s: any) {
    const pf = s.prefill || {};
    setBen({
      type: pf.type || s.type, label: pf.label || s.name,
      value_base: pf.value_base ? String(Math.round(pf.value_base / 100)) : '',
      value_boosted_to: pf.value_boosted_to ? String(Math.round(pf.value_boosted_to / 100)) : '',
      rule: '',
    });
    setSelKey(s.origin === 'catalog' ? s.key : '');
    flash('Filled the form below — add your numbers and confirm.');
  }
  async function addBenefitFact() {
    if (!ben.label.trim()) return flash('Give the benefit a short name.');
    const body: any = { type: ben.type, label: ben.label.trim(), source: 'employer' };
    if (ben.value_base) body.value_base = rupeesToPaise(ben.value_base);
    if (ben.value_boosted_to) body.value_boosted_to = rupeesToPaise(ben.value_boosted_to);
    if (ben.rule.trim()) body.rule = ben.rule.trim();
    if (selKey) body.confidence = 'user_stated';
    const c = await post('/context/benefits', body);
    setCtx(c); setBen({ type: 'group_health', label: '', value_base: '', value_boosted_to: '', rule: '' }); setSelKey('');
    loadSuggestions();
    flash('Benefit added — your advice now accounts for it.');
  }
  async function removeBenefitFact(id: string) {
    const c = await del(`/context/benefits/${id}`); setCtx(c); loadSuggestions(); flash('Benefit removed.');
  }

  async function subscribe(plan: string) {
    const res = await post('/billing/subscribe', { plan, cycle: 'monthly' });
    flash(`Subscribed to ${plan.toUpperCase()} — invoice ${res.invoice_number} issued.`);
    load();
  }

  async function exportData() {
    const data = await get('/data/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'neodreams-data-export.json';
    a.click();
  }

  async function deleteAccount() {
    if (!confirm('Permanently delete your account and ALL data? This cannot be undone.')) return;
    if (!confirm('Last check — everything will be erased: profile, scores, actions, conversations, goals.')) return;
    await api('/user/me', { method: 'DELETE' });
    clearTokens();
    router.replace('/');
  }

  async function revokeAa() {
    await del('/aa/consent');
    flash('AA consent revoked. All bank-sourced data deleted.');
    load();
  }

  if (!user) return <PageSkeleton />;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-3xl font-medium">Settings</h1>
        <p className="text-sm text-ink-soft mt-1">{user.name || user.mobile || user.email} · member since {new Date(user.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {([['personal', 'Personal details'], ['profile', 'Financial data'], ['data', 'Tax data'], ['plan', 'Subscription'], ['privacy', 'Privacy & legal']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${tab === k ? 'bg-pine-900 text-white' : 'bg-white border border-paper-200 text-ink-soft hover:border-pine-600'}`}>
            {label}
          </button>
        ))}
      </div>

      {msg && <div className="rounded-xl bg-mint-100 text-pine-800 text-sm font-semibold px-4 py-3">{msg}</div>}

      {tab === 'personal' && <LanguageRow />}
      {tab === 'personal' && (
        <section className="card p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint">Your details</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Full name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></div>
            <div><label className="label">Mobile</label><input className="input bg-paper-100 text-ink-faint" value={user.mobile || 'Not added'} disabled /></div>
            <div className="sm:col-span-2">
              <label className="label">Email (for your monthly briefing & alert emails)</label>
              {user.email_verified ? (
                <>
                  <input className="input bg-paper-100 text-ink-faint" type="email" value={user.email || ''} disabled />
                  <p className="text-[11px] text-ink-faint mt-1">This is your login email, so it can’t be changed here.</p>
                </>
              ) : (
                <>
                  <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                  <p className="text-[11px] text-ink-faint mt-1">Optional — add it to get NeoDreams reminders by email, not just in-app.</p>
                </>
              )}
            </div>
            <div><label className="label">Age</label><input className="input" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="29" /></div>
            <div>
              <label className="label">Employment</label>
              <select className="input" value={employment} onChange={(e) => setEmployment(e.target.value)}>
                <option value="student">Student</option><option value="salaried">Salaried</option>
                <option value="self_employed">Self-employed</option><option value="freelancer">Freelancer</option><option value="business">Business owner</option>
                <option value="both">Salaried + own a business</option>
              </select>
            </div>
            <div>
              <label className="label">Financial dependents</label>
              <select className="input" value={dependents} onChange={(e) => setDependents(e.target.value)}>
                {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Risk comfort</label>
              <select className="input" value={risk} onChange={(e) => setRisk(e.target.value)}>
                <option value="">Auto (from profile)</option>
                <option value="conservative">Play it safe</option>
                <option value="moderate">Balanced</option>
                <option value="aggressive">Go for growth</option>
              </select>
            </div>
            <div>
              <label className="label">State</label>
              <select className="input" value={stateName} onChange={(e) => { setStateName(e.target.value); setCity(''); }}>
                <option value="">Select…</option>
                {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label">City</label>
              <select className="input" value={city} onChange={(e) => setCity(e.target.value)} disabled={!stateName}>
                <option value="">{stateName ? 'Select…' : 'Pick state first'}</option>
                {citiesForState(stateName).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <button onClick={savePersonal} className="btn-primary">Save details</button>
        </section>
      )}

      {tab === 'profile' && (
        <section className="card p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint">Income, assets & cover (₹)</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Monthly take-home</label><input className="input" inputMode="numeric" {...F('take_home')} /></div>
            <div><label className="label">Monthly expenses</label><input className="input" inputMode="numeric" {...F('expenses')} /></div>
            <div><label className="label">Savings balance</label><input className="input" inputMode="numeric" {...F('savings')} /></div>
            <div><label className="label">Vehicle (current value)</label><input className="input" inputMode="numeric" placeholder="0" {...F('vehicle')} /></div>
            <div><label className="label">EPF balance</label><input className="input" inputMode="numeric" {...F('epf')} /></div>
            <div><label className="label">Mutual funds value</label><input className="input" inputMode="numeric" {...F('mf')} /></div>
            <div><label className="label">Monthly SIP</label><input className="input" inputMode="numeric" {...F('sip')} /></div>
            <div><label className="label">Term cover</label><input className="input" inputMode="numeric" {...F('term')} /></div>
            <div><label className="label">Health cover</label><input className="input" inputMode="numeric" {...F('health')} /></div>
          </div>
          <button onClick={saveProfile} className="btn-primary">Save & recalculate score</button>
        </section>
      )}

      {tab === 'profile' && (
        <section className="card p-6 space-y-5">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint">Work &amp; benefits</h2>
            <p className="text-xs text-ink-soft mt-1">Your job and the perks you get change your advice. Tell us once — NeoDreams remembers and applies it everywhere (e.g. an employer health booster means we won&apos;t nag you to buy cover you already have).</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Occupation</label><input className="input" placeholder="e.g. University faculty" value={ctx.occupation || ''} onChange={(e) => setCtx({ ...ctx, occupation: e.target.value })} /></div>
            <div><label className="label">Employer</label><input className="input" placeholder="e.g. MAHE" value={ctx.employer || ''} onChange={(e) => setCtx({ ...ctx, employer: e.target.value })} /></div>
            <div><label className="label">Sector</label><input className="input" placeholder="e.g. Education" value={ctx.sector || ''} onChange={(e) => setCtx({ ...ctx, sector: e.target.value })} /></div>
            <div><label className="label">Employment type</label>
              <select className="input" value={ctx.employment_nature || ''} onChange={(e) => setCtx({ ...ctx, employment_nature: e.target.value })}>
                <option value="">Select…</option>
                <option value="salaried">Salaried</option>
                <option value="self_employed">Self-employed</option>
                <option value="business">Business owner</option>
                <option value="retired">Retired</option>
                <option value="student">Student</option>
              </select>
            </div>
          </div>
          <button onClick={saveWork} className="btn-primary">Save work details</button>

          {/* Existing benefit facts */}
          <div className="pt-2 border-t border-paper-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-faint mb-2">Your benefits &amp; schemes</h3>
            {(ctx.benefits || []).length === 0 ? (
              <p className="text-sm text-ink-soft">None added yet. Add employer cover, an insurance booster, EPF/NPS, or a government scheme below.</p>
            ) : (
              <ul className="space-y-2">
                {(ctx.benefits || []).map((b: any) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-paper-100 px-3 py-2.5">
                    <span className="text-sm">
                      <span className="font-semibold">{b.label}</span>
                      <span className="text-ink-faint"> · {String(b.type).replace(/_/g, ' ')}</span>
                      {(b.value_boosted_to || b.value_base) && <span className="text-pine-700 font-semibold"> · {inr(b.value_boosted_to || b.value_base)}{b.value_boosted_to ? ' cover' : ''}</span>}
                      {b.rule && <span className="block text-xs text-ink-soft mt-0.5">{b.rule}</span>}
                    </span>
                    <button onClick={() => removeBenefitFact(b.id)} className="text-xs text-signal-red font-semibold shrink-0">Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Proactive suggestions — "people like you often have…" */}
          {suggestions.length > 0 && (
            <div className="pt-2 border-t border-paper-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-faint mb-2">People like you often have</h3>
              <div className="grid sm:grid-cols-2 gap-2">
                {suggestions.map((s) => (
                  <button key={s.key} onClick={() => pickSuggestion(s)} className="text-left rounded-xl border border-paper-200 hover:border-pine-700 p-3 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{s.name}</span>
                      {s.origin === 'learned' && <span className="chip bg-mint-100 text-pine-800">from users like you</span>}
                    </div>
                    <p className="text-xs text-ink-soft mt-1">{s.prompt}</p>
                    <span className="text-[11px] font-semibold text-pine-700 mt-1 inline-block">+ Add this</span>
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-ink-faint mt-2">Based on your age, income and occupation. Nothing is added until you confirm it below.</p>
            </div>
          )}

          {/* Add a benefit */}
          <div className="pt-2 border-t border-paper-100 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-faint">Add a benefit</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className="label">Type</label>
                <select className="input" value={ben.type} onChange={(e) => setBen({ ...ben, type: e.target.value })}>
                  <option value="insurance_booster">Insurance booster (top-up)</option>
                  <option value="group_health">Employer group health cover</option>
                  <option value="group_term">Employer group life/term cover</option>
                  <option value="epf">EPF / VPF</option>
                  <option value="nps">NPS</option>
                  <option value="gratuity">Gratuity</option>
                  <option value="gpf">GPF (government)</option>
                  <option value="esops">ESOPs</option>
                  <option value="pension">Pension</option>
                  <option value="govt_scheme">Government scheme</option>
                  <option value="perk">Other perk</option>
                </select>
              </div>
              <div><label className="label">Name</label><input className="input" placeholder="e.g. MAHE faculty insurance booster" value={ben.label} onChange={(e) => setBen({ ...ben, label: e.target.value })} /></div>
              <div><label className="label">Base value (₹)</label><input className="input" inputMode="numeric" placeholder="e.g. 500000" value={groupDigits(ben.value_base)} onChange={(e) => setBen({ ...ben, value_base: e.target.value.replace(/[^\d]/g, '') })} /></div>
              <div><label className="label">Boosts up to (₹) <span className="text-ink-faint font-normal">— optional</span></label><input className="input" inputMode="numeric" placeholder="e.g. 4000000" value={groupDigits(ben.value_boosted_to)} onChange={(e) => setBen({ ...ben, value_boosted_to: e.target.value.replace(/[^\d]/g, '') })} /></div>
            </div>
            <div><label className="label">Notes <span className="text-ink-faint font-normal">— optional</span></label><input className="input" placeholder="e.g. split 2.5L/2.5L, preserved for emergency" value={ben.rule} onChange={(e) => setBen({ ...ben, rule: e.target.value })} /></div>
            <button onClick={addBenefitFact} className="btn-primary">Add benefit</button>
          </div>
        </section>
      )}

      {tab === 'data' && (
        <section className="card p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint">Annual tax inputs (₹)</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">EPF contribution / year (80C)</label><input className="input" inputMode="numeric" {...F('epf_80c')} /></div>
            <div><label className="label">PPF / year (80C)</label><input className="input" inputMode="numeric" {...F('ppf_80c')} /></div>
            <div><label className="label">ELSS / year (80C)</label><input className="input" inputMode="numeric" {...F('elss')} /></div>
            <div><label className="label">NPS Tier-1 / year (80CCD-1B)</label><input className="input" inputMode="numeric" {...F('nps')} /></div>
            <div><label className="label">Health premium / year (80D)</label><input className="input" inputMode="numeric" {...F('health_prem')} /></div>
            <div><label className="label">Home loan interest / year (24b)</label><input className="input" inputMode="numeric" {...F('hl_interest')} /></div>
            <div><label className="label">Rent paid / month (HRA)</label><input className="input" inputMode="numeric" {...F('rent')} /></div>
            <div><label className="label">HRA received / year</label><input className="input" inputMode="numeric" {...F('hra')} /></div>
          </div>
          <button onClick={saveTax} className="btn-primary">Save tax data</button>
        </section>
      )}

      {tab === 'plan' && (
        <>
          <section className="card p-6">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint">Current plan</h2>
              <Link href="/plans" className="text-sm font-semibold text-pine-700 hover:underline">Compare all plans →</Link>
            </div>
            <p className="text-lg font-bold">{user.access?.reason === 'demo' ? 'Demo (Pro features)' : user.plan === 'pro' ? 'Pro' : user.plan === 'student' ? 'Student' : 'Plan'} <span className={`chip ml-2 ${user.access?.active ? 'bg-mint-100 text-pine-800' : 'bg-paper-100 text-ink-soft'}`}>{user.access?.active ? 'active' : user.plan_status}</span></p>
            <p className="text-sm text-ink-soft mt-2">Plan ₹2,268/year (₹189/month) or ₹299/month · Pro with the voice assistant ₹4,200/year (₹350/month) or ₹499/month · Student ₹799/year with a college email. Prices include GST; 30-day money-back guarantee.</p>
            <Link href="/plans" className="btn-primary inline-flex mt-4">See plans and usage</Link>
            {user.plan_status === 'active' && (
              <button onClick={async () => { const r = await post('/billing/cancel'); flash(r.message); load(); }} className="mt-4 text-xs text-ink-faint underline">
                Cancel subscription
              </button>
            )}
          </section>
          {billing?.invoices?.length > 0 && (
            <section className="card p-6">
              <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-3">GST invoices</h2>
              <ul className="divide-y divide-paper-100 text-sm">
                {billing.invoices.map((inv: any) => (
                  <li key={inv.invoice_number} className="py-2.5 flex justify-between">
                    <span><span className="font-semibold">{inv.invoice_number}</span> · {inv.description}</span>
                    <span className="tabular-nums">{inr(inv.total_amount)} <span className="text-ink-faint">(GST {inr(inv.gst_amount)})</span></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {tab === 'privacy' && (
        <>
          <section className="card p-6">
            <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-3">Bank data (Account Aggregator)</h2>
            <p className="text-sm text-ink-soft leading-relaxed">
              {aa?.linked
                ? `Connected — ${aa.aa_transactions} transactions imported under your consent. Consent is time-bound (12 months) and revocable here at any time.`
                : 'Not connected. Connect from the dashboard to auto-import balances and transactions via the RBI-regulated AA framework — no credentials shared, ever.'}
            </p>
            {aa?.linked && <button onClick={revokeAa} className="mt-3 btn-secondary !py-2 text-xs">Revoke consent & delete bank data</button>}
          </section>
          <section className="card p-6">
            <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint mb-3">Your data rights</h2>
            <p className="text-sm text-ink-soft leading-relaxed mb-4">
              Aligned with the Digital Personal Data Protection Act, 2023: your data is encrypted in transit and
              at rest, never sold, and never shared without your consent. Export or erase everything, any time.
            </p>
            <div className="flex flex-wrap gap-3">
              <button onClick={exportData} className="btn-secondary !py-2.5 text-xs">Download my data (JSON)</button>
              <button onClick={deleteAccount} className="rounded-full border border-signal-red/40 text-signal-red px-6 py-2.5 text-xs font-semibold hover:bg-signal-red/5">
                Delete account permanently
              </button>
            </div>
          </section>
          <section className="card p-6 text-sm space-x-4">
            <Link href="/legal/terms" className="text-pine-700 underline">Terms of Service</Link>
            <Link href="/legal/privacy" className="text-pine-700 underline">Privacy Policy</Link>
            <Link href="/legal/disclosures" className="text-pine-700 underline">Regulatory Disclosures</Link>
          </section>
        </>
      )}
    </div>
  );
}

function LanguageRow() {
  const { lang, setLang, t } = useLang();
  const L = (v: { en: string; hi: string }) => (lang === 'hi' ? v.hi : v.en);
  return (
    <>
    <section className="card p-6 mb-6 flex items-center justify-between gap-4 flex-wrap">
      <div>
        <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint">{t('ov.settings.lang')}</h2>
        <p className="text-xs text-ink-soft mt-1">{t('ov.settings.langSub')}</p>
      </div>
      <div className="inline-flex rounded-full bg-paper-100 p-1 text-sm font-bold" data-no-translate>
        {(['en', 'hi'] as const).map((l) => (
          <button key={l} onClick={() => setLang(l)} className={`rounded-full px-4 py-1.5 transition-colors ${lang === l ? 'bg-pine-900 text-white' : 'text-ink-soft'}`}>{l === 'en' ? 'English' : 'हिंदी'}</button>
        ))}
      </div>
    </section>
    <section className="card p-6 mb-6 flex items-center justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-3 min-w-0">
        <GlyphTile name="compass" size={44} />
        <div className="min-w-0">
          <h2 className="text-sm font-bold uppercase tracking-widest text-ink-faint">{L(TOUR_UI.replay)}</h2>
          <p className="text-xs text-ink-soft mt-1">{lang === 'hi' ? 'Neo आपको हर पेज एक मिनट में घुमा देगा।' : 'Neo walks you through every page in about a minute.'}</p>
        </div>
      </div>
      <button onClick={startTour} className="btn-secondary">{lang === 'hi' ? 'टूर शुरू करें' : 'Start tour'}</button>
    </section>
    </>
  );
}
