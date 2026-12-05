import { prisma } from "@/lib/prisma";
import { withApi, json, apiError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Current user profile + partner code + couples (the dashboard's data source). */
export const GET = withApi(
  async ({ session }) => {
    if (!session) return apiError(401, "unauthorized", "Sign in required");

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        name: true,
        image: true,
        role: true,
        plan: true,
        partnerCode: true,
        walletAddress: true,
        walletVerifiedAt: true,
        planRenewsAt: true,
        createdAt: true,
        couplesA: {
          select: {
            id: true,
            code: true,
            status: true,
            partnerAId: true,
            partnerBId: true,
            splitRatio: true,
            jointWalletAddress: true,
            txHash: true,
            deployedAt: true,
            createdAt: true,
            partnerA: { select: { id: true, name: true, email: true, walletAddress: true, image: true } },
            partnerB: { select: { id: true, name: true, email: true, walletAddress: true, image: true } },
          },
        },
        couplesB: {
          select: {
            id: true,
            code: true,
            status: true,
            partnerAId: true,
            partnerBId: true,
            splitRatio: true,
            jointWalletAddress: true,
            txHash: true,
            deployedAt: true,
            createdAt: true,
            partnerA: { select: { id: true, name: true, email: true, walletAddress: true, image: true } },
            partnerB: { select: { id: true, name: true, email: true, walletAddress: true, image: true } },
          },
        },
      },
    });
    if (!user) return apiError(404, "not_found", "User not found");

    const couples = [...user.couplesA, ...user.couplesB].filter((c) => c.status === "ACTIVE");
    const events = await prisma.activityEvent.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        role: user.role,
        plan: user.plan,
        partnerCode: user.partnerCode,
        walletAddress: user.walletAddress,
        walletVerifiedAt: user.walletVerifiedAt,
        createdAt: user.createdAt,
      },
      couples,
      events,
    });
  },
  { requireAuth: true, rateLimitBucket: "api" }
);
