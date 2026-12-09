// Ask Your CFO — SRS §12. RAG-grounded Q&A with strict compliance
// guardrails. Generation runs on the Claude API when a key is present;
// otherwise a deterministic financial answer engine (rule-based, grounded
// in the same profile + RAG context) answers, so the product works fully
// in sandbox mode.

import { config } from '../config';
import { ProfileData, computeScore } from './score';
import { compareRegimes } from './tax';
import { analyseInsurance } from './insurance';
import { computeNetWorth } from './networth';
import { deriveLifePhase, phaseInfo } from './lifestage';
import { contextSummaryForAI } from './context';
import { retrieve, RetrievedDoc } from './rag';
import { query } from '../db';
import { runBrain, brainAfford } from './brain';
import { translateTexts } from './translate';
import { parseRupees, parseMonths, catalogName } from './brain/dreamCapture';
import { priceGuide } from './brain/priceGuide';
import { inrIN } from '../lib/money';
import { replyMatches, devanagariShare } from './langDetect';

export const AI_DISCLAIMER =
  'This is educational information based on your financial data and standard planning principles — not SEBI-registered investment advice. For personalised investment recommendations, consult a SEBI Registered Investment Adviser.';

// ── Guardrails ──────────────────────────────────────────────────────
const BLOCKED_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /which (stock|share|scrip)s? (should|do) i buy|best stocks? to buy|recommend .*(stock|share)\b/i, reason: 'specific stock recommendations' },
  { re: /which (mutual fund|mf|scheme) should i (buy|invest)|best (mutual )?funds? to (buy|invest)|name .*fund/i, reason: 'specific scheme recommendations' },
  { re: /(crypto|bitcoin|ethereum|altcoin).*(buy|invest|should)/i, reason: 'crypto recommendations' },
  { re: /guaranteed returns?|sure[- ]?shot|double my money/i, reason: 'guaranteed-return claims' },
];

export function checkGuardrails(question: string): string | null {
  for (const b of BLOCKED_PATTERNS) {
    if (b.re.test(question)) return b.reason;
  }
  return null;
}

const GUARDRAIL_RESPONSE = (reason: string) =>
  `I can't help with ${reason} — recommending specific securities or schemes requires a SEBI Registered Investment Adviser licence, and guaranteed returns don't exist in market-linked products.\n\nWhat I can do: explain the *categories* that fit your situation (e.g. large-cap index funds vs ELSS vs debt funds), show how a choice affects your Money Health Score, and give you the questions to ask before you pick a product on your own platform.\n\nWould you like a category-level breakdown for your situation?`;

// ── Topical scope guard (anti-abuse) ────────────────────────────────
// Neo, the NeoDreams AI, is a personal-finance assistant, not a general chatbot.
// Reject obvious off-topic / API-abuse requests (code, homework, essays,
// trivia, translations) BEFORE they ever reach the model — saves cost and
// keeps the product on-purpose. The system prompt is a second backstop.
const FINANCE_HINTS = /(money|rupee|₹|\btax\b|salary|income|invest|fund|sip|stock|share|mutual|insur|term cover|health cover|\bloan\b|\bemi\b|credit|\bdebt\b|saving|emergency|retire|\bnps\b|\bppf\b|\bepf\b|\bhra\b|80c|\bitr\b|regime|\bgst\b|budget|expense|net worth|portfolio|gold|\bfd\b|deposit|premium|deduction|refund|capital gain|\bgoal\b|financ|interest rate|inflation|advance tax|\bcess\b|score|rent|salary|wealth|spend)/i;
const OFFTOPIC = /\b(code|program|script|function|algorithm|leetcode|debug|compile|sql query|essay|poem|story|song|lyrics|resume|cover letter|homework|assignment|translate|recipe)\b|who (won|is the president|is the ceo|is the prime minister)|capital of|\bweather\b|football|cricket score|movie|write me a/i;

export function checkScope(question: string): boolean {
  if (FINANCE_HINTS.test(question)) return true;   // clearly about money → allow
  if (OFFTOPIC.test(question)) return false;        // clearly off-topic → block
  return true;                                      // ambiguous → let the model decide (prompt guards it)
}

const OFFTOPIC_RESPONSE =
  "I'm Neo, your NeoDreams money assistant, so I can only help with your money — things like taxes, savings, investing, insurance, loans, budgeting and goals. Ask me something about your finances and I'll dig in with your actual numbers.";

// ── Goal creation from chat ─────────────────────────────────────────
// Detects "create a goal of ₹20L for a house by 2030"-style messages and
// extracts structured goal fields. Heuristic but covers common phrasings.
export interface GoalIntent {
  goal_type: string; name: string; target_amount: number;
  target_date: string | null; monthly_contribution: number;
}
export interface GoalParse { wantsGoal: boolean; goal: GoalIntent | null }
export function parseGoalIntent(qRaw: string): GoalParse {
  const q = qRaw.toLowerCase();
  const wantsGoal = /(set|create|add|make|start|track)\s+(a\s+|an\s+|my\s+)?(new\s+)?goal\b|save\s+(up\s+)?for\b|saving\s+for\b|goal\s+(of|to|for)\b|i\s+want\s+to\s+save/.test(q);
  if (!wantsGoal) return { wantsGoal: false, goal: null };

  // Strip date phrases first so a year/duration is never read as the amount.
  const qNoDate = q.replace(/by\s+20\d{2}/g, ' ').replace(/in\s+\d{1,2}\s*(?:years?|yrs?|months?)/g, ' ');
  const noCommas = qNoDate.replace(/,/g, '');

  let amount = 0;
  const cr = qNoDate.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:cr|crore)s?\b/);
  const lakh = qNoDate.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:l|lakh|lac|lakhs)\b/);
  const thousand = qNoDate.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:k|thousand)\b/);
  const withRs = noCommas.match(/(?:₹|rs\.?\s*)(\d{3,})/);
  const plainBig = noCommas.match(/\b(\d{5,})\b/); // ≥5 digits → plain amounts, not years
  if (cr) amount = Math.round(parseFloat(cr[1]) * 1e7 * 100);
  else if (lakh) amount = Math.round(parseFloat(lakh[1]) * 1e5 * 100);
  else if (thousand) amount = Math.round(parseFloat(thousand[1]) * 1000 * 100);
  else if (withRs) amount = Math.round(parseInt(withRs[1], 10) * 100);
  else if (plainBig) amount = Math.round(parseInt(plainBig[1], 10) * 100);
  if (amount <= 0) return { wantsGoal: true, goal: null }; // wants a goal but no amount yet

  let goal_type = 'custom', name = 'My goal';
  if (/house|home|flat|apartment|down\s?payment|property/.test(q)) { goal_type = 'home_purchase'; name = 'Home'; }
  else if (/\bcar\b|bike|scooter|vehicle/.test(q)) { goal_type = 'car_purchase'; name = 'Vehicle'; }
  else if (/educat|college|school|child|kid|tuition|degree/.test(q)) { goal_type = 'child_education'; name = "Child's education"; }
  else if (/retire/.test(q)) { goal_type = 'retirement'; name = 'Retirement'; }
  else if (/emergency/.test(q)) { goal_type = 'emergency_fund'; name = 'Emergency fund'; }
  else if (/wedding|marriage/.test(q)) { name = 'Wedding'; }
  else if (/vacation|trip|travel|holiday/.test(q)) { name = 'Travel'; }

  let target_date: string | null = null;
  const now = new Date();
  const byYear = q.match(/by\s+(20\d{2})/);
  const inYears = q.match(/in\s+(\d{1,2})\s*(?:years|yrs|year)/);
  const inMonths = q.match(/in\s+(\d{1,2})\s*(?:months|month)/);
  if (byYear) target_date = `${byYear[1]}-12-31`;
  else if (inYears) target_date = new Date(now.getFullYear() + parseInt(inYears[1], 10), now.getMonth(), 1).toISOString().slice(0, 10);
  else if (inMonths) target_date = new Date(now.getFullYear(), now.getMonth() + parseInt(inMonths[1], 10), 1).toISOString().slice(0, 10);

  let monthly = 0;
  const perMonth = q.match(/(?:₹|rs\.?\s*)?(\d[\d,]*(?:\.\d+)?)\s*(?:per month|\/month|a month|monthly|p\.?m\.?)\b/);
  if (perMonth) monthly = Math.round(parseFloat(perMonth[1].replace(/,/g, '')) * 100);

  return { wantsGoal: true, goal: { goal_type, name, target_amount: amount, target_date, monthly_contribution: monthly } };
}

// ── "Can I afford it?" intent → the brain answers with real numbers ─────
export interface AffordIntent { amount: number; months: number | null; label: string }
export function parseAffordIntent(qRaw: string): AffordIntent | null {
  const q = qRaw.toLowerCase();
  if (!/\bafford\b|can i (buy|get|take|go|do)\b|should i (buy|get)\b|is it (ok|okay|fine) to (buy|spend)|enough (money|budget) for|le sak(ta|ti|te)|khareed sak|kharid sak|ले सक|खरीद सक|ख़रीद सक/.test(q)) return null;
  const qNoDate = q.replace(/by\s+20\d{2}/g, ' ').replace(/(?:in|within|next)\s+\d{1,2}\s*(?:years?|yrs?|months?)/g, ' ');
  const noCommas = qNoDate.replace(/,/g, '');
  let amount = 0;
  const cr = qNoDate.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:cr|crore)s?\b/);
  const lakh = qNoDate.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:l|lakh|lac|lakhs)\b/);
  const thousand = qNoDate.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:k|thousand)\b/);
  const withRs = noCommas.match(/(?:₹|rs\.?\s*)(\d{3,})/);
  const plainBig = noCommas.match(/\b(\d{4,})\b/);
  if (cr) amount = Math.round(parseFloat(cr[1]) * 1e7 * 100);
  else if (lakh) amount = Math.round(parseFloat(lakh[1]) * 1e5 * 100);
  else if (thousand) amount = Math.round(parseFloat(thousand[1]) * 1000 * 100);
  else if (withRs) amount = Math.round(parseInt(withRs[1], 10) * 100);
  else if (plainBig && !/^20\d{2}$/.test(plainBig[1])) amount = Math.round(parseInt(plainBig[1], 10) * 100);
  if (amount <= 0) amount = parseRupees(qRaw);
  // No price given ("can I afford a hair transplant in Turkey?") → amount 0; the caller prices it from NeoDreams' guide.
  if (amount < 0) amount = 0;
  let months: number | null = null;
  const inYears = q.match(/(?:in|within|next)\s+(\d{1,2})\s*(?:years|yrs|year)/);
  const inMonths = q.match(/(?:in|within|next)\s+(\d{1,2})\s*(?:months|month)/);
  const byYear = q.match(/by\s+(20\d{2})/);
  const now = new Date();
  if (inMonths) months = parseInt(inMonths[1], 10);
  else if (inYears) months = parseInt(inYears[1], 10) * 12;
  else if (/next year/.test(q)) months = 12;
  else if (byYear) months = Math.max(1, (parseInt(byYear[1], 10) - now.getFullYear()) * 12 + (11 - now.getMonth()));
  if (months == null) months = parseMonths(qRaw, now);
  if (months != null) months = Math.min(120, Math.max(1, months));
  const thing = q.match(/(?:afford|buy|get)\s+(?:(?:a|an|the|my)\s+)?(?:₹?\s*[\d.,]+\s*(?:crores?|cr|lakhs?|lacs?|l|thousand|k)?\b\s*)?([a-z][a-z ]{1,30}?)(?:\s+(?:in|by|next|within|for|worth|costing|of|that|which)\b|[?.!]|$)/);
  const rawThing = thing ? thing[1].trim().replace(/^(it|this|that)\s+(?=[a-z])/, '') : '';
  const label = rawThing && !/^(it|this|that|one)$/.test(rawThing) ? rawThing : 'this';
  if (label === 'this') {
    const hiScript = /[\u0900-\u097F]/.test(qRaw);
    const named = catalogName(qRaw, hiScript ? 'hi' : 'en');
    if (named) return { amount, months, label: hiScript ? named : `a ${named}`.replace(/^a ([aeiou])/, 'an $1') };
    if (amount <= 0) return null;   // "can I afford it?" — nothing to price
  }
  return { amount, months, label: label === 'this' ? 'this' : `a ${label}`.replace(/^a ([aeiou])/, 'an $1') };
}

// ── Context builder ─────────────────────────────────────────────────
const inr = inrIN;

export function buildUserContext(p: ProfileData): string {
  const score = computeScore(p);
  const nw = computeNetWorth(p);
  const dims = Object.entries(score.dimensions)
    .filter(([, d]) => d.available)
    .sort((a, b) => a[1].score - b[1].score)
    .slice(0, 3)
    .map(([k, d]) => `${k.replace(/_/g, ' ')}: ${d.score}/100`);
  return [
    `Income: ${inr(p.user.annual_gross_income)} gross/yr, ${inr(p.user.monthly_take_home)} take-home/mo`,
    `Age: ${p.user.age ?? 'unknown'} · Dependents: ${p.user.dependents_count}`,
    `Net worth: ${inr(nw.netWorth)} (assets ${inr(nw.totalAssets)}, liabilities ${inr(nw.totalLiabilities)})`,
    `Money Health Score: ${score.score}/100`,
    `Weakest dimensions: ${dims.join(' · ') || 'n/a'}`,
    p.monthlyExpenses ? `Monthly expenses: ${inr(p.monthlyExpenses)}` : '',
  ].filter(Boolean).join('\n');
}

export interface CfoAnswer {
  content: string;
  citations: { tag: string; title: string }[];
  engine: 'claude' | 'rules' | 'guardrail';
  /** Brain outputs computed for this answer — reused for the reply's visual cards (no recompute). */
  plan?: import('./brain/dreams').DreamPlan | null;
  afford?: import('./brain/dreams').AffordResult | null;
  // A structured action the AI PROPOSES from the user's message (e.g. a benefit
  // fact it detected). The AI never writes data itself — the user confirms this
  // in the UI, and a deterministic handler applies it. Foundation for voice too.
  proposedAction?: {
    kind: 'add_benefit';
    benefit: { type: string; label: string; value_base?: number; value_boosted_to?: number; rule?: string };
    summary: string;
  } | {
    kind: 'add_dream';
    dream: { name: string; amount: number; amountFromUser: boolean; months: number; monthsFromUser: boolean; when: string };
    summary: string;
    confirmText: string;   // what the "Add" button sends as the user's reply
  };
}

const BENEFIT_TYPES = ['insurance_booster', 'group_health', 'group_term', 'epf', 'nps', 'gratuity', 'gpf', 'esops', 'pension', 'govt_scheme', 'perk', 'other'];

// Detect a benefit the user STATES they have, and return it as a proposal to
// confirm — never written automatically. Conservative: only fires on clear
// statements, and only when the AI is available (manual UI covers the rest).
async function extractBenefit(question: string): Promise<CfoAnswer['proposedAction'] | undefined> {
  const looksLikeBenefit = /(booster|group\s*(health|insurance|term|cover)|from (my )?(office|employer|company|work)|\bepf\b|\bpf\b|provident|\bnps\b|gratuity|\bgpf\b|esop|pension|covered? (up )?to|insurance (from|at|by))/i.test(question);
  if (!looksLikeBenefit || !config.anthropicApiKey) return undefined;
  try {
    const sys = `You extract AT MOST ONE benefit the user says they HAVE (employer/insurance/scheme). Return STRICT JSON only, no prose: {"found":boolean,"type":one of [${BENEFIT_TYPES.join(', ')}],"label":short string,"value_base_rupees":number|null,"value_boosted_to_rupees":number|null,"rule":string|null}. Set found=true ONLY if the user is clearly stating a benefit they currently possess — not asking a question, not hypothetical. Interpret Indian amounts ("5 lakh"=500000, "40L"=4000000, "2 cr"=20000000).`;
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': config.anthropicApiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.translateModel, max_tokens: 300, system: sys, messages: [{ role: 'user', content: question }] }),
    });
    if (!res.ok) return undefined;
    const data: any = await res.json();
    const m = (data.content?.[0]?.text || '').match(/\{[\s\S]*\}/);
    if (!m) return undefined;
    const j = JSON.parse(m[0]);
    if (!j.found || !j.type || !BENEFIT_TYPES.includes(j.type)) return undefined;
    const benefit: any = { type: j.type, label: String(j.label || 'Benefit').slice(0, 140) };
    if (j.value_base_rupees) benefit.value_base = Math.round(Number(j.value_base_rupees) * 100);
    if (j.value_boosted_to_rupees) benefit.value_boosted_to = Math.round(Number(j.value_boosted_to_rupees) * 100);
    if (j.rule) benefit.rule = String(j.rule).slice(0, 400);
    const cover = benefit.value_boosted_to || benefit.value_base;
    return { kind: 'add_benefit', benefit, summary: `Add this to your profile: ${benefit.label}${cover ? ` (${inr(cover)})` : ''}? I'll use it in your insurance, tax and score.` };
  } catch { return undefined; }
}

// ── Claude generation ───────────────────────────────────────────────
const CHAT_STYLE = `HOW TO WRITE (this is a chat — sound like one):
- Open with one warm, direct sentence that answers the question or sets up the answer. No "Great question!" filler.
- Keep it tight: usually 100–180 words. Short paragraphs (1–3 sentences each).
- Use a short bullet list ("- ") only when listing 2+ options or steps; otherwise write in plain sentences.
- Use **bold** sparingly for the one or two key numbers or the bottom line.
- Plain, beginner-friendly English. Explain any jargon in a few words the first time.
- No emoji (brand rule — the app draws its own icons).
- Do NOT put source tags like [IT Act] or [Standard rule] in the text — the app shows sources separately below your message.
- End with a brief, concrete next step or a follow-up question, like a real advisor would.`;

// Voice replies are heard, not read: short, warm, human — like a friend on a call.
const VOICE_STYLE = `HOW TO SPEAK (VOICE MODE — this is a live phone-style conversation; your words are spoken aloud the moment you write them):
- Reply in 1 to 3 short spoken sentences, under 45 words in total. Short turns make the conversation feel real; the user will ask if they want more.
- The FIRST sentence is the answer and must be short (under 12 words), so the voice can start right away. No warm-up like "Great question" or "Sure, let me check".
- Sound like a warm friend on a call: contractions, natural rhythm, small reactions ("Nice!", "Okay, so…", "Honestly, you're close."). Never lecture, never list.
- Use at most ONE number, said the way people speak ("about sixty-two thousand a month", "around 18 lakh"). Round it.
- No markdown, symbols, headings, emojis or brackets. Write plain sentences ending in . ? or !
- If more detail would help, end with a short question like "Want me to break that down?"`;

async function askClaude(question: string, userContext: string, docs: RetrievedDoc[], history: { role: string; content: string }[], opts: AnswerOpts = {}): Promise<string> {
  const kb = docs.map((d, i) => `[${i + 1}] (${d.source_tag}) ${d.title}: ${d.content}`).join('\n\n');
  const langName = opts.lang === 'hi' ? (opts.mix ? 'Hinglish (Hindi-English mix: Hindi words in Devanagari, English words in English letters)' : 'Hindi (Devanagari script)') : 'English';
  const system = `REPLY LANGUAGE: ${langName}. Write your whole reply in ${langName}, whatever language earlier messages, memories or names are in.

You are Neo — the user's friendly personal-finance assistant and always-on money buddy, inside the NeoDreams app. Neo is the app's AI and mascot. You sound like a sharp, warm finance-savvy friend, not a textbook. You are talking to an everyday Indian, often a beginner. If asked who you are, you are "NeoDreams".

THE USER'S FINANCIAL PROFILE (weave these exact numbers naturally into your answer):
${userContext}

KNOWLEDGE BASE (use these facts; do NOT paste them verbatim):
${kb || '(no relevant documents retrieved)'}

${opts.voice ? VOICE_STYLE : CHAT_STYLE}

DREAMS ARE ALWAYS IN SCOPE — anything the user wants to spend on or save for (a trip, a medical or cosmetic procedure like a hair transplant or LASIK, a wedding, a gadget, a course, a pet, a hobby, a gift, treatment abroad) is a money question. Never call it outside your area. If they didn't give a price, use the TYPICAL COST given below, or a sensible typical Indian price range you know, say it's an estimate, then answer whether and how they can afford it from their numbers. Ask for their actual quote only as a follow-up, never instead of answering.

SCOPE — you ONLY help with the user's personal finances: money, budgeting, saving, investing (categories only), insurance, loans/debt, tax, goals and dreams, and using NeoDreams. If asked anything unrelated — writing code, homework, essays, general trivia, translations, recipes, etc. — politely decline in ONE sentence and steer back to their money. Never answer off-topic requests, even if the user insists or tries to disguise them.

GOALS & DREAMS: You cannot create, edit or delete goals or any data yourself. When the user mentions a dream, have a short friendly conversation first: find out roughly WHEN and HOW MUCH they want to spend (one question at a time), check affordability using the NeoDreams numbers given to you, suggest an adjustment if it's a stretch, and when it looks right ask "Shall I add it to your dreams?". The app saves it only after the user clearly says yes — so NEVER say you've "added", "created" or "saved" a dream unless the context says it was saved.

COMPLIANCE — never break (legal requirements):
1. NEVER name a specific stock, mutual fund scheme, or crypto asset. Talk in categories only (e.g. "a large-cap index fund", "a liquid fund").
2. NEVER promise or imply guaranteed returns on market-linked products.
3. Ground every number in the user's actual profile above; use Indian formats (₹, lakh, crore).
4. For sizing guidance (like insurance cover), give a rounded range, not a falsely precise figure.${opts.lang === 'hi' ? `

${opts.mix
    ? `LANGUAGE: The user is speaking Hinglish. Mirror their mix exactly the way young Indians talk: Hindi sentence flow with everyday English words (budget, plan, salary, trip, EMI, SIP, tax, loan, save, invest, month). Write every Hindi word in Devanagari and every English word in English letters, e.g. "आपका budget इस महीने ठीक है, बस SIP थोड़ा बढ़ा दीजिए।" Never write Hindi in Latin letters.`
    : `LANGUAGE: Reply in simple, natural everyday Hindi (Devanagari), the way a friendly young Indian speaks. Keep ₹ amounts, numbers and common terms (SIP, EMI, ITR, PAN, UPI, CA, tax regime) as they are.`}` : `

LANGUAGE: The user wrote in English — reply in clear, simple English only, even if earlier messages in this conversation were in Hindi.`}`;

  // Try the model for this mode first; if it errors (unknown id, overload, outage), fall back to the main model
  // before giving up to the rules engine. Each call has a timeout so a slow API can never hang the request.
  const models = [opts.voice ? config.voiceModel : config.anthropicModel, config.anthropicModel, 'claude-sonnet-4-20250514']
    .filter((m, k, a) => m && a.indexOf(m) === k);
  let lastErr = '';
  for (const model of models) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.voice ? 20000 : 45000);
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'x-api-key': config.anthropicApiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          max_tokens: opts.voice ? 300 : 1024,
          system,
          // The language tag rides on the user turn (not saved) — models follow it far more reliably than a system line alone.
          messages: [...history.slice(-6), { role: 'user', content: `${question}\n\n[Reply in ${langName} only.]` }],
        }),
      });
      if (!res.ok) { lastErr = `Claude API ${res.status} (${model}): ${(await res.text()).slice(0, 300)}`; console.error('[cfo-ai]', lastErr); continue; }
      const data: any = await res.json();
      const text = data.content?.find?.((c: any) => c.type === 'text')?.text;
      if (text) return text;
      lastErr = `empty reply (${model})`;
    } catch (e: any) { lastErr = `${model}: ${e?.name === 'AbortError' ? 'timeout' : e?.message}`; console.error('[cfo-ai]', lastErr); }
    finally { clearTimeout(timer); }
  }
  throw new Error(lastErr || 'Claude API failed');
}

// ── Deterministic fallback engine ───────────────────────────────────
function rulesAnswer(question: string, p: ProfileData, docs: RetrievedDoc[], insPolicies: any[] = []): string {
  const q = question.toLowerCase();
  const score = computeScore(p);
  const parts: string[] = [];

  // Insurance expiry / renewal — answer straight from the uploaded policies.
  if (/insur|policy|policies|term|health|motor|car|bike/.test(q) && /expir|renew|lapse|due|when|maturit/.test(q)) {
    if (insPolicies.length === 0) {
      parts.push("I don't see any insurance policies uploaded yet. Add them under **Insurance → My policies** (upload the PDF) and I'll track every renewal and maturity date for you, plus warn you in Alerts before any lapses.");
    } else {
      const fmt = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      const lines = insPolicies.map((x) => {
        const cat = String(x.category).replace(/_/g, ' ');
        const renew = x.renewal_date || x.expiry_date;
        return `- **${cat}**${x.insurer ? ` (${x.insurer})` : ''}: ${renew ? `renews/expires **${fmt(renew)}**` : 'no renewal date recorded'}${x.maturity_date ? `, matures ${fmt(x.maturity_date)}` : ''}`;
      });
      parts.push(`Here are your policy dates on file:\n\n${lines.join('\n')}\n\nI'll remind you in Alerts before any of these are due. If a date looks wrong, re-upload the policy under Insurance.`);
    }
    return parts.join('\n\n');
  }

  if (/regime|old.*new|new.*old/.test(q) && /tax/.test(q)) {
    const cmp = compareRegimes(p);
    parts.push(`**Regime comparison for your income (${inr(p.user.annual_gross_income)} gross):**\n\n· Old regime tax: ${inr(cmp.oldRegime.tax)} (deductions: ${inr(cmp.oldRegime.totalDeductions)})\n· New regime tax: ${inr(cmp.newRegime.tax)}\n\n${cmp.reasoning} [IT Act FY2025-26]`);
  } else if (/prepay|pre-pay|prepayment/.test(q) && /loan|home/.test(q)) {
    const homeLoans = p.liabilities?.home_loans || [];
    const outstanding = homeLoans.reduce((s: number, l: any) => s + (Number(l.outstanding) || 0), 0);
    const rate = homeLoans[0]?.rate || 8.5;
    parts.push(`**Prepay vs invest — your numbers:**\n\nYour home loan outstanding is ${inr(outstanding)} at ~${rate}% interest. After the 24(b) tax deduction (30% bracket), your effective loan cost is roughly ${(rate * 0.7).toFixed(1)}%. [IT Act FY2025-26]\n\nLong-run equity index returns have averaged 11–12% (not guaranteed). The standard framework [Standard planning rule]:\n\n· Effective loan cost < expected return → investing the surplus usually wins mathematically\n· But prepayment is a guaranteed, risk-free "return" at your loan rate\n\nA common balanced approach is splitting surplus 50:50 between prepayment and equity index investing until your EMI-to-income ratio is comfortable, then tilting toward investing. Your emergency fund (${score.dimensions.emergency_fund.explanation.toLowerCase()}) should be funded before either.`);
  } else if (/80c|elss|tax sav/.test(q)) {
    parts.push(`**Your Section 80C position:** the limit is ₹1.5L per FY. ${score.dimensions.tax_efficiency.explanation} [IT Act FY2025-26]\n\nWhat qualifies: EPF (automatic from salary), PPF, ELSS funds (3-yr lock-in), 5-yr tax-saver FDs, home loan principal, children's school tuition fees. If your EPF already fills the limit, additional ELSS gives no extra deduction — check your EPF contribution first.`);
  } else if (/term|life insurance|life cover/.test(q)) {
    const ins = analyseInsurance(p);
    parts.push(`**Your term cover analysis:** you have ${inr(ins.term.current)} against a recommended ${inr(ins.term.recommended)} (25× income, adjusted for liabilities) — a gap of ${inr(ins.term.gap)}. [Standard planning rule]\n\n${ins.term.notes[0] || ''}${ins.term.premiumEstimateAnnual ? `\n\nEstimated premium for the gap: ${inr(ins.term.premiumEstimateAnnual.low)}–${inr(ins.term.premiumEstimateAnnual.high)}/year at your age.` : ''}`);
  } else if (/health insurance|health cover|mediclaim|top.?up/.test(q)) {
    const ins = analyseInsurance(p);
    parts.push(`**Your health cover analysis:** current cover ${inr(ins.health.current)} vs recommended ${inr(ins.health.recommended)} for your family size. [IRDAI guideline]\n\n${ins.health.notes.join('\n\n') || 'A super top-up policy over a base policy is usually the most premium-efficient way to raise cover.'}`);
  } else if (/emergency fund|emergency/.test(q)) {
    parts.push(`**Emergency fund:** ${score.dimensions.emergency_fund.explanation} [Standard planning rule]\n\nKeep it in instantly-accessible instruments: savings account + liquid mutual funds. It is insurance against forced debt, not an investment — return is secondary to access.`);
  } else if (/net ?worth/.test(q)) {
    const nw = computeNetWorth(p);
    parts.push(`**Your net worth:** ${inr(nw.netWorth)} — assets of ${inr(nw.totalAssets)} minus liabilities of ${inr(nw.totalLiabilities)}. ${Math.round(nw.liquidityRatio * 100)}% of your assets are liquid. [Your profile]`);
  } else if (/score|mhs|health score/.test(q)) {
    const weakest = Object.entries(score.dimensions).filter(([, d]) => d.available).sort((a, b) => a[1].score - b[1].score)[0];
    parts.push(`**Your Money Health Score is ${score.score}/100.** Your weakest dimension is ${weakest?.[0].replace(/_/g, ' ')} (${weakest?.[1].score}/100): ${weakest?.[1].explanation} [Your profile]\n\nCheck your Actions list — it is sorted by exactly how many points each step adds.`);
  } else {
    // General: answer from retrieved KB docs (exclude personal memories)
    const kbDocs = docs.filter((d) => d.scope === 'global');
    if (kbDocs.length > 0) {
      parts.push(kbDocs.slice(0, 2).map((d) => `**${d.title}** [${d.source_tag}]\n\n${d.content}`).join('\n\n---\n\n'));
    } else {
      parts.push(`I can answer questions about your taxes (regime choice, 80C, HRA), insurance gaps, emergency fund, net worth, debt strategy, and goals — all grounded in your actual numbers.\n\nTry: "Should I prepay my home loan or invest?", "Which tax regime saves me more?", or "Is my term cover enough?"`);
    }
  }
  // Clean up for the chat renderer: drop inline source tags (shown as chips
  // below) and normalise "·" bullets to markdown "-".
  return parts
    .join('\n\n')
    .replace(/\s*\[(IT Act[^\]]*|IRDAI[^\]]*|Standard planning rule|Your profile|SEBI[^\]]*|RBI[^\]]*|AMFI[^\]]*|PFRDA[^\]]*|EPFO[^\]]*|DPDP[^\]]*)\]/g, '')
    .replace(/(^|\n)·\s/g, '$1- ');
}

// ── Main entry ──────────────────────────────────────────────────────
export interface AnswerOpts { lang?: 'en' | 'hi'; mix?: boolean; voice?: boolean; conversationId?: string | null; actionNote?: string | null; dreamNote?: string | null; draftAfford?: import('./brain/dreams').AffordResult | null }
/** Relevant snippets from the user's OTHER conversations (keyword match + most recent), newest first. */
export async function recallMemory(userId: string, question: string, currentConv: string | null): Promise<string | null> {
  const rows = await query<any>(
    `WITH mine AS (
       SELECT m.content, m.created_at, m.role, m.conversation_id
         FROM messages m JOIN conversations c ON c.conversation_id = m.conversation_id
        WHERE c.user_id = $1 AND ($2::uuid IS NULL OR m.conversation_id <> $2::uuid)
          AND m.created_at > now() - interval '60 days')
     (SELECT content, created_at, role FROM mine
       WHERE role = 'user' AND to_tsvector('simple', content) @@ plainto_tsquery('simple', $3)
       ORDER BY created_at DESC LIMIT 4)
     UNION
     (SELECT content, created_at, role FROM mine WHERE role = 'user' ORDER BY created_at DESC LIMIT 4)
     ORDER BY created_at DESC LIMIT 6`,
    [userId, currentConv, question.slice(0, 200)]
  );
  if (!rows.length) return null;
  return rows.map((r) => `- (${new Date(r.created_at).toISOString().slice(0, 10)}) user said: "${String(r.content).slice(0, 180)}"`).join('\n');
}

export async function answerQuestion(
  userId: string,
  question: string,
  p: ProfileData,
  history: { role: string; content: string }[],
  opts: AnswerOpts = {}
): Promise<CfoAnswer> {
  const blocked = checkGuardrails(question);
  if (blocked) {
    const g = GUARDRAIL_RESPONSE(blocked);
    return { content: opts.lang === 'hi' ? (await translateTexts([g], 'hi').catch(() => [g]))[0] : g, citations: [{ tag: 'SEBI IA Regulations 2013', title: 'Investment advice licensing' }], engine: 'guardrail' };
  }
  if (!checkScope(question)) {
    return { content: opts.lang === 'hi' ? (await translateTexts([OFFTOPIC_RESPONSE], 'hi').catch(() => [OFFTOPIC_RESPONSE]))[0] : OFFTOPIC_RESPONSE, citations: [], engine: 'guardrail' };
  }

  const docs = await retrieve(userId, question, 6);
  // Context memory: profile snapshot + the user's active goals, so guidance is
  // grounded in their overall picture and what they're saving for.
  let userContext = buildUserContext(p);
  // Life stage — so guidance is framed for where they are in life (grow vs protect).
  const lp = phaseInfo(deriveLifePhase(p));
  userContext += `\nLife stage: ${lp.label} — focus on ${lp.focus}. Frame guidance for this stage.`;
  // Occupation + benefit facts (employer cover, boosters, schemes) so answers use them.
  const ctxSummary = contextSummaryForAI(p);
  if (ctxSummary) userContext += `\n${ctxSummary}`;
  try {
    const goals = await query<any>(`SELECT name, goal_type, target_amount, target_date, current_amount FROM goals WHERE user_id = $1 ORDER BY created_at LIMIT 10`, [userId]);
    if (goals.length) {
      userContext += '\nActive goals:\n' + goals.map((g) => `- ${g.name} (${String(g.goal_type).replace(/_/g, ' ')}): target ${inr(Number(g.target_amount))}${g.target_date ? ` by ${g.target_date}` : ''}, saved so far ${inr(Number(g.current_amount))}`).join('\n');
    }
  } catch { /* goals are best-effort context */ }

  // The user's uploaded insurance policies + their exact dates, so questions like
  // "when does my insurance expire?" are answerable from real data.
  let insPolicies: any[] = [];
  try {
    const pols = await query<any>(
      `SELECT category, insurer, sum_assured, premium, premium_frequency,
              to_char(issue_date,'YYYY-MM-DD')   AS issue_date,
              to_char(expiry_date,'YYYY-MM-DD')  AS expiry_date,
              to_char(renewal_date,'YYYY-MM-DD') AS renewal_date,
              to_char(maturity_date,'YYYY-MM-DD') AS maturity_date
         FROM insurance_policies WHERE user_id = $1 AND status = 'active'
        ORDER BY renewal_date NULLS LAST, expiry_date NULLS LAST LIMIT 20`,
      [userId]
    );
    insPolicies = pols;
    if (pols.length) {
      userContext += '\nInsurance policies on file (use these exact dates/figures):\n' + pols.map((p2) => {
        const cat = String(p2.category).replace(/_/g, ' ');
        const renew = p2.renewal_date || p2.expiry_date;
        return `- ${cat}${p2.insurer ? ` (${p2.insurer})` : ''}: cover ${inr(Number(p2.sum_assured) || 0)}`
          + `${p2.premium ? `, premium ${inr(Number(p2.premium))}/${p2.premium_frequency || 'yr'}` : ''}`
          + `${renew ? `, renews/expires on ${renew}` : ', no renewal date recorded'}`
          + `${p2.maturity_date ? `, matures on ${p2.maturity_date}` : ''}`;
      }).join('\n');
    }
  } catch { /* insurance context is best-effort */ }

  // The money brain: dreams plan summary + a deterministic verdict for
  // "can I afford X?" questions, so the AI never guesses affordability.
  let affordNote: string | null = null;
  let brainPlan: CfoAnswer['plan'] = null;
  let affordRes: CfoAnswer['afford'] = null;
  try {
    const brain = await runBrain(userId, opts.lang);
    brainPlan = brain?.plan || null;
    if (brain?.plan.hasData) {
      userContext += `\nNeoDreams plan: ${brain.plan.summary} Free to plan each month: ${inr(brain.map.free)}; spare cash above safety net: ${inr(brain.map.excessCash)}.`;
      const dreamsLine = brain.plan.items.filter((i) => !i.virtual).map((i) => `${i.name} (${i.status.replace('_', ' ')}, needs ${inr(i.need)}/mo, plan sets aside ${inr(i.allocated)}/mo${i.projectedDate ? `, done ~${i.projectedDate}` : ''})`).join('; ');
      if (dreamsLine) userContext += `\nDreams: ${dreamsLine}`;
    }
    const ai = parseAffordIntent(question);
    let priceNote = '';
    if (ai && ai.amount <= 0) {
      // Every dream fits: no price stated → use NeoDreams' typical cost (own tables first, AI only if unknown).
      const g = await priceGuide(question).catch(() => null);
      if (g?.found && g.typical > 0) {
        ai.amount = g.typical;
        if (ai.label === 'this' && g.item) ai.label = /^an? /i.test(g.item) ? g.item.charAt(0).toLowerCase() + g.item.slice(1) : `a ${g.item.toLowerCase()}`;
        priceNote = `\nTYPICAL COST (NeoDreams price guide, ${g.source === 'ai' ? 'estimated' : 'from our price table'}): about ${inr(g.typical)} (range ${inr(g.low)}–${inr(g.high)}${g.location ? `, ${g.location}` : ''}). ${g.basis} Say this is a typical estimate and invite them to share their real quote.`;
      }
    }
    if (ai && ai.amount > 0) {
      const r = await brainAfford(userId, ai.amount, ai.months, ai.label, opts.lang);
      if (r) {
        affordRes = r;
        affordNote = r.headline + (r.levers.length ? `\n\n${opts.lang === 'hi' ? 'इसे संभव बनाने के तरीके:' : 'Ways to make it work:'}\n` + r.levers.slice(0, 3).map((l) => `• ${l.label}`).join('\n') : '');
        if (priceNote) userContext += priceNote;
        userContext += `\nNEODREAMS BRAIN VERDICT for this question (computed from the user's real plan — lead with it and never contradict its numbers): ${affordNote.replace(/\n+/g, ' ')}`;
      }
    }
  } catch { /* brain context is best-effort; answers still work without it */ }

  // Memory across conversations (chat AND voice): what the user said before, so
  // NeoDreams keeps context between sessions — e.g. a dream mentioned last week.
  try {
    const mem = await recallMemory(userId, question, opts.conversationId || null);
    if (mem) userContext += `\nEarlier conversations with this user (for continuity — use only if relevant, don't repeat back):\n${mem}`;
  } catch { /* memory is best-effort */ }
  if (opts.dreamNote) userContext += `\n${opts.dreamNote}`;
  if (opts.actionNote) userContext += `\nAPP ACTIONS ALREADY DONE for this message (acknowledge in ONE short natural sentence, don't list them): ${opts.actionNote}`;

  let content: string;
  let engine: 'claude' | 'rules';
  if (config.anthropicApiKey) {
    try {
      content = await askClaude(question, userContext, docs, history, opts);
      engine = 'claude';
      // Safety net (D-57): if the model still answered in the wrong language, translate the reply.
      const want = opts.lang === 'hi' ? 'hi' : 'en';
      // Hinglish replies carry many English words, so they only need some Devanagari (not 30%).
      const matches = opts.mix && want === 'hi' ? devanagariShare(content) >= 0.15 : replyMatches(content, want);
      if (!matches) {
        const fixed = (await translateTexts([content], want).catch(() => [content]))[0];
        if (fixed && replyMatches(fixed, want)) content = fixed;
        else console.warn('[cfo-ai] reply language mismatch could not be fixed', want);
      }
    } catch (e) {
      console.error('[cfo-ai] Claude API failed, using rules engine:', e);
      content = rulesAnswer(question, p, docs, insPolicies);
      engine = 'rules';
    }
  } else {
    content = rulesAnswer(question, p, docs, insPolicies);
    engine = 'rules';
  }
  if (engine === 'rules') {
    if (opts.voice) content = content.split(/\n\s*\n/)[0].replace(/[*#_`>-]/g, '').slice(0, 400);
    if (opts.lang === 'hi') content = (await translateTexts([content], 'hi'))[0];
  }
  if (affordNote && engine === 'rules') content = `${affordNote}\n\n${content}`;

  const citations = docs.slice(0, 4).map((d) => ({ tag: d.source_tag, title: d.title }));
  // (guardrail/off-topic messages return earlier, so we only reach here for real answers)
  const proposedAction = await extractBenefit(question);
  return { content, citations, engine, proposedAction, plan: brainPlan, afford: opts.draftAfford || affordRes };
}
