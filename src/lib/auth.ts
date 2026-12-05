/**
 * ChainBond authentication - Auth.js v5.
 *
 * Providers (all env-gated, app boots fine with any subset):
 *  - Email + password (scrypt, node:crypto - no native deps)
 *  - GitHub OAuth
 *  - Discord OAuth
 *  - X (Twitter) OAuth 2.0
 *  - Web3 wallet (Sign-In With Ethereum, EIP-4361) via walletToken
 *
 * Session strategy: JWT (works for credentials; OAuth accounts still
 * linked in DB through the Prisma adapter).
 */
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Discord from "next-auth/providers/discord";
import Twitter from "next-auth/providers/twitter";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { createHmac, timingSafeEqual, randomBytes } from "crypto";
import { prisma } from "./prisma";
import { verifyPassword } from "./password";
import { emailSchema } from "./validation";

const WALLET_TOKEN_TTL_MS = 60_000;

function signWalletToken(payload: string): string {
  const mac = createHmac("sha256", process.env.AUTH_SECRET ?? "insecure-dev-secret");
  mac.update(payload);
  return Buffer.concat([Buffer.from(payload), Buffer.from(mac.digest())]).toString("base64url");
}

function verifyWalletToken(token: string): { address: string } | null {
  try {
    const raw = Buffer.from(token, "base64url");
    const payload = raw.subarray(0, raw.length - 32).toString();
    const mac = raw.subarray(raw.length - 32);
    const expected = createHmac("sha256", process.env.AUTH_SECRET ?? "insecure-dev-secret").update(payload).digest();
    if (mac.length !== expected.length || !timingSafeEqual(mac, expected)) return null;
    const parsed = JSON.parse(payload) as { address: string; exp: number };
    if (!parsed.address || Date.now() > parsed.exp) return null;
    return { address: parsed.address.toLowerCase() };
  } catch {
    return null;
  }
}

/** Issue a short-lived signed token after SIWE verification succeeds. */
export function issueWalletToken(address: string): string {
  return signWalletToken(
    JSON.stringify({ address: address.toLowerCase(), exp: Date.now() + WALLET_TOKEN_TTL_MS, j: randomBytes(8).toString("hex") })
  );
}

function syntheticWalletEmail(address: string): string {
  return `${address}@wallet.chainbond.id`;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    // ---------- Email + password ----------
    Credentials({
      id: "credentials",
      name: "Email & Password",
      credentials: { email: {}, password: {}, walletToken: {} },
      async authorize(credentials) {
        // ---- Wallet flow ----
        if (credentials?.walletToken && typeof credentials.walletToken === "string") {
          const parsed = verifyWalletToken(credentials.walletToken);
          if (!parsed) return null;
          let user = await prisma.user.findUnique({ where: { walletAddress: parsed.address } });
          if (!user) {
            user = await prisma.user.create({
              data: {
                email: syntheticWalletEmail(parsed.address),
                name: null,
                walletAddress: parsed.address,
                walletVerifiedAt: new Date(),
              },
            });
          }
          if (user.banned) return null;
          return { id: user.id, email: user.email, name: user.name, image: user.image } as never;
        }

        // ---- Email flow ----
        const parsedEmail = emailSchema.safeParse(credentials?.email);
        const password = typeof credentials?.password === "string" ? credentials.password : null;
        if (!parsedEmail.success || !password) return null;

        const user = await prisma.user.findUnique({ where: { email: parsedEmail.data } });
        if (!user?.hashedPassword) return null;
        if (user.banned) return null;
        const ok = await verifyPassword(password, user.hashedPassword);
        if (!ok) return null;
        return { id: user.id, email: user.email, name: user.name, image: user.image } as never;
      },
    }),

    // ---------- OAuth (env-gated) ----------
    ...(process.env.GITHUB_ID && process.env.GITHUB_SECRET
      ? [GitHub({ clientId: process.env.GITHUB_ID, clientSecret: process.env.GITHUB_SECRET })]
      : []),
    ...(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET
      ? [Discord({ clientId: process.env.DISCORD_CLIENT_ID, clientSecret: process.env.DISCORD_CLIENT_SECRET })]
      : []),
    ...(process.env.TWITTER_CLIENT_ID && process.env.TWITTER_CLIENT_SECRET
      ? [Twitter({ clientId: process.env.TWITTER_CLIENT_ID, clientSecret: process.env.TWITTER_CLIENT_SECRET })]
      : []),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user?.id) {
        token.id = user.id;
        const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
        if (dbUser) {
          token.role = dbUser.role;
          token.plan = dbUser.plan;
          token.banned = dbUser.banned;
          token.walletAddress = dbUser.walletAddress;
        }
      } else if (token.id) {
        // Refresh role/plan/ban status periodically (every request is fine at this scale)
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, plan: true, banned: true, walletAddress: true, partnerCode: true },
        });
        if (dbUser) {
          token.role = dbUser.role;
          token.plan = dbUser.plan;
          token.banned = dbUser.banned;
          token.walletAddress = dbUser.walletAddress;
          token.partnerCode = dbUser.partnerCode;
        } else {
          token.banned = true; // user deleted - kill session
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { id?: string }).id = token.id as string;
        (session.user as { role?: string }).role = (token.role as string) ?? "USER";
        (session.user as { plan?: string }).plan = (token.plan as string) ?? "FREE";
        (session.user as { banned?: boolean }).banned = (token.banned as boolean) ?? false;
        (session.user as { walletAddress?: string | null }).walletAddress = (token.walletAddress as string) ?? null;
        (session.user as { partnerCode?: string | null }).partnerCode = (token.partnerCode as string) ?? null;
      }
      return session;
    },
    async signIn({ user }) {
      // Block banned users at the door (covers OAuth re-login)
      if (user?.id) {
        const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { banned: true } });
        if (dbUser?.banned) return false;
      }
      return true;
    },
  },
  events: {
    async signIn({ user }) {
      // Ensure every user has a partner code on first sign-in
      if (user?.id) {
        await prisma.user.updateMany({
          where: { id: user.id, partnerCode: null },
          data: { partnerCode: await generatePartnerCode() },
        });
      }
    },
  },
});

export async function generatePartnerCode(): Promise<string> {
  // CB-XXXXXX - 6 chars from an unambiguous alphabet
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 10; attempt++) {
    const bytes = randomBytes(6);
    let code = "";
    for (let i = 0; i < 6; i++) code += alphabet[bytes[i] % alphabet.length];
    const exists = await prisma.user.findUnique({ where: { partnerCode: code }, select: { id: true } });
    if (!exists) return code;
  }
  // Virtually unreachable; fall back to longer code
  return randomBytes(8).toString("hex").toUpperCase();
}
