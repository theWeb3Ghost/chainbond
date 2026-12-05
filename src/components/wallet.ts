"use client";

/**
 * Web3 wallet actions (client side).
 * - signInWithWallet: SIWE flow -> credentials signIn with walletToken
 * - linkWallet: SIWE flow -> /api/user/wallet-link (for signed-in email users)
 * No private keys ever leave the wallet. This is non-custodial by design.
 */
import { BrowserProvider } from "ethers";
import { signIn } from "next-auth/react";

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on?: (event: string, cb: (...args: unknown[]) => void) => void;
    };
  }
}

export function hasWallet(): boolean {
  return typeof window !== "undefined" && !!window.ethereum;
}

function buildSiweMessage(params: {
  domain: string;
  address: string;
  nonce: string;
  origin: string;
  statement: string;
  expirationTime: string;
}): string {
  return [
    `${params.domain} wants you to sign in with your Ethereum account:`,
    params.address,
    "",
    params.statement,
    "",
    `URI: ${params.origin}`,
    "Version: 1",
    "Chain ID: 1",
    `Nonce: ${params.nonce}`,
    `Issued At: ${new Date().toISOString()}`,
    `Expiration Time: ${params.expirationTime}`,
  ].join("\n");
}

async function siweFlow(): Promise<{ message: string; signature: string }> {
  if (!window.ethereum) throw new Error("NO_WALLET");
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();

  const res = await fetch("/api/auth/siwe");
  if (!res.ok) throw new Error("NONCE_FAILED");
  const { nonce, statement, origin } = (await res.json()) as {
    nonce: string;
    statement: string;
    origin: string;
  };

  const expirationTime = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const message = buildSiweMessage({
    domain: window.location.host,
    address,
    nonce,
    origin,
    statement,
    expirationTime,
  });
  const signature = await signer.signMessage(message);
  return { message, signature };
}

export async function signInWithWallet(): Promise<{ ok: boolean; error?: string }> {
  try {
    const { message, signature } = await siweFlow();
    const res = await fetch("/api/auth/siwe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, signature }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { reason?: string };
      return { ok: false, error: data.reason ?? "verification_failed" };
    }
    const { walletToken } = (await res.json()) as { walletToken: string };
    const result = await signIn("credentials", { walletToken, redirect: false });
    if (result?.error) return { ok: false, error: "session_failed" };
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown";
    if (msg === "NO_WALLET") return { ok: false, error: "no_wallet" };
    return { ok: false, error: msg };
  }
}

export async function linkWallet(): Promise<{ ok: boolean; walletAddress?: string; error?: string }> {
  try {
    const { message, signature } = await siweFlow();
    const res = await fetch("/api/user/wallet-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, signature }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      return { ok: false, error: data.message ?? "failed" };
    }
    const data = (await res.json()) as { walletAddress: string };
    return { ok: true, walletAddress: data.walletAddress };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown";
    if (msg === "NO_WALLET") return { ok: false, error: "no_wallet" };
    return { ok: false, error: msg };
  }
}
