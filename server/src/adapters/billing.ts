import { config, PLANS, PlanKey } from '../config';

// Billing adapter. "sandbox" simulates the Razorpay Subscriptions
// lifecycle (create → authenticated → active) so the product is fully
// demoable. "razorpay" calls the live Subscriptions API.
//
// GST note: subscriptions attract 18% GST. We store base, GST and total
// separately and issue a sequential GST invoice for every charge.

export interface CreatedSubscription {
  providerSubId: string;
  shortUrl?: string; // hosted checkout link (live mode)
  status: 'created' | 'active';
}

export async function createSubscription(plan: PlanKey, cycle: 'monthly' | 'annual', offerId?: string): Promise<CreatedSubscription> {
  if (config.billingProvider === 'razorpay') {
    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    // In live mode, plan IDs must be pre-created in the Razorpay dashboard
    // and mapped via env: RAZORPAY_PLAN_STARTER etc.
    // Per-cycle plan IDs (RAZORPAY_PLAN_STARTER_ANNUAL …), falling back to RAZORPAY_PLAN_STARTER.
    const planId = process.env[`RAZORPAY_PLAN_${plan.toUpperCase()}_${cycle.toUpperCase()}`] || process.env[`RAZORPAY_PLAN_${plan.toUpperCase()}`] || '';
    const res = await fetch('https://api.razorpay.com/v1/subscriptions', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      // Employer discounts in live mode = a Razorpay Offer (offer_id), created in the dashboard per employer.
      body: JSON.stringify({ plan_id: planId, total_count: cycle === 'annual' ? 10 : 120, customer_notify: 1, ...(offerId ? { offer_id: offerId } : {}) }),
    });
    if (!res.ok) throw new Error(`Razorpay error: ${res.status} ${await res.text()}`);
    const data: any = await res.json();
    return { providerSubId: data.id, shortUrl: data.short_url, status: 'created' };
  }
  // sandbox mode — immediately active
  return { providerSubId: `sub_sandbox_${Date.now().toString(36)}`, status: 'active' };
}

export function planAmount(plan: PlanKey, cycle: 'monthly' | 'annual', discountPct = 0): number {
  const base = cycle === 'annual' ? PLANS[plan].annual : PLANS[plan].monthly;
  const d = Math.max(0, Math.min(100, Math.round(discountPct)));
  return Math.round((base * (100 - d)) / 100 / 100) * 100;
}

export function gstBreakup(totalInclusive: number): { base: number; gst: number; total: number } {
  // Prices are GST-inclusive. 18% GST: base = total / 1.18
  const base = Math.round(totalInclusive / 1.18);
  return { base, gst: totalInclusive - base, total: totalInclusive };
}
