/**
 * Web3 authentication endpoints.
 * GET  -> issue single-use SIWE nonce
 * POST -> verify signature, return short-lived signed walletToken
 *         (consumed by the credentials provider to mint a session)
 */
import { withApi, json, apiError } from "@/lib/api";
import { createSiweNonce, verifySiwe, SIWE_STATEMENT } from "@/lib/siwe";
import { issueWalletToken } from "@/lib/auth";
import { walletSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export const GET = withApi(async ({ req }) => {
  const origin = req.nextUrl.origin;
  const nonce = await createSiweNonce(origin);
  return json({ nonce, statement: SIWE_STATEMENT, origin, expirationMinutes: 5 });
});

export const POST = withApi(
  async ({ req, body, ip, userAgent }) => {
    const { message, signature } = body as { message: string; signature: string };
    const result = await verifySiwe(message, signature, req.nextUrl.origin);

    if (!result.ok || !result.address) {
      await audit({
        action: "AUTH_WALLET",
        detail: { reason: result.reason },
        ip,
        userAgent,
        severity: "warn",
      });
      return apiError(401, "siwe_failed", "Wallet signature verification failed", {
        reason: result.reason,
      });
    }

    const walletToken = issueWalletToken(result.address);
    await audit({
      action: "AUTH_WALLET",
      detail: { address: result.address, verified: true },
      ip,
      userAgent,
    });
    return json({ walletToken });
  },
  { bodySchema: walletSchema, rateLimitBucket: "siwe" }
);
