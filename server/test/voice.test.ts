// D-81: voice on Sarvam for English, Hindi and Hinglish — who speaks which reply, and how Neo mirrors the user's mix.
import assert from 'assert';
import { isCodeMixed, replyStyle, detectReplyLang, devanagariShare } from '../src/services/langDetect';
import { sarvamVoiceFor, STT_KEYTERMS } from '../src/routes/voice';
let passed = 0, failed = 0;
const check = (n: string, f: () => void) => { try { f(); passed++; console.log(`  ✓ ${n}`); } catch (e: any) { failed++; console.log(`  ✗ ${n}\n      ${e.message}`); } };
const S = { en: 'simran_en_conversation', hi: 'simran_hi_conversation', mix: 'simran_enhi_companion' };

console.log('\nVOICE (D-81)');
check('Hinglish speech (codemix transcript) is detected as mixed', () => {
  assert.strictEqual(isCodeMixed('मेरा SIP कितना है और budget ठीक है?'), true);
  assert.strictEqual(isCodeMixed('mera budget kitna hai bhai'), true);          // device STT writes Hindi in Latin letters
  assert.strictEqual(isCodeMixed('मुझे गोवा जाना है'), false);                   // pure Hindi
  assert.strictEqual(isCodeMixed('How much should I save for Goa?'), false);     // plain English
});
check('reply style mirrors the user: English → en, Hindi → hi, Hinglish → mix', () => {
  const q1 = 'How much should I save for Goa?', q2 = 'मुझे गोवा जाना है', q3 = 'मेरा SIP कितना है और budget ठीक है?';
  assert.strictEqual(replyStyle(q1, detectReplyLang(q1, 'hi')), 'en');
  assert.strictEqual(replyStyle(q2, detectReplyLang(q2, 'en')), 'hi');
  assert.strictEqual(replyStyle(q3, detectReplyLang(q3, 'en')), 'mix');
});
check('language follows each turn — switching mid-conversation flips the reply immediately', () => {
  assert.strictEqual(detectReplyLang('मेरा loan कब ख़त्म होगा?', 'en'), 'hi');
  assert.strictEqual(detectReplyLang('Okay and what about my emergency fund?', 'hi'), 'en');
});
check('an explicit "reply in Hindi" gets Hindi, not Hinglish', () => assert.strictEqual(replyStyle('reply in Hindi please, my SIP budget', 'hi'), 'hi'));
check('one voice (Simran) across languages: en / hi / code-mixed persona picked from the text', () => {
  assert.deepStrictEqual(sarvamVoiceFor('You can save about twelve thousand a month.', 'bulbul:v4-flash', S), { kind: 'en', model: 'bulbul:v4-flash', speaker: S.en, language_code: 'en-IN' });
  assert.strictEqual(sarvamVoiceFor('आप हर महीने बारह हज़ार बचा सकते हैं।', 'bulbul:v4-flash', S).speaker, S.hi);
  const mix = sarvamVoiceFor('आपका budget ठीक है, बस SIP थोड़ा बढ़ा दीजिए।', 'bulbul:v4-flash', S);
  assert.strictEqual(mix.speaker, S.mix); assert.strictEqual(mix.language_code, 'hi-IN');
});
check('old v3 speaker names never get sent to v4 (and vice versa)', () => {
  assert.strictEqual(sarvamVoiceFor('नमस्ते', 'bulbul:v4-flash', { ...S, hi: 'ritu' }).model, 'bulbul:v3');
  assert.strictEqual(sarvamVoiceFor('Hello there', 'bulbul:v3', S).speaker, 'simran');
});
check('Hinglish replies still count as Hindi for the language check (≥15% Devanagari)', () => {
  assert.ok(devanagariShare('आपका budget इस महीने ठीक है, बस SIP थोड़ा बढ़ा दीजिए।') >= 0.15);
});
check('speech keyterms: ≤50 terms, each ≤64 chars, include the brand and money words', () => {
  assert.ok(STT_KEYTERMS.length <= 50 && STT_KEYTERMS.every((k) => k.length <= 64));
  for (const k of ['NeoDreams', 'SIP', 'EMI', 'ITR']) assert.ok(STT_KEYTERMS.includes(k));
});
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
