// Demo Chartered Accountants (D-100) — made-up CAs for showing the CA portal. Each one is linked to a few demo personas
// (fake people, fake data) and every demo login resets their practice: links, chat, requests, stages and notes.
// Disabled with DEMO_LOGIN=off, like the user demo. Never used for real clients.
import { query, one } from '../db';
import { PERSONAS } from './personas.data';
import { upsertPersona } from './personaSeed';
import { encryptText } from '../services/encryption';
import { CaStage } from '../services/caWorkspace';
import { sourceFor } from '../services/caDocs';

export interface DemoCa {
  key: string; mobile: string; name: string; firm: string; city: string; icai: string; email: string; blurb: string;
  clients: { persona: string; stage: CaStage; status?: 'active' | 'pending'; chat?: [('ca' | 'user'), string][]; request?: string[]; note?: string }[];
}

export const DEMO_CAS: DemoCa[] = [
  {
    key: 'meera', mobile: '+919000000901', name: 'CA Meera Iyer', firm: 'Iyer & Associates', city: 'Pune', icai: '198765', email: 'meera.iyer@demo-ca.neodreams.in',
    blurb: 'Small practice · salaried first-earners and young families',
    clients: [
      { persona: 'riya', stage: 'documents', request: ['form16', 'form26as_ais'], note: 'First job, new regime likely. Check rent receipts for HRA if she moves to old regime.',
        chat: [['user', 'Hi Meera ma’am, this is my first ITR. What do you need from me?'], ['ca', 'Welcome Riya! I’ve sent a request for Form 16 and 26AS. NeoDreams can send them in one tap.']] },
      { persona: 'aarav', stage: 'computing', note: 'Has ELSS + PPF. Compare regimes — old may win with 80C + 80D.',
        chat: [['ca', 'Aarav, I have your Form 16. Working on your computation now.'], ['user', 'Thanks! Should I put more into ELSS before March?']] },
      { persona: 'priya', stage: 'client_review', note: 'Capital gains from MF switch — verify the CAS statement.',
        chat: [['ca', 'Priya, your computation is ready — please review the tax page and confirm.']] },
      { persona: 'sneha', stage: 'documents', status: 'pending' },
    ],
  },
  {
    key: 'rahul', mobile: '+919000000902', name: 'CA Rahul Bansal', firm: 'Bansal Tax Advisors', city: 'New Delhi', icai: '187654', email: 'rahul.bansal@demo-ca.neodreams.in',
    blurb: 'Business owners · advance tax and capital gains',
    clients: [
      { persona: 'rohan', stage: 'computing', request: ['capital_gains', 'deduction_proofs'], note: 'Business + salary. 3rd advance-tax instalment due 15 Dec.',
        chat: [['ca', 'Rohan ji, the 3rd advance tax instalment is due on 15 December. I’ll share the amount.'], ['user', 'Okay, please send the challan details.']] },
      { persona: 'arjun', stage: 'filed', note: 'Filed on 28 July. Waiting for e-verification.',
        chat: [['ca', 'Arjun ji, your ITR is filed. Please e-verify with Aadhaar OTP within 30 days.']] },
    ],
  },
  {
    key: 'ananya', mobile: '+919000000903', name: 'CA Ananya Rao', firm: 'Rao & Co.', city: 'Bengaluru', icai: '176543', email: 'ananya.rao@demo-ca.neodreams.in',
    blurb: 'Tech employees · ESOPs, RSUs and foreign assets',
    clients: [
      { persona: 'aarav', stage: 'documents', request: ['form16'], chat: [['ca', 'Hi Aarav, please share Form 16 when your employer issues it.']] },
      { persona: 'priya', stage: 'verified', note: 'All done for this year. Plan 80C early next FY.' },
    ],
  },
];

/** Makes sure the persona user exists (without wiping it if someone is using the demo right now). */
async function personaUserId(key: string): Promise<string | null> {
  const p = PERSONAS.find((x) => x.key === key);
  if (!p) return null;
  const u = await one<{ user_id: string }>(`SELECT user_id FROM users WHERE mobile = $1 AND deleted_at IS NULL`, [p.mobile]);
  if (u) return u.user_id;
  return (await upsertPersona({ ...p, plan: 'pro', plan_status: 'active' })).userId;
}

/** Create or refresh one demo CA and reset its practice to the scripted state. Returns the CA row. */
export async function seedDemoCa(key: string) {
  const d = DEMO_CAS.find((x) => x.key === key) || DEMO_CAS[0];
  const ca = await one<{ ca_id: string; name: string; connect_code: string }>(
    `INSERT INTO cas (mobile, name, email, email_verified, firm_name, icai_number, city, connect_code, verified, is_demo, onboarded_at)
     VALUES ($1,$2,$3,false,$4,$5,$6,$7,true,true,NULL)
     ON CONFLICT (mobile) DO UPDATE SET name = EXCLUDED.name, firm_name = EXCLUDED.firm_name, city = EXCLUDED.city, is_demo = true,
       onboarded_at = NULL, deleted_at = NULL, last_active_at = now()
     RETURNING ca_id, name, connect_code`,
    [d.mobile, d.name, d.email, d.firm, d.icai, d.city, `CA-DEMO${d.key.slice(0, 3).toUpperCase()}`]);
  if (!ca) throw new Error('demo CA failed');
  // Reset the practice: links cascade to chat, documents and requests.
  await query(`DELETE FROM ca_client_links WHERE ca_id = $1`, [ca.ca_id]);
  for (const c of d.clients) {
    const userId = await personaUserId(c.persona);
    if (!userId) continue;
    const link = await one<{ link_id: string }>(
      `INSERT INTO ca_client_links (ca_id, user_id, status, initiated_by, stage, ca_notes) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (ca_id, user_id) DO UPDATE SET status = EXCLUDED.status, stage = EXCLUDED.stage, ca_notes = EXCLUDED.ca_notes
       RETURNING link_id`,
      [ca.ca_id, userId, c.status || 'active', c.status === 'pending' ? 'user' : 'ca', c.stage, c.note ? encryptText(c.note) : null]);
    if (!link || c.status === 'pending') continue;
    let minutes = 60 * 24;
    for (const [sender, body] of c.chat || []) {
      await query(`INSERT INTO ca_messages (link_id, sender, body, created_at) VALUES ($1,$2,$3, now() - make_interval(mins => $4::int))`,
        [link.link_id, sender, encryptText(body), minutes]);
      minutes -= 90;
    }
    if (c.request?.length) {
      const items = c.request.map((k) => ({ key: k, label: sourceFor(k)?.label || k }));
      await query(`INSERT INTO ca_doc_requests (link_id, items, note) VALUES ($1,$2,$3)`, [link.link_id, JSON.stringify(items), null]);
    }
  }
  return ca;
}
