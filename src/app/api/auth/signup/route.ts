/**
 * Email sign-up: creates the account (scrypt hash), assigns a partner
 * code, audits AUTH_SIGNUP. Rate limited hard (auth bucket).
 */
import { prisma } from "@/lib/prisma";
import { withApi, json, apiError } from "@/lib/api";
import { signupSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/password";
import { generatePartnerCode } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export const POST = withApi(
  async ({ body, ip, userAgent }) => {
    const { name, email, password } = body as { name: string; email: string; password: string };

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return apiError(409, "email_taken", "An account with this email already exists. Sign in instead.");
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        hashedPassword,
        partnerCode: await generatePartnerCode(),
      },
      select: { id: true, email: true, name: true },
    });

    await audit({ userId: user.id, action: "AUTH_SIGNUP", detail: { email }, ip, userAgent });
    return json({ ok: true, user });
  },
  { rateLimitBucket: "auth", bodySchema: signupSchema }
);
