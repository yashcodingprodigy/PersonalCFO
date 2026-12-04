import { BRAND } from '@/lib/brand';
export const metadata = { title: 'Privacy Policy' };

export default function Privacy() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p>Last updated: June 2026 · Written in plain English, because a privacy policy you can&apos;t read protects no one.</p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Identity:</strong> mobile number, name, city, age — to run your account and personalise calculations.</li>
        <li><strong>Financial data you enter:</strong> income, assets, loans, insurance, tax inputs — the entire product runs on this.</li>
        <li><strong>Documents and statements you upload:</strong> bank statements, payslips, Form 16, policies and other records you choose to add. Files you save are stored encrypted (AES-256) and used only to run your plan and, if you ask, to share with your own CA.</li>
        <li><strong>Bank data via Account Aggregator (not live yet):</strong> today bank data comes only from statements you upload. Automatic bank data through the RBI-regulated Account Aggregator framework will be offered only once we (or a regulated partner) are eligible, and only with your explicit consent for the scope you approve. We never ask for or store your bank credentials.</li>
        <li><strong>Usage data:</strong> which features you use, anonymised — to improve the product.</li>
      </ul>

      <h2>What we never do</h2>
      <ul>
        <li>We never sell your data. Our only revenue is your subscription — no commissions, no ads, not your data.</li>
        <li>We never share your individual financial data with advertisers or employers.</li>
        <li>We never train shared/public AI models on your personal data. Your private personalisation memory is scoped to your account alone and is deleted with your account.</li>
      </ul>

      <h2>Service providers we use</h2>
      <p>
        To run Neodreams we rely on a small number of processors that handle data strictly on our instructions:
        application hosting (Railway); database and encrypted file storage (Supabase, India region); AI answers and
        document reading (Anthropic — the text needed for your question or document is sent for processing and is
        not used to train their models); voice (ElevenLabs and Sarvam AI, only when you use voice); email (Resend);
        push notifications (Google Firebase Cloud Messaging, mobile app only); and payments (Razorpay). On the
        website, a bank statement scan is parsed in your browser; on the mobile app and for documents you choose to
        save (Monthly records, Vault, insurance policies, CA sharing), files are sent to our servers and stored
        encrypted. We do not sell or rent your data to anyone.
      </p>

      <h2>Where your data lives</h2>
      <p>
        Neodreams runs on managed cloud infrastructure (Railway). Your data is encrypted in transit (HTTPS/TLS) and
        at rest by our hosting and database providers. Depending on the hosting region in use, some processing may
        occur on servers outside India; where that happens it is done under the safeguards permitted by the DPDP
        Act. We are working toward an India-region deployment for full data residency. Passwords are not used
        (one-time-code login by email or mobile); OTPs and session tokens are stored only in hashed form.
      </p>

      <h2>Children</h2>
      <p>
        Neodreams is intended for users aged 18 and above. If you are under 18, a parent or guardian must set up and
        consent to the account on your behalf; we record that consent at sign-up. We do not knowingly process a
        minor&apos;s data without verifiable parental consent.
      </p>

      <h2>Security incidents</h2>
      <p>
        If a personal-data breach occurs, we will notify the Data Protection Board of India and affected users
        without undue delay, describing the nature of the breach, its likely impact, and the steps we are taking.
      </p>

      <h2>Your rights (DPDP Act, 2023)</h2>
      <ul>
        <li><strong>Access & portability:</strong> download your complete data as JSON from Settings, any time.</li>
        <li><strong>Correction:</strong> edit any data point in the app directly.</li>
        <li><strong>Erasure:</strong> delete your account from Settings — all personal data is permanently removed within 7 days. GST invoice records are retained in anonymised form for the statutory period, as required by law.</li>
        <li><strong>Consent withdrawal:</strong> revoke Account Aggregator consent in Settings; AA-sourced data is deleted within 24 hours.</li>
        <li><strong>Grievance:</strong> our Grievance Officer (contactable at {BRAND.grievanceEmail}) acknowledges complaints within 48 hours and resolves them within 30 days, per the DPDP Act and IT Rules, 2021.</li>
      </ul>

      <h2>Retention</h2>
      <p>
        Active accounts: data retained while you use the service. Cancelled subscriptions: data retained 90 days
        so you can return, then queued for deletion. Deleted accounts: removed within 7 days of the request.
        Files you save are kept, encrypted, until you remove them or delete your account.
      </p>

      <h2>Cookies & tracking</h2>
      <p>
        The web app uses only functional storage (your session tokens) on your own device. No advertising
        trackers, no third-party analytics cookies.
      </p>
    </>
  );
}
