"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { HeartHandshake, Check, Crown } from "lucide-react";

const TIERS = [
  {
    name: "Open Heart",
    price: "$0",
    period: "forever",
    planKey: "FREE",
    highlight: false,
    features: ["1 bound couple", "Partner code pairing", "Joint wallet tracking", "Shared activity timeline"],
  },
  {
    name: "Plus",
    price: "$4.99",
    period: "/month",
    planKey: "PLUS",
    highlight: false,
    features: [
      "3 bound couples",
      "On-chain marriage certificate NFT",
      "Anniversary reminders on-chain",
      "Custom shareable couple page",
    ],
  },
  {
    name: "Pro",
    price: "$9.99",
    period: "/month",
    planKey: "PRO",
    highlight: true,
    features: [
      "Unlimited bound couples",
      "REAL on-chain joint wallet deployment",
      "Predefined dissolution splits",
      "Multi-chain support",
      "REST API access",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "contact us",
    planKey: "ENTERPRISE",
    highlight: false,
    features: [
      "Everything in Pro",
      "SSO (SAML/OIDC) + audit export",
      "Dedicated relayer & custom chain",
      "White-label option",
      "99.9% SLA",
    ],
  },
];

export default function PricingPage() {
  const { status } = useSession();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const choosePlan = async (planKey: string) => {
    if (planKey === "FREE") {
      window.location.href = "/signup";
      return;
    }
    if (planKey === "ENTERPRISE") {
      setMsg("Enterprise: contact us at sales@chainbond.app (wire this to your real email)");
      return;
    }
    if (status !== "authenticated") {
      window.location.href = "/login";
      return;
    }
    setBusy(planKey);
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: planKey }),
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; demo?: boolean; message?: string };
    setBusy(null);
    if (data.url) {
      window.location.href = data.url;
    } else {
      setMsg(data.message ?? "Checkout unavailable - billing runs in demo mode until Stripe keys are set.");
    }
  };

  return (
    <main className="min-h-screen pb-20">
      <nav className="border-b" style={{ borderColor: "var(--border)" }}>
        <div className="container-cb flex items-center justify-between py-4">
          <Link href="/" className="font-bold text-lg flex items-center gap-2">
            <HeartHandshake size={22} style={{ color: "var(--accent)" }} /> ChainBond
          </Link>
          <Link href="/dashboard" className="text-sm muted hover:text-white">Dashboard</Link>
        </div>
      </nav>

      <div className="container-cb py-16">
        <h1 className="text-3xl md:text-4xl font-extrabold text-center mb-3">
          Pricing that grows with your <span className="gradient-text">love</span>
        </h1>
        <p className="muted text-center mb-12 max-w-xl mx-auto">
          Start free. Upgrade when you want your bond immortalized on-chain. Cancel anytime - your bond stays.
        </p>

        {msg && (
          <div className="glass p-4 max-w-xl mx-auto mb-8 text-sm" style={{ borderColor: "rgba(245,179,66,.4)" }}>
            {msg}
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {TIERS.map((t) => (
            <div
              key={t.planKey}
              className="glass p-6 flex flex-col"
              style={t.highlight ? { borderColor: "var(--accent)", boxShadow: "0 0 40px rgba(224,69,94,.15)" } : undefined}
            >
              {t.highlight && (
                <span className="badge badge-gold self-start mb-2">
                  <Crown size={12} className="mr-1" /> Most popular
                </span>
              )}
              <h3 className="font-semibold text-lg">{t.name}</h3>
              <div className="mt-2 mb-4">
                <span className="text-3xl font-extrabold">{t.price}</span>
                <span className="text-xs muted ml-1">{t.period}</span>
              </div>
              <ul className="flex flex-col gap-2 text-sm flex-1 mb-6">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0" style={{ color: "#4ade80" }} />
                    <span className="muted">{f}</span>
                  </li>
                ))}
              </ul>
              <button
                className={`btn ${t.highlight ? "btn-primary" : "btn-secondary"} w-full`}
                onClick={() => choosePlan(t.planKey)}
                disabled={busy === t.planKey}
              >
                {busy === t.planKey ? "Redirecting..." : t.planKey === "FREE" ? "Start free" : t.planKey === "ENTERPRISE" ? "Contact us" : `Choose ${t.name}`}
              </button>
            </div>
          ))}
        </div>

        <p className="text-xs muted text-center mt-10 max-w-2xl mx-auto">
          Billing runs in demo mode until Stripe keys are configured - admins can grant plans from the admin panel meanwhile.
          Prices in USD. Subscriptions can be cancelled anytime.
        </p>
      </div>
    </main>
  );
}
