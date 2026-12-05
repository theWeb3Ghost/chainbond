"use client";

import { hasWallet, signInWithWallet } from "@/components/wallet";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { Github, MessageCircle, Mail, X as XIcon } from "lucide-react";

const ERRORS: Record<string, string> = {
  no_wallet: "No Web3 wallet detected. Install MetaMask or Rabby.",
  nonce_invalid_or_expired: "Signature request expired. Try again.",
  message_expired: "Signature request expired. Try again.",
  signature_signer_mismatch: "Signature did not match. Try again.",
  domain_mismatch: "Sign-in domain mismatch. Try again.",
};

export function AuthButtons({ mode }: { mode: "login" | "signup" }) {
  const [walletError, setWalletError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState<Set<string> | null>(null);

  // Only render OAuth buttons whose provider is configured server-side
  useEffect(() => {
    fetch("/api/auth/providers")
      .then((r) => r.json())
      .then((data: Record<string, { id: string }>) => {
        setAvailable(new Set(Object.keys(data)));
      })
      .catch(() => setAvailable(new Set()));
  }, []);

  const handleWallet = async () => {
    setBusy(true);
    setWalletError(null);
    const result = await signInWithWallet();
    if (!result.ok) setWalletError(ERRORS[result.error ?? ""] ?? result.error ?? "Wallet sign-in failed");
    setBusy(false);
  };

  const oauth = [
    { id: "github", label: "GitHub", icon: Github },
    { id: "discord", label: "Discord", icon: MessageCircle },
    { id: "x", label: "X", icon: XIcon },
  ].filter((p) => available === null || available.has(p.id));

  return (
    <div className="flex flex-col gap-3">
      {oauth.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          className="btn btn-secondary w-full"
          onClick={() => signIn(id, { callbackUrl: "/dashboard" })}
        >
          <Icon size={18} />
          Continue with {label}
        </button>
      ))}

      <div className="flex items-center gap-3 my-1">
        <div className="h-px flex-1" style={{ background: "var(--border)" }} />
        <span className="text-xs muted">OR</span>
        <div className="h-px flex-1" style={{ background: "var(--border)" }} />
      </div>

      <button className="btn btn-primary w-full" onClick={handleWallet} disabled={busy}>
        Connect Wallet
      </button>
      {walletError && <p className="text-sm" style={{ color: "#f87171" }}>{walletError}</p>}
      {!hasWallet() && (
        <p className="text-xs muted text-center">Tip: install MetaMask for one-click wallet sign-in</p>
      )}
      <p className="text-xs muted text-center">
        {mode === "signup" ? "Email sign-up below" : "Email sign-in below"}
      </p>
    </div>
  );
}

export function MailIcon() {
  return <Mail size={18} />;
}
