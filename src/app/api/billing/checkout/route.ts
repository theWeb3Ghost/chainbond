/**
 * Stripe Checkout session creation (Pro/Plus plans).
 * Demo mode: when Stripe is not configured, returns demo:true so the
 * UI can tell the user billing is in test mode.
 */
import { withApi, json, apiError } from "@/lib/api";
import { createCheckoutSession, billingConfigured } from "@/lib/billing";
import { PLANS, PlanName } from "@/lib/plan";
import { audit } from "@/lib/audit";
import { z } from "zod";

export const dynamic = "force-dynamic";

const schema = z.object({ plan: z.enum(["PLUS", "PRO"]) });

export const POST = withApi(
  async ({ session, body, ip, userAgent }) => {
    if (!session) return apiError(401, "unauthorized", "Sign in required");
    const { plan } = body as { plan: PlanName };

    if (!billingConfigured()) {
      await audit({ userId: session.userId, action: "BILLING_CHECKOUT", detail: { plan, demo: true }, ip, userAgent });
      return json({
        demo: true,
        message: "Billing runs in demo mode: set STRIPE_SECRET_KEY + STRIPE_PRICE_* to enable real checkout. Admins can grant plans meanwhile.",
      });
    }

    const config = PLANS[plan];
    if (!config.stripePrice) {
      return apiError(500, "price_missing", `Stripe price for ${plan} not configured (STRIPE_PRICE_${plan})`);
    }

    const origin = process.env.NEXT_PUBLIC_APP_URL ?? process.env.AUTH_URL ?? "http://localhost:3000";
    const checkout = await createCheckoutSession({
      priceId: config.stripePrice,
      customerId: undefined,
      userEmail: session.email,
      userId: session.userId,
      origin,
    });
    await audit({ userId: session.userId, action: "BILLING_CHECKOUT", detail: { plan }, ip, userAgent });
    return json({ url: checkout.url, demo: false });
  },
  { requireAuth: true, rateLimitBucket: "billing", bodySchema: schema }
);
