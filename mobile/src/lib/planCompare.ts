// Plan vs Pro comparison rows (D-95). SAME rows as web/src/lib/pricing.ts COMPARE_ROWS — edit both together.
// No prices here: the mobile app can't show prices for an outside purchase (store rules).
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

