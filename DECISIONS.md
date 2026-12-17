# NeoDreams — DECISIONS (why we chose what we chose)

> A running ledger of the meaningful decisions behind NeoDreams — product, technical, compliance
> and business — each with the reasoning and the main alternative we rejected. Read this before
> re-litigating a settled choice. **Append new decisions as they're made; don't delete history —
> if a decision is reversed, add a new dated entry noting what changed and why.**
> Format: **D-##  Decision** — Why · *Rejected: alternative (reason)*. Last updated: 8 Dec 2026 (D-01…D-90).

---

## A. Positioning & product

**D-01  "Personal-finance operating system," not another tracker.** One app across income, spending,
savings, investments, loans, insurance, tax — that tells you *what to do next*. Why: PFM apps die from
*tracking, not acting*; the guidance/action layer + a moving score is the antidote and the differentiator.
*Rejected: pure expense tracker / single-vertical app (commoditised, low retention).*

**D-02  "Ask Neo" → renamed "Ask Neo" as the hero.** A private CFO in your pocket, grounded in
the user's own numbers, in beginner language. Why: it's the emotional hook and the thing no silo competitor
offers; surfaced in nav + dashboard + landing. *Rejected: burying AI as a sub-feature.*

**D-03  Works ALONGSIDE the user's CA — never "replace your CA."** Framing: helps your CA now (CA-ready
packs, computed returns), may reduce the need over time. Why: audits/certifications legally need a CA (§ compliance),
and antagonising CAs kills a distribution channel. *Rejected: "no CA needed" (false + legally risky + hostile).*

**D-04  Serve students (~19–23) AND working professionals.** `employment_type` includes `student` and `both`
(salaried + business). Why: capture users at first-earner stage, build lifetime habit; students are underserved.
Score/insurance/tax all adapt (no life-cover pressure with no dependents, no tax pressure below threshold).

**D-05  Value ladder: one-time hook → recurring subscription.** Free Money Health Score + "what to invest in"
as the hook; recurring value = alerts, briefing, tax copilot, watchdog, autopilot, vault. Why: the recurring
engine is what justifies a subscription and drives retention. *Rejected: one-off report (no recurring revenue).*

**D-06  Money Health Score is the dashboard hero, animates 0→score on every visit.** Why: one understandable
number turns a diffuse financial picture into something a beginner can act on and feel progress against.

**D-07  Tagline (first "Watch your money grow", tied to the old name; since D-78: "Every dream, a plan.").** Why: positive/aspirational, compliant
(their dreams and their money, not a return promise).

---

## B. Compliance lanes (the ones we must never drift out of)

**D-08  SEBI: education/organisation only — never name a security.** Only asset-class / fund-**category**
guidance; no <3-month price data beside a named security (finfluencer rule). Why: naming products or giving
paid specific advice triggers SEBI RIA registration and finfluencer rules. *Rejected: naming funds/stocks now.*

**D-09  Tax: "prepare, compute & guide self-filing," not "we file for you."** Why: preparation/computation
needs no licence (removes the CA for most salaried individuals); one-click e-filing needs **ERI** registration;
audits/15CB need a CA. Engine flags the audit case. *Rejected: claiming full e-filing before ERI.*

**D-10  Investing near-term path = AMFI Mutual Fund Distributor (ARN).** NISM V-A + ARN (~₹3–5k, low barrier)
→ route MF/SIP via BSE StAR MF (Cybrilla/FintechPrimitives). MFD = distribution (trail commission), NOT advice.
Why: cheapest way to let users *actually* invest; distribution-native monetisation. *Rejected now: SEBI RIA
(advisory fees, heavy), direct stockbroking (needs separate licence — offer later via broker partner like smallcase).*

**D-11  Insurance near-term = tech + discovery layer ON TOP OF a licensed partner.** Build the whole UX;
the regulated sale is owned by an embedded-insurance partner (Zopper/Riskcovry) or broker via their quote/issue
APIs. Go live without our own licence, validate, then decide the licence path. Why: fastest compliant path to
revenue. Longer-term option: **IRDAI Corporate Agent** (₹50L net worth, ≤9 insurers/line, own the margin — CRED
model). *Rejected: selling/collecting premium ourselves before licensed (illegal).*

**D-12  Insurance applications are INTENT-ONLY today.** Real catalogue + ranking + **indicative** premiums +
in-app application (`insurance_applications`) shown as "submitted — issuance activating soon." No premium
collected, no policy issued. Why: legal until the corporate-agent licence / partner API is live. Going live
changes only the data source + issue/pay step — **no UI/engine rebuild.**

**D-13  Compliance wording is enforced in the UI.** Badge "★ Matches your inputs" (not "Recommended"),
"Lowest indicative premium here" (not "Best-priced for you"), CTA "Continue with our licensed partner." Why:
"best/cheapest/we recommend/we're your advisor" cross IRDAI + SEBI lines.

**D-14  CA feature stays a PRIVATE user↔own-CA tool — never a marketplace.** Code-based handshake + document
sharing only. Why: ICAI bans CA advertising/solicitation, aggregator listings, and fee-sharing with non-members.
So: no CA discovery/listing/ratings/quotes, and **never take commission from CAs — monetise the user.**
*Rejected: CA marketplace/directory (ICAI violation).*

**D-15  Data residency + DPDP posture.** Supabase Postgres **Mumbai** for India residency; consent ledger,
JSON export, hard delete, AA revocation, audit log built. Why: NeoDreams is a Data Fiduciary under DPDP 2023.
*To formalise: standalone consent notice, breach process, grievance officer, under-18 parental consent.*

**D-16  Keep AA on mock until FIU.** Bank data via statement upload, not live AA pull. Why: live AA needs
**FIU** registration (Sahamati + Finvu). *Rejected: wiring live AA before registration.*

---

## C. Technical / architecture

**D-17  Money in paise everywhere.** Integer paise in DB + server; format at the UI edge only. Why: avoids
float rounding errors in financial math. *Rejected: storing rupees as floats/decimals in the app layer.*

**D-18  Mobile OTP auth + short JWT + rotating refresh, tokens in localStorage.** 15-min access / 90-day
rotating refresh; OTP never returned to client. Why: low-friction for Indian users (no passwords), rotation
limits refresh-token theft blast radius. *Rejected: password auth, long-lived access tokens.*

**D-19  One codebase for web + mobile (Next.js static export + Capacitor).** Same screens, wrapped natively
with biometric lock/splash/haptics/push. Why: a solo founder can't maintain two apps; the native layer is a thin
`lib/native.ts` that no-ops on web. **Consequence:** mobile "version" = a build step (`cap:sync`), not separate
code — but the native artifact goes stale until you re-run it (see WORKFLOW §8). *Rejected: separate React
Native / native apps (2–3× the work).*

**D-20  Idempotent SQL schema + Pre-Deploy migrate.** `schema.sql` is all `CREATE IF NOT EXISTS` / `ALTER ADD
COLUMN IF NOT EXISTS`; Railway Pre-Deploy runs `migrate:prod`. Why: additive changes ship with a normal push,
no manual migration. *Caveat: non-additive changes (drop/rename/type) still need hand-run SQL.*

**D-21  Deterministic, unit-tested engines for all money math (149 assertions).** Tax/score/networth/filing
are pure functions, no DB, tested (`calc/engines/services/branches/guardrails/middleware/webparsers`). Why:
correctness is existential for a finance app; pure functions are testable without infra. AI is used only for
*reading documents* and *Q&A*, never for the core computation. *Rejected: LLM-computed tax/score (non-deterministic,
unauditable).*

**D-22  AI reads documents but the user always confirms before save.** `docAI.analyzeDocumentGeneric` (Claude)
identifies + validates doc type + reads fields + `readable` flag; deterministic `parsePayslip`/`parseForm16`
fallback when no API key. Why: layout-robust extraction without trusting the model blindly; graceful degradation.

**D-23  Every write recalculates the score + saves a RAG note.** Single funnel `recalculateAndStoreScore()`.
Why: keeps the score and Ask Neo always consistent with the latest data. *If you add a write path and skip
this, you ship stale numbers.*

**D-24  Reverse-on-delete for records.** Each record stores a `contribution` JSONB (prev tax_data + txn
fingerprints) so deletion restores prior state and warns with `affects[]`. Why: uploads mutate shared `tax_data`;
deletes must be safely reversible. *Rejected: irreversible merges (corrupts the tax picture).*

**D-25  Statement import de-duplicated by fingerprint, inside a transaction.** sha256(date+amount+dir+desc) +
partial-unique index; `withTransaction()` for ACID. Why: users re-upload overlapping statements; dupes would
inflate spend and corrupt the score.

**D-26  SWR read cache + SSE push, cache busted on every write.** `swr()` renders instantly then refreshes;
`/v1/events` SSE pushes a tiny signal (not data) so CA/user threads refresh live. Why: the app felt slow
refetching on every nav; caching + push fixes it without ever showing stale post-write numbers.

**D-27  App-layer AES-256-GCM encryption at rest for sensitive files/messages.** `encryption.ts` (server-held
`ENCRYPTION_KEY`) for CA docs, vault, records, insurance policies. Why: protects against a DB/storage breach.
*Note: NOT end-to-end — server can decrypt to show a CA the client's docs (by design).* *Rejected: plaintext at rest.*

**D-28  Deferred loading curtains + subtle nav bar (not forced full-screen).** `LoadingScreen` reveals only if
loading > 200ms; global nav = a thin top progress bar. Why: forced curtains felt heavy on fast/cached loads;
they should appear only when data genuinely takes time.

---

## D. Business / founder / go-to-market

**D-29  Incubate at MAHE Innovation Centre first.** Why: mentor (Dr. Mohammed Zuber / Dr. Mathew Peter),
help on trademark/registration/interns/workspace, credibility. Now moving to validation + commercialisation (TRL 7).

**D-30  Join the XElevate Super Accelerator (Cohort 3).** Accepted Aug 2026; 60% scholarship, net fee ₹50,000.
Why: the next stage is validation/adoption/scale/investor-readiness, which is exactly the accelerator's value —
and the hard part (the product) is already built. *Weighed: "post loudly now" vs stay heads-down → chose to
delay the public LinkedIn announcement until trademark is filed + there's traction (stronger, safer post).*

**D-31  Pricing restructure (Jul 2026): drop Family, add Free anchor, charm prices + struck "regular."**
Free ₹0 (anchor) · Starter ₹199 (was ₹349) · CFO ₹499 (was ₹799, "Most popular"). Why: Free anchors the paid
tiers; charm pricing + struck regular price creates a launch-discount pull; Family was never built. *DB CHECK
still lists `family` for back-compat; migrate stragglers `UPDATE users SET plan='cfo' WHERE plan='family'`.*

**D-32  First hire = Market & User Research intern (Vighnesh), task-based, ₹8–10k/mo merit stipend.** Why: the
current need is validation (competitor/user research), not marketing/content/design (those come post-validation).
Stipend range rewards quality (research, deliverables, method, turnaround, initiative). *Held off on Product &
Feedback (overlaps founder + research intern) and Finance/Domain (revisit only for a strong candidate; founder to
skill up on the tax/compliance engine first before directing that work).*

**D-33  Company structure: Private Limited (leaning), registered in hometown with local CA/CS help.** Why:
the only structure VCs fund (equity shares/ESOPs), and what regulators expect for licences (corporate-agent net
worth). Needs 2 directors/shareholders → add a trusted hometown family member/co-founder with a small stake while
keeping control. *Rejected: OPC (can't take VC, must convert), LLP (VCs won't fund), sole proprietorship
(unlimited liability, not fundable). Also do Startup India (DPIIT).* *(Not yet incorporated — confirm with the attorney/CA.)*

**D-34  Intern documentation handled via the IC pre-incorporation.** Since NeoDreams isn't registered, the IC
registers the intern and issues the internship letter on the founder's recommendation; founder mails induction +
completion. Why: can't issue a company-letterhead offer/certificate before incorporation; protects against
mis-issuing documents. Stipend is NeoDreams' own call (paid by founder from 22 Aug start).

**D-35  Trademark before heavy public promotion.** File the brand (then "PayWatch", now "NeoDreams" — D-78) (classes 9/36/42) with IP India via the
attorney (Mr. Pranav Bhat) before loud launch. Why: promote a name we have a claim to; avoid weakening the IP
position. *Placement note: IC confirmed no MIT placement-cell bar on having a registered startup; manageable via
shutting/transferring directorship if a placement offer is taken.*

**D-36  Vision shift (Oct 2026): "one money brain that turns every dream into a plan."** After mentor sessions
(Upendra Namburi, XElevate) the product leads with the user's *life* — dreams and experiences (a trip, a café, parents'
health, a gol gappa) — and money/insurance/tax/investing become invisible enablers handled in the background. Primary
persona "Daisy": 22–30 first earners, small-town & metro, phone-first, no advisor. Why: people don't want to manage
money; delight and engagement come from life outcomes. *Rejected: leading with "CFO / finance app" (tracking framing,
red ocean vs FOLO/Jumpp/INDmoney).*

**D-37  The Money Brain is the single source of truth.** `services/brain/` (money map → dreams plan → life events →
ranked next moves) feeds the dashboard, Dreams page, alerts and Ask Neo, so every surface tells the same story
with the same numbers. Goal alerts now come from the brain's plan; one `liquidReserve()` definition (savings + liquid
funds + FDs) is shared by score, actions, alerts, investment and the brain. Why: a finance product that contradicts
itself loses trust instantly. *Rejected: each page computing its own view.*

**D-38  Dreams are stored as goals (meta.kind / meta.priority) — no new table.** Why: zero migration, chat goal-creation
and existing routes keep working. Plan waterfall is fixed and explainable: safety net (≤50% of free cash) → future-you
floor (10% if no SIP) → joy budget (10%, guilt-free) → dreams by priority then date; completed dreams cascade their money
to the next. *Rejected: optimiser/black-box allocation (unexplainable to a beginner and to a regulator).*

**D-39  "Can I afford it?" is deterministic, never guessed by the LLM.** `affordCheck()` returns yes-now / yes-by /
stretch / not-yet + the dreams it would squeeze + levers; Ask Neo injects the verdict and the AI must lead with it.
Why: affordability is the most emotional, most-asked question — it must be exact and consistent. Growth assumptions are
conservative by horizon (6–10%) and labelled as planning estimates, not returns (SEBI lane).

**D-40  Build launch-ready behind seams; stop research-only mode.** Every external dependency (AA bank data, insurance
quote/issue, MF execution, ERI e-filing, SMS, email, payments, push, storage) has a mock/live seam and is listed in
`GET /v1/brain/readiness` with what flips it live. Why: the founder can't get licences/APIs/real data yet, but the product
must be one "link the API" away from launch. Research continues in parallel, time-boxed (see STRATEGY.md).

**D-41  "Personal financial advisor" tagline — owner's choice, with a guardrail.** The owner chose the line for the promo;
because NeoDreams is not a SEBI RIA, public surfaces carry "Not a SEBI-registered investment adviser", and the in-app copy
avoids "advisor" claims (Ask Neo no longer promises "human advisor review"). Revisit with counsel (Pranav) before
public launch; personalised allocation/SIP suggestions may count as "financial planning" under the IA Regulations →
options: RIA partner, own RIA registration, or keep investing educational.

**D-42  Login = email OTP until SMS is legal for us.** Indian SMS OTP needs TRAI DLT (needs an incorporated company).
Email OTP via Resend; only OTP-proven emails can log in; one-tap demo login for mentors/reviewers (fake-data persona,
re-seeded each login). Supabase tables locked with RLS + revoked anon/authenticated access in the idempotent schema.

**D-43  The brain is an OS, not a feature (autopilot).** Every data change (upload, profile edit, goal edit, language
change, daily cron) schedules a debounced `brainTick` that re-plans, diffs against the last snapshot and writes what it did
to `brain_activity` (+ notifications for things that need a decision). Dreams are captured from anything the user says
(chat, voice, Hindi/Hinglish) with a catalogue cost estimate when no amount is given; spare cash above the safety net is
earmarked to dreams automatically. Nothing about dreams needs manual upkeep.

**D-44  Voice = ElevenLabs (natural TTS + Scribe STT) behind our server, device voice as fallback.** Keys never reach
the client; `/v1/voice/*` proxies + caches. Without a key the app uses the browser's best Hindi/English voice and Web
Speech recognition, so voice always works — it just sounds better with the key. Hands-free loop (listen → think → speak
→ listen) with voice-activity detection; replies in the language the user spoke.

**D-45  Hindi + English everywhere via 3 layers.** (1) brain sentences are hand-written in both languages
(`brain/i18n.ts`, works with no AI key); (2) core UI via a dictionary (`web/lib/i18n.tsx`); (3) everything else is
auto-translated on the fly by Claude with a DB + device cache (`/v1/i18n/translate`, `AutoTranslate`). First-run
language prompt; language stored on the account so voice, alerts and Ask follow it.

**D-46  Ask Neo is an overlay, not a page.** From any screen: Talk / Type chooser → full-screen voice orb or a
side panel/bottom sheet chat on top of the current page. `/ask` remains only for long history.

**D-47  Overview sells the dream.** Story order: live 3D money brain with dreams in orbit → illustrated dream cards →
monthly money river → "while you were away" → future you + numbers. three.js loaded lazily, paused off-screen,
static under reduced-motion, CSS-orb fallback without WebGL.

**D-48  The public home page sells the dream too, in both languages.** paywatch.in mirrors the in-app story (3D money
brain, "say it like you'd tell a friend", dream cards, money river, autopilot feed) instead of the old "score + CFO"
pitch. Landing copy is hand-written EN + हिंदी (no AI dependency for the first impression). A dream typed on the home
page becomes a real plan right after sign-in.

**D-49  Indian digit grouping everywhere.** Users read lakhs and crores; "₹18.6 L" is ambiguous for many. All amounts
show full Indian commas (₹18,60,000), inputs format as you type; one shared formatter on each side.

**D-50  Show typical prices while a dream is typed.** People don't know what "a 2BHK in South Mumbai" or "Bali with
friends" costs, so the planner shows ranges they can tap. Built-in table first (offline, instant), AI refines; always
labelled "planning range, not a quote".

**D-51  The assistant acts, not just answers.** Chat and voice can open pages, deep-link the insurance marketplace to the
user's biggest gap and pin a do/avoid guide, edit dreams and change settings. Deterministic intent routing (works without
AI), voice + chat share one conversation, and past conversations feed a memory snippet. Hindi speech goes to Sarvam AI
(native Indian voices) because an English voice speaking Hindi sounds foreign.


**D-52  Native mobile apps instead of a web wrapper.** The Capacitor wrapper rendered the desktop-first web UI inside a
WebView (bad sizing/scaling, no native feel) and risks Apple 4.2 "minimum functionality" / Play webview rejections.
We built `mobile/` in React Native (Expo + expo-router): native screens for every feature, same API and accounts.
File parsing moved server-side (`/files/parse`) because PDF/Excel libraries don't run on the phone. Store rules are
designed in: in-app account deletion, no in-app purchase of digital subscriptions (plans are informational; paid
features unlock if the account has a plan), minimal permissions, privacy manifest. Trade-off: a second UI to maintain —
mitigated by keeping logic on the server.

**D-53  Own the intelligence; use AI for language, not for facts.** NeoDreams must feel like a finance brain of its own,
not an AI wrapper. Rule: facts, prices, maths, routing and decisions come from first-party engines and data we own and
test (tax/insurance/brain engines, `priceCatalog.ts`, `planNavigation`, `detectReplyLang`); the LLM only phrases answers
and handles open-ended language, and is never allowed to override our own data (sanity bounds). Also: always answer in
the language the user just used; navigation intent is resolved instantly (no AI) so the UI never looks stuck.

**D-54  Markets = "what changed → what it means for you", from licensed sources only (Nov 2026).** The page leads with
official facts (RBI repo, MoSPI CPI/food CPI, RBI projection — first-party table `marketFacts.ts`, cited and dated;
facts aren't copyrightable), then rupee impacts computed from the user's own profile (`marketImpact.ts`: home-loan EMI
pass-through, FD/fixed-rate, card debt, inflation vs savings/spending/dreams), then news personalised with a "why it
matters". News only from sources we may use commercially: **PIB** (Govt reuse with acknowledgement) on by default;
**NewsData.io** only with a *paid* key (`NEWSDATA_API_KEY`); **RBI/SEBI** feeds only after written permission
(`RBI_FEED_PERMITTED=1` / `SEBI_FEED_PERMITTED=1`). We show headline + publisher + link only (never full articles).
Google News RSS removed (terms don't clearly allow commercial apps). Live index prices (Nifty/Sensex) need a licensed
market-data vendor — not added. Still education only: no security named, no buy/sell calls.

**D-55  Replies about dreams come with visuals, built by our engines (Nov 2026).** Talking about a dream ("Bali trip",
"can I afford a car?") returns up to 4 cards: dream plan, cost split, savings path (now vs 6 months later), price tiers,
afford verdict. Numbers come from the brain + price tables (`brain/visuals.ts`), never the LLM — free to produce, always
consistent with the Dreams page (D-53). No stock photos (licensing) — charts and illustrations only.

**D-56  Cost discipline for AI (Nov 2026).** Right model per job: chat + document reading on Sonnet 5.5 (cheaper and
better than Sonnet 4); voice replies, translation, price estimates and small extractions on Haiku 5.5 (~20× cheaper).
Our own tables answer first (price guide calls AI only when the table knows nothing); translations cached forever;
visuals/afford/plan maths never use AI. Model ids are env-overridable (`ANTHROPIC_MODEL`, `VOICE_MODEL`, `TRANSLATE_MODEL`).

**D-57  Reply language: the app language wins; only Devanagari switches it (Nov 2026).** Replies were flipping to Hindi
in English mode (Hinglish detection, the speech engine's language guess, Hindi chat history). New rule: English app →
English replies for anything typed/spoken in Latin letters (even Hinglish); Hindi in Devanagari → Hindi. Hindi app →
Hindi, unless the message is clearly plain English. Enforced three ways: the language tag on the user turn + top of
the system prompt, a post-check (`replyMatches`) that translates a wrong-language reply, and device↔account language
sync (the screen the user sees updates `users.language`). Guardrail/limit messages are bilingual too. Refines D-53.

**D-58  Speak Hindi, get Hindi — even in English mode (Nov 2026, refines D-57).** Reply-language order: (1) an explicit
request ("reply in Hindi", "hindi mein batao", "in English please") — it also sticks for the rest of the conversation;
(2) Hindi actually used — Devanagari or Hindi in Latin letters (device speech-to-text writes spoken Hindi that way);
(3) the app language. Speech-to-text no longer forces the app language (Scribe/Sarvam auto-detect). Server STT order:
ElevenLabs Scribe → Sarvam saaras (if `SARVAM_API_KEY`) → device recogniser. Device recogniser on desktop now runs
continuously and NeoDreams ends the turn after ~1.2 s of silence, so short answers like "yes" are kept.

**D-59  Markets as "Money Wrapped" flip pamphlets (Nov 2026).** A list of headlines was boring and the "what it means for
you" part sat far below. Now every fact/news item is a bold card (Spotify-Wrapped style); tapping flips it to the
personal meaning, so the news and its impact are always one tap apart. Deck built on the server (`marketDeck.ts`) so
web and mobile match. Same licensed sources and education-only rules as D-54.

**D-60  Gamify the action plan with a level map (Nov 2026).** PFM apps die from tracking, not acting; a visible
Candy-Crush-style path makes each finished action feel like progress (level up, stars, worlds). Levels are the user's
real actions in the order NeoDreams recommends — no fake tasks, no streak pressure; XP = the score points each action adds.

**D-61  Dreams are talked through before they're saved (Nov 2026).** Auto-capturing a dream the moment it was mentioned
("Added Wedding — ₹10L estimated") felt presumptuous. In chat/voice a dream is now a draft: the assistant asks roughly when
and how much, checks affordability with the brain, suggests adjustments, and saves only when the user clearly says yes
(button or "yes, add it"). Explicit "create a goal of ₹X" also goes through a confirm. Landing/onboarding captures (where
the user typed the dream on purpose) still save directly. Refines D-43's auto-capture for conversations.
**D-62  Company name: Neodream Technologies Private Limited (backup: Neobud Technologies) — Nov 2026.** "Neo" (Yash's
dog) + "dream" fits the dreams-first vision. Company name and product brand are separate; the app may later be
renamed "NeoDreams". *Rejected: "Neo Fintech Solutions" — "Neo" is crowded in finance (Neo Group's Neo Wealth / Neo
Asset Management / NeoFinity, Neofin, Neobillion, Neo-Progress Fintech, Neo Finance), so ROC similarity rejection and
trademark conflict were likely; "Fintech/Finance" in a name also draws ROC/RBI questions. Also ruled out Neofinity
(taken), Neokosh (sounds like Neuokosh Capital), Neo Yug (taken).* Verify with the MCA name check before filing.

**D-63  Ownership & capital: 99 : 1 (Yash : father), ₹10L authorised / ₹1L paid-up, ₹10 shares — Nov 2026.** Father
Mr. Dayanand Saini is the second director and 1% shareholder (meets the 2-shareholder minimum, keeps the cap table clean
for investors, transferable later). ₹10L authorised leaves room for ESOP/investor issues without an early
capital-increase filing, while staying in the nil-MCA-fee band (≤ ₹15L). Registered in Haryana (ROC Delhi). Refines D-33
(hometown + family member + Pvt Ltd confirmed).

**D-64  MOA objects drafted broad, every regulated activity "subject to licence" — Nov 2026.** Main object = software
platform for personal finance; other objects: insurance distribution, MF distribution (ARN), referral / Authorised
Person with SEBI stockbrokers (broker-aggregator idea), investment advisory & research (only if SEBI-registered later),
ERI/tax filing, data & analytics, marketing/lead-gen, IT & consulting, any lawful business. Excluded: lending,
deposits, NBFC, chit funds, banking. Why: avoid amending the MOA every time we add a licence. Guardrail: listing advisory
in the MOA is fine, but the app stays education/category guidance (D-05/D-41) — never called "investment advice"; SEBI
requires advice and distribution to be segregated, so a future RIA arm would be a separate subsidiary.

**D-65  Incorporate through the family CA, not an online incorporator — Nov 2026.** Father's preference (the CA is a
family relationship). Checked: the online package's "free perks" (PAN, TAN, EPFO, ESIC, PT via SPICe+/AGILE-PRO-S; free
Udyam; domain/hosting we already own) are standard and the CA can do all of them. The requirements doc lists only what we
need (no fee/timeline questions — discussed personally): Claude Doc + Google Doc links in CLAUDE.md §12.1. Founder IP
assignment and a founders' agreement are included so the pre-incorporation code/domain belong to the company.

**D-66  Validation surveys stay unbranded, Google Forms only — Nov 2026.** Trademark isn't filed and a rebrand is
pending, so surveys, posters and posts never show "NeoDreams". Segmented forms (students with a free-entry gift-card draw;
25–40 and 50+/retirement on a shared form), static QR posters, link-in-first-comment on LinkedIn, HOD-circulated email to
faculty. Draw contact details kept separate from answers and deleted after the draw (DPDP). *Rejected: a "Dream Check"
mini-site (revealed the brand, asked for income — nobody types income into a random site) and an unbranded
money-personality game (built in `money-personality/`, parked).*

**D-67  Voice cost: English text-to-speech is the cost centre — Nov 2026 (note, no change yet).** Estimate per voice reply:
English ≈ ₹2.7 (ElevenLabs Multilingual v2 ≈ 95% of it), Hindi ≈ ₹1.0 (Sarvam Bulbul v3 + Saaras), Haiku 5.5 thinking
≈ ₹0.05. Options when usage grows: ElevenLabs Flash v2.5 via env (`ELEVENLABS_TTS_MODEL`, ~½ price) or Sarvam Bulbul for
English too (~3× cheaper). Keep the TTS cache. Refines D-44/D-56.

**D-68  Research-led changes: young earners first, trial-first pricing test, lead with progress hooks — Nov 2026.**
From the unbranded survey (100 valid answers; STRATEGY.md §10): (1) **first customer = working 22–30s** (25% very
disappointed, 82% waitlist) — students stay a free funnel (11%); (2) **pricing to be re-tested**: people expect
~₹600–1,000/yr and picked ₹99/month most; most 25+ won't decide before trying → 30-day free trial for everyone, then test
~₹99/month vs ~₹799/year; a premium tier only once paid features are proven. This **supersedes D-31's ₹199/₹499 monthly
prices pending the test** (code/config not changed yet — `config.PLANS` still holds the D-31 prices); (3) home screen
leads with **dream progress, weekly check-in and deadline alerts** (top 3 return reasons); voice stays but isn't the
headline (1/20 votes, highest cost per use — D-67); (4) add **children's education** and **retirement** to the Dreams
quick-picks (31+ top dreams). *Caveat: small, network-skewed sample (63% already invest) — re-check with real users.*

**D-69  Server-side product analytics for investor day — Nov 2026.** One table (`product_events`) and three funnel
milestones — sign-up → first dream → first next move done — plus activity events, written from the server where those
things already happen (auth verify, goal/dream save, action complete). Read via a secret-protected endpoint
(`GET /v1/cron/funnel`). Why: investors weigh behaviour over survey answers (D-68); the one metric is "% of new users who act
on a next move in week 1". *Rejected: a third-party SDK (Mixpanel/GA) — cookies/consent work, ad-blockers, PII leaving our
DB, and DPDP overhead for a 30-tester cohort.* Also: added children's education + retirement quick-picks, and fixed a price
catalogue bug where "education" matched the Ducati brand regex (`/ducati/` → `/\bducati\b/`).

**D-70  Tax page rebuilt as a plain-language "tax story" — Nov 2026.** The old page opened with a dense computation
nobody could read. New default tab **"Your tax"** (`GET /v1/tax/story` → `services/taxStory.ts`): one headline number +
sentence (tax for the year, per month, refund/payable), **"already saving you"** (regime choice + deductions, each in ₹),
**"how sure is this"** (estimate → partly verified → verified from Form 16 / 26AS-AIS / payslips / interest certificates,
missing ones as one-tap fixes), a step-by-step waterfall from income to tax with a one-line explanation per step, slab
picture, old-vs-new in one sentence incl. the **break-even extra deductions** the old regime would need, and the top 5
moves. Tabs: Your tax · Save more · For your CA (the full `fullFiling` computation, unchanged) · Plan ahead · File my
ITR · Learn. Same engine (`taxFiling.ts`) underneath, so the story and the CA view always match. Web + mobile.

**D-71  CA requests fulfilled by NeoDreams, CA alerts, one-click ITR pack; uploads become automatic via data tie-ups —
Nov 2026.** (1) The CA ticks documents needed (`POST /ca/clients/:id/requests` → `ca_doc_requests` + a "📄 Requested"
chat message). (2) Every CA message, document and request creates an **Alert** for the client (`notifyUserOfCa`, one per
link per day, re-marked unread on new activity) + SSE refresh. (3) The client taps **"Let Neo send them"** or tells
Ask Neo "send my CA what he asked for" (EN/Hinglish/Hindi, `detectCaIntent`) → `fulfilRequest` pulls each item
from records / vault / policies (`caDocs.DOC_SOURCES`), generates the tax computation itself, shares the files into the
thread, ticks the shared checklist and lists what's missing. (4) **ITR pack**: one zip (README + printable computation +
numbered folders of every filing document; dependency-free ZIP writer) — sent to the CA (≤8 MB) or downloaded
(`GET /user/itr-pack`, `POST /user/ca/links/:id/itr-pack`). (5) **Direction:** manual uploads are a fallback; the plan is
consented automatic fetch through tie-ups — AA (bank, MF, insurance, NPS), MF Central/RTAs, **broker APIs for investment
reports**, ERI (AIS/26AS), payroll/HRMS (payslips, Form 16), insurers/repositories, DigiLocker — all landing in the same
stores so nothing downstream changes. Still ICAI-safe: the user's own CA only, no listing, no commission.

**D-72  Go for SEBI Investment Adviser (RIA) registration before commercial launch — Nov 2026 (open question inside).**
Yash's intent: NeoDreams' value is advice ("what should I do next"), so register as an RIA before going commercial or
signing partners. **Wording:** docs/decks say "not yet SEBI-registered; we plan to apply for RIA registration before
commercial launch; until then education and fund-category guidance only". App copy stays "not a SEBI-registered
Investment Adviser" until the registration is granted (it must be literally true). **The catch (open):** SEBI IA
Regulations require client-level segregation of advice and distribution across the whole group (holding, subsidiaries,
associates) — "unbiased options + commission on what the user picks" is still distribution to an advisory client and
isn't allowed. Choose: (A) fee-only adviser (subscription; direct plans; no product commissions), (B) per-user split —
advisory clients vs distribution clients, never both, or (C) stay education + distribution (no RIA). Insurance-commission
treatment for advisory clients to be confirmed with a SEBI lawyer. Also: Task 8 dates removed (steps run in order);
Task 8 Step 6 now models revenue under route A vs B.

**D-73  Growth pack: sharpen, don't pivot; paid from day 1 — Dec 2026.** From the survey + Vighnesh's research
(18% very disappointed vs the 40% bar → the promise was too broad, value not felt fast). Yash's calls:
(1) **Navigation:** no feature pages removed — group them, lead with dreams (not yet regrouped in code).
(2) **Quick onboarding:** 3 questions + one dream → plan in ~2 min, no uploads (8/20 uncomfortable uploading);
details later. (3) **Weekly check-in** — the missing habit (13/20 top return reason). (4) **Save + loan plans** for
big dreams (66% ≥ ₹10L) — planning estimate only, never a loan offer (lending is outside the MOA). (5) **WhatsApp
plan share** with a pre-drafted message + "get NeoDreams" invite (47% ask family). (6) **Employer package:** sell to
companies as a joiner benefit (sponsored seats) **and** in-app employee prices for recognised companies (work-email
OTP). (7) **Paid from day 1 — no free tier, no trial** (overrides D-68's trial-first test): Starter ₹99/mo · ₹799/yr,
CFO ₹199/mo · ₹1,599/yr; struck "regular" prices removed (CCPA dark-pattern guidelines). (8) **Segment push:** every
option stays, one is pushed by age/work (students / early ≤30 / established 31+: dream order, CA vs self-file, plan).
*Risks noted:* a hard paywall before any value lowers sign-up conversion (watch the D-69 funnel); sandbox billing
activates instantly, so the paywall only means money once Razorpay is live (needs incorporation + KYC); iOS/Android
apps need in-app purchase / Play Billing (or alternative billing) before store launch — a paywall with no way to buy
in the app is likely to be rejected. Existing non-paying accounts now see the paywall (demo personas exempt; grant
pilots with `/v1/cron/grant-access`).

**D-74  Fresh demo + full end-to-end check across many kinds of accounts — Dec 2026.** The Aarav demo had piled up
other visitors' dreams, chats and alerts because only the profile was reset. Now: (1) every demo login wipes everything the
persona owns and re-seeds dreams, 3 months of transactions and a check-in streak; (2) new default demo **Riya Kapoor**
(25, first job, Pune — our first-customer persona) with a demo picker (Aarav, Priya, Sneha, Arjun); (3) `scripts/e2e.ts`
runs ~3,000 checks over 16 personas + 8 edge accounts on a real Postgres. **Bugs it found and fixed:** `/v1/cron`,
`/v1/public` (shared plans) and `/v1/billing/webhook` were answered 401 by the `/v1`-mounted routers' `requireAuth` (so the
daily cron and funnel endpoint never worked in production) → mounted first; rent paid by UPI/transfer was categorised as a
"transfer" and left out of spending (inflating free cash and savings rate for every renter) → new `rent` category; advance-tax
due dates showed a day early on servers not on UTC; tax story told salaried people "nothing has been deducted" → TDS wording;
score could hit 100 with no spending data → unknown savings rate counts as neutral 40; loan path now shows only for homes or
dreams that don't fit; past target dates get a "pick a new date" lever; an idle DB connection error no longer crashes the API.

**D-75  Task 8 review: legal copy corrected, RIA also unlocks Account Aggregator, partner order — Dec 2026.**
Vighnesh's Task 8 (report, deck, workbook) reviewed and spot-verified. Confirmed: AA fees from 1 Dec 2026 (₹5.88–6.55 per
7-month, ₹8.64–9.60 per 13-month statement, per account, pre-GST); Sahamati FAQ — an unregulated fintech or an MF
distributor cannot be an FIU, while SEBI RIAs (INDmoney, Epifi Wealth, FeeOnly) are FIUs → **RIA registration (D-72) is also
the route to AA bank data**; filing at ₹11 (Paytm+ClearTax) / ₹24 (PhonePe/JioFinance+TaxBuddy); IRDAI's 23 Sep 2026 draft
commission caps; Fi's banking wind-down; Kite Connect ₹500/month or free for startups building retail products; ERI fee
₹4,000 + GST. **Site copy was wrong and is fixed:** disclosures claimed AMFI ARN + IRDAI POSP referral income (we hold
neither), "bank data exclusively via AA" (it's uploads), AI answers "reviewed by a licensed professional" (they aren't),
FY2025-26 law; privacy said files never leave the device and omitted Supabase/Anthropic/voice processors. Counsel to review.
**Model gaps sent back:** economics used the old ₹199/₹499 + free-tier + 2% conversion (D-73 is ₹99/₹799 · ₹199/₹1,599,
paid from day 1 → judge CAC against first-year contribution, ~₹400–1,100 today); the ₹31,200 tax saving comes from
₹30–50L profiles with large deductions — for our 22–30 core the new regime usually means ₹0 tax; "26 months sooner" is an
assumption, not evidence; Task 4 SAM (₹10–50L) doesn't match the persona; Task 3 vs Task 5 CA counts disagree.
**Partner order:** before incorporation only Kite Connect + CASParser (PDF route) are realistic; after incorporation
smallcase Gateway, Keka, DigiLocker, Turtlemint/Riskcovry; after RIA: AA (Setu etc.), BSE StAR MF direct, ERI.

**D-76  Subscription-only revenue — no commissions, ever — Dec 2026.** Yash's call: NeoDreams gives personalised
advice (as a SEBI-registered Investment Adviser, D-72), and SEBI doesn't let an adviser (or its group) also earn
distribution commission from the same client — so we take the adviser route for everyone. Revenue = subscriptions
(Starter ₹99/mo · ₹799/yr, CFO ₹199/mo · ₹1,599/yr, D-73) and nothing else: no insurance commission, MF trail, broker
referral, lending lead fees or partner payouts. **Consequences:** investing → direct plans only (BSE StAR MF / NSE MF
Invest as an RIA, user's own money flows, we never touch it); insurance → education, cover check and comparison, then
the user buys on the insurer's own site; the AMFI-ARN and IRDAI corporate-agent plans are dropped; Task 8's "Route B"
is closed. Data partners we pay for stay (AA once we're an RIA/FIU, Kite, CASParser, smallcase, Keka, DigiLocker, ERI).
Unit economics now rest entirely on subscription vs acquisition cost (~₹400–1,100 kept per paying user a year today) and
on keeping bank-data fetches sparing. **Until the RIA certificate is granted, the app stays education-only** (no
personalised investment advice). Benefit: a clean trust story — "we only earn from you". Legal copy updated (privacy,
disclosures, mobile). *Not legal advice — confirm the RIA set-up and insurance hand-off wording with a SEBI lawyer.*

**D-77  Investor day = not raising; value-based pricing PROPOSED (not in code yet) — Dec 2026.** Context: name
"Neodream Technologies Pvt Ltd" approved by CRC/MCA, incorporation starting; "NeoDreams" trademark looks free in classes
9/36/42 (file after incorporation); no team/advisers yet; CA says book value ≈ 0 and suggested ₹50L post-money. Decision:
**don't raise at the 14 Dec cohort investor day** — show the demo + research + plan, ask for introductions (advisers,
employer pilots), target a pre-seed ~mid-2027 after incorporation, SEBI RIA and ~100 paying founding members; avoid
small cheques at low prices (₹10L for 20%). **Pricing v2 (Yash's structure, 3 Dec; pending implementation, `config.PLANS` unchanged):** **Plan ₹249/mo or ₹1,999/yr** (no voice; chat + AI document reads capped) · **Pro ₹399/mo or ₹3,499/yr** (Plan + voice assistant EN/HI + unlimited chat/doc reading under a fair-use cap ~200 voice replies/mo + auto sync when live) · **Student ₹100/mo or ₹799/yr** (Plan features, verified) · **Enterprise = custom per-seat quote** (joiner benefit; model assumes ~₹1,400/seat). Pro raised from Yash's "a little higher" to ₹3,499 because at ₹2,999 a Pro user kept less than a Plan user (₹1,241 vs ₹1,407) due to voice cost. Keep the 30-day money-back guarantee; no founding/struck prices. Supersedes v1 (₹1,499 Plan / ₹999 founding / Pro ₹2,999). Model (`NeoDreams-Financial-Model.xlsx`, base case incl. a price penalty of CAC +30% and churn +5 pts): Plan yearly keeps ~₹1,407/user/yr (v1 ₹855); blended LTV/CAC ~5x; Y5 net revenue ~₹22.7 Cr, gross margin ~74%, break-even Y4, ~₹1.3 Cr needed before break-even (v1: ₹18.4 Cr, Y5, ₹3.0 Cr). Risk: ₹1,999 is above the survey's "too expensive" point (~₹1,500) → test ₹1,999 vs ₹1,499 with real money; switch English TTS to a cheaper model (at ₹2.7/reply the need rises to ₹1.83 Cr). Prep doc (Claude Doc): https://claude.ai/artifact/9yVDGyv7m8EdaCQrdw3ND5

**D-78  Rebrand to NeoDreams; the AI and mascot is Neo — 4 Dec 2026.** **Spelling: always "NeoDreams" (capital N and D; wordmark Neo*Dreams*)** — code identifiers stay lowercase (`neodreams_*`, `in.neodreams.app`, `neodreams-api`), and the company's legal name stays "Neodream Technologies Private Limited". Yash's call after the trademark search came back
clear in classes 9/36/42 and the company name (Neodream Technologies Pvt Ltd) was approved. **What changed:** every
user-facing word in web, mobile and server (landing, login, onboarding, all app pages, emails, invoices from now on, AI
prompts, push channel, PDFs/ZIPs/downloads) now says **NeoDreams**; "Ask PayWatch" → **"Ask Neo"** and the assistant
introduces itself as Neo (orb visual kept for now — mascot artwork later); wordmark "Neo*Dreams*"; tagline **"Every
dream, a plan"** (हर सपना, एक प्लान); packages `neodreams-api/web/mobile`; mobile **bundle id / package `in.neodreams.app`,
scheme `neodreams`, slug `neodreams`** (fresh install; needs `npx expo prebuild --clean` + new EAS builds; EAS project
slug must match — rename it on expo.dev or run `eas init`); legacy Capacitor app ids + splash images updated; saved
browser keys moved `paywatch_*` → `neodreams_*` automatically (`web/src/lib/brand.ts`, nobody is logged out); user CA
connect codes `PW-…` → `ND-…` (schema migration; old codes still accepted); stored product text (knowledge base, memory
notes, alerts, actions, brain feed) rewritten by the idempotent schema migration; old Hindi translation caches dropped;
ElevenLabs Hindi voice reused under its old name. **Kept on purpose:** the domain **paywatch.in / api.paywatch.in** and
the paywatch.in email addresses until a NeoDreams domain is bought (single setting in `lib/brand.ts`, server
`APP_URL`/`EMAIL_FROM`, `CORS_ORIGIN`, `EXPO_PUBLIC_API_URL`), the GitHub repo / folder name `PersonalCFO`, past invoices
and chat history (records of the time). **Files:** every `PayWatch-*` doc renamed `NeoDreams-*` with the text inside
rewritten; images/videos/PDFs that show the old name moved to `archive/old-brand/` (regenerated where possible).
Supersedes D-66's "no brand in public" rule for the app itself (surveys already done). Trademark filing still waits for
incorporation — until filed, avoid heavy paid promotion of the name.

### D-79 — Funding stance: ask for people, optional iSAFE pre-seed ≤15% (5 Dec 2026)
**Decision:** At the 14 Dec investor day we ask only for guidance, mentors, a 3–5 person advisory board, introductions and
employer pilots — no raise, no valuation. If angels want in, take an **iSAFE (CCPS, 100X.VC template) only after
incorporation**, max **₹60 lakh** total at a **₹4 crore post-money cap** + 20% discount (≤15%; 20% absolute ceiling), or two
tranches (₹20L @ ₹2.5 Cr cap, then ₹40L @ ₹6 Cr cap after ~500 paying users). Apply for SISFS (up to ₹20L grant) via MAHE IC —
if granted, raise ₹40L. Advisors 0.25–1% each, 2-yr vesting, 3-month cliff, shares/sweat equity (not ESOP), pool <3%.
**Why:** lean plan (founder ₹30k stipend, 2 interns, dev + growth hire from M4, part-time compliance) costs ₹76L over 18 months,
₹53.5L after revenue; ₹60L lasts 21 months; break-even ~7–8k paying users (mid-2029). Investor equity (shares/CCPS) counts
toward licence capital, loans don't; SEBI RIA now needs a ₹1–10L deposit, not net worth (verify). Model: Funding & Runway +
SAFE sheets in `NeoDreams-Financial-Model.xlsx`; plan doc https://claude.ai/artifact/GK6nhQphDky1W3tBqKdZkb .

### D-80 — Pricing v2 live in code, decoy layout, plan limits enforced (7 Dec 2026)
**Decision:** `config.PLANS` = **plan** (₹249/mo · ₹1,999/yr), **pro** (₹399/mo · ₹3,499/yr, the only plan with the voice
assistant), **student** (₹100/mo · ₹799/yr, needs a verified college email); Enterprise = per-seat quote ("Contact us").
Old keys migrate automatically (starter → plan, cfo/family → pro). **Target plan = Plan yearly** (model: Plan yearly keeps
₹1,407/user/yr at 83% margin vs Pro yearly ₹1,653 at 56%, because voice costs ~₹1,230/yr). Pricing cards use an honest
decoy ("popcorn") layout: yearly by default with "4 months free", monthly shown as the dearer way to buy the same plan,
Pro | Plan ★ Most popular | Enterprise, Student behind "I'm a student", CA-visit anchor, 30-day money-back guarantee, GST
shown, one-tap cancel, no fake struck prices or timers (CCPA dark-pattern rules). **Limits enforced server-side**
(`services/entitlements.ts`, table `usage_counters`): Plan 60 Ask Neo questions + 10 AI document reads a month, no voice;
Student 40 + 5, 5 dreams; Pro 1,000 + 100 + 200 voice replies (fair use). Demo personas and `PAYWALL=off` = Pro;
employer-sponsored seats and granted pilots = Plan. Over a doc cap the app falls back to the built-in parser.
**Why:** Yash's pricing structure (D-77) + the decoy strategy; caps keep AI and voice costs inside the unit economics.
Mobile shows plan features and usage but no prices or buy links (store rules).

### D-81 — Voice on Sarvam for English, Hindi and Hinglish; faster, interruptible conversation (7 Dec 2026)
**Decision:** Sarvam is now the voice for all three languages. TTS = **Bulbul v4 Flash** (<250 ms to first audio,
₹20/10k chars) with ONE speaker across languages — Simran: `simran_enhi_companion` for English too (the `simran_en_conversation` persona sounded sharp), `simran_hi_conversation`
(Hindi), `simran_enhi_companion` (Hinglish) — picked per reply from the text (`routes/voice.ts sarvamVoiceFor`). STT =
**Saaras v4**, `language_code=unknown`, `mode=codemix` (Hindi in Devanagari, English words in English) + 42 finance keyterms
(NeoDreams, SIP, EMI, ITR, 80C, lakh…) for accents; falls back to plain mode / older models. ElevenLabs is only a fallback
when there's no Sarvam key. **Language mirrors each turn:** voice replies follow how the user just spoke — English, Hindi,
or Hinglish (`langDetect.isCodeMixed/replyStyle` → `answerQuestion({ mix })`; Hinglish written as Devanagari + English words
because Bulbul reads romanised Hindi badly); `/qa` returns `reply_style`. **Feels like a call:** shorter voice prompt (1–3
sentences, first sentence <12 words), replies split into sentences and synthesised in parallel so the first one plays in
well under a second (web + mobile `splitForSpeech`), end-of-speech wait 1.1–1.3 s → 0.8–0.9 s, chime only on the first
turn, and **barge-in on web** (talk over Neo and it stops and listens; `watchBargeIn`, echo-cancelled mic). Mobile keeps
tap-to-interrupt.
**Why:** Yash wants a natural, non-robotic, fast voice that switches EN/HI/Hinglish and hears Indian accents, at lower cost.
Bulbul v4 is built for Indian English and code-mixing; Saaras is trained on Indian accents/Hinglish. Cost per voice reply
≈ ₹0.7 (was ₹2.7) → Pro yearly contribution ₹1,653 (56%) → ₹2,013 (68%) in the model (Inputs!C38 = 0.75).
Not yet done (next step if needed): full streaming (LLM tokens → TTS WebSocket) and mobile barge-in.

### D-82 — Logo locked: rising bars + spark, one generator, exact colours everywhere (7 Dec 2026)
**Decision:** The NeoDreams logo is three rising bars with a four-point spark above the tallest (option "C"), refined with
premium details: continuous-curvature ("squircle", 60 % smoothing) corners on the tile (22.37 % radius, the iOS icon
shape) and bars, optical centring (mark 1.5 left / 1 up), and **solid hex colours** (no opacity) — bars #2C7E6C / #3FA991 /
#4ECCAE + spark #4ECCAE on the pine #0B2F2A tile. It is a **hard brand rule**: `brand/BRAND.md`. One generator
(`brand/logo/build_logo.py`) writes every logo file, the web favicon/apple/PWA icons (+ maskable), mobile icon/adaptive/
mono/notification/splash, the email logo, the LinkedIn picture, and the code constants `web|mobile src/lib/brandMark.ts`
(`BRAND_MARK`). The apps draw the logo only through `Logo.tsx` (web) and `BrandMark.tsx` (mobile). Emails use one
`emailHeader()`. The spark shows at every UI size (20 px and up); only the 16 px favicon drops it (first cut dropped it below 32 px, which hid it in the 24–28 px sidebar/nav logos). The PWA manifest pointed at icons outside `public/` (broken) → fixed, and the web app gained a real favicon.
**Why:** Yash wants the logo locked and identical on every surface now and in future, with the "hidden" premium design
details. Solid hex (not opacity) keeps colours identical on any background; one generator means no hand-drawn copies drift.
Rejected: N-of-bars monogram (C1) — looked worse once refined. Trademark: plain bars are a weak device mark alone → file
the word mark first, then the exact one-colour mark (attorney search first; not legal advice).
**Also (interface feel):** BRAND.md §7 sets the UI rules (continuous corners, iOS easing, press scale, 44 pt targets, tinted
shadows, balanced headings); applied globally in `globals.css`/`tailwind.config.ts` (web) and `ui.tsx` (mobile).

### D-83 — Logo animation: vector, generated, one timing everywhere (7 Dec 2026)
**Decision:** The logo animates as "tile fades in → bars grow up left to right with a small overshoot → spark pops with a
turn → spark twinkles every 3 s" (1.5 s intro), plus a loader (bars dip in a wave, 1.2 s loop). One generator
(`brand/logo/animation/build_animation.py`, reads `brand-tokens.json`) writes Lottie JSON (mark intro / loop / loader,
lockup dark/light), animated SVGs, and MP4/WebM(alpha)/GIF renders (1080², 1080p, 1080×1920 story). Code components: web
`components/AnimatedLogo.tsx` (pure CSS, `nd-*` keyframes in globals.css) and mobile `components/AnimatedBrandMark.tsx`
(RN Animated, native driver). Used in: web welcome splash, page loading screens, login success; mobile app-lock screen and
the shared `Loading` component.
**Why:** Yash wanted a reusable logo animation. Vector keeps the locked geometry/colours exact at any size and in every
tool; AI video (Higgsfield) redraws frames and would distort the mark — kept for scenes around the logo instead.

### D-84 — Plan gets 20 AI document reads a month (was 10) (7 Dec 2026)
**Decision:** `PLANS.plan.docLimit` 10 → 20. Pro stays 100, Student stays 5. Pricing copy updated (web EN/HI, mobile Plans).
**Why:** a normal month can mean a payslip, a bank and card statement, rent receipts, an insurance policy, loan/interest
certificates and tax-saving proofs — 10 ran out too fast and pushed users to the plain parser. Tables (statements,
holdings, capital gains) never use AI reads, so 20 covers a typical month; one read = one Claude call on ≤24k chars of text.

### D-85 — Money Quest rewards: a scratch card for every level cleared (7 Dec 2026)
**Decision:** The Actions level map (D-60) is redesigned as a proper game (themed world scenery, 3D gold-coin levels with
stars, bouncing "You are here", 🎁 on every level, 🏆 golden card at the end of each world) and now pays out: every level
cleared (= one finished action) earns a **scratch card**; every 5th level a **golden card + world badge** (Sprout Saver,
Shield Keeper, Tax Ninja, Wealth Ranger, Peak Climber). Prize is drawn deterministically when earned (`drawReward`, seeded by
user + level, so no re-rolls) and hidden until scratched. Prizes: **NeoDreams perks only** — +5/10/25 AI document reads,
+15/30 Ask Neo questions (monthly bonus on `usage_counters.bonus`), **Pro for 7 days** (`users.pro_perk_until`, max one Pro
card a month, only for users who already have access) — plus **sample coupons from made-up brands** (code `DEMO-XXXXXX`,
labelled "sample · not redeemable") shown only to demo personas or when `REWARD_SAMPLE_COUPONS=on`. Cards expire 30 days
after they're won. Server: `services/rewards.ts`, `routes/rewards.ts` (`GET /v1/rewards`, `POST /v1/rewards/:id/scratch`,
`POST /v1/rewards/:id/use`), table `rewards (UNIQUE user_id, level)`; action completion returns `rewards_new`. Web:
`components/actions/LevelMap.tsx`, `components/rewards/ScratchCard.tsx` (canvas scratch-off, auto-reveal at ~45%, "Reveal"
button), `/rewards` page + sidebar item. Mobile: `src/components/LevelMap.tsx`, `src/components/ScratchCard.tsx` (SVG mask +
PanResponder, haptics), `app/rewards.tsx`, More → Rewards. Tests: `test/rewards.test.ts`.
**Why:** Yash wants Paytm/Zomato-style scratch cards to make finishing money moves addictive. Our own perks cost us little,
need no brand deals or incorporation, and pull users toward Pro. **Guardrails:** never cash, cashback or anything from a
financial company (D-76 — no inducements, and an RIA can't take product-linked benefits); cards are free with no stake, so
not an "online money game" — confirm the promotion terms with the lawyer before real brand coupons (not legal advice).
Real brand coupons later = we buy/partner for them (marketing cost), loaded through the same `coupon` kind.

### D-86 — Markets page refreshes every morning (7 Dec 2026)
**Decision:** The Markets page now refreshes daily. `services/marketRefresh.ts` pulls every licensed news source once a day
after **06:00 IST** (in-process check every 30 min + the daily `POST /v1/cron/run`; manual `POST /v1/cron/market`), stores
headlines in `market_news` (deduped by link, kept 21 days, `first_seen` → "New" badge for anything that arrived in the last
24 h) and the page reads from that store (falls back to a live fetch if empty). If every source fails it retries after 15
minutes instead of on every page view. Official figures: defaults in `marketFacts.ts` (updated today: repo 6.00% after the
4 Dec 2026 hike, CPI 6.09% / food 8.94% for Oct 2026, RBI FY27 projection 5.3%) can be overridden **without a deploy** via
`POST /v1/cron/market-facts` (stored in `market_facts`, merged only if at least as recent). Each fact carries `nextDue`;
after that date the card says "Due: … — updating soon" until a new figure is loaded. `/market` returns `refreshedAt`,
`nextRefresh`, `newToday`; deck cards carry `fresh` / `stale` / `next`; new cards sort first. Web + mobile show "Updated
today, 6:30 am · refreshes every morning at 6 am · N new today" and re-fetch when the page regains focus or hourly.
`MARKET_REFRESH=off` disables the in-process scheduler. Tests: `test/marketrefresh.test.ts`.
**Why:** Yash wants the news and cards to change every day. Official numbers (RBI, MoSPI) aren't scraped — RBI's site terms
need written permission — so they stay curated, but loading one is a single command and stale cards are flagged.

### D-87 — Admin page + daily job via GitHub Actions (7 Dec 2026)
**Decision:** A private admin page at **www.neodreams.in/admin** (not linked, `noindex`) unlocks with the server's
`CRON_SECRET` (kept in the browser tab only) and uses the existing `/v1/cron/*` routes: update the four market figures
(form with "where to find it", suggested next-due date, change preview → `POST /cron/market-facts`), refresh news now
(`POST /cron/market`), run the daily job now (`POST /cron/run`), and see the 90-day signup funnel (`GET /cron/funnel`).
New `GET /cron/ping` checks the key; cron routes now use a constant-time key compare and a 60-calls/15-min per-IP limit.
The **daily job** is scheduled by a GitHub Action (`.github/workflows/daily-cron.yml`, 01:30 UTC = 07:00 IST, plus a manual
"Run workflow" button) that POSTs `/v1/cron/run` with the `CRON_SECRET` repository secret.
**Why:** Yash isn't comfortable with Terminal commands; a form is safer and faster. GitHub Actions is free, lives in the repo
and needs only one secret — simpler than a second Railway service with a cron schedule. (GitHub may run scheduled jobs a
few minutes late; if the repo goes 60 days without activity GitHub pauses schedules — re-enable from the Actions tab.)
When users grow into the thousands, `/cron/run` should move to a background queue instead of one long request.
**Update (7 Dec):** "Keep me signed in on this device for 30 days" (ticked by default) stores the key in `localStorage` with
an expiry; unticked = this tab only (`sessionStorage`). The saved key is re-checked with `/cron/ping` on load, so changing
`CRON_SECRET` logs every device out. A hidden username field + `autocomplete="current-password"` lets Chrome / iCloud
Keychain save the key. "Lock" clears it. Only for Yash's own devices.

### D-88 — Admin access for staff: never share the master key; per-person accounts later (8 Dec 2026)
**Decision:** `CRON_SECRET` stays a machine key (GitHub Action) + Yash only. Interns/employees will **not** be given it.
When someone else needs admin, build **per-person admin accounts**: email-OTP login (reuse the user OTP pipeline), an
`admin_users` table (email, role, added_by, active), roles **owner** (everything) / **editor** (market figures + news
refresh) / **viewer** (funnel only), an **admin audit log** (who did what, when), and a "Team" section on `/admin` to add or
remove people. `CRON_SECRET` then moves to the GitHub Action only. **Deferred** until the first staff member needs access.
**Why:** this is the standard industry practice (individual logins, least privilege, audit trail, one-click removal). A
shared key can't tell who did what, can't be revoked for one person without breaking the daily job, and opens everything.
If the key is ever shared, rotate it in Railway → Variables and GitHub → Settings → Secrets.

### D-89 — Ask Neo knowledge base syncs itself on every deploy + app-help docs (8 Dec 2026)
**Decision:** The global RAG knowledge base moved from `db/seed.ts` into **`server/src/db/knowledge.ts`** (`KB`, now 52 docs)
and the server syncs it on every start (`seedGlobalKnowledge(KB)` after `listen`, incremental + idempotent; `KB_AUTOSEED=off`
disables). `npm run seed` still works. Added 5 **`app_help`** docs so Neo can answer questions about the product itself:
plans/prices/monthly limits (D-80/D-84), what an AI document read is, Money Quest rewards (D-85), how Markets refreshes
(D-86), weekly check-in + WhatsApp share (D-73). Retrieval (`rag.retrieve`) now falls back to an **any-word** match
(`plainto_tsquery` with `&`→`|`, ranked) when no doc contains every word of a long, chatty question.
**Why:** Yash shouldn't have to run a Terminal command to update what Neo knows — editing the list and pushing is enough.
Strict all-words matching missed most natural questions ("how do these scratch cards work?"). **Rule:** when prices,
limits, rewards or flows change, update the matching `app_help` doc in `knowledge.ts` in the same change.

### D-90 — Revised funding plan: ₹3 Cr pre-seed + ₹11 Cr seed, realistic costs (8 Dec 2026)
**Decision:** New model `NeoDreams-Financial-Model-v2.xlsx` (60-month engine Apr 2027 → Mar 2032; sheets Inputs, Team, One-time,
Licences & capital, Monthly, Projection, Unit economics, Funding, Value, Benchmarks, Sources; generator kept in session outputs).
Plan: **pre-seed ₹3 Cr iSAFE (CCPS), ₹13 Cr post-money cap (≤23.1%), 20% discount**, cash Apr 2027, gated on incorporation +
~100 paying founding members; **seed ₹11 Cr at ₹40 Cr pre** in Jul 2028 (gates: RIA granted, 4,500+ paying, ~₹1 Cr run-rate,
renewals 60%+, 2 employer pilots). Founders 54.2% after both rounds + 8% ESOP. Cash never below ₹55L; operating cash flow
positive **Oct 2031**, EBITDA positive Mar 2032; Mar 2032: 1.44 lakh paying (55k employer seats), ₹26.8 Cr run-rate,
33 people. Realistic costs: founder ₹1.5L/mo (→ ₹2.5L after seed → ₹3.5L Y4), founding engineer ₹2L/mo, full-time SEBI PO
₹1.5L/mo, MacBook Pro ₹1.85L for engineers/designer; app-store 15% on 45% of payments; Razorpay 3.53%; ₹60 onboarding
(e-sign + KYC) per member; CAC ₹900→1,100; trademarks word + logo × 6 classes (9/35/36/38/41/42) + Madrid ₹10.8L over 3 yrs.
**Ring-fenced ₹60L:** ₹10L SEBI RIA lien deposit (1,001+ client tier) + ₹50L capital for an *optional* IRDAI corporate-agent
**subsidiary** from Apr 2030 (exclusive CA must keep ₹50L equity + net worth; needs SEBI NOC; SEBI group-level client
segregation; no commission revenue modelled). Doc: https://claude.ai/artifact/C7skr1Hh1L7RRQEy1fRofB
**Why:** Yash asked for practical, backable numbers; the D-79 plan (≤₹60L) priced the team at stipend rates and missed store
fees, onboarding and regulator-held capital. Sensitivities: CAC +20% → ~₹2.3 Cr more needed; employer seats −50% → ₹0.8 Cr short;
renewals −5 pts → still survives. **D-76 stands:** the insurance arm is an option only; launching it needs counsel + a new decision.

---

### D-91 — Our own emoji (NeoDreams Glyphs), Money Quest v3 with finance worlds, Neo the dog, Lottie (9 Dec 2026)
**Decision:** (1) No OS emoji in the product UI. A generated glyph set (`brand/glyphs/build_glyphs.py`, 91 glyphs) in one
fixed style — ink outline + colour body printed 1.25 px off-register, playful glyph palette (mango, coral, sky, mint, lilac,
rose) — drawn only via `<Glyph>` / `<GlyphTile>` (web + mobile). Rule in `brand/BRAND.md` §8. Chat/voice replies and server
messages carry no emoji either (prompt rule). WhatsApp share text keeps its emoji (it is the user's own outgoing message).
(2) Money Quest worlds renamed to money stages: **Safety Net → Protection → Tax Saver → Wealth Builder → Financial
Freedom**; badges Safety Net Builder, Fully Covered, Tax Smart, Wealth Builder, Financially Free (`rewards.ts` WORLDS, shared
`lib/questWorlds.ts`). Each world is a code-drawn painted scene (sky, sun, hills, floating glyph props). (3) Mascot **Neo the
dog** (`lib/neoMascot.ts`, same geometry web + mobile): tail wag, blink, hop on level-up, tap for a tip. (4) Our own Lottie
files (`brand/lottie/build_lottie.py` → level-up burst, confetti, coin; 2–30 KB) played with `lottie-react` /
`lottie-react-native`. (5) Gestures: web drag-to-pan + world chips; mobile swipe path, world chips with haptics, long-press
a level to peek. **Why:** emoji looked cheap and render differently per phone; whimsical world names meant nothing in a
finance app; the map needed to feel like a game. **Art choice:** all code-drawn vector (light, crisp, on-brand, editable);
no AI raster art, so files stay small and the style stays consistent. **Old reward rows** keep their stored text; badges are
now counted by world key.

### D-92 — Personal investment advisor PREVIEW for investor demos (9 Dec 2026)
**Decision:** Build the post-licence Invest experience now, shown only to demo accounts (`+9190000000…`) or when
`INVEST_ADVISOR_DEMO=on` (`off` hides it everywhere). Real users keep the education page. Engine `services/investAdvisor.ts`:
transparent 0–100 risk score (age, income stability, dependents, cushion, EMIs) → target mix (100 − age ± risk ± life stage,
equity ≤80%, debt ≥10%, gold 6–10%, 5% cash buffer) → rupee gap on holdings + 12 months of new money (fixed with new money,
no selling) → monthly plan in **real direct-plan funds** (UTI Nifty 50 Index, Parag Parikh Flexi Cap, Motilal Oswal Midcap 150
Index, Motilal Oswal S&P 500 Index, Parag Parikh ELSS, ICICI Pru Balanced Advantage, HDFC Corporate Bond, Parag Parikh Liquid,
Nippon India ETF Gold BeES, PPF, NPS) — near goals (<7 yrs) funded first in horizon-matched funds; idle cash → 3-step STP;
projections at labelled assumed rates (equity 11, debt 7, gold 7, cash 3.5; 6% inflation); tax notes. Broker flow: four
**made-up brokers** (Kuber Securities, Sparrow Invest, Orbit Broking, Lotus Direct) → consent screen → simulated connect →
order basket → `simulateOrders` slips (SIP registered / ETF executed / govt scheme hand-off / min-amount + ETF-support
checks). Routes `GET /invest/advisor`, `POST /invest/advisor/connect|orders` (403 unless allowed). **Never shown:** NAVs, past
returns, ratings, "best fund" claims. Every screen says preview / not advice / orders simulated. **Why:** investors need to
see the product as it will be after SEBI RIA + broker tie-ups; gating keeps today's app inside the education lane (D-72/D-76).

### D-93 — New first-run app tour, web + mobile (9 Dec 2026)
**Decision:** Replace the old 7-card web tour with one tour written once in `lib/tourSteps.ts` (same file web + mobile,
English + Hindi): Neo says hello (name, what NeoDreams is, 3 promises) → 10 chapters (Overview, Dreams, Ask Neo, Money
Quest, Alerts, Tax, Invest, Insurance, Papers/records, Settings), each with a glyph, a plain-words explanation and 2–3 "you
can" lines → finish with confetti and two start buttons (Add a dream / Play level 1). **Web** (`components/Walkthrough.tsx`):
opens each page and spotlights the matching spot (`data-tour` on sidebar items, bottom bar, floating Ask button and the
quest map), card sits beside the sidebar on desktop and as a bottom sheet on phones; keys →/←/Esc; shows after the welcome
splash, only for users who can use the app (paid/demo). **Mobile** (`components/FirstRunTour.tsx`): full-screen swipeable
deck with a glyph scene per chapter, "Show me" opens that screen, haptics, Lottie confetti. Seen-flag `neodreams_tour_v2`
(localStorage / SecureStore) so everyone sees the new tour once; replay from Settings (`startTour()`). **Why:** the old tour
described the app as it was in July (6 pages, no dreams, no Neo, no quest) and only existed on web.

### D-94 — No mascot: Neo is the green orb (9 Dec 2026)
**Decision:** Remove Neo the dog everywhere (web + mobile: quest map, empty state, first-run tour). **Neo = the green orb**,
our AI buddy — the same living orb as the assistant (`.pw-orb`; web `<NeoOrb />` in `components/NeoOrb.tsx`, mobile `<Orb />`
from `ui.tsx`). The quest map marks the current level with a bobbing "You are here" pill; the empty map shows a compass glyph;
the tour intro and finish show the orb. Deleted `NeoMascot.tsx` + `lib/neoMascot.ts` (both apps) and the dog CSS. **Why:** a
cartoon dog read as childish for a money app — people need to take it seriously. Glyphs (D-91) stay; they are icons, not a
character. Don't add character/mascot art without a new decision.

### D-95 — Pricing clarity: what's missing, a Plan-vs-Pro compare, honest yearly wording (10 Dec 2026)
**Decision:** (1) Every plan card ends with a **Not included** list (Plan: voice assistant, unlimited chat — stops at 60/month,
more doc reads — stops at 20/month, priority support; Student: voice, >5 dreams, >40 questions / 5 reads). (2) A **Compare** pill
sits on the gap between the Plan and Pro cards (between the stacked cards on phones) and opens a side-by-side pop-up:
yearly/monthly switch, "show only differences", each row tagged *Pro only* / *5× more* / *Same in both*, Pro's cell highlighted,
the yearly price gap in one line ("Pro costs ₹1,500 more a year, ₹125 a month, for voice and more AI") and both choose
buttons. Rows live in `COMPARE_ROWS` (`web/src/lib/pricing.ts`; mobile copy `mobile/src/lib/planCompare.ts`, shown in a Sheet on
the Plans screen without prices — store rules). (3) **No "4 months free".** The toggle says "Yearly · save 33%"; cards say
"₹1,999 charged once for 12 months" and "You save ₹989 a year"; the Plan card explains "Charged ₹1,999 up front for all 12
months. Paying monthly would cost ₹2,988 (₹249 × 12), so you save ₹989 — about 4 months' worth. Nothing is free." Landing page
sub-line updated the same way. **Why:** users read "4 months free" as "not charged for 4 months" (misleading; also a CCPA
dark-pattern risk), and the difference between Plan and Pro wasn't obvious enough to choose with confidence.

### D-96 — Lean funding plan v3: ₹2 Cr pre-seed at ₹13 Cr cap + ₹7 Cr seed (10 Dec 2026)
**Decision:** Ask **₹2 Cr on a post-money iSAFE (CCPS) at a ₹13 Cr cap** (≤15.4%), 20% discount, pro-rata right, no board
seat; money moves only after incorporation + Razorpay live + 100 founding members paying + trademark filed. **Seed ₹7 Cr at ₹32 Cr
pre-money, Jul 2028** (gates: RIA granted, 4,000+ paying, first renewals ≥40%, ~₹80 L ARR, 2 employer pilots). Total equity ₹9 Cr
(v2 ₹14 Cr). Founders 62.4% after the seed. **Cuts:** founder ₹60k/month until the seed then ₹1.2L (any later change = board);
founding engineer ₹18 LPA + 1-1.5% ESOP; other roles ₹3.6-14.4 LPA; engineering lead ₹27 LPA (m24) instead of a ₹42 LPA head;
MacBook Air M4 ₹99,900 for builders, Windows ₹55k for others, interns own laptops; insurance arm (IRDAI subsidiary, ₹50L + ₹2.25L/mo)
**removed** (commission, conflicts with D-76); brand ₹40k → ₹3.25L/mo; 20% paid desks in year 1 (MAHE IC); 4 trademark classes
now; data/QA/finance roles moved to m34-36; 30 people by Mar 2032. **Harder assumptions:** first yearly renewal 42→55% and later
renewals 65→72% (v2: 62→74%; RevenueCat 2025 all-app median ≈28%), monthly churn 9→7%, 60% yearly, paid CAC ₹1,300→1,700 ×
paid share (blended ₹650→850), employer seats halved, AI cost index 1.00→0.55. **Base results:** 84,915 paying and ₹15.9 Cr ARR
at Mar 2032; revenue FY31-32 ₹13 Cr; LTV/CAC 3.6x, payback 7 months; gross margin 53→72%; peak burn ₹29 L/mo; lowest cash ₹50 L
(Jun 2028); OCF positive Sep 2031, EBITDA Feb 2032; deepest cumulative loss ₹10.3 Cr; default-alive test passes (+₹8 L if the
seed slips 6 months with paid growth paused). Bear/Bull switch on Inputs (Bear ARR ₹10.3 Cr, needs the decided cut list; Bull
₹22.4 Cr, OCF+ Aug 2030). Returns (illustrations): pre-seed 2.3x paper at seed, 4.2x at a 2032 exit (6x ARR), 10.9x at 2035.
**Files:** `NeoDreams-Financial-Model-v3.xlsx` (21 sheets incl. Dashboard, KPIs, Funnel & GTM, Market TAM/SAM/SOM, Cap table,
Returns, Scenarios, Comparables, Glossary; generator `finance/model_v3/`), `NeoDreams-Investor-Deck-v3.pptx` (42 slides), doc
https://claude.ai/artifact/74SRgUtL1x1L81FsBoVxjH . **Why:** v2 asked for too much and assumed retention the data doesn't
support; a smaller, gated round with a big step-up to the seed reads confident, not needy, and keeps founder control.

### D-97 — Pricing v3 + model v3.1: higher prices, gold Pro card, earlier seed (15 Dec 2026)
**Prices (GST-inclusive, live in `config.PLANS`):** Plan **₹299/month** (shown as ~~₹350~~ ₹299 "launch price", `launchRegularMonthly`)
or **₹2,268/year = ₹189/month**; Pro **₹499/month** or **₹4,200/year = ₹350/month**; Student unchanged (₹100 / ₹799). Yearly now
saves 37% on Plan (₹1,320) and 30% on Pro (₹1,788). **The struck ₹350 must stay a real price** we will charge after the launch
offer (Consumer Protection Act / CCPA Dark Patterns Guidelines 2023 ban fake reference prices; D-73 had removed struck prices for
this reason) — set `launchRegularMonthly` to null to drop it. **UI:** Pro is a gold "Premium" card with a sheen sweeping across
(web `.pw-gold-card`, mobile `GoldCard` in `app/plans.tsx` with expo-linear-gradient; off with reduced motion); Pro lists "Only in
Pro" (voice, unlimited chat, 100 reads, priority support) first, then "Also included" — no more "Everything in Plan", which made Plan
look bigger. Compare pop-up's Pro column is gold too. **Model v3.1** (`NeoDreams-Financial-Model-v3.1.xlsx`, generator
`finance/model_v3_1/`, "What changed" sheet): new prices with a 0.85 conversion effect (fewer buyers, paid CAC ÷ 0.85); 65% yearly;
store fee 30% in a subscription's first year, 15% after (cautious — Google Play subs and Apple's Small Business Program are 15% from
day 1); contingency 15% → 12% → 10% → 8% → 8% by stage (was flat 8%); 2030 list-price rise 5% (was 10%); Principal Officer month 3,
RIA granted Nov 2027 (m8); **seed ₹7.5 Cr at ₹26 Cr pre in Mar 2028 (m12)** right after the licence and launch (~2,500 paying, ~₹57 L
ARR, monthly-cohort retention; less data → lower price than v3's ₹32 Cr); pre-seed kept at **₹2 Cr / ₹13 Cr cap** (₹1.75 Cr would leave
only ₹1.3 L if the seed slipped 6 months); seed hires pulled to months 13-33. **Base results:** 80,925 paying and ₹15.9 Cr ARR at Mar
2032; revenue FY31-32 ₹13.1 Cr; gross margin 44% → 69%; blended CAC FY28-29 ₹906; LTV/CAC 3.7x; payback 7.2 months; peak burn ₹30.5 L;
lowest cash before the seed ₹88.6 L; default-alive +₹26 L; deepest loss ₹11.9 Cr; OCF+ Nov 2031, EBITDA+ in FY32-33; founders 58.7%
after the seed; pre-seed 1.8x paper at the seed, 4.0x (2032) / 10.2x (2035) at 6x ARR. Bear ARR ₹10.2 Cr (needs ~₹4.4 Cr of cuts),
Bull ₹22.5 Cr (OCF+ Oct 2030). **Needs before going live:** new Razorpay plans at the new amounts → update
`RAZORPAY_PLAN_PLAN_MONTHLY/_ANNUAL` and `RAZORPAY_PLAN_PRO_MONTHLY/_ANNUAL`. Investor deck/doc still show v3 numbers until rebuilt.

### D-98 — Overview launch intro: the orb gathers your dreams (15 Dec 2026)
**Decision:** Once per app-open (sessionStorage `neodreams_orb_intro`), after the welcome greeting lifts (`nd:splash-done`), the
Overview's money brain plays full-screen: the orb spins alone with its rings, then each dream flies in, shows its name for ~1 s
(stagger 1.25 s, shorter when there are more than 4 dreams), and clips onto its ring while the orbits keep turning; the core gives
a quick "gulp" each time and the dream's progress arc fades in. Then the orb spins once and the stage shrinks into the hero slot,
the backdrop fades, and the hero copy pops in — headline with one shine, the three numbers counting up with one shine each.
Click, Esc or "Skip" jumps to the end. Off with reduced motion, no dreams or no WebGL (the page shows as before). Built inside
`components/overview/BrainScene.tsx` (`intro`, `onIntroDone`): the same WebGL canvas is moved into a fixed stage in
`document.body` and back, so there is no second scene and no jump. **Why:** make the first look at the app feel alive and show,
in one glance, that every dream is part of one plan.

### D-99 — Mobile app at full parity with the website, and no web hand-offs (15 Dec 2026)
**Decision:** Every user-facing web feature now has a native screen in `mobile/`, built with the native kit (no web views):
- **Document makers** as PDFs via `expo-print` + share sheet (`src/lib/pdf.ts`): `app/rent-receipts.tsx` (a year of HRA receipts,
  landlord PAN rule, revenue-stamp note), `app/donation-receipts.tsx` (80G, cash > ₹2,000 warning), `app/networth-statement.tsx`
  (signed summary, "not audited"). Linked from More → "Make a document", Net worth and Tax → Learn.
- **Tax:** Story adds "Where your tax comes from" (slabs), confidence dots + "+ missing doc" chips; new **File my ITR** tab =
  self-file vs CA cards (segment-ordered) + `src/components/ItrDocPrep.tsx` (10 ITR documents: upload / fetch from vault / remove /
  send to your CA, progress + cheer) + ITR pack; `?tab=` deep link; "Terms" tab renamed **Learn**.
- **Insurance:** `src/components/PolicyHelp.tsx` (policy glossary + claim steps).
- **Settings:** Loans & cards editor (home/car/education/personal loan + credit card → `PATCH /user/profile/liabilities`, recalcs
  score), GST invoice list, Account Aggregator status + revoke, "What each plan includes", legal pages in-app.
- **Reports:** goal health labels, deductions in use, "Spending this month".
- **Legal:** `app/legal/[doc].tsx` renders the full Terms / Privacy / Disclosures natively from `src/lib/legalText.ts` (generated
  from `web/src/app/legal/*` — regenerate when those change); `routes.ts` has no web-only pages left.
- **Launch intro** (mobile port of D-98): `src/components/LaunchIntro.tsx` — full-screen orb with rings, dreams fly in, show their
  name ~1 s, clip onto the rings with a gulp + light haptic, one fast spin, shrink into the Home hero; headline + stats pop with one
  shine (`ShineOnce`). Once per app process, tap to skip, off with reduced motion; the first-run tour waits for it (`afterIntro`).
- **Fit:** `Num` never wraps or clips (one line, shrinks to fit); `Chip` can be tappable.
Still web-only on purpose: the CA portal (a desk tool for professionals) and buying/changing a plan (store rules, D-52).
**Why:** the owner asked for the phone app to have everything the website has and to feel like a real app, not a cropped website.
`expo-print` is a native module → a new dev/EAS build is needed.

### D-100 — Smaller rewards, part-done moves, voice on Plan, Pro nudges, CA desk v2 (15 Dec 2026)
**Decision:**
- **Rewards shrink** (`services/rewards.ts`): level cards = +1/+2 AI reads, +3/+5 questions, or Pro for 1 day; golden cards = +3 reads or Pro for 3 days (still ≤1 Pro perk a month). A level is a nudge, not a free upgrade.
- **Part-done moves:** rule actions with a rupee ask carry `target_amount` (ACT-001/002/003/005/006/007/009/013/014/017). Reporting less than the target keeps the move `in_progress` with `progress_amount` (`applyProgress`, within 2% or ₹500 = done); the Money Quest level shows a gold ring + % and part of its points; topping up later clears it and only then wins the scratch card. Tax and debt moves can be reported too (ELSS/PPF/NPS/tax-FD → also `tax_data`; card pay-down / loan prepay → liabilities; SIP moves add to `monthly_sip`).
- **Moves refresh after every update:** `syncActions` now rewrites untouched open moves from the current profile and returns new rule ids; `/actions/:id/complete` and `PATCH /actions/:id/status` return the fresh `actions` list + `new_rules` (shown as "New").
- **Voice on Plan:** 5 voice replies a month (`PLANS.plan.voiceLimit = 5`; first set to 10, cut to 5 on 16 Dec 2026, `voice: true`), Pro 200, Student none. `/voice/status` returns `usage`; `/qa` returns `voice_usage`; the voice screen (web + mobile) shows "X of 5 left" counting down and, after the 5th, a Pro screen; `/voice/tts|stt` stop once the month is used. Pricing copy, compare rows and the KB updated.
- **Pro nudges:** `ProNudge` (web gold card bottom-left, mobile card on Home) for paying Plan/Student users only — at most every 3 days, daily when a cap is ≥80% (voice ≥70%), headline tied to what they use, "Not now" resets the clock. Mobile shows no price or buy link (store rules).
- **CA desk v2** (web `/ca/*`, server `routes/ca.ts` + `services/caWorkspace.ts` + `db/caDemo.ts`): email-code login and sign-up for CAs (`/ca/auth/email/send|verify|register`, OTP purpose `ca_login`; mobile OTP still works); 3 demo practices (`/ca/auth/demo`, CA Meera Iyer / Rahul Bansal / Ananya Rao, linked to demo personas, reset on each login); a first-login brief (`cas.onboarded_at`) that tells CAs to just ask clients in chat; practice dashboard (`/ca/dashboard`: who's waiting, stage pipeline, tax/refund per client, tax calendar); per-client filing stage (`ca_client_links.stage`) and encrypted private notes (`ca_notes`); **Nudge** (`POST /ca/clients/:id/nudge`, 7 topics, 1 per 10 min) → urgent alert + FCM push + chat line + an in-app pop-up for the client (`GET /alerts/ca-nudges`, web `CaNudgePopup`, mobile `CaNudgePopup`); what-if tax computation (`/ca/clients/:id/whatif`, 28 fields, nothing saved, "send to client" posts a summary); reports (computation sheet, client summary with the CA's name + ICAI no., ITR pack zip). Schema: `cas.mobile` nullable, `cas.email_verified/onboarded_at/is_demo`, unique verified email, `ca_client_links.stage/ca_notes/last_nudge_at` (additive).
Still true: a private user ↔ own-CA tool — no CA listing, discovery or fees (ICAI, §11).
**Why:** owner asked for smaller rewards, honest partial progress, fresh next steps, a taste of voice that sells Pro, regular Pro nudges, and a proper CA side of the app.

### D-101 — Financial model v3.2: Plan voice, smaller perks, enterprise price from Vighnesh's benchmarks (16 Dec 2026)
**Decision:** `NeoDreams-Financial-Model-v3.2.xlsx` (generator `finance/model_v3_2/`, `bridge.py` rebuilds v3.1 → v3.2 one change at a
time; `STEP` env var 0–4). Changes: Plan voice 5 replies/month, 3 used on average (≈ ₹27 per Plan member per year); scratch-card perks
₹15 → ₹6 (D-100); new-member mix Plan/Pro/Student 70/15/15 → 68/17/15 (**assumption** — voice taste + Pro nudges; to be checked by
Vighnesh's Task 9 Part D pricing test); enterprise seat ₹1,190 → ₹1,540 ex-GST (≈20% below Plan yearly ex-GST; Vighnesh Task 2 Part C
employer-perk benchmarks ₹1,740–₹3,999; paid by NEFT). Base case: ARR Mar 2032 ₹15.9 Cr → ₹17.2 Cr, EBITDA FY31-32 −₹1.72 Cr → −₹0.83 Cr,
EBITDA positive Dec 2031 (was after Mar 2032), cash-flow positive Aug 2031 (was Nov 2031), deepest loss ₹11.9 Cr → ₹10.6 Cr, peak burn
₹30.5 L → ₹28.4 L; lowest pre-seed cash ₹88.9 L; funding plan unchanged (₹2 Cr pre-seed, ₹7.5 Cr seed). The voice change alone is small
(EBITDA FY31-32 −₹4.6 L, deepest loss −₹11 L) and the perk cut more than pays for it. Bear case still runs out of cash after the seed
(−₹3.0 Cr, was −₹4.4 Cr) — a bridge or earlier Series A would be needed there. Investor deck + doc still carry v3 numbers.
**Why:** owner asked how Plan's 5 voice replies change the model, and to use what's useful from Vighnesh's Task 2/8/9 workbooks.

### D-102 — Vertical-by-vertical route map + 8-week research sprint after the CA meeting (17 Dec 2026)
**Context:** met CA Neeta Tewari and CA Mohan (Breakthrough Labs CFO webinar follow-up; brief deck `NeoDreams-Brief-for-CAs.pdf`).
Neeta: the two hard parts are **compliance across silos (and combined)** and **trust** (people sharing Form 16 / tax docs). Mohan: list
every vertical, go deep one at a time (rules, processes, teams, rivals, how to win, experts, how people pay); suggested ~6 more months
of research. Owner admits he was under-prepared on exact RBI/SEBI rules and the step-by-step route.
**Decision:** keep the plan in one interactive page, `NeoDreams-Route-Map.html` (also a Cowork artifact `neodreams-route-map`), not a
long doc: 8 verticals (Dreams plan, Tax & ITR, CA desk = core now; Investing, Bank data = unlock with SEBI RIA; Insurance, Loans &
credit = careful/licence question; Employer benefits = channel), each with a 4-level depth ladder (built / needs licence / later), rules,
rivals, how we win, how people pay, experts, plan B, open questions; a 5-phase path with gates + plan B; who-to-bring-when lanes; risks;
cross-cutting (trust, DPDP 13 May 2027, payments/app stores, company/IP, AI accountability). Replace "6 months" with an **8-week
research sprint (Jan–Feb 2027)** ending in go / wait / drop per vertical; launch with the three no-licence verticals.
**Findings that matter:** (1) SEBI RIA is the master key — named advice, and RIAs can be Account Aggregator FIUs (FIU must be
RBI/SEBI/IRDAI/PFRDA-regulated). (2) **Insurance "compare real plans" may itself need IRDAI registration** (web aggregator/broker/
corporate agent) — lawyer check in sprint week 3; safe mode = needs check + policy vault + alerts, link to insurers without ranking.
(3) Tax: don't fight the ₹0–₹24 filing price war; win the year-round plan + CA pack; ERI Type 2 for in-app filing later; engine must
move to the new Income-tax Act before the 2027 season. Rules are summarised from public/secondary sources — confirm before acting.
**Why:** mentors asked for depth per vertical; owner found long docs hard to use and asked for something visual.

### D-103 — Target by income, not age: aspiring earners ₹15k–60k a month, any age (17 Dec 2026)
**Context:** meeting with Suhas sir (FYP guide): stop treating the problem as age-based (Gen Z / 22–30 "Daisy"); target an income
group — lower-income people are the biggest dreamers ("I wish I had…") and will pay ₹200–300 for their dreams; no age limit = bigger
TAM. Example: the trading app **Sahi** — a name the common man says naturally ("bhai, ye sahi hai"). The well-off/highly educated
already track money, have their big dreams planned and need less guidance.
**Decision:** core customer = **aspiring earners with ~₹15,000–₹60,000 a month personal income, any age** — salaried staff in
tier-2/3 and metros, gig/delivery partners, shop and small-business owners, teachers, nurses, clerks, first-jobbers. Below ₹15k
(little spare cash) reached later via employers/NGOs; above ₹60k served but not targeted. Brand name **NeoDreams stays final**; add a
warm Hindi/Hinglish slogan and lead with the spoken name "Neo". Product direction: Hindi-first, voice-first, simple words, small
monthly payments, WhatsApp, cheap phones/slow data. Daisy (22–30 first earner) is now one face of this group, not the whole target.
**Evidence used:** PLFS 2025 average monthly earnings — regular salaried ~₹21–23k, self-employed ~₹12–15k, casual ~₹11.5k (no
official band split; ~15 crore in the band is our estimate, to confirm in the sprint); ~69 crore smartphone users, 55.5 crore UPI
users (Jun 2026); Bharat pays small subscriptions (Kuku FM ~₹899–1,499/yr with 70% tier-2+ users; STAGE 4.4M paying);
PowerUp Money 1 lakh+ paid at ₹999–1,499/yr. PRICE ICE 360 calls ₹1.25–5 L/yr households "aspirers".
**Model effect (via sync, assumptions marked as assumptions):** TAM base ITR filers 7.8 Cr → 15 Cr earners in band; SAM 2.5 Cr →
4.9 Cr; mix Plan/Pro/Student 68/17/15 → 76/10/14; yearly share 65% → 50%; in-app payments 45% → 55%; monthly churn +1 pt; first
renewal −2 pts. Base: ARR Mar 2032 ₹17.15 Cr → ₹15.83 Cr, EBITDA FY31-32 −₹0.83 Cr → −₹1.65 Cr, EBITDA+ Dec 2031 → Mar 2032,
OCF+ Aug → Dec 2031, deepest loss ₹10.64 → ₹11.94 Cr, peak burn ₹28.4 L → ₹33.5 L. Same raise for now. The open lever is price
shape (smaller entry plan / quarterly / employer-paid) — test, not yet decided.
**Why:** bigger, needier market that fits "selling dreams"; the age frame excluded most people with unfunded dreams.

### D-104 — Auto-sync system: model + route map update themselves after every change (17 Dec 2026)
**Decision:** every number the model uses lives in `finance/assumptions.json` (plan prices copied automatically from
`server/src/config.ts`); route-map content lives in `strategy/route_map.json`; `python3 sync/sync.py` hashes inputs, exits in
~0.05 s when nothing changed, otherwise rebuilds the model (`finance/live/`, v3.2 logic + overrides, Bear/Base/Bull), recalculates,
diffs the headline numbers, writes `CHANGES.md` + `finance/live/history.json` + the Excel "What changed" sheet, and rebuilds
`NeoDreams-Route-Map.html` (new Numbers + What changed tabs). It also lists new D-decisions and edited cost/limit code files for
review. Outputs: `NeoDreams-Financial-Model-LIVE.xlsx` (the current model from now on; v3.2 file kept for history) and the route map.
Weekly scheduled task "NeoDreams weekly sync" (Mon 08:40; prompt in `sync/weekly-task-prompt.md`, created by the owner from the Scheduled sidebar) runs the same script as a safety net. Rule in CLAUDE.md §10.
**Why:** owner wants the model and route map to stay current without asking, at low token cost — the heavy work is a script, Claude
only edits a few JSON lines and reads a short summary.

---

## E. Reversals / revisits log
*(Add an entry here whenever a past decision is changed, with the date and reason.)*
- **Dec 2026:** D-97 supersedes D-80's prices (Plan ₹249/₹1,999 → ₹299/₹2,268; Pro ₹399/₹3,499 → ₹499/₹4,200), brings back one struck reference price (Plan monthly ₹350 → ₹299, must be real — D-73's CCPA caution still applies), and moves D-96's seed from Jul 2028 (₹7 Cr @ ₹32 Cr pre) to Mar 2028 (₹7.5 Cr @ ₹26 Cr pre).
- **Dec 2026:** D-96 supersedes D-90's funding numbers (₹3 Cr + ₹11 Cr, 54% founders) with a lean ₹2 Cr + ₹7 Cr plan; removes the optional insurance-arm subsidiary from the plan.
- **Dec 2026:** D-95 replaces D-80's "4 months free" yearly label with "save 33% · charged once for 12 months".
- **Dec 2026:** D-94 removes D-91's dog mascot — Neo is only the green orb.
- **Dec 2026:** D-93 replaces the original first-run Walkthrough (7 web-only cards, key `neodreams_toured`) with the shared web + mobile tour.
- **Dec 2026:** D-91 renames D-60/D-85's Money Quest worlds (Sprout Valley… Freedom Peak → Safety Net… Financial Freedom) and bans OS emoji in the UI.
- **Dec 2026:** D-92 adds a demo-only personal-advice Invest view that names real funds — an exception to the category-only rule, allowed only for demo accounts until RIA registration.
- **Dec 2026:** D-90 supersedes D-79's funding numbers (≤₹60L iSAFE at ₹4 Cr cap) with ₹3 Cr pre-seed + ₹11 Cr seed on realistic costs.
- **Dec 2026:** D-89 replaces "run `npm run seed` to update the knowledge base" — the server syncs `db/knowledge.ts` on every deploy.
- **Dec 2026:** D-87 replaces the Railway-cron plan for `/v1/cron/run` with a GitHub Action; D-86 replaces D-54's "edit `marketFacts.ts` and push after each CPI/RBI release" with the admin form / `POST /v1/cron/market-facts`.
- **Dec 2026:** D-85 turns D-60's client-only Money Quest into a server-backed rewards system (scratch cards, perks).
- **Dec 2026:** D-84 raises D-80's Plan document-read cap from 10 to 20.
- **Dec 2026:** D-82 replaces the old "ledger bars" logo (PayWatch era) with the locked bars + spark mark.
- **Dec 2026:** D-81 replaces D-44's ElevenLabs-first voice with Sarvam for every language (ElevenLabs = fallback only).
- **Dec 2026:** D-80 supersedes D-73's prices and plan keys (Starter/CFO → Plan/Pro/Student) and puts D-77's pricing v2 live.
- **Dec 2026:** D-79 sets the funding stance (no raise at investor day; optional iSAFE ≤₹60L/≤15%); refines D-77's "pre-seed ~mid-2027" note.
- D-31 pricing supersedes the earlier Family-plan model; D-03 supersedes an earlier "replace your CA" framing.
- **Oct 2026:** D-36 supersedes the "CFO in your pocket / finance OS" lead message (D-01 remains true underneath —
  the OS is now the invisible brain behind dreams). Research recommends testing a ₹999/yr plan + free trial alongside
  D-31 monthly prices (56-interview willingness-to-pay data).
- **Nov 2026:** D-57 refines D-53's "reply in the language the user used" — app language is now the default.
- **Nov 2026:** D-58 refines D-57 (spoken/typed Hindi or an explicit request beats the app language).
- **Nov 2026:** D-61 refines D-43 — in chat/voice, dreams are drafted and confirmed, not auto-saved.
- **Nov 2026:** D-62/D-63/D-65 settle D-33 (Pvt Ltd, Haryana, father as 2nd director, family CA). D-35 revisited: the
  trademark will be filed for the final brand (Neodream/NeoDreams) in the company's name, not the old name (PayWatch).
- **Dec 2026:** D-78 renames the product PayWatch → NeoDreams (AI = Neo); supersedes D-07's old tagline and D-66's no-brand rule for the app.
- **Dec 2026:** D-76 supersedes the distribution/commission plans (ARN, IRDAI corporate agent, licensed-partner insurance sale) — subscription only.
- **Dec 2026:** D-73 supersedes D-68's trial-first pricing test — paid from day 1, no free tier/trial; new prices.
- **Nov 2026:** D-68 supersedes D-31's monthly prices pending a trial-first pricing test (survey: ₹600–1,000/yr expected).
- **Nov 2026:** D-44 voice now also uses Sarvam (Hindi TTS + STT fallback); D-67 records the cost picture.
- **Oct 2026:** D-52 supersedes the Capacitor "one codebase, mobile = build step" approach (CLAUDE.md §6).
