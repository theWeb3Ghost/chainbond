import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      plan: string;
      banned?: boolean;
      walletAddress?: string | null;
      partnerCode?: string | null;
    } & DefaultSession["user"];
  }
  interface User {
    id: string;
    role?: string;
    plan?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: string;
    plan?: string;
    banned?: boolean;
    walletAddress?: string | null;
    partnerCode?: string | null;
  }
}
