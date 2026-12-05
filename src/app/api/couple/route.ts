/**
 * Couple pairing - the heart of ChainBond.
 * POST action=generate -> (re)generate my partner code
 * POST action=join     -> bind with the partner code I entered
 *
 * Security notes:
 * - Codes are matched server-side; you can never pair with yourself.
 * - A partner already in an ACTIVE couple cannot be re-bound (no polygamy bugs).
 * - Plan limits enforced here (FREE = 1 couple).
 */
import { prisma } from "@/lib/prisma";
import { withApi, json, apiError } from "@/lib/api";
import { pairSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { generatePartnerCode } from "@/lib/auth";
import { canPair } from "@/lib/plan";

export const dynamic = "force-dynamic";

export const POST = withApi(
  async ({ session, body, ip, userAgent }) => {
    if (!session) return apiError(401, "unauthorized", "Sign in required");
    const { action, partnerCode, splitRatio } = body as {
      action: "generate" | "join";
      partnerCode?: string;
      splitRatio?: number;
    };

    const me = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!me) return apiError(404, "not_found", "User not found");

    if (action === "generate") {
      const code = me.partnerCode ?? (await generatePartnerCode());
      if (code !== me.partnerCode) {
        await prisma.user.update({ where: { id: me.id }, data: { partnerCode: code } });
      }
      return json({ partnerCode: code });
    }

    // ----- action === "join" -----
    if (!partnerCode) return apiError(400, "validation_error", "partnerCode required");
    if (partnerCode === me.partnerCode) {
      return apiError(400, "self_pair", "You cannot bind with your own code");
    }

    // Plan limit: count my active couples
    const myActive = await prisma.couple.count({
      where: {
        status: "ACTIVE",
        OR: [{ partnerAId: me.id }, { partnerBId: me.id }],
      },
    });
    if (!canPair(me.plan, myActive)) {
      return apiError(402, "plan_limit", "Your plan does not allow more couples. Upgrade to bind more.", {
        plan: me.plan,
      });
    }

    const partner = await prisma.user.findUnique({ where: { partnerCode } });
    if (!partner || partner.banned) {
      await audit({ userId: me.id, action: "COUPLE_PAIR_FAILED", detail: { reason: "partner_not_found" }, ip, userAgent, severity: "warn" });
      return apiError(404, "partner_not_found", "No one with that code. Double-check it.");
    }

    // Partner must not already be in an active couple
    const partnerActive = await prisma.couple.count({
      where: { status: "ACTIVE", OR: [{ partnerAId: partner.id }, { partnerBId: partner.id }] },
    });
    if (partnerActive > 0) {
      return apiError(409, "partner_taken", "That person is already bound to someone.");
    }

    const couple = await prisma.couple.create({
      data: {
        code: `CB-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
        partnerAId: me.id,
        partnerBId: partner.id,
        splitRatio: splitRatio ?? 50,
      },
      include: {
        partnerA: { select: { id: true, name: true, email: true, walletAddress: true, image: true } },
        partnerB: { select: { id: true, name: true, email: true, walletAddress: true, image: true } },
      },
    });

    await prisma.activityEvent.create({
      data: { userId: me.id, type: "PAIRED", message: `You are now bound with ${partner.name ?? partner.email}` },
    });
    await prisma.activityEvent.create({
      data: { userId: partner.id, type: "PAIRED", message: `You are now bound with ${me.name ?? me.email}` },
    });
    await audit({
      userId: me.id,
      action: "COUPLE_PAIR",
      detail: { coupleId: couple.id, partnerId: partner.id, splitRatio: couple.splitRatio },
      ip,
      userAgent,
    });

    return json({ couple });
  },
  { requireAuth: true, rateLimitBucket: "pair", bodySchema: pairSchema }
);

export const GET = withApi(
  async ({ session }) => {
    if (!session) return apiError(401, "unauthorized", "Sign in required");
    const couples = await prisma.couple.findMany({
      where: { status: "ACTIVE", OR: [{ partnerAId: session.userId }, { partnerBId: session.userId }] },
      include: {
        partnerA: { select: { id: true, name: true, email: true, walletAddress: true, image: true } },
        partnerB: { select: { id: true, name: true, email: true, walletAddress: true, image: true } },
      },
    });
    return json({ couples });
  },
  { requireAuth: true, rateLimitBucket: "api" }
);
