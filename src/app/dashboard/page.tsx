"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HeartHandshake, LogOut, Copy, Link2, Rocket, ShieldCheck, Crown } from "lucide-react";
import { hasWallet, linkWallet } from "@/components/wallet";

interface Couple {
  id: string;
  code: string;
  status: string;
  partnerAId: string;
  splitRatio: number;
  jointWalletAddress?: string | null;
  txHash?: string | null;
  deployedAt?: string | null;
  createdAt: string;
  partnerA: { id: string; name?: string | null; email: string; walletAddress?: string | null; image?: string | null };
  partnerB: { id: string; name?: string | null; email: string; walletAddress?: string | null; image?: string | null };
}

interface MeData {
  user: {
    id: string;
    email: string;
    name?: string | null;
    plan: string;
    role: string;
    partnerCode?: string | null;
    walletAddress?: string | null;
    walletVerifiedAt?: string | null;
  };
  couples: Couple[];
  events: { id: string; type: string; message: string; createdAt: string }[];
}

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [me, setMe] = useState<MeData | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [message, setMessage] = useState<{ text: string; kind: "ok" | "err" } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadMe = useCallback(async () => {
    const res = await fetch("/api/user/me");
    if (res.ok) setMe((await res.json()) as MeData);
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated") loadMe();
  }, [status, router, loadMe]);

  const flash = (text: string, kind: "ok" | "err" = "ok") => {
    setMessage({ text, kind });
    setTimeout(() => setMessage(null), 6000);
  };

  const joinByCode = async () => {
    setBusy(true);
    const res = await fetch("/api/couple", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", partnerCode: codeInput }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string; couple?: Couple };
    if (!res.ok) {
      flash(data.message ?? "Pairing failed", "err");
    } else {
      flash(`Bound with ${data.couple?.partnerB?.name ?? data.couple?.partnerB?.email}!`, "ok");
      setCodeInput("");
      await loadMe();
    }
    setBusy(false);
  };

  const linkMyWallet = async () => {
    setBusy(true);
    const result = await linkWallet();
    if (result.ok) {
      flash("Wallet linked and verified", "ok");
      await loadMe();
    } else {
      flash(result.error === "no_wallet" ? "No wallet detected - install MetaMask" : result.error ?? "Failed", "err");
    }
    setBusy(false);
  };

  const deployJoint = async (coupleId: string) => {
    setBusy(true);
    const res = await fetch("/api/couple/deploy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ coupleId }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string; demo?: boolean };
    if (!res.ok) flash(data.message ?? "Deployment failed", "err");
    else {
      flash(data.demo ? "Joint wallet registered (testnet mode - configure RPC + relayer for mainnet)" : "Joint wallet deployed on-chain!", "ok");
      await loadMe();
    }
    setBusy(false);
  };

  if (status === "loading" || !me) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="muted">Loading your bonds...</p>
      </main>
    );
  }

  const u = me.user;

  return (
    <main className="min-h-screen pb-16">
      {/* Top bar */}
      <header className="border-b" style={{ borderColor: "var(--border)" }}>
        <div className="container-cb flex items-center justify-between py-4">
          <Link href="/" className="font-bold text-lg flex items-center gap-2">
            <HeartHandshake size={22} style={{ color: "var(--accent)" }} /> ChainBond
          </Link>
          <div className="flex items-center gap-3">
            <span className="badge badge-gold">
              <Crown size={12} className="mr-1" /> {u.plan}
            </span>
            <Link href="/pricing" className="btn btn-secondary !py-1.5 !px-3 text-xs">Upgrade</Link>
            {u.role === "ADMIN" && <Link href="/admin" className="btn btn-secondary !py-1.5 !px-3 text-xs"><ShieldCheck size={14} /> Admin</Link>}
            <button className="btn btn-secondary !py-1.5 !px-3 text-xs" onClick={() => signOut({ callbackUrl: "/" })}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </header>

      {message && (
        <div className="container-cb mt-4">
          <div
            className="glass p-3 text-sm"
            style={{ borderColor: message.kind === "ok" ? "rgba(74,222,128,.4)" : "rgba(248,113,113,.4)" }}
          >
            {message.text}
          </div>
        </div>
      )}

      <div className="container-cb mt-8 grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Left column: identity */}
        <div className="flex flex-col gap-6">
          <section className="glass p-6">
            <h2 className="font-semibold mb-4">Your identity</h2>
            <p className="text-sm font-medium">{u.name ?? u.email}</p>
            <p className="text-xs muted mb-4">{u.email}</p>

            <div className="text-xs muted mb-1">Your partner code</div>
            <div className="flex items-center gap-2 mb-1">
              <code className="text-lg font-mono font-bold tracking-widest" style={{ color: "var(--gold)" }}>
                {u.partnerCode ?? "—"}
              </code>
              <button
                className="btn btn-secondary !p-2"
                title="Copy"
                onClick={() => {
                  navigator.clipboard.writeText(u.partnerCode ?? "");
                  flash("Partner code copied - share it with your person");
                }}
              >
                <Copy size={14} />
              </button>
            </div>
            <p className="text-xs muted mb-4">Share this code. Only one person can bind with you.</p>

            <div className="text-xs muted mb-1">Wallet</div>
            {u.walletAddress ? (
              <div>
                <code className="text-xs break-all" style={{ color: "#4ade80" }}>{u.walletAddress}</code>
                <p className="text-xs muted mt-1 flex items-center gap-1">
                  <ShieldCheck size={12} /> Signature-verified
                </p>
              </div>
            ) : (
              <button className="btn btn-secondary w-full text-sm" onClick={linkMyWallet} disabled={busy || !hasWallet()}>
                <Link2 size={14} /> Link your wallet
              </button>
            )}
          </section>

          <section className="glass p-6">
            <h2 className="font-semibold mb-3">Activity</h2>
            <div className="flex flex-col gap-2 max-h-72 overflow-auto">
              {me.events.length === 0 && <p className="text-xs muted">No events yet.</p>}
              {me.events.map((e) => (
                <div key={e.id} className="text-xs border-b pb-2" style={{ borderColor: "var(--border)" }}>
                  <span style={{ color: "var(--accent-2)" }}>{e.type}</span>
                  <span className="muted"> · {new Date(e.createdAt).toLocaleDateString()}</span>
                  <div>{e.message}</div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: bonds */}
        <div className="flex flex-col gap-6">
          <section className="glass p-6">
            <h2 className="font-semibold mb-1">Bind with your person</h2>
            <p className="text-xs muted mb-4">Enter the partner code they shared with you.</p>
            <div className="flex gap-2">
              <input
                className="input"
                placeholder="e.g. CB-7QK2XM"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                maxLength={12}
              />
              <button className="btn btn-primary whitespace-nowrap" onClick={joinByCode} disabled={busy || !codeInput}>
                Bind
              </button>
            </div>
          </section>

          {me.couples.length === 0 && (
            <section className="glass p-10 text-center">
              <HeartHandshake size={48} className="hero-ring mx-auto mb-4" style={{ color: "var(--accent)" }} />
              <h3 className="font-semibold mb-1">No bonds yet</h3>
              <p className="text-sm muted max-w-md mx-auto">
                Exchange partner codes with your person and your bond appears here - immortalized the moment you deploy it on-chain.
              </p>
            </section>
          )}

          {me.couples.map((couple) => {
            const partner = couple.partnerA.id === u.id ? couple.partnerB : couple.partnerA;
            return (
              <section key={couple.id} className="glass p-6">
                <div className="flex items-start justify-between flex-wrap gap-3">
                  <div>
                    <h3 className="font-semibold text-lg">
                      You <span style={{ color: "var(--accent)" }}>× {partner.name ?? partner.email}</span>
                    </h3>
                    <p className="text-xs muted mt-1">
                      Bound since {new Date(couple.createdAt).toLocaleDateString()} · Split {couple.splitRatio}/{100 - couple.splitRatio}
                    </p>
                  </div>
                  <span className="badge badge-green">ACTIVE</span>
                </div>

                <div className="grid gap-3 mt-5 md:grid-cols-2">
                  <div className="rounded-xl p-4" style={{ background: "var(--surface-2)" }}>
                    <div className="text-xs muted mb-1">{partner.name ?? partner.email}&apos;s wallet</div>
                    {partner.walletAddress ? (
                      <code className="text-xs break-all">{partner.walletAddress}</code>
                    ) : (
                      <span className="text-xs" style={{ color: "var(--gold)" }}>Waiting for them to link a wallet</span>
                    )}
                  </div>
                  <div className="rounded-xl p-4" style={{ background: "var(--surface-2)" }}>
                    <div className="text-xs muted mb-1">Joint wallet</div>
                    {couple.jointWalletAddress ? (
                      <code className="text-xs break-all" style={{ color: "#4ade80" }}>{couple.jointWalletAddress}</code>
                    ) : (
                      <span className="text-xs muted">Not deployed yet</span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 mt-5 flex-wrap">
                  {!couple.jointWalletAddress && (
                    <button className="btn btn-primary text-sm" onClick={() => deployJoint(couple.id)} disabled={busy}>
                      <Rocket size={15} /> Create joint wallet
                    </button>
                  )}
                  {couple.txHash && (
                    <a
                      className="btn btn-secondary text-sm"
                      href={`${process.env.NEXT_PUBLIC_CHAIN_EXPLORER ?? "https://sepolia.etherscan.io"}/tx/${couple.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View transaction
                    </a>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
