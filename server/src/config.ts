import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  env: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/neodreams',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-in-production',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-only-refresh-secret',
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTokenTtlDays: parseInt(process.env.REFRESH_TOKEN_TTL_DAYS || '90', 10),
  smsProvider: process.env.SMS_PROVIDER || 'dev',
  billingProvider: process.env.BILLING_PROVIDER || 'sandbox',
  aaProvider: process.env.AA_PROVIDER || 'mock',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  // Main model for chat answers + document reading (Sonnet 5.5: better and cheaper than Sonnet 4). D-56.
  anthropicModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
  // Fast/cheap model for translation, price-guide estimates and small extractions (Haiku 5.5). D-56.
  translateModel: process.env.TRANSLATE_MODEL || 'claude-haiku-5-5', // falls back to ANTHROPIC_MODEL
  // Voice replies are 2–4 short spoken sentences — the fast model is quicker to answer and ~20× cheaper.
  voiceModel: process.env.VOICE_MODEL || process.env.TRANSLATE_MODEL || 'claude-haiku-5-5',
  // ElevenLabs — human-sounding multilingual voice (TTS) + speech-to-text (Scribe).
  elevenLabsKey: process.env.ELEVENLABS_API_KEY || '',
  elevenVoiceEn: process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL', // "Sarah" — warm, young, conversational (premade)
  // Hindi voice: set explicitly, or leave blank and the server auto-picks a native-Hindi voice from the ElevenLabs library.
  elevenVoiceHi: process.env.ELEVENLABS_VOICE_ID_HI || '',
  // Sarvam AI (Indian TTS, native Hindi accent) — preferred for Hindi when set.
  sarvamKey: process.env.SARVAM_API_KEY || '',
  // Voice (D-81): Sarvam for English, Hindi and Hinglish — one voice (Simran) across languages so Neo sounds like
  // the same person when the user switches language. Bulbul v4 Flash: <250 ms to first audio, ₹20 / 10k chars.
  sarvamTtsModel: process.env.SARVAM_TTS_MODEL || 'bulbul:v4-flash',
  sarvamSpeakerEn: process.env.SARVAM_SPEAKER_EN || 'simran_enhi_companion',   // warmer than simran_en_conversation (which sounded sharp)
  sarvamSpeakerHi: process.env.SARVAM_SPEAKER_HI || 'simran_hi_conversation',
  sarvamSpeakerMix: process.env.SARVAM_SPEAKER_MIX || 'simran_enhi_companion',
  sarvamSttModel: process.env.SARVAM_STT_MODEL || 'saaras:v4',
  elevenTtsModel: process.env.ELEVENLABS_TTS_MODEL || 'eleven_multilingual_v2',
  elevenSttModel: process.env.ELEVENLABS_STT_MODEL || 'scribe_v2',
  encryptionKey: process.env.ENCRYPTION_KEY || '',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY || '',
  supabaseBucket: process.env.SUPABASE_BUCKET || 'ca-documents',
  emailProvider: process.env.EMAIL_PROVIDER || 'dev',
  resendApiKey: process.env.RESEND_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || 'NeoDreams <noreply@neodreams.in>',
  // Where replies to our emails land (the real inbox). Sending stays on noreply@.
  emailReplyTo: process.env.EMAIL_REPLY_TO || 'contact@neodreams.in',
  appUrl: process.env.APP_URL || 'https://www.neodreams.in',
  cronSecret: process.env.CRON_SECRET || '',
  fcmServerKey: process.env.FCM_SERVER_KEY || '',
  // Firebase service-account JSON (string) for FCM HTTP v1 push delivery.
  firebaseServiceAccount: process.env.FIREBASE_SERVICE_ACCOUNT || '',
  isDev: (process.env.NODE_ENV || 'development') !== 'production',
  // One-tap demo login (POST /auth/demo) into a seeded, fake-data persona.
  // On by default; set DEMO_LOGIN=off to disable. Real SMS OTP needs TRAI DLT
  // registration (needs an incorporated entity), so this is how reviewers/
  // mentors try the app until then.
  demoLoginEnabled: (process.env.DEMO_LOGIN || 'on') !== 'off',
  demoMobile: process.env.DEMO_MOBILE || '+919000000016', // Riya (first earner); Aarav = +919000000001
};

// Fail fast in production if signing secrets were left at their dev defaults —
// default JWT secrets would let anyone forge access tokens.
if (config.env === 'production') {
  const weak: string[] = [];
  if (config.jwtSecret.startsWith('dev-only')) weak.push('JWT_SECRET');
  if (config.jwtRefreshSecret.startsWith('dev-only')) weak.push('JWT_REFRESH_SECRET');
  if (weak.length) {
    throw new Error(`Refusing to start: set a strong ${weak.join(' and ')} env var in production (currently the insecure dev default).`);
  }
  if (config.corsOrigin === '*') console.warn('[security] CORS_ORIGIN is "*" in production — set explicit web origins.');
}

// Paid from day 1 (D-73): no free tier, no free trial. Prices in paise, GST-inclusive.
// Levels from the Nov 2026 survey (expected ₹600–1,000/yr; ₹99/month most picked). Annual is a real price, not
// "10 × monthly". No struck-through "regular" prices (CCPA dark-pattern guidelines — no fake reference prices).
// Pricing v2 (D-77/D-80): Plan is the plan we steer people to (yearly); Pro is the high anchor and the only plan
// with the voice assistant; Student needs a verified college email. Enterprise is a per-seat quote (not listed here).
// Prices are GST-inclusive, in paise. Limits are per calendar month (Infinity = no cap).
export const PLANS = {
  plan: { name: 'Plan', monthly: 24900, annual: 199900, voice: false, qaLimit: 60, docLimit: 20, voiceLimit: 0, goalLimit: Infinity, studentOnly: false },
  pro: { name: 'Pro', monthly: 39900, annual: 349900, voice: true, qaLimit: 1000, docLimit: 100, voiceLimit: 200, goalLimit: Infinity, studentOnly: false },
  student: { name: 'Student', monthly: 10000, annual: 79900, voice: false, qaLimit: 40, docLimit: 5, voiceLimit: 0, goalLimit: 5, studentOnly: true },
} as const;

/** Old plan keys (before Dec 2026) → new ones. */
export const LEGACY_PLAN: Record<string, keyof typeof PLANS> = { starter: 'plan', cfo: 'pro', family: 'pro' };
export function asPlanKey(v: string | null | undefined): keyof typeof PLANS {
  const k = String(v || '');
  return (k in PLANS ? k : LEGACY_PLAN[k] || 'plan') as keyof typeof PLANS;
}

export type PlanKey = keyof typeof PLANS;
