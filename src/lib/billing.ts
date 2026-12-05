/**
 * Stripe billing via REST (fetch) - no SDK dependency.
 * Demo mode when STRIPE_SECRET_KEY is unset: admin can grant plans
 * from the admin panel, and the pricing page shows it clearly.
 */
import { createHmac, timingSafeEqual } from "crypto";

const STRIPE_API = "https://api.stripe.com/v1";

export function billingConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

export interface CheckoutResult {
  url: string;
}

export async function createCheckoutSession(params: {
  priceId: string;
  customerId?: string;
  userEmail: string;
  userId: string;
  origin: string;
}): Promise<CheckoutResult> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("billing_not_configured");

  const body = new URLSearchParams();
  body.set("mode", "subscription");
  body.set("line_items[0][price]", params.priceId);
  body.set("line_items[0][quantity]", "1");
  if (!params.customerId) body.set("customer_email", params.userEmail);
  body.set("client_reference_id", params.userId);
  body.set("success_url", `${params.origin}/dashboard?billing=success`);
  body.set("cancel_url", `${params.origin}/pricing?billing=cancelled`);
  body.set("metadata[userId]", params.userId);
  body.set("allow_promotion_codes", "true");
  if (params.customerId) {
    body.set("customer", params.customerId);
  }

  const res = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`stripe_error: ${res.status} ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as { url: string };
  return { url: data.url };
}

/**
 * Verify Stripe webhook signature (manual implementation of
 * Stripe-Signature: t=timestamp,v1=hmac) with replay protection.
 */
export function verifyStripeWebhook(
  payload: string,
  sigHeader: string,
  secret: string,
  toleranceSeconds = 300
): boolean {
  try {
    const parts = Object.fromEntries(
      sigHeader.split(",").map((kv) => {
        const [k, v] = kv.split("=");
        return [k.trim(), v];
      })
    ) as { t?: string; v1?: string };
    if (!parts.t || !parts.v1) return false;

    // Replay protection
    const age = Math.abs(Date.now() / 1000 - Number(parts.t));
    if (age > toleranceSeconds) return false;

    const expected = createHmac("sha256", secret).update(`${parts.t}.${payload}`).digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(parts.v1);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Stripe event payloads we care about -> plan mapping */
export function planFromCheckout(session: {
  metadata?: { userId?: string };
  client_reference_id?: string;
}): string | null {
  return session.metadata?.userId ?? session.client_reference_id ?? null;
}
