// Generated from web/src/app/legal/*/page.tsx — keep in sync when the legal pages change (regenerate, don't hand-edit).
export type LegalBlock = { t: 'h1' | 'h2' | 'h3' | 'p' | 'li'; x: string; b?: string };
export const LEGAL: Record<'terms' | 'privacy' | 'disclosures', LegalBlock[]> = {
 "terms": [
  {
   "t": "h1",
   "x": "Terms of Service"
  },
  {
   "t": "p",
   "x": "Last updated: June 2026"
  },
  {
   "t": "h2",
   "x": "1. The service"
  },
  {
   "t": "p",
   "x": "NeoDreams (“we”, operated from Bengaluru, India) provides financial education, organisation and planning tools: a Money Health Score, action suggestions, tax estimates, insurance gap analysis, goal tracking and an AI question-answering assistant. The service is available on subscription plans described in the app; once we are GST-registered, prices are inclusive of 18% GST and an invoice is issued for every charge."
  },
  {
   "t": "h2",
   "x": "2. Not investment advice"
  },
  {
   "t": "p",
   "x": "The service is not investment advice, and NeoDreams is not a SEBI-registered Investment Adviser. Outputs are educational estimates computed from your inputs and published planning standards. You are solely responsible for your financial decisions. Any Chartered Accountant you choose to connect is your own professional, engaged by you, and responsible for their own work."
  },
  {
   "t": "h2",
   "x": "3. Your account"
  },
  {
   "t": "p",
   "x": "Accounts are created with an Indian mobile number and OTP. You must be 18 or older. Keep your device secure; you are responsible for activity under your login. We may suspend accounts used fraudulently or in breach of these terms."
  },
  {
   "t": "h2",
   "x": "4. Subscriptions & billing"
  },
  {
   "t": "li",
   "x": "Billing is monthly (or annual at 10× the monthly price) via our payment provider. GST invoices are issued for every charge."
  },
  {
   "t": "li",
   "x": "Failed payments: 3-day grace period with retries, then features lock (your data is preserved). The subscription cancels after 30 days unresolved."
  },
  {
   "t": "li",
   "x": "Cancellation: access continues until the end of the paid period. No partial refunds except as required by law."
  },
  {
   "t": "li",
   "x": "Upgrades take effect immediately with prorated billing; downgrades from the next cycle."
  },
  {
   "t": "h2",
   "x": "5. Acceptable use"
  },
  {
   "t": "p",
   "x": "Don’t attempt to breach security, scrape other users’ data, reverse-engineer the service, or use it for unlawful purposes. The AI assistant may not be used to generate content unrelated to your finances."
  },
  {
   "t": "h2",
   "x": "6. Accuracy & liability"
  },
  {
   "t": "p",
   "x": "We work to keep calculations correct and current with Indian law, but provide the service “as is” without warranty that outputs are error-free. To the maximum extent permitted by law, our aggregate liability is limited to the subscription fees you paid in the 12 months preceding a claim. Nothing limits liability that cannot be limited under Indian law."
  },
  {
   "t": "h2",
   "x": "7. Data"
  },
  {
   "t": "p",
   "x": "Your data is handled per our Privacy Policy. You can export or delete it at any time. Bank data comes from statements you upload; Account Aggregator access, once available, will only ever be used with your revocable consent."
  },
  {
   "t": "h2",
   "x": "8. Changes & termination"
  },
  {
   "t": "p",
   "x": "We may update features and these terms; material changes are notified in-app 15 days in advance. You may terminate at any time by cancelling and deleting your account."
  },
  {
   "t": "h2",
   "x": "9. Governing law"
  },
  {
   "t": "p",
   "x": "These terms are governed by the laws of India, with courts in Bengaluru, Karnataka having exclusive jurisdiction. Grievance Officer: contact@neodreams.in."
  }
 ],
 "privacy": [
  {
   "t": "h1",
   "x": "Privacy Policy"
  },
  {
   "t": "p",
   "x": "Last updated: June 2026 · Written in plain English, because a privacy policy you can’t read protects no one."
  },
  {
   "t": "h2",
   "x": "What we collect"
  },
  {
   "t": "li",
   "x": "mobile number, name, city, age — to run your account and personalise calculations.",
   "b": "Identity:"
  },
  {
   "t": "li",
   "x": "income, assets, loans, insurance, tax inputs — the entire product runs on this.",
   "b": "Financial data you enter:"
  },
  {
   "t": "li",
   "x": "bank statements, payslips, Form 16, policies and other records you choose to add. Files you save are stored encrypted (AES-256) and used only to run your plan and, if you ask, to share with your own CA.",
   "b": "Documents and statements you upload:"
  },
  {
   "t": "li",
   "x": "today bank data comes only from statements you upload. Automatic bank data through the RBI-regulated Account Aggregator framework will be offered only once we (or a regulated partner) are eligible, and only with your explicit consent for the scope you approve. We never ask for or store your bank credentials.",
   "b": "Bank data via Account Aggregator (not live yet):"
  },
  {
   "t": "li",
   "x": "which features you use, anonymised — to improve the product.",
   "b": "Usage data:"
  },
  {
   "t": "h2",
   "x": "What we never do"
  },
  {
   "t": "li",
   "x": "We never sell your data. Our only revenue is your subscription — no commissions, no ads, not your data."
  },
  {
   "t": "li",
   "x": "We never share your individual financial data with advertisers or employers."
  },
  {
   "t": "li",
   "x": "We never train shared/public AI models on your personal data. Your private personalisation memory is scoped to your account alone and is deleted with your account."
  },
  {
   "t": "h2",
   "x": "Service providers we use"
  },
  {
   "t": "p",
   "x": "To run NeoDreams we rely on a small number of processors that handle data strictly on our instructions: application hosting (Railway); database and encrypted file storage (Supabase, India region); AI answers and document reading (Anthropic — the text needed for your question or document is sent for processing and is not used to train their models); voice (ElevenLabs and Sarvam AI, only when you use voice); email (Resend); push notifications (Google Firebase Cloud Messaging, mobile app only); and payments (Razorpay). On the website, a bank statement scan is parsed in your browser; on the mobile app and for documents you choose to save (Monthly records, Vault, insurance policies, CA sharing), files are sent to our servers and stored encrypted. We do not sell or rent your data to anyone."
  },
  {
   "t": "h2",
   "x": "Where your data lives"
  },
  {
   "t": "p",
   "x": "NeoDreams runs on managed cloud infrastructure (Railway). Your data is encrypted in transit (HTTPS/TLS) and at rest by our hosting and database providers. Depending on the hosting region in use, some processing may occur on servers outside India; where that happens it is done under the safeguards permitted by the DPDP Act. We are working toward an India-region deployment for full data residency. Passwords are not used (one-time-code login by email or mobile); OTPs and session tokens are stored only in hashed form."
  },
  {
   "t": "h2",
   "x": "Children"
  },
  {
   "t": "p",
   "x": "NeoDreams is intended for users aged 18 and above. If you are under 18, a parent or guardian must set up and consent to the account on your behalf; we record that consent at sign-up. We do not knowingly process a minor’s data without verifiable parental consent."
  },
  {
   "t": "h2",
   "x": "Security incidents"
  },
  {
   "t": "p",
   "x": "If a personal-data breach occurs, we will notify the Data Protection Board of India and affected users without undue delay, describing the nature of the breach, its likely impact, and the steps we are taking."
  },
  {
   "t": "h2",
   "x": "Your rights (DPDP Act, 2023)"
  },
  {
   "t": "li",
   "x": "download your complete data as JSON from Settings, any time.",
   "b": "Access & portability:"
  },
  {
   "t": "li",
   "x": "edit any data point in the app directly.",
   "b": "Correction:"
  },
  {
   "t": "li",
   "x": "delete your account from Settings — all personal data is permanently removed within 7 days. GST invoice records are retained in anonymised form for the statutory period, as required by law.",
   "b": "Erasure:"
  },
  {
   "t": "li",
   "x": "revoke Account Aggregator consent in Settings; AA-sourced data is deleted within 24 hours.",
   "b": "Consent withdrawal:"
  },
  {
   "t": "li",
   "x": "our Grievance Officer (contactable at contact@neodreams.in) acknowledges complaints within 48 hours and resolves them within 30 days, per the DPDP Act and IT Rules, 2021.",
   "b": "Grievance:"
  },
  {
   "t": "h2",
   "x": "Retention"
  },
  {
   "t": "p",
   "x": "Active accounts: data retained while you use the service. Cancelled subscriptions: data retained 90 days so you can return, then queued for deletion. Deleted accounts: removed within 7 days of the request. Files you save are kept, encrypted, until you remove them or delete your account."
  },
  {
   "t": "h2",
   "x": "Cookies & tracking"
  },
  {
   "t": "p",
   "x": "The web app uses only functional storage (your session tokens) on your own device. No advertising trackers, no third-party analytics cookies."
  }
 ],
 "disclosures": [
  {
   "t": "h1",
   "x": "Regulatory Disclosures"
  },
  {
   "t": "p",
   "x": "Last updated: June 2026"
  },
  {
   "t": "h2",
   "x": "What NeoDreams is"
  },
  {
   "t": "p",
   "x": "NeoDreams is a financial education, organisation and planning tool. We consolidate the financial data you already own, calculate scores and gaps using publicly available financial planning standards, and suggest categories of action — such as “increase your term insurance cover” or “use your remaining Section 80C limit”."
  },
  {
   "t": "h2",
   "x": "What NeoDreams is not"
  },
  {
   "t": "p",
   "x": "NeoDreams is not a SEBI-registered Investment Adviser (RIA), research analyst, stock broker, or portfolio manager. We do not recommend specific securities, stocks, or mutual fund schemes, and our AI assistant is technically prevented from doing so. Nothing in the app constitutes investment advice under the SEBI (Investment Advisers) Regulations, 2013. For personalised investment advice, consult a SEBI Registered Investment Adviser; for tax filing, consult a Chartered Accountant."
  },
  {
   "t": "h2",
   "x": "Tax preparation and filing"
  },
  {
   "t": "p",
   "x": "NeoDreams helps you prepare and compute your income-tax return, picks the applicable ITR form, and guides you to file it yourself on the official Income Tax Department portal. We are not Chartered Accountants and do not file returns on your behalf; one-click e-filing from within the app would require registration as an e-Return Intermediary (ERI), which we do not currently hold. All computations are estimates based on the figures you provide and the tax law for FY 2026-27 — always cross-check against your Form 26AS / AIS before filing. Where a tax audit (section 44AB) or a certification is legally required, a Chartered Accountant’s signature is mandatory; the app flags these cases. Generated documents (rent receipts, 80G receipts, net-worth statements) are drafts/records for your own use and are not audited or certified."
  },
  {
   "t": "h2",
   "x": "AI-generated content"
  },
  {
   "t": "p",
   "x": "Answers from “Ask Neo” are generated by an AI system grounded in your financial data and a curated knowledge base of Indian tax law, IRDAI guidelines and standard planning rules. Every answer carries source tags and a disclaimer. Answers are educational, not personalised investment advice, and are not reviewed by a licensed professional. AI output can contain errors — verify significant decisions independently."
  },
  {
   "t": "h2",
   "x": "How we earn money"
  },
  {
   "t": "p",
   "x": "NeoDreams earns only from your subscription. We do not take commissions, referral fees or any other payment from insurers, fund houses, brokers, lenders or anyone else whose products we discuss, so nothing we show you is shaped by what we would earn. Where we point you to a product, it is to a direct (no-commission) option or to the provider’s own website."
  },
  {
   "t": "h2",
   "x": "Data and the Account Aggregator framework"
  },
  {
   "t": "p",
   "x": "Today bank data comes only from statements you upload. Account Aggregator access is limited to entities regulated by RBI, SEBI, IRDAI, PFRDA or the Department of Revenue; we will offer it only once we or a regulated partner are eligible, always with your explicit, granular, time-bound and revocable consent. We never ask for, see, or store bank credentials. Revoking AA consent will delete AA-sourced data within 24 hours."
  },
  {
   "t": "h2",
   "x": "Calculations and estimates"
  },
  {
   "t": "p",
   "x": "Money Health Scores, tax estimates, projections and premium estimates are computed from your inputs and standard assumptions, and are provided for planning purposes only. They are not guarantees. Tax calculations follow FY2025-26 law and are updated after each Finance Act."
  },
  {
   "t": "h2",
   "x": "Grievances"
  },
  {
   "t": "p",
   "x": "Grievance Officer: contact@neodreams.in. We acknowledge complaints within 48 hours and resolve within 30 days, in line with the IT (Intermediary Guidelines) Rules, 2021 and the DPDP Act, 2023."
  }
 ]
};
