/**
 * Joint wallet deployment (Pro plan feature).
 * Uses the real factory path when configured, otherwise a clearly
 * flagged demo address (never fake on-chain data).
 */
import { prisma } from "@/lib/prisma";
import { withApi, json, apiError } from "@/lib/api";
import { audit } from "@/lib/audit";
import { canDeployOnChain } from "@/lib/plan";
import { deployJointWallet, deployConfigured } from "@/lib/deploy";
import { coupleIdSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const POST = withApi(
  async ({ session, ip, userAgent, body }) => {
    if (!session) return apiError(401, "unauthorized", "Sign in required");
    const { coupleId } = body as { coupleId: string };

    const couple = await prisma.couple.findUnique({ where: { id: coupleId } });
    if (!couple || couple.status !== "ACTIVE") {
      return apiError(404, "couple_not_found", "Couple not found or dissolved");
    }
    if (couple.partnerAId !== session.userId && couple.partnerBId !== session.userId) {
      return apiError(403, "forbidden", "Not your couple");
    }
    if (couple.jointWalletAddress) {
      return json({ alreadyDeployed: true, jointWalletAddress: couple.jointWalletAddress });
    }

    const me = await prisma.user.findUnique({ where: { id: session.userId }, select: { plan: true, walletAddress: true } });
    const partner = await prisma.user.findUnique({
      where: { id: couple.partnerAId === session.userId ? couple.partnerBId : couple.partnerAId },
      select: { walletAddress: true },
    });

    if (!canDeployOnChain(me?.plan ?? "FREE")) {
      return apiError(402, "plan_required", "On-chain deployment requires the Pro plan.", { plan: me?.plan });
    }
    if (!me?.walletAddress || !partner?.walletAddress) {
      return apiError(400, "wallets_missing", "Both partners must link a wallet first");
    }

    await audit({
      userId: session.userId,
      action: "CONTRACT_DEPLOY_REQUEST",
      detail: { coupleId, demo: !deployConfigured() },
      ip,
      userAgent,
    });

    try {
      const result = await deployJointWallet(me.walletAddress, partner.walletAddress, couple.splitRatio);
      await prisma.couple.update({
        where: { id: coupleId },
        data: {
          jointWalletAddress: result.address,
          txHash: result.txHash,
          deployedAt: new Date(),
          chainId: process.env.CHAIN_ID ? Number(process.env.CHAIN_ID) : null,
        },
      });
      await prisma.activityEvent.create({
        data: {
          userId: session.userId,
          type: "DEPLOYED",
          message: `Joint wallet ${result.demo ? "registered (testnet mode)" : "deployed on-chain"}: ${result.address.slice(0, 10)}...`,
        },
      });
      await audit({
        userId: session.userId,
        action: result.demo ? "CONTRACT_DEPLOYED" : "CONTRACT_DEPLOYED",
        detail: { coupleId, address: result.address, demo: result.demo, txHash: result.txHash },
        ip,
        userAgent,
      });
      return json({ jointWalletAddress: result.address, txHash: result.txHash, demo: result.demo });
    } catch (err) {
      await audit({
        userId: session.userId,
        action: "CONTRACT_DEPLOY_FAILED",
        detail: { coupleId, error: String(err).slice(0, 300) },
        ip,
        userAgent,
        severity: "critical",
      });
      return apiError(502, "deploy_failed", "Deployment failed. Check relayer funding / RPC config.");
    }
  },
  { requireAuth: true, rateLimitBucket: "deploy", bodySchema: coupleIdSchema }
);
