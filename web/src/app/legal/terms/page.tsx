import { BRAND } from '@/lib/brand';
export const metadata = { title: 'Terms of Service' };

export default function Terms() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p>Last updated: June 2026</p>

      <h2>1. The service</h2>
      <p>
        Neodreams (&ldquo;we&rdquo;, operated from Bengaluru, India) provides financial education,
        organisation and planning tools: a Money Health Score, action suggestions, tax estimates, insurance gap
        analysis, goal tracking and an AI question-answering assistant. The service is available on subscription
        plans described in the app; once we are GST-registered, prices are inclusive of 18% GST and an invoice is
        issued for every charge.
      </p>

      <h2>2. Not investment advice</h2>
      <p>
        The service is not investment advice, and Neodreams is not a SEBI-registered Investment Adviser.
        Outputs are educational estimates computed from your inputs and published planning standards. You are
        solely responsible for your financial decisions. Any Chartered Accountant you choose to connect is your own
        professional, engaged by you, and responsible for their own work.
      </p>

      <h2>3. Your account</h2>
      <p>
        Accounts are created with an Indian mobile number and OTP. You must be 18 or older. Keep your device
        secure; you are responsible for activity under your login. We may suspend accounts used fraudulently
        or in breach of these terms.
      </p>

      <h2>4. Subscriptions & billing</h2>
      <ul>
        <li>Billing is monthly (or annual at 10× the monthly price) via our payment provider. GST invoices are issued for every charge.</li>
        <li>Failed payments: 3-day grace period with retries, then features lock (your data is preserved). The subscription cancels after 30 days unresolved.</li>
        <li>Cancellation: access continues until the end of the paid period. No partial refunds except as required by law.</li>
        <li>Upgrades take effect immediately with prorated billing; downgrades from the next cycle.</li>
      </ul>

      <h2>5. Acceptable use</h2>
      <p>
        Don&apos;t attempt to breach security, scrape other users&apos; data, reverse-engineer the service, or use
        it for unlawful purposes. The AI assistant may not be used to generate content unrelated to your finances.
      </p>

      <h2>6. Accuracy & liability</h2>
      <p>
        We work to keep calculations correct and current with Indian law, but provide the service &ldquo;as
        is&rdquo; without warranty that outputs are error-free. To the maximum extent permitted by law, our
        aggregate liability is limited to the subscription fees you paid in the 12 months preceding a claim.
        Nothing limits liability that cannot be limited under Indian law.
      </p>

      <h2>7. Data</h2>
      <p>
        Your data is handled per our Privacy Policy. You can export or delete it at any time. Bank data comes
        from statements you upload; Account Aggregator access, once available, will only ever be used with your
        revocable consent.
      </p>

      <h2>8. Changes & termination</h2>
      <p>
        We may update features and these terms; material changes are notified in-app 15 days in advance. You may
        terminate at any time by cancelling and deleting your account.
      </p>

      <h2>9. Governing law</h2>
      <p>
        These terms are governed by the laws of India, with courts in Bengaluru, Karnataka having exclusive
        jurisdiction. Grievance Officer: {BRAND.grievanceEmail}.
      </p>
    </>
  );
}
