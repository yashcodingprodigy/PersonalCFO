-- NeoDreams — PostgreSQL schema v1
-- All monetary values stored in paise (₹1 = 100 paise) to avoid float errors.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  user_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile             VARCHAR(13) UNIQUE NOT NULL,
  name               VARCHAR(100),
  city               VARCHAR(100),
  age                INTEGER,
  employment_type    VARCHAR(20) CHECK (employment_type IN ('salaried','self_employed','freelancer','business','student','both')),
  annual_gross_income BIGINT,
  monthly_take_home  BIGINT,
  dependents_count   INTEGER DEFAULT 0,
  plan               VARCHAR(10) NOT NULL DEFAULT 'plan' CHECK (plan IN ('plan','pro','student')),
  plan_status        VARCHAR(20) NOT NULL DEFAULT 'trial' CHECK (plan_status IN ('trial','active','grace_period','paused','cancelled')),
  subscription_id    VARCHAR(64),
  aa_consent_handle  VARCHAR(64),
  onboarding_status  JSONB NOT NULL DEFAULT '{"session_1":"pending","session_2":"pending","session_3":"pending"}',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_active_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at         TIMESTAMPTZ
);

-- Additive columns (idempotent) — safe to re-run on an existing database.
ALTER TABLE users ADD COLUMN IF NOT EXISTS state         VARCHAR(60);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email         VARCHAR(160);
ALTER TABLE users ADD COLUMN IF NOT EXISTS risk_appetite VARCHAR(20)
  CHECK (risk_appetite IN ('conservative','moderate','aggressive'));
-- Shareable connect-code so a CA can link to this user (and vice-versa).
ALTER TABLE users ADD COLUMN IF NOT EXISTS connect_code VARCHAR(12);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_users_connect_code ON users(connect_code) WHERE connect_code IS NOT NULL;
-- Email-OTP login (Oct 2026): a user can sign up with email only, so mobile
-- becomes optional. Only emails proven via OTP (email_verified) can be used to
-- log in — an email typed into Settings never grants login.
ALTER TABLE users ALTER COLUMN mobile DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_users_login_email ON users(lower(email)) WHERE email_verified AND deleted_at IS NULL;

-- ── CA (Chartered Accountant) portal ────────────────────────────────
CREATE TABLE IF NOT EXISTS cas (
  ca_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile         VARCHAR(13) UNIQUE NOT NULL,
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(160),
  firm_name      VARCHAR(160),
  icai_number    VARCHAR(40),
  city           VARCHAR(100),
  connect_code   VARCHAR(12) UNIQUE NOT NULL,
  verified       BOOLEAN NOT NULL DEFAULT false,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at     TIMESTAMPTZ
);
-- Optional practice details (individual CAs may have none of these).
ALTER TABLE cas ADD COLUMN IF NOT EXISTS frn            VARCHAR(40);
ALTER TABLE cas ADD COLUMN IF NOT EXISTS cop_number     VARCHAR(40);
ALTER TABLE cas ADD COLUMN IF NOT EXISTS office_address VARCHAR(300);
ALTER TABLE cas ADD COLUMN IF NOT EXISTS website        VARCHAR(200);
ALTER TABLE cas ADD COLUMN IF NOT EXISTS gstin          VARCHAR(20);

-- The connection handshake: a CA and a user are linked once both sides agree.
CREATE TABLE IF NOT EXISTS ca_client_links (
  link_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ca_id        UUID NOT NULL REFERENCES cas(ca_id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  status       VARCHAR(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','rejected','revoked')),
  initiated_by VARCHAR(4) NOT NULL CHECK (initiated_by IN ('ca','user')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ca_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_links_ca ON ca_client_links(ca_id, status);
CREATE INDEX IF NOT EXISTS idx_links_user ON ca_client_links(user_id, status);
-- Shared ITR document checklist: { docKey: { sent: bool, received: bool } }.
ALTER TABLE ca_client_links ADD COLUMN IF NOT EXISTS itr_checklist JSONB NOT NULL DEFAULT '{}';
-- D-100: CA portal v2 — email login for CAs, demo CAs, onboarding brief, filing stage, private notes, nudges.
ALTER TABLE cas ALTER COLUMN mobile DROP NOT NULL;
ALTER TABLE cas ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE cas ADD COLUMN IF NOT EXISTS onboarded_at TIMESTAMPTZ;
ALTER TABLE cas ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cas_email_verified ON cas (lower(email)) WHERE email_verified AND deleted_at IS NULL;
ALTER TABLE ca_client_links ADD COLUMN IF NOT EXISTS stage VARCHAR(20) NOT NULL DEFAULT 'documents';
ALTER TABLE ca_client_links ADD COLUMN IF NOT EXISTS ca_notes TEXT;
ALTER TABLE ca_client_links ADD COLUMN IF NOT EXISTS last_nudge_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS ca_messages (
  message_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id    UUID NOT NULL REFERENCES ca_client_links(link_id) ON DELETE CASCADE,
  sender     VARCHAR(4) NOT NULL CHECK (sender IN ('ca','user')),
  body       TEXT NOT NULL,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_camsg_link ON ca_messages(link_id, created_at);

-- Shared documents: metadata here, the file itself in Supabase Storage.
CREATE TABLE IF NOT EXISTS ca_documents (
  document_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id      UUID NOT NULL REFERENCES ca_client_links(link_id) ON DELETE CASCADE,
  uploaded_by  VARCHAR(4) NOT NULL CHECK (uploaded_by IN ('ca','user')),
  file_name    VARCHAR(200) NOT NULL,
  mime_type    VARCHAR(100),
  size_bytes   BIGINT,
  storage_path VARCHAR(300) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cadoc_link ON ca_documents(link_id, created_at);

-- Allow 'student' and 'both' (salaried + business) as employment types
-- (idempotent: drop + re-add the CHECK).
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_employment_type_check;
ALTER TABLE users ADD CONSTRAINT users_employment_type_check
  CHECK (employment_type IN ('salaried','self_employed','freelancer','business','student','both'));

CREATE TABLE IF NOT EXISTS otp_codes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile      VARCHAR(13) NOT NULL,
  code_hash   TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  consumed    BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_otp_mobile ON otp_codes(mobile, created_at DESC);
-- Email OTPs live in the same table (exactly one of mobile/email is set).
ALTER TABLE otp_codes ALTER COLUMN mobile DROP NOT NULL;
ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS email VARCHAR(160);
CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes(email, created_at DESC);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_refresh_user ON refresh_tokens(user_id);

CREATE TABLE IF NOT EXISTS profiles (
  user_id     UUID PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
  version     INTEGER NOT NULL DEFAULT 1,
  assets      JSONB NOT NULL DEFAULT '{}',
  liabilities JSONB NOT NULL DEFAULT '{}',
  insurance   JSONB NOT NULL DEFAULT '{}',
  tax_data    JSONB NOT NULL DEFAULT '{}',
  context     JSONB NOT NULL DEFAULT '{}',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Personalization Stage 2: occupation/employer + structured benefit facts.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS context JSONB NOT NULL DEFAULT '{}';

-- Personalization Stage 4: crowd-learned benefit patterns (the shared "general
-- database"). Stores AGGREGATE patterns only — "employer/occupation → typical
-- benefit" with a count — never an individual's identity. Surfaced to a new
-- user only once enough others (≥ threshold) corroborate it. DPDP-safe.
CREATE TABLE IF NOT EXISTS benefit_patterns (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_norm   VARCHAR(160) NOT NULL DEFAULT '',
  occupation_norm VARCHAR(160) NOT NULL DEFAULT '',
  benefit_type    VARCHAR(40)  NOT NULL,
  benefit_label   VARCHAR(160) NOT NULL,
  typical_base    BIGINT,
  typical_boost   BIGINT,
  user_count      INTEGER NOT NULL DEFAULT 1,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (employer_norm, occupation_norm, benefit_type, benefit_label)
);

CREATE TABLE IF NOT EXISTS score_history (
  score_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  score                 INTEGER NOT NULL,
  savings_rate_score    INTEGER NOT NULL,
  insurance_score       INTEGER NOT NULL,
  investment_score      INTEGER NOT NULL,
  emergency_fund_score  INTEGER NOT NULL,
  debt_health_score     INTEGER NOT NULL,
  tax_efficiency_score  INTEGER NOT NULL,
  trigger               VARCHAR(30) NOT NULL,
  profile_snapshot      JSONB,
  calculated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_score_user ON score_history(user_id, calculated_at DESC);

CREATE TABLE IF NOT EXISTS actions (
  action_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  rule_id       VARCHAR(20),
  title         VARCHAR(120) NOT NULL,
  body          TEXT NOT NULL,
  impact_text   TEXT NOT NULL,
  impact_score  INTEGER NOT NULL DEFAULT 0,
  dimension     VARCHAR(30) NOT NULL,
  difficulty    VARCHAR(10) NOT NULL CHECK (difficulty IN ('easy','medium','hard')),
  deadline      DATE,
  category      VARCHAR(20) NOT NULL,
  is_seasonal   BOOLEAN NOT NULL DEFAULT false,
  referral_link TEXT,
  status        VARCHAR(15) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','done','skipped','deferred')),
  deferred_until DATE,
  source        VARCHAR(10) NOT NULL DEFAULT 'rule',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_actions_user ON actions(user_id, status);
ALTER TABLE actions ADD COLUMN IF NOT EXISTS priority VARCHAR(10) NOT NULL DEFAULT 'medium';
-- D-100: moves with a rupee target can be partly done (level fills partly until the reported total reaches the target)
ALTER TABLE actions ADD COLUMN IF NOT EXISTS target_amount BIGINT;
ALTER TABLE actions ADD COLUMN IF NOT EXISTS progress_amount BIGINT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS goals (
  goal_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  goal_type      VARCHAR(30) NOT NULL,
  name           VARCHAR(100) NOT NULL,
  target_amount  BIGINT NOT NULL,
  target_date    DATE,
  current_amount BIGINT NOT NULL DEFAULT 0,
  monthly_contribution BIGINT NOT NULL DEFAULT 0,
  meta           JSONB NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
  txn_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  txn_date    DATE NOT NULL,
  description TEXT NOT NULL,
  amount      BIGINT NOT NULL,
  direction   VARCHAR(6) NOT NULL CHECK (direction IN ('debit','credit')),
  category    VARCHAR(30) NOT NULL DEFAULT 'unknown',
  source      VARCHAR(20) NOT NULL DEFAULT 'manual',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_txn_user ON transactions(user_id, txn_date DESC);
-- De-duplication: a content hash per transaction. Partial unique index allows
-- existing NULL-fingerprint rows (AA/legacy) but blocks duplicate re-imports.
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS fingerprint VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_txn_user_fp ON transactions(user_id, fingerprint) WHERE fingerprint IS NOT NULL;

CREATE TABLE IF NOT EXISTS conversations (
  conversation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  title           VARCHAR(140) NOT NULL DEFAULT 'New conversation',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- A dream being talked through in chat/voice, saved only after the user confirms (D-61).
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS pending_dream JSONB;

CREATE TABLE IF NOT EXISTS messages (
  message_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(conversation_id) ON DELETE CASCADE,
  role            VARCHAR(10) NOT NULL CHECK (role IN ('user','assistant')),
  content         TEXT NOT NULL,
  citations       JSONB NOT NULL DEFAULT '[]',
  review_status   VARCHAR(20) NOT NULL DEFAULT 'ai_only',
  engine          VARCHAR(20) NOT NULL DEFAULT 'claude',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id, created_at);
-- Visual cards shown with an assistant reply (dream plan, cost split, savings path, afford verdict). D-55.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS visuals JSONB;

-- Local RAG store. user_id NULL = global knowledge base.
CREATE TABLE IF NOT EXISTS rag_documents (
  doc_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES users(user_id) ON DELETE CASCADE,
  kind       VARCHAR(30) NOT NULL,
  title      VARCHAR(200) NOT NULL,
  content    TEXT NOT NULL,
  source_tag VARCHAR(60) NOT NULL DEFAULT 'Standard planning rule',
  effective_date DATE,
  tsv        tsvector,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_rag_tsv ON rag_documents USING gin(tsv);
CREATE INDEX IF NOT EXISTS idx_rag_user ON rag_documents(user_id);

CREATE OR REPLACE FUNCTION rag_tsv_update() RETURNS trigger AS $$
BEGIN
  NEW.tsv := to_tsvector('english', coalesce(NEW.title,'') || ' ' || coalesce(NEW.content,''));
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_rag_tsv ON rag_documents;
CREATE TRIGGER trg_rag_tsv BEFORE INSERT OR UPDATE ON rag_documents
FOR EACH ROW EXECUTE FUNCTION rag_tsv_update();

CREATE TABLE IF NOT EXISTS subscriptions (
  subscription_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  plan             VARCHAR(10) NOT NULL,
  billing_cycle    VARCHAR(10) NOT NULL DEFAULT 'monthly',
  status           VARCHAR(20) NOT NULL DEFAULT 'active',
  provider         VARCHAR(20) NOT NULL DEFAULT 'sandbox',
  provider_sub_id  VARCHAR(64),
  amount           BIGINT NOT NULL,
  current_period_end TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invoices (
  invoice_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  invoice_number VARCHAR(30) NOT NULL,
  description  TEXT NOT NULL,
  base_amount  BIGINT NOT NULL,
  gst_amount   BIGINT NOT NULL,
  total_amount BIGINT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS consents (
  consent_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  consent_type VARCHAR(40) NOT NULL,
  granted     BOOLEAN NOT NULL,
  meta        JSONB NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Proactive alerts / monitor (the recurring-value engine).
CREATE TABLE IF NOT EXISTS notifications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  kind         VARCHAR(40) NOT NULL,
  category     VARCHAR(20) NOT NULL DEFAULT 'general',
  severity     VARCHAR(10) NOT NULL DEFAULT 'info',
  title        VARCHAR(180) NOT NULL,
  body         TEXT NOT NULL,
  action_label VARCHAR(60),
  action_href  VARCHAR(80),
  due_date     DATE,
  dedupe_key   VARCHAR(140) NOT NULL,
  status       VARCHAR(12) NOT NULL DEFAULT 'unread' CHECK (status IN ('unread','read','dismissed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_dedupe ON notifications(user_id, dedupe_key);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, status, created_at DESC);
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS emailed_at TIMESTAMPTZ;

-- Document vault (organisational — metadata, status & expiry reminders).
CREATE TABLE IF NOT EXISTS documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  slot        VARCHAR(40) NOT NULL,
  label       VARCHAR(140) NOT NULL,
  status      VARCHAR(12) NOT NULL DEFAULT 'have' CHECK (status IN ('have','missing')),
  expiry_date DATE,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_docs_user ON documents(user_id);
-- Optional encrypted file attached to a vault entry (stored in Supabase Storage).
ALTER TABLE documents ADD COLUMN IF NOT EXISTS storage_path VARCHAR(300);
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_name    VARCHAR(200);
ALTER TABLE documents ADD COLUMN IF NOT EXISTS mime_type    VARCHAR(100);
ALTER TABLE documents ADD COLUMN IF NOT EXISTS size_bytes   BIGINT;

-- Monthly financial records — the recurring documents a user uploads each month
-- (payslip, bank statement, demat/holdings, capital gains) so the app and the
-- user's CA get the complete money-flow picture. The raw file is AES-256
-- encrypted in Supabase Storage; `extracted` holds the user-confirmed
-- structured data parsed from it.
CREATE TABLE IF NOT EXISTS monthly_records (
  record_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  period       VARCHAR(7) NOT NULL,                 -- 'YYYY-MM'
  doc_type     VARCHAR(40) NOT NULL,                -- payslip | bank_statement | demat_holdings | capital_gains | ...
  label        VARCHAR(160) NOT NULL,
  file_name    VARCHAR(200),
  mime_type    VARCHAR(100),
  size_bytes   BIGINT,
  storage_path VARCHAR(300),
  extracted    JSONB NOT NULL DEFAULT '{}',         -- user-confirmed structured data
  summary      TEXT,                                -- one-line human summary
  contribution JSONB NOT NULL DEFAULT '{}',         -- what this record changed (for reversal on delete)
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_monthly_user ON monthly_records(user_id, period DESC);
ALTER TABLE monthly_records ADD COLUMN IF NOT EXISTS contribution JSONB NOT NULL DEFAULT '{}';

-- Insurance policies the user uploads. The policy PDF is AES-256 encrypted in
-- Supabase Storage; `extracted` holds the AI-read structured data the user
-- confirmed. Drives the insurance cover analysis and expiry/renewal alerts.
CREATE TABLE IF NOT EXISTS insurance_policies (
  policy_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  category      VARCHAR(30) NOT NULL,          -- term_life | health | motor | personal_accident | critical_illness | home | travel | life_endowment | other
  insurer       VARCHAR(160),
  plan_name     VARCHAR(200),
  policy_number VARCHAR(80),
  holder_name   VARCHAR(160),
  nominee       VARCHAR(160),
  sum_assured   BIGINT,                        -- paise (cover amount / sum insured)
  premium       BIGINT,                        -- paise
  premium_frequency VARCHAR(12),               -- monthly | quarterly | yearly | single
  issue_date    DATE,
  start_date    DATE,
  expiry_date   DATE,
  maturity_date DATE,
  renewal_date  DATE,
  status        VARCHAR(12) NOT NULL DEFAULT 'active',  -- active | lapsed
  file_name     VARCHAR(200),
  mime_type     VARCHAR(100),
  size_bytes    BIGINT,
  storage_path  VARCHAR(300),
  extracted     JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_insurance_user ON insurance_policies(user_id, expiry_date);

-- In-app insurance applications (CRED-style corporate-agent journey). Until the
-- IRDAI corporate-agent licence + insurer APIs are live, an application only
-- CAPTURES the user's intent — no premium is collected and no policy is issued.
-- status: submitted → (in_review → issued / declined) | withdrawn.
CREATE TABLE IF NOT EXISTS insurance_applications (
  application_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  plan_id            VARCHAR(40),
  category           VARCHAR(30) NOT NULL,
  insurer            VARCHAR(160),
  plan_name          VARCHAR(200),
  cover              BIGINT,                          -- paise
  premium_indicative BIGINT,                          -- paise / year
  applicant          JSONB NOT NULL DEFAULT '{}',     -- name, dob, mobile, email, extras (no premium taken)
  status             VARCHAR(16) NOT NULL DEFAULT 'submitted',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_insapp_user ON insurance_applications(user_id, created_at DESC);

-- Push notification device tokens (one user can have several devices).
CREATE TABLE IF NOT EXISTS device_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  token      TEXT NOT NULL,
  platform   VARCHAR(10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_devicetok ON device_tokens(user_id, token);

CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID,
  event      VARCHAR(60) NOT NULL,
  meta       JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Money Brain autopilot + language (Oct 2026) ─────────────────────────
-- Preferred app language ('en' | 'hi'); drives brain text, AI replies and voice.
ALTER TABLE users ADD COLUMN IF NOT EXISTS language VARCHAR(5) NOT NULL DEFAULT 'en';
-- Last brain snapshot per user — the autopilot diffs against it to notice changes.
CREATE TABLE IF NOT EXISTS brain_snapshots (
  user_id    UUID PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
  state      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- What the brain did automatically ("while you were away" feed).
CREATE TABLE IF NOT EXISTS brain_activity (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  kind       VARCHAR(30) NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT,
  meta       JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_brain_activity_user ON brain_activity(user_id, created_at DESC);
-- Shared translation cache (UI strings + generated text), keyed by source hash.
CREATE TABLE IF NOT EXISTS translations (
  src_hash   VARCHAR(64) NOT NULL,
  lang       VARCHAR(5) NOT NULL,
  src        TEXT NOT NULL,
  dst        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (src_hash, lang)
);

-- ── CA document requests (Nov 2026, D-71) ─────────────────────────────────
-- A CA asks for documents; the client (or Ask Neo) fulfils them from what NeoDreams already holds.
CREATE TABLE IF NOT EXISTS ca_doc_requests (
  request_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id      UUID NOT NULL REFERENCES ca_client_links(link_id) ON DELETE CASCADE,
  items        JSONB NOT NULL DEFAULT '[]'::jsonb,        -- [{key,label}]
  note         TEXT,
  status       VARCHAR(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','partial','fulfilled')),
  result       JSONB NOT NULL DEFAULT '{}'::jsonb,        -- {sent:[{key,label,files}], missing:[label]}
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  fulfilled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_cadocreq_link ON ca_doc_requests(link_id, created_at);

-- D-73 (Dec 2026): weekly check-in, WhatsApp plan sharing, paid-from-day-1 access + employer package.
CREATE TABLE IF NOT EXISTS weekly_checkins (
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  week_start  DATE NOT NULL,                       -- Monday of the week (India time)
  saved       BOOLEAN NOT NULL,
  amount      BIGINT NOT NULL DEFAULT 0,           -- paise put aside this week
  goal_id     UUID REFERENCES goals(goal_id) ON DELETE SET NULL,
  note        VARCHAR(200),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, week_start)
);

CREATE TABLE IF NOT EXISTS plan_shares (
  token       VARCHAR(32) PRIMARY KEY,             -- random, unguessable; used in /share?t=
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  goal_id     UUID REFERENCES goals(goal_id) ON DELETE SET NULL,
  snapshot    JSONB NOT NULL,                      -- first name + dream name/amount/date/monthly/progress only
  views       INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_plan_shares_user ON plan_shares(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS employers (
  employer_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         VARCHAR(120) NOT NULL UNIQUE,
  domains      TEXT[] NOT NULL DEFAULT '{}',       -- work-email domains, lower-case (e.g. {'acme.com','acme.in'})
  discount_pct INTEGER NOT NULL DEFAULT 0 CHECK (discount_pct BETWEEN 0 AND 100),
  sponsored    BOOLEAN NOT NULL DEFAULT false,     -- company pays → verified employees get full access
  seats        INTEGER,                            -- sponsored seat cap (NULL = unlimited)
  seats_used   INTEGER NOT NULL DEFAULT 0,
  razorpay_offer_id VARCHAR(40),                   -- live-mode discount (Razorpay Offer)
  active       BOOLEAN NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS access_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS employer_id UUID REFERENCES employers(employer_id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS work_email VARCHAR(160);
ALTER TABLE users ADD COLUMN IF NOT EXISTS work_email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS purpose VARCHAR(20) NOT NULL DEFAULT 'login';

-- ── Product analytics (Nov 2026, D-69) ─────────────────────────────────────
-- Server-side funnel events: signup → first_dream → first_move_done (one row per user each, enforced by
-- the partial unique index) plus activity rows (login, dream_added, move_done). No third-party SDK.
CREATE TABLE IF NOT EXISTS product_events (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  event      VARCHAR(40) NOT NULL,
  meta       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_product_events_milestone ON product_events (user_id, event)
  WHERE event IN ('signup', 'first_dream', 'first_move_done');
CREATE INDEX IF NOT EXISTS ix_product_events_event_time ON product_events (event, created_at);

-- ── Rebrand (Dec 2026, D-78): user connect codes move from PW-… to ND-… ──
-- Same 6-character suffix, so codes stay unique; the CA "connect" lookup also accepts an old PW- code.
UPDATE users SET connect_code = 'ND-' || substring(connect_code FROM 4)
 WHERE connect_code LIKE 'PW-%'
   AND NOT EXISTS (SELECT 1 FROM users u2 WHERE u2.connect_code = 'ND-' || substring(users.connect_code FROM 4));

-- Stored product text (knowledge base, memory notes, alerts, actions, brain feed) gets the new name too.
-- Invoices and chat history are records of what was said at the time, so they are left as they were.
UPDATE rag_documents SET title = left(replace(replace(title, 'Ask PayWatch', 'Ask Neo'), 'PayWatch', 'NeoDreams'), 200),
       content = replace(replace(content, 'Ask PayWatch', 'Ask Neo'), 'PayWatch', 'NeoDreams')
 WHERE title LIKE '%PayWatch%' OR content LIKE '%PayWatch%';
UPDATE notifications SET title = left(replace(replace(title, 'Ask PayWatch', 'Ask Neo'), 'PayWatch', 'NeoDreams'), 180),
       body = replace(replace(body, 'Ask PayWatch', 'Ask Neo'), 'PayWatch', 'NeoDreams')
 WHERE title LIKE '%PayWatch%' OR body LIKE '%PayWatch%';
UPDATE actions SET title = left(replace(title, 'PayWatch', 'NeoDreams'), 120),
       body = replace(replace(body, 'Ask PayWatch', 'Ask Neo'), 'PayWatch', 'NeoDreams'),
       impact_text = replace(impact_text, 'PayWatch', 'NeoDreams')
 WHERE title LIKE '%PayWatch%' OR body LIKE '%PayWatch%' OR impact_text LIKE '%PayWatch%';
UPDATE brain_activity SET title = replace(replace(title, 'Ask PayWatch', 'Ask Neo'), 'PayWatch', 'NeoDreams'),
       body = replace(replace(body, 'Ask PayWatch', 'Ask Neo'), 'PayWatch', 'NeoDreams')
 WHERE title LIKE '%PayWatch%' OR body LIKE '%PayWatch%';
DELETE FROM translations WHERE src LIKE '%PayWatch%' OR dst LIKE '%PayWatch%';
-- Brand is written "NeoDreams" (capital D). Fix rows already rewritten as "Neodreams" by the first pass.
UPDATE rag_documents SET title = replace(title, 'Neodreams', 'NeoDreams'), content = replace(content, 'Neodreams', 'NeoDreams')
 WHERE title LIKE '%Neodreams%' OR content LIKE '%Neodreams%';
UPDATE notifications SET title = replace(title, 'Neodreams', 'NeoDreams'), body = replace(body, 'Neodreams', 'NeoDreams')
 WHERE title LIKE '%Neodreams%' OR body LIKE '%Neodreams%';
UPDATE actions SET title = replace(title, 'Neodreams', 'NeoDreams'), body = replace(body, 'Neodreams', 'NeoDreams'),
       impact_text = replace(impact_text, 'Neodreams', 'NeoDreams')
 WHERE title LIKE '%Neodreams%' OR body LIKE '%Neodreams%' OR impact_text LIKE '%Neodreams%';
UPDATE brain_activity SET title = replace(title, 'Neodreams', 'NeoDreams'), body = replace(body, 'Neodreams', 'NeoDreams')
 WHERE title LIKE '%Neodreams%' OR body LIKE '%Neodreams%';
DELETE FROM translations WHERE src LIKE '%Neodreams%' OR dst LIKE '%Neodreams%';


-- ── Pricing v2 (Dec 2026, D-80): plans are now plan / pro / student ─────────
-- Old keys map: starter → plan, cfo/family → pro. Idempotent: safe to re-run.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_plan_check;
UPDATE users SET plan = 'plan' WHERE plan = 'starter';
UPDATE users SET plan = 'pro' WHERE plan IN ('cfo', 'family');
ALTER TABLE users ALTER COLUMN plan SET DEFAULT 'plan';
ALTER TABLE users ADD CONSTRAINT users_plan_check CHECK (plan IN ('plan', 'pro', 'student'));
UPDATE subscriptions SET plan = 'plan' WHERE plan = 'starter';
UPDATE subscriptions SET plan = 'pro' WHERE plan IN ('cfo', 'family');
-- Monthly usage behind the plan caps (AI chats, AI document reads, voice replies).
CREATE TABLE IF NOT EXISTS usage_counters (
  user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  period  CHAR(7) NOT NULL,                       -- 'YYYY-MM' (UTC)
  kind    VARCHAR(10) NOT NULL CHECK (kind IN ('chat', 'doc', 'voice')),
  count   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period, kind)
);
-- Student plan: a verified college email, valid for one year.
ALTER TABLE users ADD COLUMN IF NOT EXISTS student_email VARCHAR(160);
ALTER TABLE users ADD COLUMN IF NOT EXISTS student_verified_until TIMESTAMPTZ;
-- ── Money Quest rewards (D-85): a scratch card for every level cleared ─────────
-- Extra AI reads/chats won from a card are stored as a monthly bonus on the counter.
ALTER TABLE usage_counters ADD COLUMN IF NOT EXISTS bonus INTEGER NOT NULL DEFAULT 0;
-- "Pro for 7 days" perk.
ALTER TABLE users ADD COLUMN IF NOT EXISTS pro_perk_until TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS rewards (
  reward_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  level       INTEGER NOT NULL,                       -- Money Quest level that earned it
  tier        VARCHAR(10) NOT NULL DEFAULT 'level',   -- 'level' | 'golden' (end of a world)
  kind        VARCHAR(20) NOT NULL,                   -- ai_reads | ai_chats | pro_week | badge | coupon
  title       VARCHAR(120) NOT NULL,
  body        VARCHAR(300) NOT NULL DEFAULT '',
  value       JSONB NOT NULL DEFAULT '{}'::jsonb,      -- { amount, brand, code, sample, badge, emoji, color }
  status      VARCHAR(12) NOT NULL DEFAULT 'new',     -- new (unscratched) | revealed | used
  expires_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  scratched_at TIMESTAMPTZ,
  used_at     TIMESTAMPTZ,
  UNIQUE (user_id, level)
);
CREATE INDEX IF NOT EXISTS rewards_user_idx ON rewards (user_id, created_at DESC);
-- ── Markets daily refresh (D-86) ─────────────────────────────────────────
-- Headlines kept for 21 days so the page is fast, survives a source being down, and can mark what's new today.
CREATE TABLE IF NOT EXISTS market_news (
  id         BIGSERIAL PRIMARY KEY,
  link       TEXT NOT NULL UNIQUE,
  title      TEXT NOT NULL,
  source     VARCHAR(120) NOT NULL,
  provider   VARCHAR(20) NOT NULL,
  lang       CHAR(2) NOT NULL DEFAULT 'en',
  published  TIMESTAMPTZ,
  first_seen TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS market_news_recent_idx ON market_news (lang, first_seen DESC);
-- Newer official figures loaded without a deploy (POST /v1/cron/market-facts), merged over the defaults in code.
CREATE TABLE IF NOT EXISTS market_facts (
  key        VARCHAR(30) PRIMARY KEY,
  data       JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS market_refresh (
  id          SMALLINT PRIMARY KEY DEFAULT 1,
  refreshed_at TIMESTAMPTZ,
  added       INTEGER NOT NULL DEFAULT 0,
  failed      JSONB NOT NULL DEFAULT '[]'::jsonb
);
-- ── Security: lock tables away from Supabase's public API (Oct 2026) ──────
-- Supabase exposes the `public` schema over its REST API to the `anon` /
-- `authenticated` roles. NeoDreams never uses that API (the Express server talks
-- to Postgres directly as the table owner), so: enable Row Level Security on
-- every table this role owns (owners bypass RLS, so the app keeps working) and
-- revoke all access from the API roles. Idempotent; MUST stay at the end of
-- this file so it covers every table above. Role checks keep it safe on a
-- plain local Postgres where `anon`/`authenticated` don't exist.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tableowner = current_user LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated';
  END IF;
END $$;
