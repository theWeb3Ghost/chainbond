/**
 * Link an external wallet to the signed-in account (email/OAuth users).
 * Requires a fresh SIWE signature - proof of wallet ownership without
 * ever touching private keys (non-custodial by design).
 */
import { prisma } from "@/lib/prisma";
import { withApi, json, apiError } from "@/lib/api";
import { verifySiwe } from "@/lib/siwe";
import { walletSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export const POST = withApi(
  async ({ session, body, ip, userAgent }) => {
    if (!session) return apiError(401, "unauthorized", "Sign in required");
    const { message, signature } = body as { message: string; signature: string };

    const result = await verifySiwe(message, signature, process.env.AUTH_URL ?? "http://localhost:3000");
    if (!result.ok || !result.address) {
      await audit({ userId: session.userId, action: "WALLET_LINK", detail: { reason: result.reason }, ip, userAgent, severity: "warn" });
      return apiError(400, "wallet_verify_failed", "Wallet verification failed", { reason: result.reason });
    }

    // Wallet already linked to another account?
    const existing = await prisma.user.findUnique({ where: { walletAddress: result.address } });
    if (existing && existing.id !== session.userId) {
      return apiError(409, "wallet_taken", "This wallet is already linked to another account");
    }

    await prisma.user.update({
      where: { id: session.userId },
      data: { walletAddress: result.address, walletVerifiedAt: new Date() },
    });
    await prisma.activityEvent.create({
      data: { userId: session.userId, type: "WALLET_LINKED", message: `Wallet linked: ${result.address.slice(0, 8)}...` },
    });
    await audit({ userId: session.userId, action: "WALLET_LINK", detail: { address: result.address }, ip, userAgent });

    return json({ walletAddress: result.address });
  },
  { requireAuth: true, rateLimitBucket: "siwe", bodySchema: walletSchema }
);
