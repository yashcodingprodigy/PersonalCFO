// Pricing v3 (D-97; layout from D-80/D-95) — one place for plan copy, shared by the landing page and the in-app Plans page.
// Prices mirror server/src/config.ts PLANS (paise, GST-inclusive). The Plans page uses the live prices from
// /billing/plans (employer discounts applied); the landing page uses these list prices.
//
// Layout follows the decoy ("popcorn") idea, honestly: every option is a real plan at its real price.
//   • Yearly is the default; monthly is shown as the more expensive way to buy the same plan.
//   • Plan sits in the middle as "Most popular" — the plan we steer to.
//   • Pro sits beside it as the premium anchor; Enterprise is "Contact us".
//   • Student hides behind "I'm a student" so ₹799 doesn't become everyone's anchor.
export type PlanKey = 'plan' | 'pro' | 'student';
export type Cycle = 'monthly' | 'annual';
export type Lang = 'en' | 'hi';

export const LIST_PRICES: Record<PlanKey, { monthly: number; annual: number; launchRegularMonthly?: number | null }> = {
  plan: { monthly: 29900, annual: 226800, launchRegularMonthly: 35000 },   // ₹299/mo (launch price, regular ₹350) · ₹189/mo billed yearly
  pro: { monthly: 49900, annual: 420000 },                                 // ₹499/mo · ₹350/mo billed yearly
  student: { monthly: 10000, annual: 79900 },
};

export const GUARANTEE_DAYS = 30;

/** How many months of the monthly price the yearly saving is worth (₹1,320 ÷ ₹299 = 4.4 → "about 4 months' worth").
 *  Never call this "free months": yearly is charged up front for all 12 months (D-95). */
export const savingPct = (p: { monthly: number; annual: number }) => Math.round(((p.monthly * 12 - p.annual) / (p.monthly * 12)) * 100);
export const freeMonths = (p: { monthly: number; annual: number }) => Math.round((p.monthly * 12 - p.annual) / p.monthly);
export const yearlySaving = (p: { monthly: number; annual: number }) => p.monthly * 12 - p.annual;
export const perMonth = (annual: number) => Math.round(annual / 12 / 100) * 100;

interface Copy { name: string; tag: string; feats: string[]; missing?: string[]; plus?: string[] }
export const PLAN_COPY: Record<Lang, Record<PlanKey | 'enterprise', Copy>> = {
  en: {
    plan: {
      name: 'Plan', tag: 'Everything you need to plan every dream',
      feats: [
        'Unlimited dreams, each with a date, a monthly amount and a save + loan plan',
        'Your tax in plain words · both regimes · ITR pack for your CA',
        'Insurance check · policy vault with renewal alerts',
        'Investing guidance by fund category · portfolio X-ray',
        'Weekly check-in, Money Quest and smart alerts',
        'Ask Neo by chat: 60 questions a month (English & हिंदी)',
        '20 AI document reads a month (payslips, Form 16, policies)',
        'Try the voice assistant: 10 voice replies a month',
      ],
      missing: [
        'Full voice assistant — Plan stops at 10 voice replies a month',
        'Unlimited Ask Neo chat — Plan stops at 60 a month',
        'More AI document reads — Plan stops at 20 a month',
        'Priority support',
      ],
    },
    pro: {
      name: 'Pro', tag: 'Talk to Neo like a money friend on call',
      plus: [
        'Voice assistant — talk to Neo out loud in English & हिंदी (200 voice replies a month — 20× Plan)',
        'Unlimited Ask Neo chat (fair use) — Plan stops at 60',
        '100 AI document reads a month — 5× Plan',
        'Priority support, first reply within 2 hours',
      ],
      feats: [
        'Unlimited dreams, each with a date, a monthly amount and a save + loan plan',
        'Your tax in plain words · both regimes · ITR pack for your CA',
        'Insurance check · policy vault with renewal alerts',
        'Investing guidance by fund category · portfolio X-ray',
        'Weekly check-in, Money Quest and smart alerts',
      ],
    },
    student: {
      name: 'Student', tag: 'For college students, with a verified college email',
      feats: [
        'The Plan features, sized for students',
        'Up to 5 dreams (course, gadget, trip, first SIP…)',
        '40 Ask Neo questions and 5 AI document reads a month',
        'Re-verify your college email once a year',
      ],
      missing: ['Voice assistant', 'More than 5 dreams', 'More than 40 questions or 5 document reads a month'],
    },
    enterprise: {
      name: 'Enterprise', tag: 'Give NeoDreams to your team',
      feats: [
        'Company-paid seats for employees and new joiners',
        'Or an employee discount on any plan',
        'Simple work-email sign-up for your staff',
        'Per-seat pricing based on team size',
      ],
    },
  },
  hi: {
    plan: {
      name: 'Plan', tag: 'हर सपने की प्लानिंग के लिए सब कुछ',
      feats: [
        'असीमित सपने — हर एक की तारीख़, मासिक रक़म और बचत + लोन प्लान',
        'आपका टैक्स आसान भाषा में · दोनों रिजीम · CA के लिए ITR पैक',
        'इंश्योरेंस चेक · पॉलिसी वॉल्ट और रिन्यूअल अलर्ट',
        'फ़ंड कैटेगरी के हिसाब से निवेश गाइडेंस · पोर्टफ़ोलियो X-ray',
        'वीकली चेक-इन, मनी क्वेस्ट और स्मार्ट अलर्ट',
        'चैट में Neo से हर महीने 60 सवाल (English और हिंदी)',
        'हर महीने 20 AI डॉक्यूमेंट रीड (पे-स्लिप, Form 16, पॉलिसी)',
        'वॉइस असिस्टेंट आज़माएँ: हर महीने 10 वॉइस जवाब',
      ],
      missing: [
        'पूरा वॉइस असिस्टेंट — Plan में हर महीने 10 वॉइस जवाब तक',
        'असीमित चैट — Plan में हर महीने 60 सवाल तक',
        'ज़्यादा AI डॉक्यूमेंट रीड — Plan में हर महीने 20 तक',
        'प्रायोरिटी सपोर्ट',
      ],
    },
    pro: {
      name: 'Pro', tag: 'Neo से बात कीजिए, जैसे कोई पैसों वाला दोस्त',
      plus: [
        'वॉइस असिस्टेंट — English और हिंदी में Neo से बोलकर बात (हर महीने 200 वॉइस जवाब — Plan से 20 गुना)',
        'चैट में असीमित सवाल (फ़ेयर यूज़) — Plan में 60 तक',
        'हर महीने 100 AI डॉक्यूमेंट रीड — Plan से 5 गुना',
        'प्रायोरिटी सपोर्ट, 2 घंटे में पहला जवाब',
      ],
      feats: [
        'असीमित सपने — हर एक की तारीख़, मासिक रक़म और बचत + लोन प्लान',
        'आपका टैक्स आसान भाषा में · दोनों रिजीम · CA के लिए ITR पैक',
        'इंश्योरेंस चेक · पॉलिसी वॉल्ट और रिन्यूअल अलर्ट',
        'फ़ंड कैटेगरी के हिसाब से निवेश गाइडेंस · पोर्टफ़ोलियो X-ray',
        'वीकली चेक-इन, मनी क्वेस्ट और स्मार्ट अलर्ट',
      ],
    },
    student: {
      name: 'Student', tag: 'कॉलेज स्टूडेंट्स के लिए, कॉलेज ईमेल से वेरिफ़ाई',
      feats: [
        'Plan की सुविधाएँ, स्टूडेंट्स के हिसाब से',
        '5 सपनों तक (कोर्स, गैजेट, ट्रिप, पहली SIP…)',
        'हर महीने 40 सवाल और 5 AI डॉक्यूमेंट रीड',
        'साल में एक बार कॉलेज ईमेल दोबारा वेरिफ़ाई करें',
      ],
      missing: ['वॉइस असिस्टेंट', '5 से ज़्यादा सपने', 'हर महीने 40 से ज़्यादा सवाल या 5 से ज़्यादा डॉक्यूमेंट रीड'],
    },
    enterprise: {
      name: 'Enterprise', tag: 'अपनी टीम को NeoDreams दीजिए',
      feats: [
        'कर्मचारियों और नए जॉइनर्स के लिए कंपनी की ओर से सीट',
        'या किसी भी प्लान पर कर्मचारी डिस्काउंट',
        'वर्क ईमेल से आसान साइन-अप',
        'टीम के साइज़ के हिसाब से प्रति सीट क़ीमत',
      ],
    },
  },
};

export const UI: Record<Lang, Record<string, string>> = {
  en: {
    yearly: 'Yearly', monthly: 'Monthly', savePct: 'save {pct}%', popular: 'Most popular',
    perMonth: '/month', billedYearly: '{total} charged once for 12 months', billedMonthly: 'billed monthly · {total} a year',
    saveChip: 'You save {save} a year',
    yearlyExplain: 'Charged {annual} up front for all 12 months. Paying monthly would cost {twelve} ({monthly} × 12), so you save {save} — about {n} months’ worth. Nothing is free; it’s a lower price for paying once.',
    switchYearly: 'Pay yearly: {annual} for 12 months instead of {twelve} — save {save} (about {n} months’ worth)',
    notIncluded: 'Not included', proOnlyHead: 'Only in Pro', alsoHead: 'Also included', premium: 'Premium',
    launchPrice: 'Launch price', regularAfter: 'Regular price {regular}/month after the launch offer',
    compare: 'Compare', compareTitle: 'Plan vs Pro', compareSub: 'Same NeoDreams. Pro adds voice and more AI.',
    onlyDiff: 'Show only differences', feature: 'What you get', proOnly: 'Pro only', more: '{x}× more', same: 'Same in both',
    diffLine: 'Pro costs {diff} more a year ({perMonth} a month) for the voice assistant and more AI.',
    choose: 'Choose {name}', close: 'Close',
    contact: 'Contact us', custom: 'Custom', perSeat: 'per-seat quote',
    student: 'I’m a student', studentHide: 'Hide student pricing',
    guarantee: '{d}-day money-back guarantee', gst: 'Prices include 18% GST', cancel: 'Cancel anytime in one tap',
    anchor: 'Less than one visit to a CA, and Neo is with you all year.',
    noCommission: 'We earn only from your subscription. No commissions, no ads, your data is never sold.',
  },
  hi: {
    yearly: 'सालाना', monthly: 'मासिक', savePct: '{pct}% बचत', popular: 'सबसे लोकप्रिय',
    perMonth: '/महीना', billedYearly: '12 महीनों के लिए एक बार में {total}', billedMonthly: 'हर महीने · साल में {total}',
    saveChip: 'साल में {save} की बचत',
    yearlyExplain: 'पूरे 12 महीनों के लिए {annual} एक बार में लिए जाते हैं। हर महीने देने पर {twelve} ({monthly} × 12) लगते, यानी आप {save} बचाते हैं — लगभग {n} महीनों के बराबर। कुछ भी मुफ़्त नहीं; एक बार देने पर क़ीमत कम है।',
    switchYearly: 'सालाना लें: {twelve} की जगह 12 महीनों के {annual} — {save} बचत (लगभग {n} महीनों के बराबर)',
    notIncluded: 'शामिल नहीं', proOnlyHead: 'सिर्फ़ Pro में', alsoHead: 'साथ में यह भी', premium: 'प्रीमियम',
    launchPrice: 'लॉन्च क़ीमत', regularAfter: 'लॉन्च ऑफ़र के बाद रेगुलर क़ीमत {regular}/महीना',
    compare: 'तुलना करें', compareTitle: 'Plan बनाम Pro', compareSub: 'वही NeoDreams। Pro में वॉइस और ज़्यादा AI।',
    onlyDiff: 'सिर्फ़ फ़र्क़ दिखाएँ', feature: 'आपको क्या मिलता है', proOnly: 'सिर्फ़ Pro', more: '{x}× ज़्यादा', same: 'दोनों में एक जैसा',
    diffLine: 'वॉइस असिस्टेंट और ज़्यादा AI के लिए Pro साल में {diff} ({perMonth} महीना) ज़्यादा है।',
    choose: '{name} चुनें', close: 'बंद करें',
    contact: 'संपर्क करें', custom: 'कस्टम', perSeat: 'प्रति सीट क़ीमत',
    student: 'मैं स्टूडेंट हूँ', studentHide: 'स्टूडेंट क़ीमत छिपाएँ',
    guarantee: '{d} दिन मनी-बैक गारंटी', gst: 'क़ीमतों में 18% GST शामिल', cancel: 'एक टैप में कभी भी कैंसल करें',
    anchor: 'CA की एक विज़िट से भी कम — और Neo पूरे साल आपके साथ।',
    noCommission: 'हम सिर्फ़ आपके सब्सक्रिप्शन से कमाते हैं। कोई कमीशन नहीं, कोई ऐड नहीं, आपका डेटा कभी नहीं बिकता।',
  },
};

/** Plan vs Pro, row by row, for the compare pop-up (D-95). `diff`: 'pro' = only Pro has it, 'more' = Pro has more, 'same'. */
export interface CompareRow { label: { en: string; hi: string }; plan: { en: string; hi: string } | boolean; pro: { en: string; hi: string } | boolean; diff: 'pro' | 'more' | 'same'; x?: number; glyph: string }
const L = (en: string, hi: string) => ({ en, hi });
export const COMPARE_ROWS: CompareRow[] = [
  { glyph: 'mic', label: L('Voice assistant (talk to Neo)', 'वॉइस असिस्टेंट (Neo से बोलें)'), plan: L('10 voice replies a month', 'हर महीने 10 वॉइस जवाब'), pro: L('Up to 200 voice replies a month', 'हर महीने 200 वॉइस जवाब तक'), diff: 'more', x: 20 },
  { glyph: 'chat', label: L('Ask Neo by chat', 'चैट में Neo से सवाल'), plan: L('60 questions a month', 'हर महीने 60 सवाल'), pro: L('Unlimited (fair use)', 'असीमित (फ़ेयर यूज़)'), diff: 'more' },
  { glyph: 'doc', label: L('AI document reads', 'AI डॉक्यूमेंट रीड'), plan: L('20 a month', 'हर महीने 20'), pro: L('100 a month', 'हर महीने 100'), diff: 'more', x: 5 },
  { glyph: 'bolt', label: L('Priority support', 'प्रायोरिटी सपोर्ट'), plan: false, pro: true, diff: 'pro' },
  { glyph: 'plane', label: L('Dreams with a plan, date and monthly amount', 'तारीख़ और मासिक रक़म वाले सपने'), plan: L('Unlimited', 'असीमित'), pro: L('Unlimited', 'असीमित'), diff: 'same' },
  { glyph: 'receipt', label: L('Tax in plain words · ITR pack for your CA', 'आसान टैक्स · CA के लिए ITR पैक'), plan: true, pro: true, diff: 'same' },
  { glyph: 'shield', label: L('Insurance check · policy vault · renewal alerts', 'इंश्योरेंस चेक · पॉलिसी वॉल्ट · रिन्यूअल अलर्ट'), plan: true, pro: true, diff: 'same' },
  { glyph: 'chartUp', label: L('Investing guidance · portfolio X-ray', 'निवेश गाइडेंस · पोर्टफ़ोलियो X-ray'), plan: true, pro: true, diff: 'same' },
  { glyph: 'trophy', label: L('Weekly check-in · Money Quest · smart alerts', 'वीकली चेक-इन · मनी क्वेस्ट · स्मार्ट अलर्ट'), plan: true, pro: true, diff: 'same' },
  { glyph: 'globe', label: L('English and हिंदी', 'English और हिंदी'), plan: true, pro: true, diff: 'same' },
];

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
