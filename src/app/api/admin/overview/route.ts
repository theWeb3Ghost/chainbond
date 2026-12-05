/**
 * Admin overview: platform KPIs, plan distribution, MRR, recent
 * signups, system health. Requires ADMIN role (enforced by withApi).
 */
import { prisma } from "@/lib/prisma";
import { withApi, json, apiError } from "@/lib/api";
import { PLANS, mrrPerPlan } from "@/lib/plan";
import { usingRedis, redisHealthy } from "@/lib/redis";
import { deployConfigured } from "@/lib/deploy";
import { billingConfigured } from "@/lib/billing";

export const dynamic = "force-dynamic";

export const GET = withApi(
  async () => {
    const since30 = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    const since24 = new Date(Date.now() - 24 * 3600 * 1000);

    const [totalUsers, newUsers30, newUsers24, activeCouples, dissolved, deployedCouples, bannedUsers, planGroups, recentUsers, criticalEvents, walletLinked] =
      await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { createdAt: { gte: since30 } } }),
        prisma.user.count({ where: { createdAt: { gte: since24 } } }),
        prisma.couple.count({ where: { status: "ACTIVE" } }),
        prisma.couple.count({ where: { status: "DISSOLVED" } }),
        prisma.couple.count({ where: { jointWalletAddress: { not: null } } }),
        prisma.user.count({ where: { banned: true } }),
        prisma.user.groupBy({ by: ["plan"], _count: { plan: true } }),
        prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, email: true, name: true, plan: true, createdAt: true, walletAddress: true } }),
        prisma.auditLog.count({ where: { severity: "critical", createdAt: { gte: since30 } } }),
        prisma.user.count({ where: { walletAddress: { not: null } } }),
      ]);

    const planCounts: Record<string, number> = { FREE: 0, PLUS: 0, PRO: 0, ENTERPRISE: 0 };
    for (const g of planGroups) planCounts[g.plan] = g._count.plan;

    const paidUsers = planCounts.PLUS + planCounts.PRO + planCounts.ENTERPRISE;
    const conversionRate = totalUsers > 0 ? ((paidUsers / totalUsers) * 100).toFixed(1) : "0.0";

    return json({
      kpis: {
        totalUsers,
        newUsers30,
        newUsers24,
        activeCouples,
        dissolved,
        deployedCouples,
        bannedUsers,
        walletLinked,
        conversionRate,
        paidUsers,
      },
      revenue: {
        mrr: mrrPerPlan(planCounts),
        arr: mrrPerPlan(planCounts) * 12,
        planCounts,
        prices: Object.fromEntries(Object.entries(PLANS).map(([k, v]) => [k, v.priceMonthly])),
      },
      system: {
        database: "up",
        redis: usingRedis() ? ((await redisHealthy()) ? "up" : "down") : "memory-fallback",
        onchain: deployConfigured() ? "production" : "demo",
        billing: billingConfigured() ? "stripe" : "demo",
        criticalEvents30d: criticalEvents,
      },
      recentUsers,
    });
  },
  { requireAdmin: true, rateLimitBucket: "admin" }
);
