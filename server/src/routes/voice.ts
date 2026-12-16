// /v1/voice — human-sounding voice for NeoDreams (D-81): Sarvam AI for English, Hindi and Hinglish
// (Bulbul v4 Flash voice "Simran", Saaras v4 listening with code-mix + finance keyterms). ElevenLabs is only a fallback.
//   GET  /voice/status → which engines are live (client falls back to the browser's own voice/recogniser)
//   POST /voice/tts    → { text, lang } → audio/mpeg (ElevenLabs multilingual TTS; cached)
//   POST /voice/stt    → { audio: base64, mime, lang? } → { text, language } (ElevenLabs Scribe)
// The API key never reaches the browser. Without ELEVENLABS_API_KEY both endpoints
// answer 503 and the app uses the device's built-in voice — nothing breaks.
import { Router } from 'express';
import crypto from 'crypto';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { config } from '../config';
import { hasVoice, voiceUsage, limitMessage } from '../services/entitlements';

export const voiceRouter = Router();
voiceRouter.use(requireAuth);
// Speech in and out costs real money per use, so only plans with voice (Pro, demo; Plan up to 10 replies a month — D-100)
// may call /tts and /stt. Replies are counted in /qa; here we only stop speech once the month's replies are used up.
// (A small grace lets the last reply finish speaking.)
async function requireVoicePlan(req: AuthedRequest, res: any, next: any) {
  try {
    if (await hasVoice(req.userId!)) {
      const u = await voiceUsage(req.userId!);
      if (u.left == null || u.left > 0 || (u.limit && u.used <= u.limit)) return next();
      return res.status(403).json({ error: 'plan_limit', feature: 'voice', used: u.used, limit: u.limit, message: limitMessage('voice', u.plan, u.limit || 0) });
    }
  } catch { /* fall through */ }
  res.status(403).json({ error: 'plan_feature', feature: 'voice', message: 'The voice assistant comes with Plan and Pro. Keep typing to Neo, or upgrade to talk.' });
}

const live = () => !!config.elevenLabsKey;
// Sarvam first for everything (cheaper, Indian accents, Hinglish); ElevenLabs only if there's no Sarvam key.
const sttProvider = () => (config.sarvamKey ? 'sarvam' : config.elevenLabsKey ? 'elevenlabs' : 'browser');
const enProvider = () => (config.sarvamKey ? 'sarvam' : live() ? 'elevenlabs' : 'browser');
const hiProvider = () => (config.sarvamKey ? 'sarvam' : live() ? 'elevenlabs' : 'browser');
voiceRouter.get('/status', async (req: AuthedRequest, res) => {
  const allowed = await hasVoice(req.userId!).catch(() => false);
  const usage = allowed ? await voiceUsage(req.userId!).catch(() => null) : null;
  const out = !!usage && usage.left === 0;
  res.json({
    allowed: allowed && !out,                             // Plan: 10 voice replies/month, Pro: 200 (D-100)
    usage: usage ? { used: usage.used, limit: usage.limit, left: usage.left, plan: usage.plan } : null,
    upgrade: !allowed ? 'The voice assistant comes with Plan and Pro. Keep typing to Neo, or upgrade to talk.'
      : out ? limitMessage('voice', usage!.plan, usage!.limit || 0) : null,
    tts: enProvider(),                                    // English voice
    ttsHi: hiProvider(),                                  // Hindi voice (Sarvam = native Indian accent)
    stt: sttProvider(),
    languages: ['en', 'hi'],
  });
});

// Words people say to a money app that generic speech models often mishear (up to 50, ≤64 chars each).
export const STT_KEYTERMS = [
  'NeoDreams', 'Neo', 'SIP', 'EMI', 'ITR', 'PAN', 'Aadhaar', 'UPI', 'PPF', 'EPF', 'NPS', 'ELSS', 'FD', 'RD', 'CIBIL',
  'mutual fund', 'index fund', 'term insurance', 'health insurance', 'Form 16', '80C', '80D', 'HRA', 'TDS', 'GST',
  'old regime', 'new regime', 'lakh', 'crore', 'Sensex', 'Nifty', 'repo rate', 'home loan', 'car loan', 'emergency fund',
  'net worth', 'salary', 'bonus', 'Goa', 'Ladakh', 'iPhone', 'MacBook',
];

// Small in-memory LRU so repeated phrases ("Here's your plan…") are free and instant.
const cache = new Map<string, Buffer>();
const MAX_CACHE = 200;
function remember(k: string, v: Buffer) { cache.set(k, v); if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value as string); }

export function speakableText(raw: string): string {
  return String(raw || '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')        // markdown links
    .replace(/[*_#`>|]/g, ' ')                  // markdown symbols
    .replace(/^\s*[-•]\s+/gm, '')               // bullets
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
}

// ── Hindi voice on ElevenLabs: use the configured one, or auto-pick a native Hindi
// speaker from the public Voice Library once and add it to the account. ─────────
let hiVoicePromise: Promise<string | null> | null = null;
const HI_NAME = 'Neo Hindi';
const HI_LEGACY_NAMES = [HI_NAME, 'PayWatch Hindi']; // reuse the voice already added before the rebrand
async function resolveHindiVoice(): Promise<string | null> {
  if (config.elevenVoiceHi) return config.elevenVoiceHi;
  if (!live()) return null;
  if (!hiVoicePromise) hiVoicePromise = (async () => {
    const H = { 'xi-api-key': config.elevenLabsKey };
    try {
      const mine: any = await (await fetch('https://api.elevenlabs.io/v1/voices', { headers: H })).json();
      const existing = (mine?.voices || []).find((v: any) => HI_LEGACY_NAMES.includes(v?.name));
      if (existing?.voice_id) return existing.voice_id as string;
      const lib: any = await (await fetch('https://api.elevenlabs.io/v1/shared-voices?language=hi&page_size=30', { headers: H })).json();
      const voices: any[] = (lib?.voices || []).filter((v: any) => v?.voice_id && v?.public_owner_id);
      const score = (v: any) => (/conversational|social|narrat|friendly|warm/i.test(`${v.use_case} ${v.descriptive} ${v.description}`) ? 2 : 0)
        + (/standard|indian|hindi/i.test(String(v.accent)) ? 1 : 0) + Math.min(2, (Number(v.cloned_by_count) || 0) / 5000);
      const pick = voices.sort((a, b) => score(b) - score(a))[0];
      if (!pick) return null;
      const added: any = await (await fetch(`https://api.elevenlabs.io/v1/voices/add/${encodeURIComponent(pick.public_owner_id)}/${encodeURIComponent(pick.voice_id)}`, {
        method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ new_name: HI_NAME }),
      })).json();
      if (added?.voice_id) console.log('[voice] Hindi voice added from library:', pick.name, added.voice_id);
      return (added?.voice_id as string) || null;
    } catch (e: any) { console.warn('[voice] Hindi voice lookup failed', e?.message); return null; }
  })();
  const v = await hiVoicePromise;
  if (!v) hiVoicePromise = null; // retry later
  return v;
}

/** Which Sarvam voice reads this text: Hindi → hi persona, Hinglish (Devanagari + English words) → code-mixed
 *  persona, English → en persona. Same speaker (Simran) for all three so the voice doesn't change mid-conversation. */
export function sarvamVoiceFor(text: string, model = config.sarvamTtsModel, speakers = { en: config.sarvamSpeakerEn, hi: config.sarvamSpeakerHi, mix: config.sarvamSpeakerMix }) {
  const deva = /[\u0900-\u097F]/.test(text);
  const latinWords = (text.match(/[A-Za-z]{2,}/g) || []).length;
  const kind: 'en' | 'hi' | 'mix' = !deva ? 'en' : latinWords >= 2 ? 'mix' : 'hi';
  let speaker = speakers[kind];
  let m = model;
  // v3 speaker names have no underscore ("ritu"); v4 personas do ("simran_hi_conversation"). Never send a mismatch.
  if (!speaker.includes('_') && m.includes('v4')) m = 'bulbul:v3';
  if (speaker.includes('_') && m.includes('v3')) speaker = 'simran';
  return { kind, model: m, speaker, language_code: kind === 'en' ? 'en-IN' : 'hi-IN' };
}

async function sarvamTts(text: string): Promise<Buffer | null> {
  const v = sarvamVoiceFor(text);
  try {
    const r = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'api-subscription-key': config.sarvamKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: text.slice(0, 2400), language_code: v.language_code, model: v.model, speaker: v.speaker,
        pace: v.kind === 'en' ? 1.0 : 1.05, temperature: 0.7, speech_sample_rate: 24000, output_audio_codec: 'mp3',
      }),
    });
    if (!r.ok) { console.error('[voice] sarvam tts failed', r.status, v, (await r.text().catch(() => '')).slice(0, 300)); return null; }
    const j: any = await r.json();
    const b64 = j?.audios?.[0];
    return b64 ? Buffer.from(String(b64), 'base64') : null;
  } catch (e: any) { console.error('[voice] sarvam tts error', e?.message); return null; }
}

async function elevenTts(text: string, voice: string, lang: 'en' | 'hi'): Promise<Buffer | null> {
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/stream?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': config.elevenLabsKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({
        text,
        model_id: config.elevenTtsModel,
        // only the v2.5 family accepts an explicit language code; multilingual v2 detects it from the text
        ...(lang === 'hi' && /2_5/.test(config.elevenTtsModel) ? { language_code: 'hi' } : {}),
        // Lower stability + some style = more expressive, human delivery (less flat/robotic).
        voice_settings: { stability: 0.35, similarity_boost: 0.8, style: 0.45, use_speaker_boost: true },
      }),
    });
    if (!r.ok || !r.body) { console.error('[voice] tts failed', r.status, await r.text().catch(() => '')); return null; }
    return Buffer.from(await r.arrayBuffer());
  } catch (e: any) { console.error('[voice] tts error', e?.message); return null; }
}

voiceRouter.post('/tts', requireVoicePlan, rateLimit({ windowMs: 60_000, max: 40, keyPrefix: 'tts' }), async (req: AuthedRequest, res) => {
  const text = speakableText(req.body?.text);
  if (!text) return res.status(400).json({ error: 'invalid_input' });
  const lang: 'en' | 'hi' = req.body?.lang === 'hi' || /[\u0900-\u097F]/.test(text) ? 'hi' : 'en';
  if ((lang === 'en' ? enProvider() : hiProvider()) === 'browser') return res.status(503).json({ error: 'tts_unavailable' });

  let audio: Buffer | null = null, tag = '';
  const fromCache = (k: string) => cache.get(k) || null;
  if (config.sarvamKey) {
    const v = sarvamVoiceFor(text);
    tag = crypto.createHash('sha1').update(`sarvam|${v.model}|${v.speaker}|${text}`).digest('hex');
    audio = fromCache(tag) || await sarvamTts(text);
  }
  if (!audio && live()) {
    const voice = lang === 'hi' ? ((await resolveHindiVoice()) || config.elevenVoiceEn) : config.elevenVoiceEn;
    tag = crypto.createHash('sha1').update(`${voice}|${config.elevenTtsModel}|${text}`).digest('hex');
    audio = fromCache(tag) || await elevenTts(text, voice, lang);
  }
  if (!audio) return res.status(502).json({ error: 'tts_failed' });
  remember(tag, audio);
  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.end(audio);
});

voiceRouter.post('/stt', requireVoicePlan, rateLimit({ windowMs: 60_000, max: 30, keyPrefix: 'stt' }), async (req: AuthedRequest, res) => {
  const provider = sttProvider();
  if (provider === 'browser') return res.status(503).json({ error: 'stt_unavailable' });
  const b64 = String(req.body?.audio || '');
  if (!b64 || b64.length > 8_000_000) return res.status(400).json({ error: 'invalid_audio' });
  const mime = String(req.body?.mime || 'audio/webm').slice(0, 40);
  const cleanMime = mime.split(';')[0].trim() || 'audio/webm';   // "audio/webm;codecs=opus" → "audio/webm"
  const ext = mime.includes('mp4') || mime.includes('m4a') ? 'mp4' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
  const norm = (lc: string) => (lc.startsWith('hi') ? 'hi' : lc.startsWith('en') ? 'en' : lc || null);
  try {
    const bytes = Buffer.from(b64.replace(/^data:[^;]+;base64,/, ''), 'base64');
    if (provider === 'elevenlabs') {
      const form = new FormData();
      form.append('file', new Blob([bytes], { type: cleanMime }), `speech.${ext}`);
      form.append('model_id', config.elevenSttModel);
      // No language hint: Scribe auto-detects, so Hindi spoken in an English app still comes back as Hindi.
      const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': config.elevenLabsKey }, body: form });
      if (!r.ok) { console.error('[voice] stt failed', r.status, (await r.text().catch(() => '')).slice(0, 300)); return res.status(502).json({ error: 'stt_failed' }); }
      const j: any = await r.json();
      return res.json({ text: String(j.text || '').trim(), language: norm(String(j.language_code || '').toLowerCase()) });
    }
    // Sarvam Saaras v4: auto-detects the language and writes code-mixed speech the way it was said
    // ("मेरा SIP कितना है?") — Hindi in Devanagari, English words in English. Finance keyterms help with accents.
    // Tries the richest request first, then plainer ones / older models, so a plan or API change never breaks listening.
    const attempts: { model: string; extra: boolean }[] = [];
    for (const model of [config.sarvamSttModel, 'saaras:v4', 'saaras:v3', 'saarika:v2.5'].filter((m, k, a) => m && a.indexOf(m) === k)) {
      if (model.startsWith('saaras')) attempts.push({ model, extra: true });
      attempts.push({ model, extra: false });
    }
    let lastErr = '';
    for (const { model, extra } of attempts) {
      const f = new FormData();
      f.append('file', new Blob([bytes], { type: cleanMime }), `speech.${ext}`);
      f.append('model', model);
      f.append('language_code', 'unknown');
      if (extra) {
        f.append('mode', 'codemix');
        if (model.includes('v4')) f.append('keyterms', JSON.stringify(STT_KEYTERMS));
      }
      const r = await fetch('https://api.sarvam.ai/speech-to-text', { method: 'POST', headers: { 'api-subscription-key': config.sarvamKey }, body: f });
      if (r.ok) {
        const j: any = await r.json();
        const text = String(j.transcript || '').trim();
        const language = /[\u0900-\u097F]/.test(text) ? 'hi' : norm(String(j.language_code || '').toLowerCase());
        return res.json({ text, language, engine: `sarvam:${model}${extra ? ':codemix' : ''}` });
      }
      lastErr = `${r.status} ${(await r.text().catch(() => '')).slice(0, 300)}`;
      console.error('[voice] sarvam stt failed', model, extra, lastErr);
      if (r.status === 401 || r.status === 403) break;   // bad key — other attempts won't help
    }
    return res.status(502).json({ error: 'stt_failed', detail: lastErr.slice(0, 200) });
  } catch (e: any) {
    console.error('[voice] stt error', e?.message);
    res.status(502).json({ error: 'stt_failed' });
  }
});
