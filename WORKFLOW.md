# NeoDreams — WORKFLOW (living log of how the app actually works)

> Companion to `CLAUDE.md`. CLAUDE.md = *what* NeoDreams is and *why* (context + memory).
> This file = *how it runs end-to-end*: request/response flow, function calls, API calls,
> data flow, and per-feature pipelines. **Keep updating this whenever a flow changes or a
> feature is added.** Last updated: 8 Dec 2026 (§8c: pricing limits, Sarvam voice, logo/loading, rewards, daily Markets,
> admin + daily job, knowledge-base sync). Older lines that a newer flow replaced are marked *(superseded)*.

---

## 0. How to read this

- **API base:** web/mobile call `NEXT_PUBLIC_API_URL` → `https://api.paywatch.in/v1` (prod),
  `http://localhost:4000/v1` (dev). Everything is under `/v1`.
- **Money:** every amount server-side and in the DB is **paise** (₹1 = 100 paise). The web
  formats with `inr()` / `inrApprox()` / `inrRange()` at the very edge only.
- **Auth on every call:** `Authorization: Bearer <access>` (15-min JWT). On `401`, the client
  silently refreshes once (§2) then retries; a second failure bounces to `/login`.
- **One golden rule of data flow:** *any write that changes a user's financial picture ends by
  recalculating the Money Health Score and (where relevant) saving a RAG memory note.* If you
  add a new write path, wire it into `recalculateAndStoreScore()` (§4) or you'll show stale scores.

---

## 1. Client architecture & the read/write cycle (`web/src/lib/api.ts`)

The single client module every page uses.

- `get(path)` → `api(path)` → `fetch` with `cache:'no-store'` (always hits network).
- `post/patch/put/del` → same, then `bust()` → **`clearCache()`** (any mutation wipes the read cache so the next read is fresh — you never act on stale numbers).
- **SWR read cache** (`swr(path, onData, ttlMs)`): renders instantly from `mem` Map + `sessionStorage`, then refetches in the background and calls `onData` again. Pages use `swr()` instead of `get().then(setX)` so revisits feel instant. `ttlMs>0` skips the network if the cached value is younger than TTL.
- **Cache keys** = the request path; **busted** on every write and on login/logout (`clearTokens()`).
- `subscribeEvents(onEvent)` → opens **SSE** `GET /v1/events?token=<access>` and calls `onEvent()` on each server push (used by CA/user messaging + connection handshake for instant refresh). EventSource can't set headers, so the JWT rides in the query string.
- `downloadFile(path, filename)` → authenticated binary fetch (server decrypts) → browser save. Used for encrypted vault/CA/records file downloads.

**Mobile note:** the native app is the *same* `api.ts` running inside a Capacitor webview, pointed at the same prod API. No separate mobile client.

---

## 2. Auth flow (OTP → JWT → rotating refresh)

```
POST /v1/auth/otp/request   { mobile:'+91…' }         → sends OTP (msg91 prod / logs dev; 424242 in non-prod)
POST /v1/auth/otp/verify    { mobile, otp }            → { access_token(15m), refresh_token(90d), user }
                                                          (verifyOtp is shared by USER and CA login)
POST /v1/auth/token/refresh { refresh_token }          → new access + ROTATED refresh (old one invalidated)
```

- Tokens stored in `localStorage` (`neodreams_access` / `neodreams_refresh`). CA side uses separate `neodreams_ca_*` keys via `lib/caApi.ts`.
- OTP is **never** returned to the client (read from Railway logs in dev).
- `middleware/auth.ts`: `requireAuth` (rejects CA tokens), `requireCa` (guards `/v1/ca/*`, needs `role:'ca'`).
- `middleware/rateLimit.ts`: global 1000/min + tighter limits on OTP, AI Q&A, statement/txn/filing routes.

---

## 3. App boot / first paint (per navigation)

```
Native launch → native.ts (biometric lock overlay, splash, status bar, haptics, push register → POST /user/push-token)
Web/native route load → (app) layout: AuthRedirect (guards token) → sidebar + mobile nav
   → WelcomeSplash ("Hello, {name}") once per app-open (sessionStorage neodreams_greeted)
   → NavTransition thin top progress bar flashes on usePathname change
Each page: swr() the data it needs → deferred LoadingScreen shows ONLY if still loading after delayMs(200ms)
   → content gated on !loading; global "Profile updated" toasts via lib/toast + <Toaster/>
```

---

## 4. THE core loop — Money Health Score (`services/score.ts`, `services/profile.ts`)

Every financial write funnels through here.

```
recalculateAndStoreScore(userId, trigger):
  p = loadProfileData(userId)                     // profile.ts
     ├─ users row (income, take-home, dependents, age, employment_type, risk, city/state)
     ├─ profiles row (assets, liabilities, insurance, tax_data  — all JSONB)
     └─ monthlyExpenses = avg(last 3 months of debit txns, excl investments/transfers)
                          ELSE profiles.assets.monthly_expenses (manual)
  result = computeScore(p)                         // 6 weighted dims, renormalised if a dim is N/A
     savings 25 · insurance 20 · diversification 20 · emergency 15 · debt 10 · tax 10
     (student/young-aware: insurance excluded for students / no dependents;
      tax dim excluded below ~₹12.75L income)
  INSERT INTO score_history (score + each dim + trigger + profile_snapshot JSONB)
```

Triggers that call it: onboarding submit, action "mark done", statement import, records upload, insurance policy add/delete, vault upload, invest "mark started", any profile edit in Settings.

Read side: `GET /v1/score` → latest `score_history` row → dashboard `ScoreGauge` animates 0→score.

---

## 4b. THE money brain (`services/brain/*`, `routes/brain.ts`) — Oct 2026
One pass, used by dashboard (`NextMoves`), Dreams page (`/goals`), alerts and Ask Neo:
```
loadProfileData + goals + last-6-months transactions
  → buildMoneyMap(p)            free = take-home − expenses(incl. EMIs) − SIP; liquidReserve(); safety net 6× (3× students)
  → planDreams(map, dreams)     waterfall: safety (≤50% free) → future-you floor → joy 10% → dreams by priority/date
                                + cascade dates + levers (use spare cash / joy / trim category / extend / reduce / lump sum / reprioritise)
  → detectLifeEvents(txns)      salary hike/drop, bonus, new EMI, big purchase
  → buildNextMoves(...)         alerts + events + dream decisions + rule actions → dedup → rank (impact × urgency × protects-a-dream)
GET  /v1/brain            → { map, plan, moves, events, phase }
POST /v1/brain/afford     → affordCheck(): yes_now | yes_by | stretch | not_yet (+ affects, levers)
GET  /v1/brain/readiness  → integration seams: live/mock/off + what flips each live
```
Ask Neo (`cfo-ai.ts`): `parseAffordIntent()` → `brainAfford()` verdict injected into the AI context (and prepended in
rules mode); plan summary + every dream's status are in the context. `monitor.gatherSignals` derives goal health from
`planDreams` so goal alerts match the Dreams page. Tests: `server/test/brain.test.ts` (37 checks, incl. engine-agreement).

## 5. Per-feature pipelines (function + API + data flow)

### Overview / Dashboard (`(app)/dashboard`)
`swr('/score')`, `swr('/networth')`, `swr('/actions')`, briefing → renders ScoreGauge hero, interactive 5-yr **opportunity slider** (calls `networth.growthProjection()` numbers; "Recommended for you" snaps to `improvedSurplus`), Ask spotlight (deep-links `/ask?q=`).

### Onboarding (`/onboarding`, public)
3-session form → `PATCH /v1/user/me` (income, dependents, employment_type incl `student`/`both`, risk, state→city, DPDP consent → `consents`) → `recalculateAndStoreScore('onboarding')`.

### Actions (`(app)/actions` → `services/actions.ts`)
`GET /v1/actions` → rule engine ACT-001…ACT-021, each with computed `priority` + `inrRange` sizing. "Mark done" → `POST /v1/actions/:id/complete` { howMuch?, into? } → writes to profile → `recalculateAndStoreScore('action_complete')`.

### Net worth (`(app)/networth` → `services/networth.ts`)
`GET /v1/networth` → allocation donut, assets/liabilities, `growthProjection()` (baseline = current SIP; improved = 25% of take-home, step-up 10%/yr; rates 7/9/11% by risk; nominal; returns `riskAppetite` + `assumedReturnPct`), spending breakdown.

### Invest (`(app)/invest` → `services/investment.ts`)
`GET /v1/invest` → risk profile, target-mix donut, fund-**category** recs (never a named scheme), model portfolios, monthly SIP plan (`takeHome/monthlyExpenses/currentSip/surplus`). "I've started this" → `POST /v1/invest/started` → bumps SIP, hides category (`assets.invest_started`), recalcs. Portfolio X-ray: upload holdings → `POST /v1/holdings/analyze` → `holdings.ts analyzeHoldings()` (asset class + cap + sector → diversification grade). (`portfolio.ts` = sibling look-through engine w/ FUND_CATEGORIES.)

### Tax (`(app)/tax` → `services/tax.ts`, `services/taxFiling.ts`)
`GET /v1/tax/full` → `taxFiling.fullFiling(p)` = complete computed return across every head (salary, interest, house property, dividends, business, STCG/LTCG), both regimes, ITR form pick, TDS reconciliation, refund/payable. Tabbed UI. `tax.ts`: `taxReductionPlan()`, `taxCopilot()` (advance-tax schedule, proof calendar, harvesting, CA-ready pack), `salaryTaxBreakdown()` (payslip window). Engine internals: `computeReturn` (set-off + carry-forward: STCL→STCG&LTCG, LTCL→LTCG only, HP loss ≤₹2L, business loss + depreciation, brought-forward consumption; surcharge cap 15% on CG + marginal relief). ITR-docs prep embedded as a tab (`ItrDocPrep`, knowledge from `itr.ts`). File-it-yourself guide at `/file/self`.

### Insurance (`(app)/insurance` + `/insurance/market`)
- My policies: upload PDF → `POST /v1/insurance/ai-extract` (`docAI.analyzeDocumentGeneric` via Claude: validates doc type, reads cover/premium/dates, `readable` flag) → user confirms → `POST /v1/insurance/policies` (encrypted store) → `syncProfileInsurance()` rolls into `profiles.insurance` → recalcs + expiry/renewal/maturity **alerts** (`monitor.gatherSignals` → `alerts.insuranceExpiries`).
- Marketplace: `GET /v1/insurance/market/categories|plans` → `insuranceCatalog.ts` (real plans, `basePerLakh`) + `insuranceMarket.rankPlans()` (transparent score → "★ Matches your inputs" + reasons + **indicative** premium). Checkout → category-aware (motor IDV tiers + add-ons) → `POST /v1/insurance/applications` (**intent only — no premium collected, no policy issued; needs corporate-agent licence to go live**).

### Monthly Records (`(app)/records` → `services/monthlyRecords.ts`, `services/docAI.ts`)
24 doc types / 8 categories, month picker. Upload → client extracts text → `POST /v1/records/ai-extract` (Claude identifies + validates + reads; falls back to deterministic `parsePayslip`/`parseForm16`; tabular docs → CSV/Excel parsers) → user confirms → `POST /v1/records` + `/records/:id/file` (AES-256 encrypted → Supabase Storage). **Every upload:** whitelisted figures merge into `tax_data`, score recalcs, RAG note saved, per-month progress count updates. **Reverse-on-delete:** each record stores `contribution` JSONB (prev tax_data + txn fingerprints) → delete warns with `affects[]`, restores prev values (if still current) + removes those txns + recalcs. Payslip → `POST /v1/records/tax-preview` (annualised slab-by-slab both regimes). CA reads via `/v1/ca/clients/:id/overview` + `/records/:rid/file`.

### Statement scan (`(app)/statement` → `services/statement.ts`, `lib/statementParse.ts`)
Client-side CSV/Excel/PDF parse → spending dashboard (KPIs, category donut, merchants, "where you could've saved") → `POST /v1/statements/analyze` persists **de-duped** txns (sha256 `fingerprint`, partial-unique on user+fingerprint; re-uploads skip dupes) inside `withTransaction()` → recalcs.

### Document Vault (`(app)/vault` → `services/vault.ts`, `services/encryption.ts`)
Multiple encrypted files per slot → `POST /v1/documents/:id/file` (AES-256-GCM via `encryption.ts`, ≤8MB, → Supabase Storage) + renewal reminders (feed alerts). Download → `downloadFile()` (server decrypts). Delete → confirm → recalcs.

### Alerts (`(app)/alerts` → `services/alerts.ts`, `services/monitor.ts`)
`GET /v1/alerts` → generators (urgent/warning/info/good) over `monitor.gatherSignals`. Mark read/dismiss. Cron (`/v1/cron/run`, `x-cron-key`) regenerates for all users + emails (Resend) + pushes (FCM) digests once (`emailed_at`).

### Ask Neo (`(app)/ask` → `services/cfo-ai.ts`, `services/rag.ts`)
`POST /v1/qa` → `cfo-ai`: `checkScope()` topical guard → RAG (`rag.ts`, Postgres FTS over the `db/knowledge.ts` KB — all words first, any-word fallback (D-89) — + user context: active goals + uploaded insurance policies with exact dates) → Claude (`ANTHROPIC_MODEL`, default Sonnet 5.5; voice = Haiku 5.5) or rules fallback. `useQuota('chat')` first (plan cap + reward bonus; over → upgrade message). Can create goals from chat (`parseGoalIntent()`).

### Your CA / CA portal (`(app)/advisor` + `/ca/*` → `services/caLink.ts`, `services/caShare.ts`)
Handshake: each side has a `connect_code` (`PW-…`/`CA-…`) → enter other's code → `ca_client_links` pending → other approves → active (auto-activates if both requested). Active: `ca_messages` (encrypted) + `ca_documents` (encrypted, Supabase, signed URLs). SSE (`/v1/events`) pushes instant refresh on message/handshake. CA read-only client view computes score/net-worth/full ITR (`fullFiling`) live + downloadable summary. **Private tool, never a marketplace (ICAI).**
**Requests + ITR pack (D-71):** CA ticks docs → `POST /ca/clients/:id/requests` → `ca_doc_requests` row + "📄 Requested" message → `notifyUserOfCa('request')` → `notifications` (Alerts, one per link/day) + SSE. Client taps "Let Neo send them" → `POST /user/ca/links/:id/requests/:rid/fulfil` (or Ask Neo: `/qa` → `detectCaIntent` → `fulfilAllPending`) → `caDocs.gatherFiles` per key (records / vault / policies; `tax_computation` generated from `taxStory`) → `caShare.addDoc` (encrypted) → checklist ticked → reply message listing sent + missing → status fulfilled/partial. ITR pack: `buildItrPack` → zip (README + computation + numbered folders) → `GET /user/itr-pack` download or `POST /user/ca/links/:id/itr-pack` (≤8 MB) into the thread. CA messages/docs also call `notifyUserOfCa('message')`.

### Tax story (`(app)/tax` default tab → `GET /v1/tax/story` → `services/taxStory.ts`, D-70)
Profile + doc types held (monthly_records + vault) → `prepareFiling` (recommended regime) → headline, saving (vs other regime + vs zero deductions), waterfall steps, `salaryTaxBreakdown` slabs, `breakEvenExtraDeductions` (binary search), top `taxReductionPlan` moves, confidence from Form 16 / 26AS-AIS / payslip / interest cert, `ca` = `fullFiling`. Response also carries `caLinkId` for the pack buttons.

### Billing (`(app)/plans` → `routes/billing.ts`, `adapters/billing.ts`)
*(superseded by D-80 — see §8c)* `GET /v1/billing/plans` → `config.PLANS` (Free anchor + Starter ₹199 [regular ₹349] + CFO ₹499 [regular ₹799]; `regular_price` powers struck price). `POST /v1/billing/subscribe` { plan, cycle } → sandbox/Razorpay → welcome modal. GST invoices listed.

---

### Autopilot, voice, language & the overlay (Oct 2026)
- **Autopilot:** any data change → `recalculateAndStoreScore` → `scheduleBrainTick(user, reason)` (1.5 s debounce) →
  `brainTick` = `runBrain` → `snapshotOf` → `diffBrain(prev, cur)` → rows in `brain_activity` (+ `notifications` for
  worse/life events) → upsert `brain_snapshots`. Also triggered by goal CRUD, `PATCH /user/me {language}`, daily cron.
- **Dream capture:** `/qa` messages and `POST /brain/capture` → `detectDream` (EN/HI/Hinglish, catalogue estimate) →
  goal with `meta.source/estimated` → tick. Spare cash is earmarked in `planDreams(autoEarmark)`.
- **Voice:** `AssistantProvider` → `VoiceMode` → `lib/voice.listen` (ElevenLabs Scribe via `POST /voice/stt`, or Web
  Speech) → `/qa … {mode:'voice', lang}` → `lib/voice.speak` (`POST /voice/tts` → MP3, or device voice) → listen again.
- **Language:** `LanguageProvider` (localStorage `neodreams_lang` + `users.language`) → dictionary `t()`; `AutoTranslate`
  batches remaining text to `POST /i18n/translate` (Claude + `translations` table cache). Brain text comes back in the
  user's language from the server.
- **Overlay:** nav "Ask Neo", bottom-nav centre button and floating button → `useAssistant().open('chooser')`.
  After the assistant changes data it fires `neodreams:data-changed`; the Overview listens, refreshes and pulses the 3D brain.
- **Overview:** `dashboard/page.tsx` + `components/overview/{BrainScene,parts}.tsx` — reads `/brain`, `/brain/activity`,
  `/score`, `/networth`, `/user/me`.

## 6. Adapters (swap dev ↔ prod by env)
`sms.ts` (logs / msg91) · `aa.ts` (mock / Finvu — **keep mock until FIU**) · `billing.ts` (sandbox / Razorpay) · `email.ts` (logs / Resend) · `push.ts` (log / FCM HTTP v1 when `FIREBASE_SERVICE_ACCOUNT` set) · `storage.ts` (Supabase Storage; on when `SUPABASE_URL`+`SUPABASE_SERVICE_KEY`).

---

## 7. Deploy / runtime flow
- Push to GitHub `main` → Railway (API, `server/`) auto-builds: **Pre-Deploy `npm run migrate:prod`** (idempotent schema) → `node dist/index.js`. Vercel (web, `web/`) rebuilds; `NEXT_PUBLIC_API_URL` baked at build.
- DB: Supabase Postgres Mumbai via **Session pooler** URI. SSL auto for non-localhost.
- Cron: GitHub Action `.github/workflows/daily-cron.yml` (07:00 IST) → `POST /v1/cron/run` (`x-cron-key`) (D-87). In-process: Markets refresh check every 30 min (D-86) and knowledge-base sync on boot (D-89).

---

## 8. Web ↔ Mobile — two UIs, one brain (Oct 2026, D-52)
The phone apps are **native** (`mobile/`, Expo/React Native), not the web in a wrapper. Both UIs call the same API, so
data, plans, conversations and documents are shared instantly.

**Runtime flow on the phone:** launch → splash → `AuthProvider` reads tokens from the keychain/keystore →
`GET /user/me` → gate: welcome/login → onboarding (3 steps) → tabs. Every screen uses `useApi(path)` (cached GET,
pull-to-refresh) and re-fetches when any write calls `notifyDataChanged()`. Uploads: system file picker → base64 →
`POST /files/parse` (statement / holdings / capital_gains / text) → the same confirm-then-save endpoints as the web
(`/records`, `/statements/analyze`, `/insurance/policies`, `/documents`). Voice: record (expo-audio, metering VAD) →
`/voice/stt` → `/qa/conversations` (mode voice) → actions run (navigate/guide/refresh) → `/voice/tts` mp3 plays →
listen again. Hindi: `<Txt>` strings go through `/i18n/translate` in batches and are cached on the device.

**When you add a web feature:** put the logic in `server/` (both apps benefit), then add the native screen in
`mobile/app/` using the kit in `mobile/src/components/ui.tsx`. Run `cd mobile && npx tsc --noEmit`.

**Releasing:** `eas build -p android|ios --profile production` → `eas submit`. Bump nothing by hand (EAS auto-increments).

**Markets (D-54):** web/mobile `GET /market?lang=` → `getMarketPage` loads profile + open dreams → `MARKET_FACTS`
(official table) → `buildImpacts(profile, facts, dreams)` (rupee effects) → `fetchNews(lang)` (PIB + any enabled
licensed sources, 15-min cache) → `personaliseNews` (theme, For-you, why-it-matters) → `{facts, impacts, news,
sources, …}`. *(superseded by D-86/D-87)* ~~Monthly chore: edit `marketFacts.ts` and push~~ → now load new figures on **/admin** (or
`POST /v1/cron/market-facts`) after each CPI release (~12th) and RBI policy meeting; no deploy.

**Dream drafts (D-61):** `/qa` message → load `conversations.pending_dream` → cancel? (`isCancel`, a bare "no" only if we
just asked to add) → confirm? (`isConfirm`: explicit "add it", or a bare "yes" only after our "Shall I add it?") →
`autopilot.saveDream` (dup check, plan goal limit, insert goal, `brain_activity`, `scheduleBrainTick`) → reply says it
was saved, `data_changed: true` → clients refresh. Otherwise `updateDraft` (amount via `parseRupees` with years stripped,
date via `parseMonths`) or `startDraft` (`detectDream` / goal intent) → `brainAfford` verdict → `draftNote` tells the AI to
ask only what's missing, then "Shall I add it to your dreams?" (never claim it saved) → when nothing is missing the reply
carries `proposedAction {kind:'add_dream', confirmText}` → web ChatPanel / VoiceMode / mobile Ask show "Yes, add it" /
"Change something". Landing/onboarding captures still save directly.

**Voice provider routing (Nov 2026)** *(superseded by D-81 — see §8c)*: TTS `POST /voice/tts` → Hindi: Sarvam Bulbul v3 (`ritu`) if `SARVAM_API_KEY`, else
ElevenLabs (auto-picked Hindi library voice) → English: ElevenLabs Multilingual v2 ("Sarah") → else 503 and the device
voice; results LRU-cached by text hash. STT `POST /voice/stt` → ElevenLabs Scribe v2 if `ELEVENLABS_API_KEY` → else Sarvam
saaras:v4 → v3 → saarika:v2.5 (`language_code=unknown`) → else 503 and the client uses the device recogniser
(`serverSttBroken` flag after a failure). Cost per reply ≈ ₹2.7 EN / ₹1.0 HI (D-67).

**Markets deck (D-59):** `getMarketPage` → `buildDeck(facts, impacts, news, lang)` → `deck[]` pamphlets (front = fact/news,
back = personal meaning + CTA + publisher link) → web `FlipDeck.tsx` / mobile `FlipDeck.tsx`.

**Money Quest (D-60):** Actions page orders actions (done by `completed_at`, then open by priority/impact) → `LevelMap`
(5 levels per world, stars, current pin, XP = score points) → "Mark done" → confetti + "Level up!" (client-only; rewards added by D-85 — see §8c).

**Funnel tracking (D-69):** `POST /auth/otp/verify` or `/auth/email/verify` → new user → `trackFirst('signup')`; every login →
`track('login')` · `POST /goals` and `autopilot.saveDream` (chat/voice/landing capture) → `trackFirst('first_dream')` +
`track('dream_added')` · `PATCH /actions/:id {status:'done'}` and `POST /actions/:id/complete` → `trackFirst('first_move_done')`
+ `track('move_done')` → rows in `product_events` (fire-and-forget). Report: `GET /v1/cron/funnel?days=90` with
`x-cron-key` → `loadFunnel` → `computeFunnel` (cohort = users with a signup row; demo personas excluded).

---

## 8b. Growth pack flows (D-73, Dec 2026)
- **Quick onboarding:** `/onboarding` → PATCH `/user/me` (name, age, work) + consent → GET `/user/me` (segment → dream order) → PATCH take-home + `/user/profile/assets` monthly_expenses → POST `/goals` (allowed unpaid) → GET `/brain` (allowed unpaid) → reveal (monthly, weekly, status, loanMix) → `/plans?from=onboarding` → subscribe / work-email → `/dashboard`.
- **Paywall:** feature request → `requirePaid` (JWT decode → `accessFor` cached 20 s) → 402 → web `api.ts` → `/plans?required=1`; app layout also redirects when `/user/me.access.active` is false. Mobile: 402 → `setPaymentRequiredHandler` → `refreshMe` → gate shows `paywall`.
- **Subscribe:** POST `/billing/subscribe` → price after employer discount → sandbox: active + invoice now; live: Razorpay subscription (`offer_id` for employer discount) → `checkout_url` → webhook `subscription.activated/charged` → active + period end + invoice; halted/cancelled → paused/cancelled.
- **Employer:** POST `/billing/work-email/send` (domain must match `employers.domains`, not free mail) → OTP (purpose `work`) → `/verify` → `users.employer_id` → sponsored: claim a seat atomically → `access_until` +365 d; else discount applies on `/billing/plans` + subscribe.
- **Weekly check-in:** GET `/checkin` (week = Monday IST; goals from `runBrain` with weekly = allocated×12/52) → POST {saved, amount, goal_id} → undo last answer's amount, add new to `goals.current_amount` → upsert `weekly_checkins` → mark reminder read → brain tick. Cron: Friday+ `remindCheckin` → `notifications` (`checkin:<week>`).
- **Share:** POST `/share/plan` → `runBrain` item → snapshot (first name, dream, amount, date, monthly, progress) → `plan_shares` token → text + wa.me URL → reader opens `/share?t=` → GET `/public/share/:token` (views++) → "Get NeoDreams".
- **Loan mix:** `runBrain` → for each real plan item `loanMix(goal, item, map)` → category by goal type/name → own share saved by target date + EMI vs take-home.

## 8c. December 2026 flows (D-80 … D-93)
- **Plans + limits (D-80/D-84):** `GET /billing/plans` → `config.PLANS` (Plan ₹249/mo · ₹1,999/yr · 60 questions · 20 doc reads ·
  no voice; Pro ₹399/mo · ₹3,499/yr · voice 200 replies · 1,000 questions · 100 doc reads; Student ₹100/mo · ₹799/yr, college
  email) + `usage`, `annual_saving`, `guarantee_days`. Every metered call → `entitlements.useQuota(user, kind)` → row in
  `usage_counters (user, YYYY-MM, chat|doc|voice)`; cap = plan limit + `bonus` (rewards) → over cap: `/qa` upgrade reply,
  `/records|/insurance/ai-extract` → `available:false, error:'plan_limit'` (client falls back to the plain parser), `/voice/*`
  → 403 `plan_feature` unless Pro (or a Pro-week perk, `users.pro_perk_until`). A failed AI document read is refunded (`refundQuota`).
- **Voice v2 (D-81):** client records → `POST /voice/stt` (Sarvam Saaras v4 `codemix` + keyterms → fallbacks) → `/qa {mode:'voice'}`
  (Haiku, `VOICE_STYLE`, `reply_style` en/hi/mix) → client `splitForSpeech` → `POST /voice/tts` per sentence (Sarvam Bulbul
  v4 Flash, voice by `sarvamVoiceFor`), 2 clips prefetched → plays; web `watchBargeIn` stops playback if the user talks.
- **Logo + loading (D-82/D-83):** `brand/logo/build_logo.py` → every icon + `brandMark.ts` (web/mobile). Login →
  `resetGreeting()` → `/dashboard` → `WelcomeSplash` (greeting + `AnimatedLogo` intro → loader) stays until the Overview
  calls `markOverviewReady()` (data + 3D chunk painted; min 1.6 s, max 7 s). Other pages: deferred `LoadingScreen` gauge.
- **Rewards (D-85):** "Mark done" (`PATCH /actions/:id` or `POST /actions/:id/complete`) → `rewards.syncRewards(user)` → for each
  newly cleared level `drawReward(level, seed)` (golden every 5th) → `rewards` row (status new, expires 30 d) → response
  `rewards_new` → web/mobile open the scratch modal. Scratch → `POST /rewards/:id/scratch` → perk applied
  (`addQuotaBonus` → `usage_counters.bonus`, or `pro_perk_until` +7 d, ≤1/month) or badge/coupon revealed →
  `POST /rewards/:id/use` for coupons. `/rewards` page = `GET /rewards` (cards, badges, levels, next golden).
- **Markets daily (D-86):** boot + every 30 min → `ensureFresh()` → after 06:00 IST and not yet refreshed today →
  `refreshMarket()` → `fetchNews(en|hi, force)` → insert new links into `market_news` (`first_seen`), prune > 21 d →
  `market_refresh` row → `loadFacts()` (DB `market_facts` merged over code defaults if as recent). All sources failed →
  retry after 15 min. Page: `GET /market` → `storedNews` + facts → deck (`fresh` = first seen < 24 h, `stale` = past
  `nextDue`) + `refreshedAt/nextRefresh/newToday`; clients refetch on focus / hourly.
- **Admin + daily job (D-87/D-88):** `/admin` → key → `GET /cron/ping` → saved (30 days on this device, or tab only) →
  forms call `POST /cron/market-facts`, `POST /cron/market`, `POST /cron/run`, `GET /cron/funnel`, `GET /cron/market`
  (constant-time key check, 60 calls/15 min/IP). GitHub Action 01:30 UTC → `POST /cron/run` → re-plan dreams, alerts,
  digests (email/push once), Friday check-in reminders, Markets refresh. Staff access later = per-person accounts (D-88).
- **Knowledge base (D-89):** server start → `seedGlobalKnowledge(KB)` (insert new titles, refresh changed content) →
  Ask Neo `retrieve()` → all-words match, else any-word ranked match → top 6 docs into the prompt.
- **Glyphs (D-91):** `python3 brand/glyphs/build_glyphs.py .` → `web|mobile/src/lib/glyphs.ts` (paths + palette) →
  `<Glyph name size tone>` renders ink outline + off-register colour body (web `components/Glyph.tsx`, mobile same name).
  Data maps (dream picks, record types, insurance categories, autopilot feed kinds, walkthrough) store glyph names, not emoji.
- **Money Quest v3 (D-91):** `/actions` → `buildLevels(actions)` (`lib/questWorlds.ts`) → world scenes per 5 levels → "You are
  here" pill on the current level. Mark done → `celebrate` +1 → Lottie `levelup` burst (world finished → `confetti`) → scratch
  card from `rewards_new`. Lottie JSON from `brand/lottie/build_lottie.py` → `web/public/lottie/*.json` (fetched lazily) and
  `mobile/assets/lottie/*.json` (bundled).
- **Invest advisor preview (D-92):** `GET /invest` returns `advisorDemo` (`advisorEnabled(mobile)`) → web/mobile show
  `InvestAdvisor` instead of the education page (toggle back available) → `GET /invest/advisor` → `buildAdvisorPlan(profile,
  goals)` → connect: `POST /invest/advisor/connect {brokerId}` (simulated consent result) → basket → `POST /invest/advisor/orders
  {brokerId, basket[]}` → `simulateOrders` slips. Nothing is stored; no real broker call.
- **First-run tour (D-93):** app shell loads `/user/me` → `Walkthrough ready` (paid/demo) → no `neodreams_tour_v2` flag (or
  `?welcome=1`) → after the splash, intro → each step `router.push(href)` → finds `[data-tour=…]` (page target first, then the
  nav item) → spotlight box + card follow resize/scroll → finish → flag saved → `/goals` or `/actions`. Mobile: root layout
  `<FirstRunTour enabled={inApp}>` → SecureStore flag → modal deck; "Show me" saves the flag and opens the route.

## 9. Future flows (fill in as built)
- **AIS/26AS JSON import & reconciliation** → new parser → merge into `tax_data` → same recalc loop.
- **ERI e-filing** → after registration, `/file/self` guide → in-app one-click submit.
- ~~AMFI MFD investing~~ (dropped, D-76) → after SEBI RIA: Invest "start" → **direct-plan** order (e.g. BSE StAR MF / execution partner) instead of "mark started"; no commissions.
- **Insurance (D-76)** → education + needs check + compare → user buys on the insurer's own site (no commission, no in-app sale).
- **Live bank data (AA/FIU)** → replace statement upload with consented AA pull → same de-dup import.
- **Automatic data tie-ups (D-71 direction)** → MF Central/RTAs + **broker APIs** (holdings, capital gains, investment reports), ERI (AIS/26AS), payroll/HRMS (payslips, Form 16), insurers/repositories, DigiLocker → each writes into the same `monthly_records` / `documents` / `insurance_policies` / `tax_data` stores → CA requests and the ITR pack fill themselves with no user upload.
- ~~Hard paywall~~ done (D-73 `requirePaid` + D-80 per-plan limits).
- **Admin team accounts (D-88)** → admin email-OTP login → `admin_users` role check (owner/editor/viewer) on each admin route → `admin_audit` row per action.
- **Real brand coupons (D-85)** → bought/partnered coupons loaded as `coupon` rewards (marketing cost; lawyer checks promotion terms).
