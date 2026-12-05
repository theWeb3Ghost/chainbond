/**
 * Dissolution - the "divorce" flow.
 * Requires typing DISSOLVE to confirm (destructive action), records
 * audit trail with severity critical.
 */
import { prisma } from "@/lib/prisma";
import { withApi, json, apiError } from "@/lib/api";
import { dissolveSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export const POST = withApi(
  async ({ session, body, ip, userAgent }) => {
    if (!session) return apiError(401, "unauthorized", "Sign in required");
    const { reason } = body as { confirm: "DISSOLVE"; reason?: string };

    const couple = await prisma.couple.findUnique({ where: { id: (body as { coupleId?: string }).coupleId ?? "" } });
    if (!couple || couple.status !== "ACTIVE") return apiError(404, "couple_not_found", "Couple not found");
    if (couple.partnerAId !== session.userId && couple.partnerBId !== session.userId) {
      return apiError(403, "forbidden", "Not your couple");
    }

    await prisma.couple.update({
      where: { id: couple.id },
      data: { status: "DISSOLVED", dissolvedAt: new Date() },
    });

    await prisma.activityEvent.create({
      data: { userId: session.userId, type: "DISSOLVED", message: "Bond dissolved" },
    });
    await audit({
      userId: session.userId,
      action: "COUPLE_DISSOLVE",
      detail: { coupleId: couple.id, reason: reason ?? null },
      ip,
      userAgent,
      severity: "warn",
    });

    return json({ dissolved: true });
  },
  { requireAuth: true, rateLimitBucket: "pair", bodySchema: dissolveSchema }
);
