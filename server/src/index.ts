import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import jwt from 'jsonwebtoken';
import { addClient, removeClient } from './services/realtime';
import { authRouter } from './routes/auth';
import { caRouter } from './routes/ca';
import { userRouter } from './routes/user';
import { scoreRouter } from './routes/score';
import { actionsRouter } from './routes/actions';
import { insightsRouter } from './routes/insights';
import { goalsRouter } from './routes/goals';
import { qaRouter } from './routes/qa';
import { billingRouter, billingWebhookRouter } from './routes/billing';
import { checkinRouter } from './routes/checkin';
import { rewardsRouter } from './routes/rewards';
import { startMarketScheduler } from './services/marketRefresh';
import { seedGlobalKnowledge } from './services/rag';
import { KB } from './db/knowledge';
import { shareRouter, publicRouter } from './routes/share';
import { requirePaid } from './middleware/auth';
import { complianceRouter } from './routes/compliance';
import { aaRouter } from './routes/aa';
import { reportsRouter } from './routes/reports';
import { alertsRouter } from './routes/alerts';
import { documentsRouter } from './routes/documents';
import { recordsRouter } from './routes/records';
import { filesRouter } from './routes/files';
import { cronRouter } from './routes/cron';
import { brainRouter } from './routes/brain';
import { voiceRouter } from './routes/voice';
import { i18nRouter } from './routes/i18n';
import { rateLimit } from './middleware/rateLimit';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
// Allow the configured web origins, plus the Capacitor/native webview origins
// (capacitor://localhost on iOS, http(s)://localhost on Android) and tokenless
// native fetches (no Origin header).
// Our own sites are always allowed, so a missing CORS_ORIGIN entry can't break login after the domain move
// (neodreams.in is the site; paywatch.in only redirects there but stays listed for old open tabs).
const BRAND_ORIGINS = ['https://neodreams.in', 'https://www.neodreams.in', 'https://paywatch.in', 'https://www.paywatch.in'];
const configured = config.corsOrigin === '*' ? '*' : [...config.corsOrigin.split(',').map((o) => o.trim()).filter(Boolean), ...BRAND_ORIGINS];
const nativeOk = (origin?: string) =>
  !origin || /^(capacitor|ionic):\/\/localhost$/.test(origin) || /^https?:\/\/localhost(:\d+)?$/.test(origin);
app.use(cors({
  origin: (origin, cb) => {
    if (configured === '*') return cb(null, true);
    if (nativeOk(origin) || (origin && (configured as string[]).includes(origin))) return cb(null, true);
    cb(null, false);
  },
  credentials: true,
}));
// Tight body limit everywhere (blocks oversized-payload abuse), with a higher
// ceiling ONLY for the base64 document-upload routes (≤8 MB file → ~11 MB b64).
// The Razorpay webhook needs the exact raw body for its HMAC check.
const jsonSmall = express.json({ limit: '1mb', verify: (req: any, _res, buf) => { if ((req.originalUrl || '').startsWith('/v1/billing/webhook')) req.rawBody = buf; } });
const jsonLarge = express.json({ limit: '12mb' });
app.use((req, res, next) =>
  (req.method === 'POST' && (req.path.endsWith('/documents') || req.path.endsWith('/file') || req.path === '/v1/files/parse' || req.path === '/v1/voice/stt')) ? jsonLarge(req, res, next) : jsonSmall(req, res, next)
);

// Global API rate limit (per SRS §23.3)
app.use(rateLimit({ windowMs: 60_000, max: 1000, keyPrefix: 'api' }));

app.get('/v1/health', (_req, res) => res.json({ status: 'ok', service: 'neodreams-api', ts: new Date().toISOString() }));

// SSE stream for instant updates. EventSource can't send headers, so the JWT
// comes as ?token=. Subject = caId for CA tokens, userId otherwise.
app.get('/v1/events', (req, res) => {
  const token = String(req.query.token || '');
  let subject: string | null = null;
  try {
    const p = jwt.verify(token, config.jwtSecret) as { sub: string; role?: string };
    if (p.role === 'ca-refresh') subject = null; else subject = p.sub;
  } catch { subject = null; }
  if (!subject) return res.status(401).end();
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders?.();
  res.write('retry: 5000\n\n');
  addClient(subject, res);
  const keepAlive = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 25000);
  req.on('close', () => { clearInterval(keepAlive); removeClient(subject!, res); });
});

// Paid from day 1 (D-73): every feature route needs an active plan (402 otherwise). Open: auth, /user/me + profile
// (onboarding/settings), billing, compliance (export/delete), i18n, public share links. PAYWALL=off disables it.
app.use(['/v1/score', '/v1/actions', '/v1/goals', '/v1/brain', '/v1/qa', '/v1/reports', '/v1/alerts', '/v1/documents',
  '/v1/records', '/v1/files', '/v1/voice', '/v1/checkin', '/v1/rewards', '/v1/share', '/v1/aa', '/v1/user/ca', '/v1/user/itr-pack',
  '/v1/networth', '/v1/tax', '/v1/insurance', '/v1/invest', '/v1/market', '/v1/statements', '/v1/holdings',
  '/v1/transactions', '/v1/spend', '/v1/context'], requirePaid);
// Routes WITHOUT a user token must be mounted before the routers mounted at '/v1' (insights, compliance),
// whose router-level requireAuth would otherwise answer 401 for every unknown /v1/* path. (Dec 2026 fix:
// /v1/cron was being shadowed — cron runs and the funnel endpoint returned 401.)
app.use('/v1/cron', cronRouter);                      // secret-protected (x-cron-key)
app.use('/v1/billing/webhook', billingWebhookRouter); // Razorpay → HMAC-verified
app.use('/v1/public', publicRouter);                  // shared plan links
app.use('/v1/auth', authRouter);
app.use('/v1/ca', caRouter);
app.use('/v1/user', userRouter);
app.use('/v1/score', scoreRouter);
app.use('/v1/actions', actionsRouter);
app.use('/v1', insightsRouter);       // /networth /tax /insurance /transactions /spend
app.use('/v1/goals', goalsRouter);
app.use('/v1/brain', brainRouter);   // money brain: map, dreams plan, next moves, afford, activity, capture
app.use('/v1/voice', voiceRouter);   // ElevenLabs TTS/STT proxy (falls back to device voice)
app.use('/v1/i18n', i18nRouter);     // Hindi translation with shared cache
app.use('/v1/qa', qaRouter);
app.use('/v1/billing', billingRouter);
app.use('/v1/checkin', checkinRouter);   // weekly check-in (D-73)
app.use('/v1/rewards', rewardsRouter);   // Money Quest scratch cards (D-85)
app.use('/v1/share', shareRouter);       // WhatsApp plan share (D-73)
app.use('/v1', complianceRouter);     // /data/export /user/me(DELETE) /consents
app.use('/v1/aa', aaRouter);
app.use('/v1/reports', reportsRouter);
app.use('/v1/alerts', alertsRouter);
app.use('/v1/documents', documentsRouter);
app.use('/v1/records', recordsRouter);   // monthly financial records (payslip/statement/holdings…)
app.use('/v1/files', filesRouter);       // server-side file parsing for the native apps

// 404
app.use((_req, res) => res.status(404).json({ error: 'not_found' }));

// Error handler — never leak internals
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'internal', message: 'Something went wrong on our side. Please try again.' });
});

app.listen(config.port, () => {
  startMarketScheduler();   // daily 6 am IST markets refresh (D-86)
  // Keep Ask Neo's knowledge base in sync with db/knowledge.ts on every deploy (incremental, idempotent).
  if (process.env.KB_AUTOSEED !== 'off') {
    seedGlobalKnowledge(KB).then((n) => console.log(`[kb] knowledge base synced (${KB.length} docs, ${n} new)`)).catch((e) => console.warn('[kb] sync skipped', e?.message));
  }
  console.log(`NeoDreams API listening on :${config.port} (${config.env})`);
  console.log(`  SMS: ${config.smsProvider} · Billing: ${config.billingProvider} · AA: ${config.aaProvider} · AI: ${config.anthropicApiKey ? 'claude' : 'rules-engine'}`);
});
