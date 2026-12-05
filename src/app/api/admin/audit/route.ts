/**
 * Admin audit log stream with severity filter - the security monitor.
 */
import { prisma } from "@/lib/prisma";
import { withApi, json } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = withApi(
  async ({ req }) => {
    const severity = req.nextUrl.searchParams.get("severity");
    const action = req.nextUrl.searchParams.get("action");
    const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? "1") || 1);
    const pageSize = 50;

    const where: Record<string, unknown> = {};
    if (severity && ["info", "warn", "critical"].includes(severity)) where.severity = severity;
    if (action) where.action = action;

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { email: true, name: true } } },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return json({ logs, total, page, pageSize });
  },
  { requireAdmin: true, rateLimitBucket: "admin" }
);
