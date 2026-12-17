# NeoDreams — Project Context & Long-Term Memory

> Single source of truth for the NeoDreams project. Read this first before working on the codebase.
> Keep it updated when architecture, features, deployment, branding, or compliance decisions change.

Last updated: **15 Dec 2026** (Dec: **D-100** — smaller scratch-card perks; part-done moves (`target_amount`/`progress_amount`, gold ring on the level); moves refresh after every update; **Plan gets 5 voice replies/month** (was 10 on 15 Dec) (Pro 200) with a countdown; usage-aware **Pro nudges** (`ProNudge`); **CA desk v2** — email login, 3 demo CAs, first-login brief, practice dashboard, stages, private notes, **Nudge** (alert + push + pop-up), what-if tax, reports (`services/caWorkspace.ts`, `db/caDemo.ts`, web `components/ca/CaKit.tsx`); **D-99 mobile parity** — every web feature has a native screen: rent/80G/net-worth PDFs (`expo-print`), Tax slabs + confidence + File-my-ITR tab with `ItrDocPrep`, PolicyHelp, Settings loans/invoices/AA revoke, native legal pages (`src/lib/legalText.ts`), mobile launch intro `LaunchIntro.tsx`, `Num` shrinks to fit; only the CA portal + plan purchase stay web-only; **D-98 Overview launch intro** — orb full-screen, dreams fly in one by one, show their name ~1 s, clip onto the rings with a core "gulp", one spin, shrink into the hero, headline + numbers pop with one shine (`BrainScene` `intro`/`onIntroDone`, once per app-open, skippable); **D-97 pricing v3 + model v3.1** — Plan ₹299/mo (shown ₹350 → ₹299 launch price) or ₹2,268/yr (₹189/mo), Pro ₹499/mo or ₹4,200/yr (₹350/mo); Pro = gold "Premium" card with sheen + "Only in Pro" list; model v3.1: 30%→15% store fee, stage-based contingency 15%→8%, RIA Nov 2027, seed ₹7.5 Cr @ ₹26 Cr pre Mar 2028, pre-seed still ₹2 Cr @ ₹13 Cr cap; **D-96 lean funding plan v3** — ₹2 Cr pre-seed iSAFE at ₹13 Cr cap (≤15.4%) + ₹7 Cr seed Jul 2028 at ₹32 Cr pre, ₹9 Cr total, founders 62.4%, founder ₹60k→₹1.2L, MacBook Air, insurance arm removed, harder retention; model `NeoDreams-Financial-Model-v3.xlsx` + deck `NeoDreams-Investor-Deck-v3.pptx` + doc; **D-95 pricing clarity** — "Not included" list on every plan card, Compare bridge + Plan-vs-Pro pop-up (web + mobile), yearly explained as a lower price paid up front (no "months free"); **D-94 dog mascot removed** — Neo is only the green orb (AI buddy); quest map uses a "You are here" pill; tour intro/outro show the orb; **D-93 new first-run tour** — Neo intro → 10 chapters → confetti finish, one content file `lib/tourSteps.ts` (web + mobile, EN/HI); web spotlights `data-tour` targets page by page, mobile = swipeable deck with "Show me"; replay in Settings (`startTour()`); **D-91 NeoDreams Glyphs** — our own emoji set (`brand/glyphs/build_glyphs.py` → `<Glyph>`/`<GlyphTile>` web + mobile; NO OS emoji in the UI, BRAND.md §8) + **Money Quest v3** (worlds Safety Net → Protection → Tax Saver → Wealth Builder → Financial Freedom, painted scenes, our own Lottie burst/confetti/coin via `lottie-react`/`lottie-react-native`, drag/swipe/long-press gestures); **D-92 Invest advisor PREVIEW** for demo accounts / `INVEST_ADVISOR_DEMO=on` — real direct-plan funds, rupee gaps, goal funding, projections, made-up brokers + simulated orders (`services/investAdvisor.ts`, `GET /invest/advisor`); **phone overflow fix** (web `main` `min-w-0`, tables scroll, native `Txt` shrinks); **contact email = contact@neodreams.in** (support + grievance on web/mobile via `BRAND`; server emails send from noreply@ with `reply_to` contact@, env `EMAIL_REPLY_TO`); **voice first-turn fix** (mic warm-up, chime no longer counted as speech, send audio when the meter can't read, one silent retry); **D-90 revised funding plan** — ₹3 Cr pre-seed iSAFE (₹13 Cr cap) + ₹11 Cr seed (Jul 2028), realistic salaries/fees, ₹60L ring-fenced (RIA deposit + optional IRDAI corporate-agent subsidiary), cash-flow positive Oct 2031; model `NeoDreams-Financial-Model-v2.xlsx`; **D-89 Ask Neo knowledge base** lives in `server/src/db/knowledge.ts` and syncs itself on every deploy (no `npm run seed` needed) + 5 app-help docs (plans/limits, AI reads, rewards, Markets, check-in/share) + any-word retrieval fallback; **D-88 admin access policy** — never share `CRON_SECRET` with staff; per-person admin accounts with roles + audit log when the first staff member needs it (deferred); admin page remembers the device for 30 days; **D-87 admin page** `/admin` (unlock with `CRON_SECRET`: market figures, news refresh, run daily job, funnel) + **daily job via GitHub Action** `.github/workflows/daily-cron.yml` (07:00 IST); **D-86 Markets refresh daily** at 06:00 IST — stored headlines + "New" badges, facts loadable via `POST /v1/cron/market-facts`; **D-85 Money Quest rewards** — scratch card per level cleared, golden card + badge per world, perks (AI reads/chats, Pro 7 days) + sample coupons for demos, `/rewards`; **D-84** Plan doc reads 20; **D-83 logo animation** — `brand/logo/animation/` (Lottie/SVG/MP4/GIF) + web `AnimatedLogo` / mobile `AnimatedBrandMark`; **D-82 logo LOCKED** — rising bars + spark, exact colours/geometry in `brand/BRAND.md` (HARD RULE), one generator `brand/logo/build_logo.py` → all icons + `brandMark.ts`; **D-81 voice on Sarvam for EN/HI/Hinglish** (Bulbul v4 Flash + Saaras v4 codemix, sentence-pipelined playback, barge-in on web); **D-80 pricing v2 live** — Plan/Pro/Student, decoy pricing cards, plan limits enforced; **domain moved to neodreams.in** (§7); **D-78 rebrand to NeoDreams** — every screen, email, AI prompt, doc and file renamed; AI/mascot = **Neo** ("Ask Neo"); bundle id `in.neodreams.app`; domain still paywatch.in (`lib/brand.ts`); old images in `archive/old-brand/`; **D-77** investor-day plan + pricing v2 proposal; **D-74 demo refresh + full E2E** — new default demo Riya, demo picker, full wipe on every demo login, `scripts/e2e.ts` (~3,000 checks), fixes: /v1/cron + public share + webhook were shadowed by /v1 routers, rent counted as spending, advance-tax date, salaried TDS wording, score with no spending data;  **D-73 growth pack** — quick onboarding, weekly check-in, save + loan plans, WhatsApp plan share, **paid from day 1** + employer package, segment push; Nov: plain-language Tax page (D-70), CA requests fulfilled by NeoDreams + CA alerts + ITR pack zip (D-71); Markets flip deck, reply visuals, AI cost/model discipline, reply-language rules,
Sarvam voice, dream drafts (talk-through before save), Money Quest level map, guide pop-up close; **company incorporation
underway as Neodream Technologies Pvt Ltd** (§12); unbranded survey campaign; final-year-project registration; voice cost
analysis). Oct 2026: vision shift to the **Money Brain / dreams-first** product; brain engine built;
email-OTP login + demo login; Supabase RLS lockdown; mentor sessions with Upendra Namburi & Ellen van Andel; canvases;
promo video. **Companion docs: `STRATEGY.md` (vision, canvases, journeys, lifecycle economics, action plan — READ
FIRST for "what are we doing and why"), `WORKFLOW.md` (runtime flow per feature) and `DECISIONS.md` (why we chose what
we chose, D-01…D-104). Keep all four updated. Company / brand / outreach / founder admin = §12.**

**Vision (Oct 2026 — supersedes "CFO in your pocket" as the lead message):** NeoDreams is **one money brain that turns
every dream into a plan** — it quietly handles tax, insurance and investing in the background so the user can focus on
the life they want (a trip, a café, parents' health, a gol gappa). Primary persona **"Daisy": 22–30 first earners,
small-town & metro, phone-first, no advisor.** **D-103 (17 Dec): target widened to aspiring earners ₹15k–60k a month, any age — Daisy is one face of it.** Closest competitors: **FOLO** (net-worth tracker, family sharing) and
**Jumpp** (Finvasia×YES Bank AI super-app: bank/trade/pay, Hindi voice); substitute = CA/advisor. Line: *"FOLO shows what
you have, Jumpp helps you transact — NeoDreams tells you what to do next to get the life you want."* Canvases live in
`NeoDreams-Business-Canvases.html` (all three; the old PNG exports with the PayWatch-era name are in `archive/old-brand/` —
re-export from the HTML when needed), plus `NeoDreams-Homework-Value-Proposition-Competition.docx`,
`NeoDreams-Vision-OnePager.docx`; promo videos are archived (old name on screen) — remake from `video-assets/source`.

**Business status (Aug 2026):** NeoDreams is **incubated at the MAHE Innovation Centre** (mentor: Dr. Mathew
Peter / Dr. Mohammed Zuber) and has been **accepted into the XElevate Super Accelerator Program — Cohort 3**
(60% scholarship, net fee ₹50,000; program focus = validation → adoption → scale → investor-readiness).
Founder: Yash Saini (solo build). **First hire: a Market & User Research intern (Vighnesh, task-based,
₹8–10k/mo merit stipend, started 22 Aug 2026)** — inducted via the IC (IC registers the intern + issues the
internship letter on the founder's recommendation, since the company isn't incorporated yet). **Company (Nov 2026 decision, details §12):** incorporating **Neodream Technologies Private Limited** (backup name
Neobud Technologies Pvt Ltd) in **Haryana** through the **family CA** (not an online incorporator). Directors: Yash +
father **Mr. Dayanand Saini**; shareholding **99 : 1**; authorised ₹10,00,000 / paid-up ₹1,00,000 (₹10 shares). Product
**rebranded to "NeoDreams" on 4 Dec 2026 (D-78; formerly PayWatch)** — app, docs and code all say NeoDreams, and the AI
assistant/mascot is **Neo** ("Ask Neo"). **Domain (6 Dec 2026): neodreams.in** (+ neodream.in, www.* and the old paywatch.in all 308-redirect to it); API
**api.neodreams.in** (api.paywatch.in kept as a Railway alias for old clients). Settings: `web/src/lib/brand.ts`,
`mobile/src/lib/brand.ts`, server `APP_URL`/`EMAIL_FROM`/`CORS_ORIGIN`, Vercel `NEXT_PUBLIC_API_URL` (§7). **Trademark:** file "NeoDreams"
(classes 9/36/42) in the company's name right after incorporation; Neodream Technologies Pvt Ltd name approved by CRC/MCA.
Surveys stayed unbranded. Public LinkedIn launch held until trademark +
traction. Not yet incorporated, no live users/revenue — prototype stage (TRL 7), moving to validation +
commercialisation. Tagline (current app): **"Every dream, a plan."** **College:** the startup is Yash's **final-year
project** (startup-as-FYP route mentioned by Dr. Zuber), with **Dr. Suhas Prabhu** as project mentor (agreed); request
mailed to Dr. Mathew Peter at the IC.
**Oct 2026 update:** mentors — **Upendra Namburi** (XElevate expert; "be bold, think 50 years ahead, build deep
personas from real interviews, delight > features, become headless/everywhere") and **Ellen van Andel** (TU Delft VPC /
BMC / Blue Ocean sessions). Research assets: Vighnesh's Task 1 (empathy maps, 20 conversations + 49 surveys), Task 3
(56 interviews: WTP — ₹999/yr most-picked; only ~10% pay without a trial; trust is the barrier), Task 4 (verification
form + TAM/SAM/SOM + tester cohort), **Task 5 "Finding Daisy"** (re-mine Tasks 1/3/4 + 8 deep follow-ups → persona pages
+ combined Daisy, due 31 Oct). Market anchor: 7+ crore ITRs filed AY 2025-26. **Operating rule from now: build the
product to launch-ready behind integration seams; research is time-boxed and feeds the product weekly (see STRATEGY.md).**
Non-code deliverables live in the project root: `NeoDreams-Detailed-Deck.pptx/pdf` (self-explanatory investor/
mentor deck), `NeoDreams-Pitch-Deck.pptx`, `NeoDreams-Poster-Canva.pptx`, `NeoDreams-Hiring-Poster.pptx` (intern recruiting; the old
image/PDF exports are in `archive/old-brand/`),
`NeoDreams-Insurance-Partnership-Brief.md`. **Defensibility framing (from research):** PFM apps die from
*tracking, not acting* — NeoDreams' guidance/action layer + moving score is the antidote; monetisation was once framed as
distribution (insurance + MF commission) — **superseded Dec 2026 by D-76: subscription-only revenue, no commissions ever** (we will be a SEBI RIA giving personalised advice).

> **BRAND RULE (D-82, hard): the logo and its colours are locked.** Read `brand/BRAND.md` before touching anything with the
> logo. Draw it only via `web/src/components/Logo.tsx` / `mobile/src/components/BrandMark.tsx` (from the generated
> `brandMark.ts`) or the files in `brand/logo/`. Never redraw, recolour, fade or restyle it. To change it: edit
> `brand/logo/build_logo.py`, re-run it, log a new decision. Tile #0B2F2A · bars #2C7E6C/#3FA991/#4ECCAE · spark #4ECCAE.
> Logo motion = `<AnimatedLogo />` (web) / `<AnimatedBrandMark />` (mobile) or `brand/logo/animation/` files (D-83).
> New screens follow BRAND.md §7 (continuous corners, iOS easing, press scale, 44 pt targets, tinted shadows).
> **D-91: no OS emoji anywhere in the UI** — use `<Glyph name="…" />` (web/mobile) from the generated set; add new glyphs in
> `brand/glyphs/build_glyphs.py` (BRAND.md §8). **D-94: Neo = the green orb only (our AI buddy) — no character/mascot art anywhere** (`<NeoOrb />` web, `<Orb />` mobile); game animations = `brand/lottie/build_lottie.py`.

---

## 1. What NeoDreams is

NeoDreams (formerly PayWatch, and before that "Personal CFO") is **India's personal-finance operating system** — one app that
knows a user's full financial picture (income, spending, savings, investments, loans, insurance, taxes)
and tells them exactly what to do next, in beginner-friendly language. The hero feature is **Ask your
CFO** — an AI advisor grounded in the user's own numbers (surfaced front-and-centre in nav + dashboard +
landing).

**Positioning on CAs (important — do NOT drift back to "replace your CA"):** NeoDreams is an always-on
financial **CFO** that **works alongside** the user's Chartered Accountant and advisor — it never claims
to replace them. We give individuals a private CFO for everyday money decisions AND make a CA's job faster
(CA-ready packs, computed returns, organised documents). Audits/certifications still legally need a CA
(see §8). Framing: "helps your CA now, may reduce the need over time" — never "no CA needed".

**Positioning / value ladder:**
- One-time hook (free/cheap): Money Health Score + "what to invest in" plan.
- Subscription (the recurring value): proactive Alerts, monthly briefing, year-round Tax Copilot,
  guided ITR filing, spending watchdog, goal autopilot, document vault.

**Pricing (restructured Jul 2026 — Family plan REMOVED, it was never built):** three columns with
psychology — **Free ₹0** (anchor: Money Health Score + a taste), **Starter ₹199/mo** (was ₹349 struck),
**CFO ₹499/mo** (was ₹799 struck, "Most popular"). Charm prices + struck "regular" (`regular` field in
`config.PLANS`, surfaced as `regular_price` from `/billing/plans`) create the launch-discount illusion.
Plan keys stay `starter`/`cfo` (DB CHECK still lists `family` for back-compat; migrate any existing rows
with `UPDATE users SET plan='cfo' WHERE plan='family';` since `PLANS['family']` no longer exists).
**Dec 2026 (D-97) — CURRENT PRICES, supersede D-80's:** Plan ₹299/mo (`launchRegularMonthly` 35000 → UI shows ~~₹350~~ ₹299 "launch price" — must stay a REAL later price, CCPA) or ₹2,268/yr (₹189/mo); Pro ₹499/mo or ₹4,200/yr (₹350/mo); Student unchanged. `/billing/plans` adds `launch_regular_monthly`. Pro card = `.pw-gold-card` (web) / `GoldCard` (mobile `app/plans.tsx`) with a sheen, lists `plus` ("Only in Pro") then "Also included". New Razorpay plan IDs needed for the new amounts.
**Dec 2026 (D-80) — plan structure and limits (prices superseded by D-97):** `config.PLANS` = `plan` ₹249/mo · ₹1,999/yr (**D-100: 5 voice replies/month**, was none;
60 Ask Neo questions + 20 AI doc reads/month — raised from 10 on 7 Dec 2026), `pro` ₹399/mo · ₹3,499/yr (voice assistant EN/HI up to 200 replies, 1,000
questions, 100 doc reads), `student` ₹100/mo · ₹799/yr (college-email OTP via `/billing/student-email/send|verify`,
`users.student_email/student_verified_until`, 1 yr; 40 questions, 5 doc reads, 5 dreams). Enterprise = per-seat quote
(mailto). Old keys auto-migrate (starter→plan, cfo/family→pro; `asPlanKey()`). Limits: `services/entitlements.ts`
(`planFor`, `useQuota`, `refundQuota`, `usageSummary`, `featurePlan`) + table `usage_counters (user_id, period YYYY-MM, kind
chat|doc|voice)`; `/qa` counts chat (voice mode → 403 `plan_feature` unless Pro), `/records/ai-extract` +
`/insurance/ai-extract` count doc reads (over cap → `available:false, error:'plan_limit'` → client parser), `/voice/tts|stt`
need Pro (`/voice/status.allowed`). Demo + `PAYWALL=off` → Pro; sponsored/granted seats → Plan. `GET /billing/usage`;
`/billing/plans` returns limits, `annual_saving`, `student`, `usage`, `guarantee_days`. UI: shared
`web/src/components/PricingCards.tsx` + `lib/pricing.ts` (landing `#pricing` + `/plans`): decoy layout — yearly default
("save 33%"; D-95: never "4 months free" — yearly is explained as "charged once for 12 months, you save ₹989 ≈ 4 months' worth"),
Pro | Plan ★ | Enterprise, Student toggle, CA anchor, guarantee/GST/cancel line; every card lists **Not included**; a **Compare** bridge
between Plan and Pro opens a side-by-side pop-up (`COMPARE_ROWS` in `lib/pricing.ts`; mobile `lib/planCompare.ts` + Sheet on `app/plans.tsx`, no prices). Segment push → `plan`
(students → `student`), never Pro. Mobile `app/plans.tsx` = features + usage, no prices/links; voice modal shows a Pro lock.
Razorpay env per plan: `RAZORPAY_PLAN_PLAN_MONTHLY/_ANNUAL`, `RAZORPAY_PLAN_PRO_*`, `RAZORPAY_PLAN_STUDENT_*`.
**Dec 2026 (D-73) — paid from day 1, no free tier, no trial (still true; prices below superseded by D-80).** `config.PLANS`: **Starter ₹99/mo or ₹799/yr**, **CFO ₹199/mo or ₹1,599/yr** (annual is its own price; struck "regular" prices removed — CCPA dark-pattern rules). Hard paywall: `middleware/auth.requirePaid` in front of every feature router → 402; open = auth, `/user/me` + profile, billing, compliance, i18n, public share; onboarding preview may call `GET /brain`, `POST/GET /goals`, price guide. Access (`services/access.ts` `decideAccess`): running/cancelled-but-paid subscription, employer-sponsored seat or granted access (`users.access_until`), demo personas (+9190000000…). `PAYWALL=off` disables. **Employer package:** `employers` table (domains, discount_pct, sponsored + seats, razorpay_offer_id); users verify a work email (`/billing/work-email/send|verify`, OTP purpose `work`) → sponsored seat (1 yr access) or employee price; admin via cron key (`POST /v1/cron/employers`, `POST /v1/cron/grant-access`). Razorpay live: webhook `POST /v1/billing/webhook` (HMAC `RAZORPAY_WEBHOOK_SECRET`) activates/extends/stops; plan IDs `RAZORPAY_PLAN_<PLAN>_<CYCLE>`. Mobile shows an informational paywall (`app/paywall.tsx`, no buy link — store rules; IAP/Play Billing needed before store launch). Old note: **Nov 2026 (D-68): these prices are under review** — survey says people expect ~₹600–1,000/yr and want a trial first;
next step is a real-money test of a 30-day free trial then ~₹99/month vs ~₹799/year. `config.PLANS` not changed yet.
**Research findings:** STRATEGY.md §10 (first customer = working 22–30s; hooks = dream progress, weekly check-in, alerts).

**Regulatory lane (critical — never drift):** NeoDreams is a **financial education, organisation and
tax-preparation** tool. It is **NOT** a SEBI-registered Investment Adviser and never recommends a
specific stock, mutual-fund scheme or product — only asset-class / fund-**category** guidance. For tax
it *prepares and computes* returns and guides self-filing; it is not a CA. See §8 for the legal limits
(ERI for one-click e-filing; audits/certifications legally need a CA).
**Dec 2026 (D-76): REVENUE = SUBSCRIPTION ONLY.** NeoDreams will give personalised advice as a SEBI RIA, so it takes **no
commissions, referral fees or partner payouts of any kind** (insurance, MF trail, broker referral, lending) — not even through
a group company. Investments → **direct plans only**; insurance → education + compare, then the user buys on the insurer's
own site (no commission). The AMFI-ARN distributor path and the IRDAI corporate-agent / commission-earning partner model in
§8 are **dropped**. Partners we PAY for data (AA via TSP, Kite, CASParser, smallcase, Keka, DigiLocker, ERI) are fine.
**Until the RIA registration is granted, the app stays in the education lane below.**
**Nov 2026 (D-72): we intend to register as a SEBI Investment Adviser (RIA) before commercial launch / partner deals.**
Until registered, the education-only lane above stays exactly as is (app copy keeps "not a SEBI-registered Investment
Adviser" because it is true today). Docs say "not yet SEBI-registered; applying for RIA before commercial launch".
After registration SEBI requires **client-level segregation**: the same client can't get both advice and
commission-earning distribution from us or any group company → each user is either an advisory client (fee, direct plans,
no partner commissions) or a distribution client (no personalised advice). Revenue model must pick/split routes.

---

## 2. Architecture

```
NeoDreams/
├── server/   Express + TypeScript API · PostgreSQL · port 4000
├── web/      Next.js 14 (App Router) PWA · Tailwind · port 3000
└── mobile/   Native iOS + Android app — Expo SDK 58 / React Native / expo-router (see §6)
```

- **Money stored in paise everywhere** (₹1 = 100 paise). Web `inr()` formats paise → ₹.
- **Auth (Oct 2026):** **email OTP is the primary real-user login** (`/auth/email/send|verify`, via Resend) because
  Indian SMS OTP needs TRAI DLT registration (needs an incorporated company). Only OTP-proven emails
  (`users.email_verified`) can log in; a verified login email is locked in Settings; `users.mobile` is now nullable.
  **One-tap demo** `POST /auth/demo` logs into **Riya Kapoor** (+919000000016, 25, first job in Pune — the "Daisy"
  persona; Dec 2026) or another persona via `{persona:'aarav'|'priya'|'sneha'|'arjun'|'rohan'}` (`GET /auth/demo/personas`;
  web login + mobile login show the picker). **Every demo login wipes everything the persona owns** (`personaSeed.wipePersonaData`:
  every table with a `user_id` except users/profiles/auth/audit/consents/product_events) and re-seeds profile, dreams
  (persona's own or `defaultDreams` by life stage, with goal-type inflation meta), 3 months of categorised transactions and a
  past check-in streak (this week left open). CFO plan; disable with `DEMO_LOGIN=off`; `DEMO_MOBILE` overrides the default. Mobile OTP (+91) still exists for existing/legacy accounts. JWT 15-min access + 90-day rotating refresh.
  **Security:** schema.sql ends with an idempotent block enabling RLS on every owned public table and revoking
  Supabase `anon`/`authenticated` access (the app connects as table owner, so it bypasses RLS) — keep it LAST. Tokens in `localStorage`
  (`neodreams_access` / `neodreams_refresh`). OTP is **never** returned to the client — read from Railway
  logs in dev (`424242` when `NODE_ENV!=production`; random in prod), or SMS via msg91.
- **Audiences:** working professionals AND **students (~19–23)**. `employment_type` includes `'student'`
  and **`'both'`** (salaried + owns a business — gets both salaried tax steps AND business/advance-tax guidance).
  Onboarding, score, insurance, tax and actions all adapt for students (no life-insurance pressure, no
  tax pressure below threshold, "start investing small / index funds before stocks").

---

## 3. Feature map (every tab)

Web app tabs live in `web/src/app/(app)/<tab>/page.tsx`, behind the auth layout (sidebar + mobile nav,
unread-alerts badge, native biometric lock overlay).

- **Overview** (`dashboard`) — **Ask Neo spotlight** card (suggested Qs deep-link to `/ask?q=`),
  Money Health Score gauge + 6 dimensions, monthly **briefing** card, **net-worth growth** comparison
  (do-nothing vs with-NeoDreams, 5/10/20yr toggle, **risk selector** that re-projects, step-up SIP,
  honest disclaimer), net worth summary, top actions, "Upload bank statement" CTA (AA bank-sync is
  "coming soon"). Data fetched via the **SWR cache** (`lib/api swr()`).
- **Alerts** (`alerts`) — proactive inbox (urgent/warning/info/good), mark read/dismiss.
- **Actions** (`actions`) — quantified action plan; **priority** badges + filters (status/priority/sort);
  "Mark done" → confirmation → optional "how much / into what" → writes to profile + recalcs score.
  **Money Quest (D-60):** Candy-Crush-style level map on the right (web `components/actions/LevelMap.tsx`, sticky; mobile
  `src/components/LevelMap.tsx`, horizontal path above the list). Each action = a level (done first by `completed_at`,
  then open by priority/impact); stars = done, a "You are here" pill marks the current level (no mascot, D-94), locked above; 5 levels per world (**D-91:
  Safety Net → Protection → Tax Saver → Wealth Builder → Financial Freedom**, shared `lib/questWorlds.ts`, painted scenes, Lottie
  level-up/confetti, gestures); XP bar = score points earned; tap a level → opens that
  action; completing one → confetti + "Level up!" banner. Pure client-side (no API/DB change).
  **D-100 part-done moves:** moves with a rupee ask carry `target_amount`; reporting less keeps them `in_progress` with
  `progress_amount` (`services/actions.applyProgress`) — the level shows a gold ring + %, earns part of its points, and only
  clears (and wins the card) when the total reaches the target ("Add more"). Every complete/skip re-runs `syncActions` and
  returns the fresh list + `new_rules` ("New" chip); untouched open moves are rewritten from the current profile.
  **Rewards (D-85):** redesigned as a game map (world scenery, gold-coin levels, 🎁 per level, 🏆 golden card every 5th);
  each level cleared earns a **scratch card** (`services/rewards.ts` `syncRewards` on action done → `rewards_new`; table
  `rewards`; `GET /v1/rewards`, `POST /v1/rewards/:id/scratch|use`). Prizes = small NeoDreams perks only (D-100: +1/+2 AI reads, +3/+5 chats as
  `usage_counters.bonus`, Pro 1 day — golden card +3 reads or Pro 3 days — via `users.pro_perk_until`, ≤1/month) + golden-card badges; **sample coupons** from
  made-up brands only for demo personas or `REWARD_SAMPLE_COUPONS=on`. Never cash/cashback/financial-company offers.
  Web `components/rewards/ScratchCard.tsx` + `/rewards`; mobile `src/components/ScratchCard.tsx` + `app/rewards.tsx`.
- **Net worth** (`networth`) — allocation **donut**, assets/liabilities, growth projection w/ horizon
  toggle, spending breakdown.
- **Invest** (`invest`) — **D-92: demo accounts (or `INVEST_ADVISOR_DEMO=on`) see the personal-advisor PREVIEW** (`components/invest/InvestAdvisor.tsx` / mobile `src/components/InvestAdvisor.tsx`: holdings by class → target mix with the maths → rupee gap → monthly plan in named direct funds → goals → projection → made-up broker connect + simulated orders; "see today's education view" toggle). Everyone else: SEBI-compliant: risk profile, target-mix donut, collapsible fund-category
  recommendations (each with **"I've started this → add to my data"** which bumps SIP + hides it),
  approximate amounts (`inrApprox`), **Portfolio X-ray** section (upload holdings → look-through), model
  portfolios, start steps. Section nav. (`/portfolio` route now redirects here.)
- **Your CA** (`advisor`) — connect to a Chartered Accountant: your connect code, enter a CA code,
  approve/decline requests, disconnect. Active CA → `/advisor/[id]` (messaging + document sharing). See §11.
- **Markets** (`markets`, D-54/D-59) — **"Money Wrapped" flip pamphlets**: `/market` returns `deck` (`services/marketDeck.ts`
  `buildDeck`) — one bold, theme-coloured card per fact (repo/CPI/food CPI/projection, big number + change), per news item
  (licensed sources) and per uncovered personal impact; **front = the news, tap to flip → back = what it means for you**
  (rupee impacts from the profile / personal "why it matters" + CTA + link to the publisher). For-you cards first; filter
  chips; "Flip all". Web `components/markets/FlipDeck.tsx` (CSS 3D flip, snap carousel, `pw-flip-*` in globals.css),
  mobile `src/components/FlipDeck.tsx` (Animated rotateY). Then learn (themes/basics) → sources & licences.
- **Tax** (`tax`, reworked Nov 2026, D-70) — default tab **"Your tax"** from `GET /tax/story` (`services/taxStory.ts`):
  headline number + sentence, "already saving you" (regime + deductions), "how sure is this" (estimate/partly verified/
  verified by Form 16, 26AS/AIS, payslips, interest certs), income→tax waterfall with tap-to-explain, slabs, old vs new +
  break-even deductions, top moves, **ITR pack** buttons (send to CA / download zip). Tabs: Your tax · Save more · For your
  CA · Plan ahead · File my ITR · Learn. The "For your CA" tab = the older **Full computation** section (`GET /tax/full` → `fullFiling`): comprehensive CA-usable
  breakdown across **every income head** (salary, interest, house property, dividends, business, STCG/LTCG),
  deductions, both regimes, ITR form + why, TDS reconciliation, refund/payable, downloadable for the CA.
  Then regime comparison, "how to reduce your tax", **Tax Copilot** (advance-tax timeline, proof calendar,
  harvesting, CA-ready pack), deduction tracker, calendar, docs + glossary. Section nav.
- **Prepare ITR docs** (`file`) — two paths: hand to CA, or **File it yourself** (`/file/self`): a detailed
  beginner step-by-step guide (gather docs → AIS/26AS → which ITR form (1/2/3/4 explained) → portal login →
  filing → verify against computation → pay/refund → submit & e-verify), personalised with the user's
  computed form/regime/refund. Plus the `ItrDocPrep` doc-gathering checklist.
- **Insurance** (`insurance`) — **My policies** (upload policy PDFs by category → AI reads cover/premium/issue/
  expiry/maturity/renewal dates, validates the doc + flags wrong/blurry, user confirms; encrypted store; feeds
  cover rings + score; expiry/renewal/maturity **alerts** with follow-up), **Find & compare plans** marketplace
  (`/insurance/market`), coverage **rings**, collapsible "what to get" recommendations, avoid list.
  `InsurancePolicies.tsx` component.
- **Insurance marketplace** (`insurance/market`) — CRED-style browse → compare → **in-app buy** across **all
  categories** (term/health/PA/CI/motor/home/travel). Real insurers/plans/features/claim-ratios +
  `CATEGORY_COVERAGES` + `CATEGORY_ADDONS` (motor: zero-dep/NCB-protect/engine/roadside/etc. with indicative
  prices; health/term riders) in `insuranceCatalog.ts`; `insuranceMarket.ts` ranks for the user (transparent
  score + "best fit" reasons + **indicative** premium, not a live quote). **PlanCard** = insurer monogram +
  Recommended/Best-priced badges + coverages + View-benefits expand + Select. **Checkout** (`Checkout` in the
  page) = category-aware: motor **IDV tiers** (min/std/max) + **add-on upgrades** with running total →
  **"calculating your final premium"** loader → **review** (net + 18% GST + your details + consent) → submits
  an **application** (`insurance_applications`; intent-only, no premium collected — see §8). Routes
  `/insurance/market/categories`, `/insurance/market/plans` (returns plans+coverages+addOns),
  `/insurance/applications` (list/create/withdraw). **GOING LIVE NEEDS THE CORPORATE-AGENT LICENCE — see §8.**
- **Monthly records** (`records`) — recurring monthly-upload hub (CA-requested): month picker + **24 doc
  types grouped into 8 categories** (Income & salary, Tax statements, Banking & spending, Investments, Loans,
  Deductions & tax-saving proofs, Insurance & property, Business & self-employed) — payslip, Form 16/16A,
  26AS/AIS, bank + credit-card statements, demat/MF CAS, capital gains, dividend & interest certificates,
  home/other loan certs, rent receipts, 80C/80D/NPS/80G proofs, insurance, property deeds, GST returns, P&L.
  Per-record **Remove (with confirm) + Replace**. **Strict formats**
  enforced (PDF text / Excel / CSV; images rejected for parseable docs so a blurry scan can't corrupt data).
  **AI reader** (`docAI.ts`, route `POST /records/ai-extract`): for PDF/free-form docs (contract, letter,
  payslip, Form 16, 26AS) the client extracts text → Claude identifies the doc, **validates it matches the
  expected type (flags a wrong/random upload)** and reports a `readable` flag, and extracts fields regardless
  of layout. The client also flags **blurry/scanned/low-quality PDFs with no usable text layer** before the
  AI call (near-empty extracted text → "upload a clearer file"); Claude's `readable:false` catches garbled-OCR cases. Falls back to the
  deterministic `parsePayslip`/`parseForm16` (tuned to real Indian payslips with bare-integer line items and
  Form 16 Part A/B totals) when `ANTHROPIC_API_KEY` is unset or the call fails. Tabular docs (statement/holdings/
  capital gains) stay on the structured CSV/Excel parsers. User **confirms** values before save (never trusted blindly). Payslip → annualised **tax-liability window** (slab-by-slab, both regimes, marginal +
  monthly TDS) via `/records/tax-preview`; bank statement → imports de-duped transactions; holdings → look-through
  grade. Files AES-256 encrypted; visible read-only to the connected CA. **Every upload updates the user:**
  whitelisted figures merge into `tax_data` (home-loan interest/principal, 80D, NPS, 80G, rent → feed the
  deduction tracker + tax score + Actions), the score is recalculated, and a RAG memory note is saved so
  Ask Neo stays current. A per-month **progress count** ("X of Y uploaded · Z to go") nudges more uploads.
  **Reverse-on-delete:** each record stores a `contribution` JSONB (prev tax_data values it overwrote + the
  bank-statement txn fingerprints it imported). Deleting warns the user with the exact **affected areas**
  (`affects[]` from listRecords), then restores prev tax_data (only if still the value it set — later records
  win) + removes those transactions + recalcs. (Insurance delete already auto-reverses via `syncProfileInsurance`.)
- **Statement scan** (`statement`) — client-side CSV/Excel/PDF parse → **spending dashboard**: period range,
  KPIs (in/out/net/savings rate + monthly avg), SVG **donut** of categories, flexible-vs-essential-vs-invested
  split, top merchants, largest expenses, a headline **"where you could've saved"** total + suggestions,
  recurring payments, watch-outs/positives. `statement.ts` analyser; persists de-duped txns + recalcs score.
- **Document vault** (`vault`) — store **multiple encrypted files per slot** (e.g. several rent receipts),
  each with download + **Remove (confirm)** + renewal reminders (feeds alerts). Upload recalcs score.
- **Uploads everywhere** (records, insurance, vault, ITR-prep) → server **recalculates score** + a global
  **"Profile updated" toast** (`lib/toast` + `Toaster` in app layout); every remove asks for confirmation.
  CA-thread documents are removable too (`DELETE …/documents/:docId` both sides).
- **Rent receipts** (`rent-receipts`) — generate a year of HRA receipts, print/PDF (not in nav; linked).
- **Dreams** (`goals` route, nav label "Dreams") — dreams-first planner on top of the brain: quick-pick dreams (trip,
  gadget, parents' health cover, course, emergency fund, vehicle, home, wedding, own business, **children's education,
  retirement** — added Nov 2026 from survey, D-68), priority (must-have /
  important / nice), per-dream need vs plan allocation, "done by" date (cascade), status chips, **"Make it a yes"**
  levers, virtual safety-net card, plan strip (free to plan, guilt-free money, spare cash, safety net), and the
  **"Can I afford it?"** checker (`POST /brain/afford`). Dashboard opens with **`NextMoves`** (ranked moves from `/brain`).
- **Ask Neo overlay (D-46)** — `components/assistant/{Assistant,ChatPanel,VoiceMode,Markdown}.tsx`; opens from any
  page (Talk/Type chooser → voice orb or chat side panel); `/ask` page = same ChatPanel full-page. Web language layer:
  `lib/i18n.tsx` (`LanguageProvider`, `t()`, `LanguageChooser`, `AutoTranslate`), `lib/voice.ts`, `components/Providers.tsx`;
  Settings → App language. **Overview (D-47)** = dream-first story with a three.js money brain
  (`components/overview/BrainScene.tsx`, `parts.tsx`: DreamCard/Tilt/MoneyFlow/AwayFeed/Reveal); CSS in `globals.css`
  (`pw-orb*`, `pw-voice-bg`, `pw-tilt`, `pw-rise`, `pw-stagger`, `pw-flow-path`).
- **Reply visuals (D-55)** — when a message is about a dream/purchase (named dream, captured dream, afford question,
  or "trip/car/home…" + intent words), `/qa` returns `message.visuals` (stored in `messages.visuals` JSONB): dream
  plan card, cost split, savings path (start now vs in 6 months), price tiers, afford verdict. Built by
  `brain/visuals.ts` `buildVisuals()` from the brain's own numbers (no AI call). Web `components/assistant/Visuals.tsx`
  (chat + voice), mobile `src/components/ReplyVisuals.tsx` (Ask tab + voice).
- **Ask Neo** (`ask`, RAG
  Q&A — renamed from "Ask Neo"; can **create dreams from chat — only after talking it through (D-61)**: a mentioned dream becomes a draft on the conversation (`conversations.pending_dream`, `brain/dreamDraft.ts`); the assistant asks when + how much, checks affordability (`brainAfford`), offers a one-tap "Yes, add it" card (`proposedAction.kind='add_dream'`), and saves via `autopilot.saveDream` only on a clear yes (bare yes/no count only if we just asked to add); `/qa` returns `data_changed`; topical scope guard rejects
  off-topic/abuse), **Reports**, **Plans** (pricing/subscribe), **Settings** (+ Vehicle asset field).
- **D-73 growth pack:** quick onboarding (`/onboarding`: name/age/work + consent → take-home & spend → one dream with price guide + "when" chips → plan reveal incl. save+loan → Plans; the old 3-session form lives at `/onboarding/details`; mobile `app/onboarding.tsx` same flow, marks onboarding complete only on the last tap); **weekly check-in** (`services/checkin.ts`, `weekly_checkins`, `GET/POST /v1/checkin`, streak/best/history, adds the amount to the chosen dream, Friday reminder via cron; web `components/CheckinCard.tsx` on Overview, mobile `growth.tsx` CheckinCard on Home); **save + loan plans** (`brain/loanPlan.ts`: home 20% own/8.5%/20y, education 30%/10%/7y, vehicle 20%/9%/5y, business 40%/12%/5y; EMI share of take-home incl. existing EMIs → comfortable ≤30% / tight ≤45% / too high; `PlanItem.loanMix`; planning estimate, never a loan offer); **WhatsApp share** (`services/share.ts`, `plan_shares`, `POST /v1/share/plan` → pre-drafted EN/HI text + wa.me link, public `GET /v1/public/share/:token`, web page `/share?t=`; snapshot = first name + dream name/amount/date/monthly/progress only; `BRAND` constant for the rename); **segment push** (`services/segment.ts`: student / early ≤30 / established 31+ → dream quick-pick order, filing path (CA for 31+), recommended plan; `/user/me` returns `segment` + `access`; shared picks `web|mobile src/lib/dreamPicks.ts`).
- Public: `onboarding` (quick, D-73; detailed form at `/onboarding/details`), `login` (+ **User/CA toggle**),
  landing `/`, `legal/*`. **CA portal** is separate: `/ca/login`, `/ca` (home), `/ca/client/[id]`.

---

## 4. Server (`server/src`)

- `index.ts` — app, CORS (web origins + `capacitor://localhost` / `localhost` for the native app),
  route mounting, `/v1/health`.
- `config.ts` — env config (DB, JWT, SMS/billing/AA, ANTHROPIC, EMAIL, CRON_SECRET, FCM, APP_URL).
- `db/schema.sql` — **idempotent** schema (CREATE IF NOT EXISTS, ALTER ADD COLUMN IF NOT EXISTS,
  constraint drop+re-add). `db/migrate.ts` (dev/tsx) and compiled `dist/db/migrate.js` (prod) run it.

### Services
- `score.ts` — Money Health Score: 6 weighted dimensions (savings 25 / insurance 20 / diversification 20
  / emergency 15 / debt 10 / tax 10); unavailable dims excluded + renormalised. Student/young-aware:
  insurance excluded for students & no life-cover needed when `dependents===0`; tax-efficiency excluded
  below ~₹12.75L income.
- `tax.ts` — FY2025-26 old vs new regime, deductions, HRA, `taxReductionPlan()` (beginner steps + rupee
  impact + capital-gains explainer + checklist + glossary), `taxCopilot()` (advance-tax schedule, proof
  checklist, harvesting, CA-ready pack), `marginalRate()`, `computeHraExemption()`.
- `taxFiling.ts` — **ITR engine**: `assembleFilingInputs(p)` builds complete inputs from profile + tax_data
  (all heads + TDS that uploads folded in); `fullFiling(p)` = the full computed return (used by `/tax/full`,
  the wizard prefill, and the CA overview). `prepareFiling()` picks ITR-1/2/3/4, computes full return across all
  heads (salary, interest, house property, equity STCG 20% / LTCG 12.5% over ₹1.25L, non-equity STCG@slab /
  LTCG 12.5%, business), both regimes incl. rebate/surcharge/cess. **Full set-off & carry-forward engine**
  (`computeReturn`): STCL→STCG&LTCG / LTCL→LTCG only; house-property loss ≤₹2L vs other heads; business loss
  vs non-salary heads (+ **depreciation**); brought-forward losses consumed; unused losses carried forward
  (surfaced in `carryForward` + `setOffNotes`). **Surcharge capped 15% on CG + marginal relief** near thresholds.
  Reconciles TDS + advance tax → refund/payable, flags rare audit-needs-CA case, outputs checklist + portal
  walkthrough. Heavily unit-tested (`engines.test.ts` set-off/loss/depreciation/marginal-relief cases).
- `insurancePolicies.ts` — uploaded insurance policy store (encrypted file + AI-read fields; CRUD; `syncProfileInsurance`
  rolls active policies into `profiles.insurance.term/health` so cover analysis + score update). `docAI.ts` exposes
  **`analyzeDocumentGeneric()`** (label + field guide + type options) used by every upload surface; `analyzeDocument`
  is the ITR wrapper. Insurance routes live in `insights.ts` (`/insurance/policies*`, `/insurance/ai-extract`).
  Expiry/renewal/maturity alerts: `monitor.gatherSignals` → `alerts.ts` `insuranceExpiries` (urgent ≤7d, warning ≤30d, maturity ≤60d).
- `insuranceCatalog.ts` — curated DB of **real** plans across all categories (insurer, plan, claim ratio,
  public features, `basePerLakh` for the indicative premium, insurer `buyUrl`). Educational; `verifyNote`
  surfaced in UI. `insuranceMarket.ts` — `estimatePremium()` (indicative, per category) + `rankPlans()`
  (transparent score: claim ratio + price vs cheapest + preferred-tag match → "best fit" + reasons). Routes in
  `insights.ts`: `/insurance/market/categories`, `/insurance/market/plans`.
- `insurance.ts` — 25× term rule (no life cover without dependents), health sizing, personalised
  "what to get" + "what to avoid". Student-aware.
- `investment.ts` — SEBI-compliant guidance: risk profile, target allocation, fund-**category**
  recommendations, model portfolios, monthly SIP plan. Returns `takeHome/monthlyExpenses/currentSip/surplus`
  for the clean plan card; hides categories in `assets.invest_started`. Never names a product.
- `monthlyRecords.ts` — **Monthly Records** store: encrypted file per record (Supabase Storage, `records/<user>/…`)
  + user-confirmed `extracted` JSON; `listRecords/createRecord/attachRecordFile/getRecordFile`. `tax.ts` adds
  `salaryTaxBreakdown()`/`salaryTaxComparison()` (slab bands + rebate/surcharge/cess + marginal/effective +
  monthly TDS) powering the payslip tax window.
- `holdings.ts` — **Portfolio X-ray look-through**: `analyzeHoldings()` classifies each holding (asset
  class, equity market-cap, sector for direct stocks via a built-in map) and scores true diversification
  (grade + flags). Educational only.
- `statement.ts` — bank-statement analyser. Import is **de-duplicated** by a transaction `fingerprint`
  (sha256 of date+amount+direction+desc) with a partial-unique index; re-uploads skip duplicates.
- `networth.ts` — asset/liability breakdown, allocation, `growthProjection()` — **realistic + risk-based**:
  baseline = current SIP (not full surplus), improved = 25% of take-home (step-up 10%/yr), rates 7/9/11%
  by risk (`conservative/moderate/aggressive`), nominal; returns `riskAppetite` + `assumedReturnPct`.
- `actions.ts` — rule engine ACT-001…ACT-021, each with computed `priority`. Insurance sizing shown as
  rounded ranges (`inrRange`), not false-precise figures.
- **Daily refresh (D-86):** `marketRefresh.ts` pulls all sources once a day after 06:00 IST (in-process + cron) into
  `market_news` (21 days, `first_seen` → "New"); facts override table `market_facts` via
  `curl -X POST -H "x-cron-key: $CRON_SECRET" -H 'Content-Type: application/json' -d '{"key":"cpi","value":5.8,"prev":6.09,"asOf":"2026-12-14","period":"November 2026","nextDue":"2027-01-12"}' https://api.neodreams.in/v1/cron/market-facts`;
  `POST /v1/cron/market` forces a news pull. Facts past `nextDue` show "updating soon".
- `market.ts` `getMarketPage(userId, lang)` — combines `marketFacts.ts` (official rates/inflation table — defaults; newer figures go in via the cron route above: CPI ~12th of each month, MPC dates), `marketImpact.ts` (`buildImpacts`, `classifyNews`,
  `personaliseNews`, EN+HI) and `adapters/news.ts` (licensed sources only: PIB always; NewsData.io if
  `NEWSDATA_API_KEY` (paid plan); RBI/SEBI only if `RBI_FEED_PERMITTED=1` / `SEBI_FEED_PERMITTED=1` after written
  permission; 15-min cache; fails soft). Google News removed. See D-54.
- **`analytics.ts` (D-69)** — server-side product funnel: `trackFirst(user,'signup'|'first_dream'|'first_move_done')`
  (one row per user, partial unique index) + `track(user,'login'|'dream_added'|'move_done')` into `product_events`;
  hooks in auth verify (mobile + email), `POST /goals`, `autopilot.saveDream`, action done/complete. `computeFunnel()`
  (pure, tested) + `loadFunnel(days)` (demo personas `+9190000000%` excluded). Read it:
  `curl -H "x-cron-key: $CRON_SECRET" https://api.neodreams.in/v1/cron/funnel?days=90` → signups, dream/move rates,
  % acting within 7 days, median hours to each step, active last 7 days. Fire-and-forget; never breaks a request.
- `alerts.ts` — alert generators; `monitor.ts` — shared regenerate/gatherSignals (used by route + cron).
- `goals.ts`, `cfo-ai.ts` (RAG Q&A — scope guard `checkScope()`, `parseGoalIntent()` for chat goal
  creation, models per D-56: chat `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`), voice `VOICE_MODEL` (default `claude-haiku-5-5`), benefit extraction on the fast model; **context includes the user's active goals AND uploaded insurance
  policies with exact expiry/renewal/maturity dates** so "when does my insurance expire?" answers from real
  data — both in the Claude prompt and the rules fallback), `rag.ts` (Postgres FTS; all-words match first, then any-word fallback — D-89), KB = **`db/knowledge.ts`** (52 docs incl. `app_help`;
  synced on every server start, `KB_AUTOSEED=off` disables; keep the app-help docs in step with prices/limits/rewards), `profile.ts` (load ProfileData + recalc).
- `caLink.ts` (connect-code gen + `requestLink` handshake), `caShare.ts` (messaging + documents for an
  active link). **D-71:** `caDocs.ts` (`DOC_SOURCES` request key → records/vault/policies, `gatherFiles`,
  `computationHtml`, dependency-free `makeZip`, `buildItrPack`, `detectCaIntent`) + `caRequests.ts` (`notifyUserOfCa` →
  Alerts, `createRequest`, `fulfilRequest`, `fulfilAllPending`, `sendItrPackToCa`). Table `ca_doc_requests`. Routes:
  CA `GET/POST /ca/clients/:id/requests`; user `GET /user/ca/links/:id/requests`, `POST …/requests/:rid/fulfil`,
  `GET /user/itr-pack` (zip), `POST /user/ca/links/:id/itr-pack`. `/qa` handles "send my CA what he asked for" / "send my
  ITR pack to my CA" before planActions. `db/index.ts` exports **`withTransaction()`** (ACID) — used by statement import + AA refresh.
- `realtime.ts` — **SSE** live-update hub: in-memory registry keyed by user/CA id; `index.ts` serves
  `GET /v1/events?token=` (JWT in query — EventSource can't set headers) and pushes a tiny refresh *signal*
  (not data) on CA/user messages + connection handshake; client subscribes via `api.subscribeEvents()`.
- `vault.ts` — Document Vault encrypted file store (AES-256, Supabase Storage, ≤8 MB, scoped by user_id).
  `encryption.ts` — app-layer **AES-256-GCM** at rest (key = `ENCRYPTION_KEY` env) for CA docs/messages, vault,
  records, insurance policies; version-prefixed rows; NOT end-to-end (server decrypts to show the CA). `itr.ts`
  — canonical ITR document list + filing steps (shared by user prep guide, CA card, checklist). `holdings.ts`
  **and** `portfolio.ts` — two look-through engines (asset-class/cap/sector diversification grading).
- **Hyper-personalization stack** (see `PERSONALIZATION.md`): `lifestage.ts` — derives a user's life phase
  (accumulation → consolidation → pre_retirement → retirement) from age/employment; every engine reframes
  guidance for it (invest equity target de-risks near retirement, insurance emphasises health, Ask Neo
  frames answers by stage). `context.ts` — the **Context & Benefits store**: `profiles.context` JSONB holds
  occupation/employer/sector + structured **benefit facts** (employer group cover, a MAHE-style insurance
  booster, EPF/NPS, govt schemes); `effectiveCoverFromBenefits()` lets the insurance engine credit cover the
  user already has instead of nagging. `benefitsCatalog.ts` — the shared **benefits/schemes catalog** (curated
  govt schemes + employer/occupation patterns, eligibility-matched) + **crowd-learned patterns**
  (`benefit_patterns` table, aggregate only, surfaced past a ≥3-user threshold — DPDP-safe) → proactive
  "people like you often have…" suggestions (`GET /v1/context/suggestions`). Manual UI in Settings → Profile →
  Work & benefits. Routes: `GET/PUT /v1/context`, `POST/DELETE /v1/context/benefits`, `GET /v1/context/suggestions`.

- **`brain/` — THE money brain (single source of truth, Oct 2026):** `cashflow.ts` `buildMoneyMap()` (free = take-home −
  expenses incl. EMIs − SIP; shared `liquidReserve()` = savings + liquid funds + FDs; safety net 6×, students 3×);
  `dreams.ts` `planDreams()` (waterfall safety ≤50% free → future-you 10% if no SIP → joy 10% → dreams by priority/date;
  cascade completion dates; levers use_cash/joy/trim/extend/reduce/lump_sum/reprioritise/free_up), `affordCheck()`,
  `goalToDream()` (dreams = goals with `meta.kind`/`meta.priority`; handles pg Date objects); `lifeEvents.ts`
  `detectLifeEvents()` (salary hike/drop, bonus, new EMI, big purchase); `nextMoves.ts` `buildNextMoves()` (alerts +
  events + dream decisions + rule actions, dedup, ranked); `readiness.ts` integration seams; `index.ts` `runBrain()` /
  `brainAfford()`. Route `routes/brain.ts`: `GET /v1/brain`, `POST /v1/brain/afford`, `GET /v1/brain/readiness`.
  `cfo-ai.ts` `parseAffordIntent()` → deterministic verdict injected into Ask Neo; `monitor.gatherSignals` takes goal
  health from the plan so alerts never contradict the Dreams page.
  **Autopilot (D-43):** `autopilot.ts` `brainTick`/`scheduleBrainTick`/`captureDream`/`recentActivity` (tables
  `brain_snapshots`, `brain_activity`); `dreamCapture.ts` (EN/HI/Hinglish intent + cost catalogue + `parseRupees/parseMonths`);
  `i18n.ts` (every brain sentence in EN+HI). Plan items carry `earmarked` + `saved`. **Dream names are bilingual:** captured dreams store `meta.names {en,hi}`;
  `index.localizeDreams()` shows each dream in the current language (stored names → `catalogLocalName()` → AI translate,
  `translateTexts` now works both ways hi↔en). Routes add `GET /brain/activity`,
  `POST /brain/capture`, `POST /brain/tick`.
- **Voice (D-81, Dec 2026 — supersedes the D-44 provider order below):** Sarvam for all languages when `SARVAM_API_KEY` is set.
  TTS Bulbul `SARVAM_TTS_MODEL` (default `bulbul:v4-flash`), one voice per language from `sarvamVoiceFor(text)`:
  `SARVAM_SPEAKER_EN` (default `simran_enhi_companion` — the English-only persona sounded sharp; pace 1.0 for English), `SARVAM_SPEAKER_HI` (`simran_hi_conversation`), `SARVAM_SPEAKER_MIX`
  (`simran_enhi_companion`, used when a Devanagari reply has English words); a v3 name like `ritu` auto-switches the call to
  `bulbul:v3`. STT Saaras `SARVAM_STT_MODEL` (default `saaras:v4`) with `mode=codemix` + `STT_KEYTERMS`, then plain/older
  fallbacks. ElevenLabs = fallback only. Voice replies mirror the user's language per turn incl. Hinglish (`replyStyle` →
  `mix`); `/qa` returns `reply_style`. Clients split replies with `splitForSpeech` and prefetch 2 clips ahead; web
  `watchBargeIn` stops playback when the user talks over Neo; end-of-speech 0.8 s (web) / 0.9 s (mobile); chime first turn only. **First-turn fix (8 Dec):** web `meter()` ignores sound before `armAt` (set 350 ms after the chime) and needs ≥120 ms of loudness for `spoke`; a fresh mic waits (≤1.5 s) until it sends real signal; a turn never ends in its first second; audio is sent to STT when the meter can't read (`!working || !signal`). Mobile waits 250 ms before the first recording, ignores the first 300 ms, sends audio when metering never returned a value. Both clients retry the first turn once silently on `no-speech`.
  Tests: `test/voice.test.ts`.
- **Voice (D-44, original):** `routes/voice.ts` — `GET /voice/status`, `POST /voice/tts` (ElevenLabs `eleven_multilingual_v2`, LRU
  cache), `POST /voice/stt` (ElevenLabs Scribe → else Sarvam `saaras:v4` when `SARVAM_API_KEY` is set (opt `SARVAM_STT_MODEL`) → else 503 and the device recogniser; auto-detects language, no forced hint; `/voice/status.stt` = elevenlabs|sarvam|browser). Env `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_VOICE_ID_HI`
  (opt `ELEVENLABS_TTS_MODEL`/`ELEVENLABS_STT_MODEL`). Default ElevenLabs voice = premade "Sarah" (`EXAVITQu4vr4xnSDxMaL`), expressive settings (stability 0.35, style 0.45).
  Voice-mode replies use a separate `VOICE_STYLE` prompt (2–4 warm spoken sentences, max_tokens 300). No key → best
  device voice (`pickBrowserVoice` ranks Natural/Neural/Google voices, skips robotic ones like Rishi). Ask accepts `{lang, mode:'chat'|'voice'}`.
  **Mic gotcha:** `web/next.config.mjs` Permissions-Policy must keep `microphone=(self)` (it was `microphone=()`, which
  silently blocked the mic site-wide). `lib/voice.listen()` asks for the mic first and returns a typed `error`
  (denied / no-mic / unsupported / network (Brave/Arc) / dictation-off (Safari) / no-speech / stt-failed) that
  VoiceMode shows in EN/HI; live partial transcript while speaking. Native: Android `RECORD_AUDIO`, iOS
  `NSMicrophoneUsageDescription` + `NSSpeechRecognitionUsageDescription`.
- **Money format (D-49):** every ₹ figure uses Indian grouping (₹1,20,000 · ₹18,60,000 · ₹1,25,00,000). Server: `lib/money.ts`
  `inrIN()` / `inrRangeIN()` used by all services; web: `lib/format` `inr()` full by default (`{compact:true}` only on
  request), `groupDigits()` formats money inputs as you type (state keeps plain digits).
- **Reply language + instant intent (D-53):** `services/langDetect.ts` `detectReplyLang()` — **D-58 order:** explicit request ("reply in Hindi" — sticky for the conversation via `stickyLang`, and `planActions` switches the app language) → Hindi actually used (Devanagari or Hinglish) → app language (Hindi app → Hindi unless clearly plain English); `cfo-ai` tags the user turn with the language, and `replyMatches()` + `translateTexts` fix a wrong-language reply; web/mobile sync the device language to `users.language` on load; voice clients ignore the STT engine's language guess; `/qa` returns `reply_lang` and the voice clients speak in it; `captureDream` takes the same lang. `POST /qa/intent` = `assistantActions.planNavigation()` (pure, no AI, no writes) → clients show "Opening X…" + a skeleton instantly (web voice also navigates early).
- **Price guide (D-50):** `brain/priceGuide.ts` — `POST /v1/brain/price-guide {text}` → typical prices for a dream as it is
  typed (property ₹/sq ft by city & locality incl. South Mumbai, trips per person × people, cars, bikes, phones, laptops,
  weddings, courses, businesses, health cover); built-in table + Claude refinement (Haiku, 24 h cache); **D-53: `brain/priceCatalog.ts` = NeoDreams' own brand/model price catalogue (Porsche, BMW, Mercedes, JLR, Royal Enfield, iPhone, MacBook, Rolex…); a brand/model match is trusted and never overridden by AI; AI estimates >4× off our table are discarded; `detectDream` names dreams by model ("Porsche 911") with catalogue prices**; planning ranges,
  never a quote. **Every dream fits:** the table also covers health/personal procedures (hair transplant incl. Turkey packages, LASIK, dental, braces, IVF, cosmetic, surgery) and pets; "can I afford X?" with no price is priced from the guide (`parseAffordIntent` returns amount 0 → `priceGuide` → brain verdict) and the prompt never treats a dream as off-topic. Web `components/PriceGuide.tsx` on the Dreams form + "Can I afford it?" (tap an option to fill cost).
- **Assistant actions (D-51):** `services/assistantActions.ts` `planActions()` runs before every Ask answer (chat + voice):
  navigate to any page (EN/HI/Hinglish), insurance marketplace deep-link `?category=` (picks the user's biggest gap),
  personal corner **guide** (do / avoid, compliance footnote) for marketplace/tax/invest, update a dream's amount/date,
  set risk or language. `/qa` returns `actions[]`; web `Assistant.runActions()` + `GuidePanel.tsx` (Nov 2026: clearly visible ✕ close, a
"Got it, hide" button and Esc; mobile `GuideCard.tsx` has the same close + "Got it, hide"). Voice and chat share
  ONE conversation (`sessionStorage neodreams_conv`; switch keeps history); `cfo-ai.recallMemory()` adds snippets from the
  user's other conversations (60 days) to the prompt. **Self-healing conversations:** posting to a conversation id that no longer exists (cleared chat / re-seeded demo) starts a fresh one instead of a 404; `askClaude` falls back voice model → main model → Sonnet 4 with a timeout per call; `/qa` async errors go to the JSON error handler. **Clear chat:** `DELETE /qa/conversations/:id` (one) and `DELETE /qa/conversations` (all) — messages cascade, so cleared chats also leave the memory recall; web ChatPanel has a "Clear chat" bar (confirm, + "Clear all chats" on /ask), mobile Ask tab has a trash button. Voice: mic kept open across turns, "Getting ready…" → chime →
  listening (no lost first words), VAD threshold 0.025. **Hindi voice:** Sarvam AI Bulbul (`SARVAM_API_KEY`, speaker
  `ritu`, model `bulbul:v3`) → else auto-picked native-Hindi ElevenLabs library voice ("Neo Hindi") → device voice.
- **Language (D-45):** `users.language` ('en'|'hi'); `services/translate.ts` + `routes/i18n.ts` (`POST /i18n/translate`,
  `GET /i18n/status` = key set? + last error; `translations` cache table; env `TRANSLATE_MODEL` default Haiku 4.5, falls
  back to `ANTHROPIC_MODEL`; **needs `ANTHROPIC_API_KEY`**). Translates in parallel chunks of 20 with keyed JSON so a
  truncated reply still saves what it can. Web `AutoTranslate` walks the whole `document.body` (overlays included),
  caches only real Hindi on the device (`neodreams_tr_hi_v2`), retries with backoff, shows a "हिंदी में बदल रहे हैं…" pill.

### Adapters
`sms.ts` (dev logs / msg91), `aa.ts` (Account Aggregator mock / Finvu), `billing.ts` (sandbox /
Razorpay), `email.ts` (dev logs / Resend + digest template), `push.ts` (FCM integration point — log
mode until firebase-admin wired), `storage.ts` (**Supabase Storage** for CA documents — signed URLs;
active when `SUPABASE_URL`+`SUPABASE_SERVICE_KEY` set; supports new `sb_secret_` keys via apikey+Bearer).

### Routes
`auth` (+ exported `verifyOtp`), `user` (+ `/push-token`, **`/ca`** connect-code + links, `/ca/connect`,
`/ca/links/:id/(approve|reject)` + DELETE, `/ca/links/:id/(messages|documents)`), `score`,
`actions` (+ `/:id/complete`), `insights` (mounts `/networth` `/tax` `/tax/filing/*` `/insurance`
`/invest` **`/invest/started`** `/market` `/statements/analyze` **`/holdings/analyze`** `/transactions`
`/spend`), `goals`, `qa`, `billing`, `compliance`, `aa`, `reports`, `alerts`, `documents`,
**`records`** (`/records` list, `/records/types`, `/records/tax-preview`, `/records/ai-extract` (Claude doc
reader+validator, `docAI.ts`; soft-fails to `available:false`), POST `/records` + `/records/:id/file`,
GET `/records/:id/file`, DELETE) — monthly financial records; CA reads them via `/ca/clients/:id/overview`
(`monthlyRecords`) + `/ca/clients/:id/records/:rid/file`. `cron`,
**`ca`** (`/auth/(register|login|token/refresh)`, `/me`, `/clients` connect/approve/reject/delete,
`/clients/:id/(overview|messages|documents)`). CA tokens are JWT `role:'ca'`; `requireCa` guards CA
routes, `requireAuth` rejects CA tokens. JSON body limit raised to 12mb for base64 doc uploads.

### DB tables
`users`(+state,risk_appetite,email,**connect_code**), `otp_codes`, `refresh_tokens`, `profiles`,
`score_history`, `actions`(+priority), `goals`, `messages`(+**visuals** JSONB), `transactions`(+**fingerprint**, partial-unique on
user+fingerprint), `conversations`, `messages`, `rag_documents`, `subscriptions`, `invoices`, `consents`,
`notifications`, `documents`, **`product_events`** (D-69 funnel), **`monthly_records`**(period YYYY-MM, doc_type, encrypted file +
`extracted` JSONB), **`insurance_policies`**(category, insurer, sum_assured, premium, issue/expiry/maturity/
renewal dates, encrypted file + `extracted`), `device_tokens`, `audit_log`, **`profiles.context`** (JSONB —
occupation/employer + benefit facts), **`benefit_patterns`** (crowd-learned employer/occupation→benefit
aggregates for the shared catalog), and the **CA portal**: `cas`,
`ca_client_links`(handshake: status pending/active, initiated_by), `ca_messages`, `ca_documents`, **`ca_doc_requests`** (D-71), **`weekly_checkins`**, **`plan_shares`**, **`employers`** + `users.access_until/employer_id/work_email/work_email_verified` + `otp_codes.purpose` (D-73).

---

## 5. Web (`web/src`)
- `lib/api.ts` (fetch + token refresh + **`swr()` stale-while-revalidate cache**, busted on any write &
  on login/logout), `lib/caApi.ts` (**CA-side client**, separate `neodreams_ca_*` tokens), `lib/format.ts`
  (`inr`, `inrRange`, `inrApprox`), `lib/india.ts`, `lib/statementParse.ts` (client CSV/XLSX/PDF parse +
  `parseHoldingsFile`), `lib/native.ts`.
- `components/kit.tsx` (shared UI), `Logo.tsx` (`LogoMark` + `Wordmark` "Neo*Dreams*", `plus` badge — drawn from `lib/brandMark.ts`, D-82), `ScoreGauge`,
  `UpgradeBanner`, `AuthRedirect`, `Walkthrough.tsx` (first-run tour, D-93: content in `lib/tourSteps.ts`, spotlight via `data-tour` attributes — keep them on the sidebar/bottom-bar items and the quest map; `startTour()` replays), **`PortfolioXray.tsx`** (holdings
  upload + look-through, used inside Invest), **`CaThread.tsx`** (shared messaging + documents panel for
  both CA & user sides; `fileToBase64`).
- Sidebar nav scrolls (`overflow-y-auto min-h-0`) so the account/sign-out footer stays visible.
- **Landing page (Oct 2026, D-48)** (`app/page.tsx`) — dream-first story, fully bilingual via its own `COPY.en/hi`
  (no AI needed): 3D money-brain hero (`BrainScene` with demo dreams) → animated chat demo (EN/Hinglish/Hindi) → demo
  `DreamCard`s → how it works (+ `MoneyFlow`, `AwayFeed`) → background engines → voice → future-you slider → pricing →
  "What's your dream?" box (saved to localStorage `neodreams_pending_dream`; the Overview captures it via
  `POST /brain/capture` right after sign-in). EN/हिं toggle in nav; signed-in users see "Open my app". Logo clicks from
  inside the app go to `/?home=1` (AuthRedirect skips the auto-redirect so the home page shows). Older notes: aurora gradient hero + floating blobs, 3D
  tilt score card, animated count-up **Gauge**, scroll-reveals (`.pw-reveal` + IntersectionObserver),
  glass feature showcase, an **interactive "cost of waiting"** projection (monthly slider → 10yr idle vs
  NeoDreams FV, illustrative/compliant), animated stat counters, gradient pricing + CTA. Brand gradient/motion
  tokens live in `globals.css`: `.pw-aurora .pw-glass .pw-gradient-text .pw-shimmer-cta .pw-blob .pw-float2
  .pw-reveal` (all respect `prefers-reduced-motion`; `.pw-reveal` force-shows). Logo = `Logo.tsx`
  (`LogoMark` rising bars + spark, D-82 + `Wordmark` "Neo·Dreams"). Copy stays in the education/organisation lane.
- **Loading / motion system** (engagement): `components/Skeleton.tsx` = `Skeleton/SkeletonCard/SkeletonList/
  PageSkeleton` + `WittyLoader` + **`LoadingScreen`** (big centred animated gauge + rotating sarcastic caption
  that crossfades away when `loading` flips false — used inside a `relative min-h-[60vh]` wrapper with content
  gated on `!loading`; wired into actions/insurance/tax/invest/networth/markets/reports pages). **DEFERRED**:
  `LoadingScreen` only reveals if `loading` is still true after `delayMs` (default 200ms), so fast/cached
  loads never flash a curtain — it appears ONLY when data genuinely takes a moment. `components/
  WelcomeSplash.tsx` = "Good evening, {name}" splash with the animated logo (intro → loader) once per app-open and after
  every login (`resetGreeting()` in login). On `/dashboard` it stays up until the Overview calls `markOverviewReady()`
  (data in + 3D chunk loaded + painted; min 1.6 s, max 7 s) so the heavy page builds behind it; Overview also has a
  page-shaped skeleton (`pw-skeleton` / `pw-skeleton-dark`). Page loaders keep the gauge meter (`LoadingScreen`), incl. Alerts.
  **`components/NavTransition.tsx`** = lightweight GLOBAL nav feedback in the app layout: just a thin top
  progress bar (`pw-navbar`) that flashes briefly on each `usePathname` change (skips first mount). NOT a
  full-screen curtain — the big contextual curtains are per-page via the deferred `LoadingScreen`, so nothing
  is forced on fast navigations. (`lib/quips.ts` `quipsForPath()` route→quips map exists for optional reuse.)
  Animations in `globals.css` (`pw-splash/pw-splash-leave`,
  `pw-ring-draw`, `pw-sweep`, `pw-fade-up`, `pw-page-in`, `pw-navbar`, `pw-skeleton`) all respect
  `prefers-reduced-motion` (global disable) with JS safety-timeouts so curtains never get stuck. CA portal
  (`/ca/*`, separate layout) not yet wired.

---

## 6. Mobile apps — NATIVE (Expo / React Native) in `mobile/` — see `mobile/README.md` (D-52, Oct 2026)
- **Replaces the Capacitor wrapper** (which caused sizing/scaling issues and risked Apple 4.2 / Play webview rejection).
  `mobile/` is a separate native codebase: Expo SDK 58, React Native 0.88, expo-router (file routes in `mobile/app/`),
  TypeScript; same API (`EXPO_PUBLIC_API_URL`, default `https://api.neodreams.in/v1`), same accounts and data.
  Old `web/android`, `web/ios`, `capacitor.config.ts`, `lib/native.ts` are legacy — retire once the native app ships.
- **Structure:** `app/_layout.tsx` (providers, auth gate via `Stack.Protected`: welcome/login → onboarding → app;
  splash; optional biometric lock; floating assistant `GuideCard`), `app/(tabs)/` = Home · Dreams · Ask · Alerts · More,
  `app/voice.tsx` (full-screen voice modal), sub-screens `networth invest insurance/{index,market} tax/{index,file}
  actions markets records statement vault ca/{index,[id]} reports plans settings legal/[doc]`.
  `src/lib/`: `api.ts` (SecureStore tokens, single-flight refresh, GET cache, `onDataChanged` bus), `auth.tsx`,
  `i18n.tsx` (hand-translated core + **auto-translate any `<Txt>` via `/i18n/translate`**, cached on device),
  `assistant.tsx` (shared conversation, `runActions`, guide), `routes.ts` (server web paths → native routes),
  `voice.ts` (expo-audio record + metering VAD → `/voice/stt`; fallback expo-speech-recognition; TTS `/voice/tts` mp3 →
  expo-audio, fallback expo-speech), `files.ts` (document picker → base64, `/files/parse`, share sheet),
  `format.ts` (Indian grouping by hand, not Intl), `theme.ts`, `recordTypes.ts`, `india.ts`.
  `src/components/`: `ui.tsx` (kit: Txt/Screen/Card/Button/Input/MoneyInput/Select sheet/Segmented/Disclosure/Orb…),
  `brain.tsx` (DreamCard, NextMoves, MoneyFlow, AwayFeed, FutureYou, PriceGuide, ScoreCard), `charts.tsx`, `Markdown.tsx`, `GuideCard.tsx`.
- **Server support:** `POST /v1/files/parse {name, base64, kind:'statement'|'holdings'|'capital_gains'|'text', docType?}`
  (`services/fileParse.ts` — same heuristics as `web/src/lib/statementParse.ts`; pdfjs-dist + xlsx loaded lazily via a
  real ESM import; body limit 12 MB for this route and `/voice/stt`). Nothing is stored by this route.
- **Store compliance baked in:** native UI everywhere; in-app account deletion (Settings → App); **no in-app sale of
  digital subscriptions** (Plans screen is informational, no buy buttons/links — Apple 3.1.1 / Play Billing);
  iOS privacy manifest + usage strings (mic, speech, Face ID); Android permissions minimal (RECORD_AUDIO, biometric,
  notifications; storage/location/camera/phone/foreground-service blocked); no background audio; `allowBackup=false`;
  `ITSAppUsesNonExemptEncryption=false`. Push gated by `EXPO_PUBLIC_PUSH_ENABLED=1` (needs Firebase/APNs).
- **Build/run (Mac):** `cd mobile && npm install && npx expo install --fix && npx expo start`; dev/prod builds via EAS
  (`eas build -p android|ios --profile development|production`, `eas submit`). Bundle id / package `in.neodreams.app`.
- **Keeping mobile in sync:** it's a second UI, so new web features need a native screen too. Shared logic lives on
  the server (brain, tax, insurance, assistant actions), so most changes are server-side and both apps get them.
- **Parity (D-99, 15 Dec 2026):** everything on the website has a native screen except the CA portal (professional desk) and
  buying a plan (store rules). Document makers `app/rent-receipts.tsx`, `app/donation-receipts.tsx`, `app/networth-statement.tsx`
  export PDFs through `src/lib/pdf.ts` (`expo-print` → share sheet; native module → rebuild the dev client). Tax has a "File my ITR"
  tab (`src/components/ItrDocPrep.tsx`) and accepts `?tab=`. Legal pages render natively from `src/lib/legalText.ts` — regenerate it
  from `web/src/app/legal/*` when those change. Launch intro = `src/components/LaunchIntro.tsx` (once per app process; the first-run
  tour waits via `afterIntro`). When adding a web feature, add the native screen + register it in `app/_layout.tsx` + More menu.
- Verify: `cd mobile && npx tsc --noEmit` (and `npx expo export -p ios --no-bytecode` bundles all 1,500 modules).

---

## 7. Deployment
- **Source:** GitHub `yashcodingprodigy/PersonalCFO`, branch `main`. Push → auto-deploys.
- **API:** Railway service "PersonalCFO" (built from `server/`). **Pre-Deploy = `npm run migrate:prod`**
  (compiled, idempotent; `build` copies `schema.sql` into `dist/db/`) → no manual migrations for additive
  changes. Start = `node dist/index.js`.
- **DB:** **Supabase Postgres, South-Asia (Mumbai)** for India data residency — set Railway
  `DATABASE_URL` to the **Session pooler** URI (`...pooler.supabase.com:5432`, user `postgres.<ref>`);
  the direct `db.<ref>.supabase.co` host is IPv6-only and fails from Railway. `db/index.ts` enables SSL
  for any non-localhost DB. (The old Railway Postgres is being retired.) Seed: the KB syncs itself on every deploy (D-89; `npm run seed` still works) and
  `npm run seed:personas` (15 demo users); `npm run check:personas` to verify which DB has them.
- **Web:** Vercel (from `web/`). `NEXT_PUBLIC_API_URL` baked at build → redeploy on change.
- **Domain (moved 6 Dec 2026):** **`www.neodreams.in`** (GoDaddy) = primary site on Vercel (apex `A @` + `CNAME www` = the values Vercel shows;
  apex → www redirect). **`neodream.in`** (+www) and the old **`paywatch.in`** (+www)
  are Vercel domains set to 308-redirect to `www.neodreams.in` (same A/CNAME records). **`api.neodreams.in`** = Railway custom
  domain (`CNAME api → <railway target>` + `TXT _railway-verify.api`); `api.paywatch.in` stays attached as a second
  Railway domain so old app builds keep working. Email sending: neodreams.in verified in Resend (DKIM/SPF records at
  GoDaddy). Leave paywatch.in email records intact. `NEXT_PUBLIC_API_URL = https://api.neodreams.in/v1`.
  Note: browsers keep logins per site, so anyone moving from paywatch.in signs in once again on neodreams.in.
- **CORS:** server allows `CORS_ORIGIN` (comma list: `https://neodreams.in,https://www.neodreams.in`) + always
  `neodreams.in`/`paywatch.in` (+www) built in (`index.ts BRAND_ORIGINS`) + native origins (`capacitor://localhost`, `http(s)://localhost`).
- **Proactive cron:** `POST /v1/cron/run` header `x-cron-key: $CRON_SECRET` → re-plans dreams, regenerates alerts for all
  users, emails (Resend) + pushes digests (each alert sent once, `emailed_at`), refreshes Markets news. **Scheduled by the
  GitHub Action `.github/workflows/daily-cron.yml`** (07:00 IST + manual "Run workflow"; needs repo secret `CRON_SECRET` =
  Railway's). Disabled until `CRON_SECRET` set. **Admin page `www.neodreams.in/admin`** (D-87): unlock with `CRON_SECRET`
  (optional "keep me signed in" = 30 days in localStorage, re-checked via `/cron/ping` on load; password managers can save it) → update market figures, refresh news, run the daily job, view the funnel. Cron routes: constant-time key check +
  60 calls/15 min per IP; `GET /cron/ping` validates the key.
- **Env vars:** Railway → `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`,
  `NODE_ENV=production`, `SMS_PROVIDER`, `BILLING_PROVIDER`, `AA_PROVIDER`, `ANTHROPIC_API_KEY`(opt),
  `CRON_SECRET`, **`ELEVENLABS_API_KEY`+`ELEVENLABS_VOICE_ID`+`ELEVENLABS_VOICE_ID_HI`** (opt — natural voice; HI auto-picked if blank), **`SARVAM_API_KEY`** (+opt `SARVAM_SPEAKER_HI`, `SARVAM_TTS_MODEL`) for native Hindi voice, `ANTHROPIC_MODEL`/`TRANSLATE_MODEL`/`VOICE_MODEL` (opt — leave unset to use the D-56 defaults Sonnet 5.5 / Haiku 5.5 / Haiku 5.5), **`NEWSDATA_API_KEY`** (opt, paid plan) + `RBI_FEED_PERMITTED`/`SEBI_FEED_PERMITTED` (opt, `1` only with written permission), `EMAIL_PROVIDER`(dev/resend)+`RESEND_API_KEY`+`EMAIL_FROM`, `APP_URL`,
  `FIREBASE_SERVICE_ACCOUNT`(opt — JSON string; enables FCM push delivery), `INVEST_ADVISOR_DEMO` (opt, `on` = advisor preview for everyone, `off` = for nobody; default demo personas only), **`PAYWALL`** (`off` disables the D-73 paywall), `MARKET_REFRESH` (opt, `off` stops the in-process daily news pull), `REWARD_SAMPLE_COUPONS` (opt, `on` shows sample coupons to everyone; default demo personas only), `KB_AUTOSEED` (opt, `off` stops the knowledge-base sync on boot), `EMAIL_REPLY_TO` (opt, default contact@neodreams.in), **`RAZORPAY_WEBHOOK_SECRET`** + `RAZORPAY_PLAN_STARTER_MONTHLY/_ANNUAL`, `RAZORPAY_PLAN_CFO_MONTHLY/_ANNUAL` (live billing),
  **`SUPABASE_URL`+`SUPABASE_SERVICE_KEY`+`SUPABASE_BUCKET`** (opt — enables CA document sharing; use the
  new `sb_secret_` key; create a **private** bucket `ca-documents`).
  Vercel → `NEXT_PUBLIC_API_URL` (+ `NEXT_PUBLIC_PUSH_ENABLED=1` only for mobile builds once Firebase ready).

### Reset DB (keeps seeded knowledge base)
```sql
DELETE FROM users; DELETE FROM otp_codes; DELETE FROM audit_log;
```
Total wipe: also `DELETE FROM rag_documents;` then `DATABASE_URL=… npm run seed`.

### Common gotchas
- "Failed to fetch" on login = CORS or `NEXT_PUBLIC_API_URL` (NOT DNS). Fix env + redeploy Vercel.
- Native app "failed to fetch" = API unreachable (use the working HTTPS URL) or CORS change not deployed.
- Non-additive DB changes (drop/rename/type) aren't handled by the idempotent re-run — run SQL by hand.

---

## 8. Compliance posture (India) & legal limits
- **SEBI:** education/organisation only; never name a security; no real-time tips (finfluencer rule:
  no <3-month price data beside a named security — NeoDreams names none). Paid specific advice → SEBI RIA.
- **Tax / ITR — the CA-replacement boundary:**
  - NeoDreams can legally **prepare, compute and guide self-filing** of ITRs for individuals — no licence
    needed. This already removes the CA for most salaried/individual taxpayers.
  - **One-click e-filing from inside the app needs ERI (e-Return Intermediary) registration** with the
    Income Tax Dept (like ClearTax/Quicko). Until then users self-file on the portal using our computation.
  - **Tax audits (44AB) + certain certifications (e.g. 15CB)** legally require a CA's signature/UDIN —
    software cannot remove these (affects larger businesses, not regular individuals). Engine flags this.
- **DPDP Act 2023 + Rules 2025** (notified 13 Nov 2025, ~18-month phased): NeoDreams is a Data Fiduciary.
  Built: consent ledger, JSON export, hard delete, AA revocation, audit log. To formalise: standalone
  consent notice, breach process, grievance officer, under-18 parental consent, security docs.
- **RBI Account Aggregator:** live bank data needs **FIU** registration (Sahamati + Finvu). Keep
  `AA_PROVIDER=mock` + statement-upload until then.
- **Payments:** Razorpay is the PA; NeoDreams is a merchant (needs Razorpay KYC, not a PA licence).
- **[SUPERSEDED by D-76 — no ARN, no commissions; RIA + direct plans only. Kept for history.]** **Investing (SEBI + AMFI) — old near-term path: AMFI Mutual Fund Distributor (ARN).** To move Invest
  from category-only guidance to letting users actually invest in named funds/SIPs, become an **AMFI-registered
  MFD** (NISM Series V-A exam + ARN, ~₹3–5k — low barrier) and route transactions through **BSE StAR MF** (via
  infra like Cybrilla/FintechPrimitives, MfAPIs, or smallcase). MFD = distribution (trail commission from AMCs),
  NOT advice — do **not** charge advisory fees (that's SEBI RIA) and never name individual **stocks** (finfluencer
  rule). ARN is mutual-funds only; **stocks/ETFs need a SEBI stockbroker** — offer later only via a broker partner
  (e.g. smallcase gateway, execution at the user's own broker). Interim (no licence): keep category-only + an
  execution **hand-off**. Alternative for direct plans: SEBI **Execution-Only Platform (EOP)** registration.
  **Advice vs distribution (Nov 2026 note):** SEBI IA Regulations require advice and distribution to be segregated
  (one entity can't do both for the same client) — if RIA is ever pursued alongside ARN, plan a separate entity/
  subsidiary. Stockbroker "aggregator" path = referral/Authorised Person tie-ups with SEBI brokers. Company MOA
  (Neodream Technologies) is drafted broad: these are listed as objects "subject to licence"; lending/deposits/NBFC excluded.
- **CAs / advisor feature (ICAI) — legality clarified: keep it a PRIVATE user↔own-CA tool, NEVER a marketplace.**
  ICAI bans CA **advertising/solicitation**, **listing on app-based aggregators for exclusive services**, and
  **fee-sharing with non-members**. Our CA portal is a code-based handshake where a user connects their *own* CA
  and shares documents — that's fine. Do **NOT** build a CA discovery/listing/quotes marketplace, and **never take
  commission from CAs** (monetise the user, not the CA). If discovery is ever wanted, point to ICAI's own CA
  Connect portal.
- **[D-76: insurance earns us nothing — education, needs check, compare, then buy on the insurer's own site; the
  licensed-partner commission model and corporate-agent plan below are dropped.]** **Insurance — old near-term model (Jul 2026): tech + discovery layer ON TOP OF a licensed
  partner.** NeoDreams builds the whole experience (education, needs discovery, comparison-style UX, policy
  management) but the **regulated sale is owned by a licensed insurance partner** (embedded-insurance infra such
  as Zopper / Riskcovry, or a broker) via their quote/issue APIs — go live WITHOUT our own licence first, validate
  demand, then decide the licence path (broker for full comparison/advice, corporate agent for limited insurer
  sales, or web aggregator). **Compliance wording rule (enforced in UI):** never "best plan for you / we
  recommend / we're your advisor / cheapest & best in India". Use "options based on the details you provided,
  arranged through our IRDAI-licensed insurance partner, subject to insurer terms/underwriting/disclosures — not
  advice". Marketplace copy already updated: badge "★ Matches your inputs" (not "Recommended"), "Lowest indicative
  premium here" (not "Best-priced for you"), submit CTA "Continue with our licensed partner", plus a disclaimer
  banner on the plans list. Do NOT directly sell, collect premium into our account, or take commission
  outside a permitted structure until licensed/partnered. Longer-term the owner may still pursue the
  **Corporate Agent** licence below (own the margin) or design toward **Bima Sugam**.
- **Insurance — LONGER-TERM OPTION: Corporate Agent, end-to-end in-app (CRED model).**
  NeoDreams will become an **IRDAI Corporate Agent** (₹50L capital/net worth; can tie up with **up to 9 insurers
  per line** — life/general/health) and deliver the whole journey *inside the app* (compare → buy → manage →
  renew → claims assist), with policies underwritten by partner insurers — like CRED. (Alternatives weighed:
  Direct Broker = ₹75L capital + ₹50L net worth, any insurer, higher burden; Insurance Web Aggregator. Bima
  Sugam — IRDAI's unified marketplace rail, phasing in from ~Dec 2025, zero-commission — is the long-term rail
  to design toward.)
  - **Licence + partner checkpoints (track at every step):** (a) incorporate + ₹50L net worth; (b) IRDAI
    corporate-agent registration + board-approved open-architecture policy; (c) Principal Officer + specified
    persons / PoSP, KYC, anti-mis-selling, grievance officer; (d) signed tie-ups + **quote/issue APIs** with the
    partner insurers (no public free cross-insurer API exists). Interim, a faster route is **partnering with an
    existing licensed broker/embedded-insurance provider** who supplies quotes/issuance/servicing under their
    licence — gets end-to-end live sooner without our own licence.
  - **What's built now (no licence yet):** real-plan catalogue + best-fit ranking + **indicative** premiums +
    an **in-app application flow** that captures the user's intent (`insurance_applications`) and shows it as
    *"submitted — issuance activating soon."* **We do NOT collect premium or issue a policy yet** (that needs the
    licence + insurer API). When live: swap indicative premiums → live quotes, and the application submit →
    real KYC + payment + issuance. **No UI/engine rebuild — only the data source + the issue/pay step change.**
  - Until licensed: premiums stay "indicative", no premium is collected, applications are intent only, and the
    UI says policies are arranged "through our IRDAI-licensed insurer partners (activating soon)."

---

## 9. Roadmap / long-term goals

### Done ✓
- Full app feature set (§3), recurring-value engine (alerts/briefing/copilot/watchdog/autopilot/vault),
  plans/soft-paywall, email+cron delivery, **mobile (Capacitor) scaffolded**, **guided ITR filing wizard**,
  **rent-receipt generator**, `api.paywatch.in` custom domain.
- **Ask Neo** as hero (nav/dashboard/landing) + topical scope guard + chat goal-creation;
  **Portfolio X-ray** (holdings look-through, inside Invest); **risk-based realistic growth projections**;
  **client-side SWR cache**; **statement de-dup**; **invest record-as-started + approx figures**; **vehicle
  asset + motor insurance**; **ACID transactions**; **CA helper repositioning** (no "replace your CA");
  **15 demo personas**; **Supabase Mumbai DB** (India residency).
- **CA portal (§11)** — CA signup/login, two-way connect handshake, client tax-pack view, in-app
  messaging, document sharing (Supabase Storage). Field-level encryption + CA verification still TODO.

### Software still to build (legal now, no registration needed)
1. **Form 16 auto-fill** ✓ (best-effort PDF parse on the wizard). **26AS / AIS JSON import & reconciliation** still to do.
2. **Capital-gains statement importer** ✓ — broker P&L CSV → STCG/LTCG into the wizard (`parseCapitalGainsCsv`).
3. **CA document generators** — rent receipts ✓, 80G receipts ✓, net-worth statement ✓. Still: printable
   computation-sheet PDF (wizard currently downloads a .txt), salary/income certificate.
4. **GST suite** for business users — GSTR-1/3B preparation/summaries.
5. **Firebase push** — server delivery DONE via FCM HTTP v1 (`adapters/push.ts`, uses `jsonwebtoken`, no
   firebase-admin). Activates when `FIREBASE_SERVICE_ACCOUNT` env is set; still needs the native Firebase
   config (google-services.json / APNs) and `NEXT_PUBLIC_PUSH_ENABLED=1` for the apps.
6. **Onboarding DPDP consent notice + under-18 (guardian) consent** ✓ — recorded in `consents`.
7. **Hard paywall enforcement** — gate premium endpoints server-side for non-CFO plans (currently soft banners).
8. **AIS reconciliation, audit/notice helpers** — later.
9. **Admin team accounts (D-88, deferred)** — when the first intern/employee needs admin: email-OTP admin login, `admin_users`
   (email, role owner/editor/viewer, active), admin audit log, Team section on `/admin`; `CRON_SECRET` then only for the GitHub Action.

### Business / legal / registrations (Goal B — needs professionals)
0. **Incubation** ✓ — MAHE Innovation Centre (mentor assigned; help offered on trademark, testing, registrations,
   workspace, interns). Now: recruit interns, start trademark, validate with users.
1. **Company — IN PROGRESS (Nov 2026):** Neodream Technologies Pvt Ltd via the family CA (requirements sent — §12).
   Then: INC-20A, auditor, Udyam, DPIIT (MAHE IC letter), 80-IAC, founder IP assignment, founders' agreement.
   Update legal copy CIN/address once incorporated. (Unlocks DLT SMS, Razorpay live, partner contracts.)
2. **Trademark** for the final brand ("Neodream" / "NeoDreams"; the old name was PayWatch) with IP India (classes 9 / 36 / 42) —
   file in the company's name (₹4,500/class for startups/MSMEs) before heavy promotion.
2b. ~~**AMFI Mutual Fund Distributor (ARN)**~~ (dropped, D-76 — conflicts with RIA advice; use direct plans via BSE StAR MF as an RIA) — NISM V-A exam + ARN; unlocks in-app fund/SIP investing via BSE StAR
   MF + trail commission. Cheapest "actually invest" step. See §8. (Stocks need a separate broker partner.)
3. **GST registration** (billing already issues 18% GST invoices).
4. **DPDP baseline** — consent notice, grievance officer, breach plan, under-18, security docs (lawyer).
5. **Developer accounts + D-U-N-S** — Apple ($99/yr) + Google ($25) org accounts; start D-U-N-S early.
6. **ERI registration** (Income Tax Dept) — unlocks true one-click e-filing from the app.
7. **Razorpay live KYC** — for live subscriptions.
8. **AA / FIU** (Sahamati + Finvu) — only when moving off mock bank data.
9. ~~**IRDAI Corporate-Agent registration**~~ (dropped, D-76 — no commission income) — ₹50L net worth + board-approved open-architecture policy +
   Principal Officer/PoSP + tie-ups & quote/issue APIs with partner insurers (≤9/line). Turns the in-app
   application flow into real KYC+payment+issuance and the indicative premiums into live quotes. Interim
   accelerator: partner with an existing licensed broker/embedded-insurance provider. See §8. UI/engine already
   built for it (only data source + issue/pay step change).
10. **Legal review** — Terms / Privacy / Disclosures + the SEBI, tax & IRDAI boundaries.

> NONE of §8–9 is legal advice. Engage a CA (entity, GST, audit, ERI) and a lawyer (DPDP, SEBI/tax
> boundary, terms). Verify every rule against the current official source before acting.

---

## 10. Working agreements
- Owner prefers concise, direct answers; owner is new to dev/ops — explain "where to run" things.
- **AUTO-SYNC RULE (D-104) — do this without being asked:** whenever a change touches prices, plan limits, costs, usage, team,
  timeline, funding, target customer, verticals, rules/licences, risks or the roadmap: (1) put the number change in
  `finance/assumptions.json` (+ a line in `pending_reasons` with the D-number) and/or the content change in `strategy/route_map.json`
  (+ a line in `pending_notes`); (2) run `python3 sync/sync.py`; (3) if it printed ROUTE MAP REBUILT, re-publish the Cowork artifact
  `neodreams-route-map` from `NeoDreams-Route-Map.html`; (4) tell the owner the 2–5 numbers that moved (from the summary) and add
  the new files to the git commands. Plan prices are read from `server/src/config.ts` automatically. Never edit the LIVE xlsx or the
  route-map HTML by hand. Never open the spreadsheet to check — the summary is enough (keeps tokens low). See `sync/README.md`.
- **After EVERY code change, end the reply with the exact git commands to push** (`cd ~/Claude/Projects/PersonalCFO`,
  `git add …`, `git commit -m "…"`, `git push`) — owner pushes himself; never wait to be asked.
- For deployed changes, always call out DB-migration and env-var implications before they go live.
- Keep every money feature inside the education/organisation lane; tax features stay "prepare + guide
  self-file"; add disclaimers on new surfaces.
- Verify with `cd server && npx tsc --noEmit` and `cd web && npx tsc --noEmit` after changes.
- **E2E (Dec 2026):** `server/scripts/e2e.ts` — re-seeds all 16 personas + 8 edge accounts (zero income, overspender,
  ultra-rich, past-dated/achieved/₹1 dreams, bare student, Hindi user, unpaid newcomer, discount employee), hits every user
  endpoint and checks: 200s, no NaN/undefined/Infinity text, plan allocations ≤ free cash, loan mix adds up, tax story total =
  headline, score 0–100, check-in adds/edits without double counting, share link public→revoked, paywall 402s, quick
  onboarding allowed calls, segment, employer sponsored seat + 25% discount + subscribe/invoice/cancel, demo login reset,
  ITR pack is a zip. Run against a local Postgres: `DATABASE_URL=… CRON_SECRET=test-cron RATE_LIMIT=off npx tsx src/index.ts`
  then `DATABASE_URL=… CRON_SECRET=test-cron npx tsx scripts/e2e.ts` (`E2E_REPORT=1` prints a per-account summary).
  `RATE_LIMIT=off` only works outside production. Last run (15 Dec 2026, pglite-socket `maxConnections: 8` + pgcrypto extension, `DB_POOL_MAX=6`): 3,004 checks, 0 failed.
- **Route order gotcha:** routers mounted at `/v1` (insights, compliance) call `requireAuth` for every path they see, so any
  route WITHOUT a user token (`/v1/cron`, `/v1/billing/webhook`, `/v1/public`) must be mounted BEFORE them in `index.ts`.
- **Test suite:** `cd server && npm test` runs **341 assertions** (incl. `caworkspace.test.ts`: tax calendar, what-if, nudge cooldown; `actionprogress.test.ts`: part-done moves) (incl. `investadvisor.test.ts`: gating, risk score, target mix, SIP maths, plan ≤ budget, goals, STP, simulated orders) (incl. `marketrefresh.test.ts`: 6 am IST refresh window, fact merge, stale facts, new-first deck) (incl. `rewards.test.ts`: card draws, golden cards, sample-coupon gating, Pro perk) (incl. `voice.test.ts`: Hinglish detection, reply style, per-language Sarvam voice, keyterms) (incl. `pricing.test.ts`: prices, decoy maths, voice gating, caps, feature plan, legacy keys, college emails) (incl. `growth.test.ts`: segments, loan mix/EMI, check-in streaks, access rules, employer pricing, share text) (incl. `taxstory.test.ts`: tax-story maths, break-even, confidence, ZIP validity, CA intent) (incl. `analytics.test.ts`: funnel maths + new dream quick-picks) (incl. `dreamdraft.test.ts`) (incl. `marketdeck.test.ts`) (incl. `visuals.test.ts`: dream match, cost split, savings path, Hindi labels, trigger gate) (incl. `market.test.ts`: impacts, news themes, RSS parse, source gating) (incl. `lang.test.ts`: reply-language detection) (incl. `fileparse.test.ts`: CSV/holdings/capital-gains server parsing) (+ `translate.test.ts`: chunking, truncated-reply salvage, failure fallback) (incl. `brain.test.ts`, 44 checks: money map, planning maths
  round-trips, dreams waterfall, cascade, affordability, life events, next-moves ranking, engine-agreement) across `test/*.ts` (the script loops
  every file): `calc` (tax/filing/score/networth math + edge cases), `engines` (score dimensions, ITR
  form branches, surcharge + **marginal relief**, **capital-loss set-off / carry-forward / house-property
  & business loss / depreciation**, investment risk logic, goals), `services` (alerts, statement analyser,
  actions, insurance, tax copilot, investment guardrails), `branches` (recurring/reduce, growth levers,
  edge bands), `guardrails` (SEBI block/allow patterns + AI context), `middleware` (rate-limit + JWT auth
  with mocked req/res), `webparsers` (date/money/Form-16 + payslip extraction from `web/src/lib/statementParse`,
  incl. real Indian salary-slip integers and Form 16 Part A/B totals).
  Pure functions only — no DB. Run after any logic change. Untested without infra: DB-backed routes
  (need Postgres) and React components (need a frontend test runner).
- **Security:** all SQL parameterised (the few interpolated bits use whitelisted column names); every
  `/:id` route scopes by `user_id` (or `ca_id`); rate limits on OTP, AI Q&A, statement/transaction/filing
  endpoints; server refuses to boot in production with default JWT secrets.

---

## 11. CA portal
A second account type (Chartered Accountants) alongside users. Built across phases 1–5; **reworked as the "CA desk" in D-100**:
- **Login** `/ca/login`: email code (`/ca/auth/email/send|verify` → login, or a 30-min `signup_token` → `/ca/auth/email/register`),
  mobile OTP for older accounts, and **demo practices** (`GET/POST /ca/auth/demo`, `db/caDemo.ts`: CA Meera Iyer (Pune), Rahul
  Bansal (Delhi), Ananya Rao (Bengaluru) linked to demo personas with chat, requests, stages and notes — reset on every demo login;
  off with `DEMO_LOGIN=off`).
- **First-login brief** (`CaBrief`, `cas.onboarded_at`, `POST /ca/profile/onboarded`; demo CAs see it every time): connect →
  just ask in chat → request documents → nudge → tax is computed → reports. "How it works" re-opens it.
- **Dashboard** `/ca` (`GET /ca/dashboard`): who's waiting, totals, stage pipeline filter, per-client ITR form / tax / refund-payable /
  docs / open requests, stage dropdown, Nudge, tax calendar (`upcomingDeadlines`), add client by code, approvals.
- **Client workspace** `/ca/client?id=&tab=`: Overview · Tax & what-if (`/ca/clients/:id/whatif`, 28 `WHATIF_FIELDS`, nothing saved,
  "send these numbers" posts `whatIfSummary` in chat) · Documents (tick-box requests, shared checklist, files + monthly records) ·
  Chat (quick messages) · Reports (`/report/computation`, `/report/summary` HTML to print, `/itr-pack` zip) · Notes (private,
  encrypted, autosave). Header: filing **stage** (`ca_client_links.stage`: documents → computing → client_review → filed →
  verified; client_review/filed also alert the client) and **Nudge** (`POST /ca/clients/:id/nudge`, 7 topics, 1 per 10 min →
  urgent alert + FCM push + chat line; the client sees a pop-up via `GET /alerts/ca-nudges` — web `CaNudgePopup`, mobile
  `CaNudgePopup` in `_layout`). Shared UI in `web/src/components/ca/CaKit.tsx`; helpers in `server/src/services/caWorkspace.ts`
  (tested in `test/caworkspace.test.ts`).

> **LEGALITY (ICAI) — do not drift:** this is a **private user↔own-CA collaboration tool** (code-based handshake +
> document sharing), NOT a CA marketplace/directory. ICAI bans CA advertising/solicitation, aggregator listings for
> exclusive services, and fee-sharing with non-members. So: never add CA discovery/listing/ratings/quotes, and never
> take commission from CAs — monetise the user. See §8. The client already knows their own CA, so identity isn't
> "revealed" to strangers; that concern only applies to a marketplace, which we don't build.

- **Identity:** `cas` table; CA tokens are JWT `role:'ca'` (15m access + stateless 90d refresh — no
  rotation/revoke yet, hardening TODO). `requireCa` guards `/v1/ca/*`; `requireAuth` rejects CA tokens.
  Login/signup via the same OTP pipeline (`verifyOtp`). Self-declared signup (name, ICAI no., firm, city,
  email) — **no verification gate yet** (TODO). CA web client = `lib/caApi.ts` (`neodreams_ca_*` tokens).
- **Pages (D-100):** `/login` has a User/CA toggle → `/ca/login`, `/ca` (dashboard), `/ca/client?id=` (workspace, see above). User side = **Your CA**
  (`/advisor`) + `/advisor/[id]` (thread).
- **Handshake (`caLink.ts`):** every user & CA has a unique `connect_code` (`PW-…` / `CA-…`). Either side
  enters the other's code → `ca_client_links` row `pending` (`initiated_by`); the **other** party approves
  → `active`. If both have requested, it auto-activates. Reject/disconnect DELETEs the row (re-linkable).
- **Sharing (`caShare.ts`, active links only):** `ca_messages` (in-app chat) and `ca_documents`
  (Supabase Storage, signed URLs, ≤8 MB). CA's read-only client view computes score/net-worth/tax-pack +
  **full ITR computation** (`fullFiling`, all income heads) live from the client's profile, shows the client's
  monthly records, and offers a **downloadable client-summary report**. Documents need `SUPABASE_*` env + a
  private `ca-documents` bucket.
- **Demo:** three demo practices on `/ca/login` (D-100). Locally, email codes are `424242`.

---

## 12. Company, brand, outreach & founder admin (Nov 2026)

> Non-code context. None of this is legal advice — the family CA (and a lawyer for SEBI/IP questions) has the final word.

### 12.0 Status (3 Dec 2026, D-77)
- **Name approved by CRC/MCA:** Neodream Technologies Pvt Ltd; incorporation starting via the family CA. **"NeoDreams"
  trademark looks free** in classes 9/36/42 → file in the company's name after incorporation (formal search first).
- **Target = income, not age (D-103, 17 Dec, Suhas sir):** core customer = **aspiring earners ~₹15k–60k a month, any age** (salaried tier-2/3 + metros, gig/delivery, shop owners, teachers/nurses/clerks, first-jobbers); Daisy is one face of it. Name NeoDreams final + Hindi slogan; Hindi-first, voice-first, small monthly payments. Model: TAM 15 Cr earners (estimate), SAM 4.9 Cr; ARR 2032 ₹15.8 Cr, EBITDA+ Mar 2032 (from the LIVE model).
- **Auto-sync (D-104):** current model = **`NeoDreams-Financial-Model-LIVE.xlsx`**, built by `python3 sync/sync.py` from `finance/assumptions.json` (generator `finance/live/`); route map from `strategy/route_map.json`; history in `CHANGES.md`. Weekly scheduled task "NeoDreams weekly sync". Rule in §10.
- **CA meeting + Route Map (D-102, 17 Dec):** met CA Neeta Tewari + CA Mohan (brief deck `NeoDreams-Brief-for-CAs.pdf`). Feedback: compliance across silos, trust (Form 16 sharing), go deep vertical by vertical. Plan lives in **`NeoDreams-Route-Map.html`** (Cowork artifact `neodreams-route-map`): 8 verticals with depth ladders/rules/rivals/experts/plan B, 5-phase path with gates, who-when lanes, risks, **8-week research sprint Jan–Feb 2027** → go/wait/drop. Key flags: SEBI RIA also unlocks AA (FIU); insurance compare screen may need IRDAI registration (lawyer check); tax engine → new Income-tax Act before 2027 season. Edit the `V`/`PHASES`/`PEOPLE`/`RISKS`/`SPRINT` arrays in the HTML to update it.
- **Model v3.2 — CURRENT (D-101, 16 Dec):** v3.1 + Plan 5 voice replies, smaller perks, Pro mix 17% (assumption), enterprise seat ₹1,540 (Vighnesh benchmarks). `NeoDreams-Financial-Model-v3.2.xlsx` (generator `finance/model_v3_2/`, `bridge.py` = step-by-step). Base: ARR Mar 2032 ₹17.2 Cr, EBITDA FY31-32 −₹0.83 Cr, EBITDA+ Dec 2031, OCF+ Aug 2031, deepest loss ₹10.6 Cr, peak burn ₹28.4 L; same raise.
- **Funding plan v3.1 (D-97, 15 Dec — refines D-96; model superseded by v3.2):** same pre-seed **₹2 Cr iSAFE at ₹13 Cr cap (≤15.4%)**; seed moved earlier to **Mar 2028 (m12): ₹7.5 Cr at ₹26 Cr pre** right after the RIA (Nov 2027) and launch (~2,500 paying, ~₹57 L ARR). Model `NeoDreams-Financial-Model-v3.1.xlsx` (22 sheets incl. "What changed"; generator `finance/model_v3_1/`): new prices with a 0.85 conversion effect, 65% yearly, store fee 30% yr-1 / 15% after, contingency 15%→12%→10%→8%, 2030 price rise 5%. Base: 80,925 paying + ₹15.9 Cr ARR Mar 2032, revenue FY31-32 ₹13.1 Cr, GM 44→69%, LTV/CAC 3.7x, payback 7.2 mo, peak burn ₹30.5 L, lowest pre-seed cash ₹88.6 L, default-alive +₹26 L, deepest loss ₹11.9 Cr, OCF+ Nov 2031, EBITDA+ FY32-33, founders 58.7% after seed. **Investor deck + doc still carry v3 numbers — rebuild before sending.**
- **Funding plan v3 (D-96, 10 Dec — refined by D-97):** pre-seed **₹2 Cr post-money iSAFE (CCPS) at ₹13 Cr cap** (≤15.4%, 20% discount, pro-rata, no board seat), gated on incorporation + Razorpay live + 100 founding members paying + trademark filed; seed **₹7 Cr at ₹32 Cr pre, Jul 2028** (gates: RIA granted, 4,000+ paying, first renewals ≥40%, ~₹80 L ARR, 2 employer pilots). Total equity ₹9 Cr; founders 62.4% after seed (Yash 61.8%). Lean costs: founder ₹60k/mo → ₹1.2L after seed; founding engineer ₹18 LPA + ESOP; MacBook Air M4 for builders; insurance arm removed; 30 people by Mar 2032. Harder assumptions: first yearly renewal 42→55%, later 65→72%, monthly churn 9→7%, paid CAC ₹1,300→1,700 (blended ₹650→850). Base: 84,915 paying + ₹15.9 Cr ARR Mar 2032, revenue FY31-32 ₹13 Cr, LTV/CAC 3.6x, payback 7 mo, GM 53→72%, peak burn ₹29 L/mo, lowest cash ₹50 L (Jun 2028), OCF+ Sep 2031, deepest loss ₹10.3 Cr; default-alive test passes. Scenario switch Inputs row 5 (Bear/Base/Bull). Model `NeoDreams-Financial-Model-v3.xlsx` (21 sheets; regenerate with `finance/model_v3/` — `python3 capture.py` then `build_v3.py`), deck `NeoDreams-Investor-Deck-v3.pptx` (42 slides, `finance/model_v3/build_deck.js`), doc https://claude.ai/artifact/74SRgUtL1x1L81FsBoVxjH (incl. negotiation playbook + walk-away lines).
- **Funding plan v2 (D-90, 8 Dec, superseded by D-96):** pre-seed ₹3 Cr iSAFE/CCPS at ₹13 Cr post-money cap (≤23.1%, 20% discount), cash Apr 2027, gated on incorporation + ~100 paying members; seed ₹11 Cr at ₹40 Cr pre, Jul 2028 (gates: RIA, 4,500+ paying, ~₹1 Cr run-rate, renewals 60%+, 2 employer pilots); founders 54% after both + 8% ESOP; cash floor ₹55L; OCF positive Oct 2031; Mar 2032 1.44 lakh paying, ₹26.8 Cr run-rate, 33 people. Founder pay ₹1.5L/mo → ₹2.5L (after seed) → ₹3.5L (Y4). Ring-fenced ₹60L = ₹10L RIA deposit + ₹50L optional IRDAI corporate-agent subsidiary (Apr 2030; no commission revenue in base; D-76 stands). Model `NeoDreams-Financial-Model-v2.xlsx` (old model kept for history). Doc https://claude.ai/artifact/C7skr1Hh1L7RRQEy1fRofB
- **Funding plan (D-79, 5 Dec, superseded):** ask for mentors/advisory board/intros/pilots only; optional iSAFE (CCPS) after incorporation, ≤₹60L at ₹4 Cr post-money cap (≤15%); lean 18-month need ₹53.5L, ₹60L lasts 21 months, break-even ~7–8k paying users (mid-2029). Plan doc https://claude.ai/artifact/GK6nhQphDky1W3tBqKdZkb ; model sheets "Funding & Runway" + "SAFE".
- **14 Dec cohort investor day = NOT raising.** Show demo + research + plan; ask for introductions (advisers, employer
  pilots). Pre-seed target ~mid-2027 after incorporation + SEBI RIA + ~100 paying founding members.
- **Pricing v2 (D-77; LIVE in code since 7 Dec, D-80):** Plan ₹249/mo · ₹1,999/yr (no voice,
  capped chat/doc reads) · Pro ₹399/mo · ₹3,499/yr (+ voice EN/HI, unlimited AI under fair use) · Student ₹100/mo · ₹799/yr ·
  Enterprise custom per-seat quote · 30-day money-back guarantee. Model `NeoDreams-Financial-Model.xlsx` (project root;
  Inputs → Compare/Projection/Unit economics/Valuation/Cap table; scenario Inputs!C4; price penalty Inputs!C56:C57; voice
  cost Inputs!C37:C38). Base: Y5 ₹22.7 Cr net revenue, break-even Y4, ~₹1.15 Cr needed (7 Dec: AI cost now from usage rows Inputs!C60:E63 — chats, doc reads (Plan cap 20), cost per call). Prep doc:
  https://claude.ai/artifact/9yVDGyv7m8EdaCQrdw3ND5 (pricing, unit economics, 5-yr projection,
  EBITDA/cap table/valuation/SAFE basics, negotiation, moat/beachhead, GTM & funnels, cohort checklist, CA agenda).

- **Rebrand done (D-78, 4 Dec 2026):** product = **NeoDreams**, AI/mascot = **Neo**. Always write **"NeoDreams"** (capital D; wordmark Neo*Dreams*); lowercase only in code ids; legal entity stays "Neodream Technologies Pvt Ltd". After pushing: run
  `cd mobile && npx expo prebuild --clean` before the next native build (new bundle id `in.neodreams.app`, fresh install);
  point the EAS project slug at `neodreams`; optionally rename the Vercel/Railway projects (cosmetic). Domain switch DONE 6 Dec 2026 (neodreams.in, §7); the settings involved were
  `web/src/lib/brand.ts` + `mobile/src/lib/brand.ts` + env (`NEXT_PUBLIC_API_URL`, `APP_URL`, `EMAIL_FROM`, `CORS_ORIGIN`,
  `EXPO_PUBLIC_API_URL`) + DNS.

### 12.1 Incorporation — Neodream Technologies Private Limited (D-62…D-65)
- **Name:** **Neodream Technologies Private Limited** (option 1), **Neobud Technologies Private Limited** (option 2).
  "Neo" = Yash's dog. Research (public registries, not the MCA tool): "Neo" is very crowded in finance (Neo-Progress
  Fintech, Neobillion Fintech, Neofin Technologies, Neo Finance Pvt Ltd; **Neo Group** owns Neo Wealth / Neo Asset Mgmt /
  NeoFinity) → avoid "Neo + Fin/Fintech/Finance"; "Fintech/Finance" in a name also invites ROC/RBI questions → use
  "Technologies". Taken/risky: Neofinity, Neokosh (≈ Neuokosh Capital), Neo Yug (Haryana edtech). Other shortlisted:
  Neopaw, Neoarth, Neomitra, Neoplan. Still run the MCA "check name" + IP India trademark search before filing.
- **Company name ≠ product brand.** The app is now **"NeoDreams"** (D-78) and its AI is **Neo**; trademark the brand in the company's name.
- **State / office:** Haryana (founder's family home); ROC Delhi covers Haryana; Haryana appears to levy **no Professional
  Tax**; Haryana Shops & Commercial Establishments + Labour Welfare Fund if applicable. Address: from Yash's father.
- **Directors:** Yash Saini + father **Mr. Dayanand Saini** (both Indian residents).
- **Shareholding 99 : 1** (Yash 9,900 shares, father 100) — keeps the cap table clean for investors; father's 1% meets the
  2-shareholder minimum and can be transferred later.
- **Capital:** authorised **₹10,00,000** (1,00,000 × ₹10) — headroom for ESOP/investor issues without raising the ceiling
  (MCA filing fee is nil up to ₹15L authorised; Haryana stamp duty small); paid-up **₹1,00,000** (Yash ₹99,000, father
  ₹1,000), deposited after the bank account opens, then INC-20A. (₹10,000 paid-up would also be legal if cash is tight.)
- **MOA objects (broad, "subject to licence"):** main = software/technology platform for personal finance (planning,
  education, document organisation, tax computation/preparation). Other: insurance distribution (partners / IRDAI
  intermediary), mutual-fund distribution (AMFI ARN), referral / Authorised-Person tie-ups with SEBI stockbrokers (the
  "broker aggregator" idea), investment advisory & research (only if SEBI-registered later), ERI/tax filing, data &
  analytics, digital marketing/lead-gen, IT & consulting, any other lawful business. **Excluded:** lending, deposits,
  NBFC, chit funds, banking. **SEBI note:** advice and distribution must be segregated (one entity can't advise and
  distribute to the same client) → if RIA is ever pursued alongside ARN/insurance, use a separate subsidiary. The app
  itself stays **education / category guidance — never describe it as "investment advice"** (that needs RIA).
- **Who files:** the **family CA** (dad's preference; personal relationship — fees/timelines are discussed privately, so
  the requirements doc carries no cost/timeline questions). Comparison done: Startupwala quoted ₹13,999 (+₹1,999 Udyam)
  for Pvt Ltd (capital < ₹5L, 2 promoters) ≈ ₹7.3k govt fees/stamp/DSC + ₹6.3k professional; its "free perks" (PAN, TAN,
  EPFO, ESIC, PT come with SPICe+/AGILE-PRO-S anyway; Udyam is free on the govt portal; domain/hosting/10 emails ~₹2–4k and
  already owned) are standard — the CA can do all of it.
- **Requirements doc sent to the CA** (keep both in sync if edited): Claude Doc
  https://claude.ai/artifact/LTHijCTkrGBFVKdBLxt6Fb · Google Doc
  https://docs.google.com/document/d/1c0AT-Bss76juhpO-uH588wcTf4_uq1-Mv3Nriv2NCf0/edit . Contents: company details table,
  MOA objects, brand note (NeoDreams), Step 1 incorporation (name approval, DSC+DIN ×2, MOA/AOA, COI + PAN + TAN, EPFO/ESIC,
  current account at [BANK], Haryana Shops & Est.), Step 2 first months (board meeting + auditor ≤30 days, share
  certificates ≤60 days, capital deposit + INC-20A ≤180 days, bookkeeping), Step 3 registrations (Udyam, DPIIT with MAHE IC
  support letter, 80-IAC after DPIIT, GST only if advised), and "guide me on": trademark (Neodream/NeoDreams, cl. 9/36/42),
  **founder IP assignment** (code, app, designs, paywatch.in built pre-incorporation → assign to the company; investors
  check this), founders' agreement with father. Documents list was removed by Yash (handled in person).
- **Rules checked (Nov 2026):** DPIIT recognition — 10 yrs / ₹200 cr turnover (2026 notification; deep-tech 20 yrs /
  ₹300 cr); 80-IAC tax holiday — 3 of first 10 years, incorporated before ~1 Apr 2030, via the Inter-Ministerial Board;
  under the Income-tax Act 2025 (from tax year 2026-27) the deduction is renumbered (≈ s.140) — CA to confirm. Angel tax
  abolished. GST not mandatory below ₹20L services turnover, but billing issues GST invoices → CA to advise timing.

### 12.2 College — final-year project
- Startup taken as the **final-year project** (route mentioned by Dr. Mohammed Zuber); **Dr. Suhas Prabhu** agreed to be
  the mentor; email sent to **Dr. Mathew Peter** (IC) — written without a product name (rebrand was pending then).
- **8 Dec 2026: guide allotted — Mr. Suhas D Prabhu** (primary, SBSHM; suhas.prabhu@manipal.edu); enrollment ID 230958090;
  domain Fintech; type = business venture incubated at MIT/MAHE IC (no internship). Coordinator Dr. Shilpa Shetty H.
  Rules (Project Guidelines.pdf + coordinator mails): ≥16 weeks certified by the concerned authority (→ MAHE IC certificate);
  report to guide + **meeting minutes**; daily attendance register (ask guide how it applies); **weekly work-done log** in the
  department template, signed by the guide, submitted at final eval; mid-term by **15 Mar 2027**, end-term by **30 Apr 2027**
  (in person, ≥30 days apart); report approved by guide, **plagiarism < 15%, AI content < 20%**; sections: Introduction,
  Literature Review, Objectives, Hypothesis, Methodology, Data Analysis, Discussion & Conclusion, Implications, Limitations.
  **Paperwork system = `fyp/`**: `project.json` (source of truth; Week 1 = 7 Dec 2026) → `python3 fyp/fyp.py build` →
  `fyp/out/Work-Done-Log.docx|pdf` (exact template layout) + `Meeting-Minutes.docx|pdf`; `fyp.py status` shows the week + its
  commits. **When Yash says "update my FYP log":** run `status`, turn that week's commits/DECISIONS + what he says into 3-8
  plain-English bullets in `weeks[n].done` (outcomes, not code jargon), add any meeting/remark he mentions, run `build`, give
  git commands. Never write the final report for him (AI-content limit); `fyp/Report-Outline.md` is a plan only.

### 12.3 Survey campaign (validation, Nov 2026) — unbranded
- **Goal:** ~1,000 responses across segments; surveys never showed a product name (D-66).
- **Forms:** Students → `https://forms.gle/163azSFxV7YPgjf2A` (gift-card "chance to win" draw for 2–3 winners);
  25–40 + 50+/retirement → `https://forms.gle/sxXcYrrqTbewDoqCA` (no gift card; word of mouth + groundwork).
- **Share assets (project root):** `Survey-Share-Image.png` (student form QR), `Survey-Share-Image-25-plus.png` +
  `QR-Survey-25-plus.png` (25+ form). QRs are **static** (Python `qrcode`, URL encoded directly) → never expire; they
  break only if the form link changes. Generator: outputs `survey_poster.py` (recreate if needed).
- **Gift-card draw (legal posture, not legal advice):** free entry + "chance to win" is a promotional draw, low risk if
  rules are stated (number of winners, draw date, one entry per person, free entry, not affiliated with the gift-card
  brand, avoid brand logos); keep draw contact details **separate** from survey answers (separate route/form) and
  delete them after the draw (DPDP). Waitlist / early access is a separate optional question.
- **Outstanding fixes advised (not confirmed):** student form — a separate "enter the draw? Yes/No" question (waitlist
  "No" currently forces gift-card contact), typo "Preferred gift cad", Hindi description still says "8 मिनट" while
  captions say 2–4 min; 25+ form — add "Retired" + retirement dreams, neutral description for 50+, "Can't say until I
  try it" option; use the 25-plus poster for those groups.
- **Distribution done:** WhatsApp captions per segment; LinkedIn post (short, **link in the first comment with context**
  so LinkedIn doesn't hide it); email to the HOD to circulate to faculty (25+ form, 4 min, anonymous, EN/HI, mentions MAHE
  incubation, no startup name).
- **Rejected ideas:** "Dream Check" mini-site (revealed the brand + asked for income); unbranded money-personality game
  (built in `money-personality/` — index.html + apps-script.gs + README — kept but **not used**; Yash chose "form only").
  Mentor (Upendra) feedback: the form felt long and "why would I fill a stranger's form" → keep it short, segment it,
  lead with the respondent's benefit.
- Name brainstorm for the rebrand also happened (outcome: Neodream/NeoDreams, §12.1).

### 12.4 Vighnesh docs (Nov 2026)
- **v2 (24 Nov, current) as Word/Google-Docs files in the project root:** `NeoDreams-How-the-App-Works-v2.docx` (every
  page, data-in today vs with tie-ups, journey, new Tax page, CA request flow, ITR pack, partner seams, rules, glossary)
  and `Task-8-Value-Map-Partners-v2.docx` (value inventory 28 Nov → competitor map 2 Dec → edge 4 Dec → partner long list
  incl. **data partners** 6 Dec → pitches 9 Dec → connected BMC 10 Dec → investor day 12 Dec). Upload to Drive → opens as
  a Google Doc. Generator: outputs `build_docs.js` (docx-js) + Graphviz diagrams. **Keep in sync when features change.**
- Superseded v1 Claude Docs: workflow https://claude.ai/artifact/GpTHJJ3yDQTBdM8aUL29EN · Task 8
  https://claude.ai/artifact/6exAgesNxigapxUeUDvGb6 . Research findings: https://claude.ai/artifact/9HYp3wHKdfiTo4c9xmVoMf

### 12.5 Voice cost — **updated 7 Dec 2026 (D-81): all-Sarvam ≈ ₹0.7 per voice reply** (Bulbul v4 Flash ₹20/10k chars ≈ ₹0.6 for ~300 chars + Saaras ₹30/hr ≈ ₹0.07 + Haiku ≈ ₹0.05). Older Nov 2026 estimate below (list prices — real spend is in each provider dashboard)
- Routing (code): EN TTS = ElevenLabs `eleven_multilingual_v2` voice "Sarah"; HI TTS = Sarvam `bulbul:v3` speaker
  `ritu` (ElevenLabs fallback); STT = ElevenLabs Scribe v2 if key set, else Sarvam saaras:v4→v3→saarika:v2.5, else device;
  reply text = Claude Haiku 5.5 (voice) / Sonnet 5.5 (chat). Check live providers at `GET /v1/voice/status`.
- Per voice reply (~8 s speech in, ~300 chars out, ₹88/$): **English ≈ ₹2.7** (TTS ≈ ₹2.6 at $0.10/1k chars = ~95%),
  **Hindi ≈ ₹1.0** (Bulbul ₹30/10k chars ≈ ₹0.9; Sarvam STT ₹30/hr). Haiku 5.5 ($0.10/$0.50 per M tokens) ≈ ₹0.05.
  Typed chat ≈ ₹0.05–0.30/message. TTS replies are LRU-cached.
- Cheap levers (not done yet): `ELEVENLABS_TTS_MODEL=eleven_flash_v2_5` (env only, ~½ price) or Sarvam Bulbul for
  English (Indian-English voices, ~3× cheaper; small code change).
