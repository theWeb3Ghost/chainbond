/**
 * Admin user management.
 * GET  -> paginated user list with search
 * POST -> moderation actions (ban/unban/role/plan grant), fully audited
 */
import { prisma } from "@/lib/prisma";
import { withApi, json, apiError } from "@/lib/api";
import { adminUserActionSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export const GET = withApi(
  async ({ req }) => {
    const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
    const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? "1") || 1);
    const pageSize = 20;

    const where = q
      ? {
          OR: [
            { email: { contains: q, mode: "insensitive" as const } },
            { name: { contains: q, mode: "insensitive" as const } },
            { walletAddress: { contains: q, mode: "insensitive" as const } },
            { partnerCode: { contains: q.toUpperCase(), mode: "insensitive" as const } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          plan: true,
          banned: true,
          banReason: true,
          walletAddress: true,
          partnerCode: true,
          createdAt: true,
          _count: { select: { sessions: false, couplesA: true, couplesB: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return json({
      users: users.map((u) => ({ ...u, couples: u._count.couplesA + u._count.couplesB, _count: undefined })),
      total,
      page,
      pageSize,
    });
  },
  { requireAdmin: true, rateLimitBucket: "admin" }
);

export const POST = withApi(
  async ({ session, body, ip, userAgent }) => {
    if (!session) return apiError(401, "unauthorized", "Sign in required");
    const { userId, action, reason } = body as {
      userId: string;
      action: "ban" | "unban" | "promote" | "demote" | "grant_plus" | "grant_pro" | "revoke_plan";
      reason?: string;
    };

    if (userId === session.userId && (action === "ban" || action === "demote")) {
      return apiError(400, "self_action", "You cannot ban/demote yourself");
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return apiError(404, "not_found", "User not found");

    let auditAction = "ADMIN_VIEW";
    const data: Record<string, unknown> = {};

    switch (action) {
      case "ban":
        data.banned = true;
        data.banReason = reason ?? "Violation of terms";
        auditAction = "ADMIN_BAN";
        // Kill active sessions of banned user
        await prisma.session.deleteMany({ where: { userId } });
        break;
      case "unban":
        data.banned = false;
        data.banReason = null;
        auditAction = "ADMIN_UNBAN";
        break;
      case "promote":
        data.role = "ADMIN";
        auditAction = "ADMIN_ROLE_CHANGE";
        break;
      case "demote":
        data.role = "USER";
        auditAction = "ADMIN_ROLE_CHANGE";
        break;
      case "grant_plus":
        data.plan = "PLUS";
        auditAction = "PLAN_CHANGE";
        break;
      case "grant_pro":
        data.plan = "PRO";
        auditAction = "PLAN_CHANGE";
        break;
      case "revoke_plan":
        data.plan = "FREE";
        auditAction = "PLAN_CHANGE";
        break;
    }

    await prisma.user.update({ where: { id: userId }, data });
    await audit({
      userId: session.userId,
      action: auditAction as never,
      detail: { targetUserId: userId, action, reason: reason ?? null },
      ip,
      userAgent,
      severity: action === "ban" ? "critical" : "info",
    });

    return json({ ok: true, action, userId });
  },
  { requireAdmin: true, rateLimitBucket: "admin", bodySchema: adminUserActionSchema }
);
