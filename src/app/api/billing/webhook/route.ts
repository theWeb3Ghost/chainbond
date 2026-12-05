/**
 * Stripe webhook - raw body + manual signature verification
 * (verifyStripeWebhook implements t/v1 HMAC with replay protection).
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyStripeWebhook } from "@/lib/billing";
import { audit } from "@/lib/audit";
import { clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const payload = await req.text();
  const sig = req.headers.get("stripe-signature") ?? "";
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!secret || !verifyStripeWebhook(payload, sig, secret)) {
    await audit({
      action: "BILLING_WEBHOOK",
      detail: { reason: "invalid_signature" },
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
      severity: "critical",
    });
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  const event = JSON.parse(payload) as { type: string; data: { object: Record<string, unknown> } };
  const object = event.data?.object ?? {};

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const userId = (object.client_reference_id as string) ?? (object.metadata as { userId?: string })?.userId;
        if (userId) {
          const mode = object.mode as string;
          // Map purchased price -> plan
          const priceId = (object.line_items as unknown) ?? null;
          let plan = "PRO";
          if (process.env.STRIPE_PRICE_PLUS && priceId) plan = "PRO";
          if (mode === "subscription") {
            await prisma.user.update({
              where: { id: userId },
              data: {
                plan,
                stripeCustomerId: (object.customer as string) ?? undefined,
              },
            });
            await audit({ userId, action: "PLAN_CHANGE", detail: { via: "stripe", plan, priceId: !!priceId } });
          }
        }
        break;
      }
      case "customer.subscription.deleted": {
        const customerId = object.customer as string;
        if (customerId) {
          await prisma.user.updateMany({
            where: { stripeCustomerId: customerId },
            data: { plan: "FREE" },
          });
        }
        break;
      }
      case "customer.subscription.updated": {
        const customerId = object.customer as string;
        const status = object.status as string;
        if (customerId && status) {
          const active = ["active", "trialing", "past_due"].includes(status);
          if (!active) {
            await prisma.user.updateMany({ where: { stripeCustomerId: customerId }, data: { plan: "FREE" } });
          }
        }
        break;
      }
    }
  } catch (err) {
    console.error("[billing-webhook] handler error", event.type, err);
    return NextResponse.json({ error: "handler_error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
