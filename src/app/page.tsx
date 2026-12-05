import Link from "next/link";
import { HeartHandshake, Heart, ShieldCheck, Wallet, Scale, Sparkles, ArrowRight } from "lucide-react";

const FEATURES = [
  {
    icon: Heart,
    title: "Bind with a partner code",
    body: "No paperwork. Exchange codes, click bind, and your bond is recorded forever.",
  },
  {
    icon: Wallet,
    title: "Real joint wallets",
    body: "A smart contract owned by both of you - not a database row. Deposit, spend, and govern together.",
  },
  {
    icon: Scale,
    title: "Predefined fund splits",
    body: "Set the split ratio upfront. If things end, the contract executes what you both agreed - no fights, no lawyers.",
  },
  {
    icon: ShieldCheck,
    title: "Non-custodial by design",
    body: "We never see your private keys. Sign in with your wallet via cryptographic proof, or email with bank-grade hashing.",
  },
  {
    icon: Sparkles,
    title: "On-chain certificates",
    body: "Plus plans mint a marriage certificate NFT - a public, tamper-proof record of your bond.",
  },
  {
    icon: HeartHandshake,
    title: "Multi-chain ready",
    body: "Ethereum, Base, Arbitrum, Polygon - take your bond wherever the world goes.",
  },
];

const STEPS = [
  { n: "1", title: "Create your account", body: "Email, GitHub, Discord, X or your wallet. 30 seconds." },
  { n: "2", title: "Exchange partner codes", body: "Share your code with your person. They enter it. You're bound." },
  { n: "3", title: "Deploy your joint wallet", body: "One click. Your contract goes on-chain, owned by both of you." },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen">
      {/* Nav */}
      <nav className="border-b sticky top-0 backdrop-blur-lg z-10" style={{ borderColor: "var(--border)", background: "rgba(10,10,15,.7)" }}>
        <div className="container-cb flex items-center justify-between py-4">
          <div className="font-bold text-lg flex items-center gap-2">
            <HeartHandshake size={22} style={{ color: "var(--accent)" }} /> ChainBond
          </div>
          <div className="flex items-center gap-3">
            <Link href="/pricing" className="text-sm muted hover:text-white hidden sm:block">Pricing</Link>
            <Link href="/login" className="text-sm muted hover:text-white">Sign in</Link>
            <Link href="/signup" className="btn btn-primary !py-2 !px-4 text-sm">Get started</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(600px 300px at 20% 10%, rgba(224,69,94,.18), transparent), radial-gradient(600px 300px at 80% 20%, rgba(139,92,246,.15), transparent)",
          }}
        />
        <div className="container-cb py-24 text-center relative">
          <span className="badge mb-6">The trust layer for couples</span>
          <h1 className="text-4xl md:text-6xl font-extrabold leading-tight max-w-3xl mx-auto">
            Bound with rings, <span className="gradient-text">immortalized on-chain</span>
          </h1>
          <p className="muted text-lg max-w-2xl mx-auto mt-6">
            ChainBond lets two people bind their relationship on-chain, get a real joint wallet
            with predefined fund splits, and prove commitment forever - without giving up custody of anything.
          </p>
          <div className="flex items-center justify-center gap-3 mt-8 flex-wrap">
            <Link href="/signup" className="btn btn-primary">
              Start free <ArrowRight size={16} />
            </Link>
            <Link href="/pricing" className="btn btn-secondary">See pricing</Link>
          </div>
          <p className="text-xs muted mt-4">Free forever plan · No credit card · Your keys stay yours</p>
        </div>
      </section>

      {/* Why */}
      <section className="container-cb py-12">
        <div className="glass p-8 max-w-3xl mx-auto text-center">
          <h2 className="text-xl font-bold mb-3">Why put your marriage on-chain?</h2>
          <p className="muted text-sm leading-relaxed">
            Marriage has always been a promise made in front of witnesses. The chain is the one witness
            that never forgets, never lies, and never goes offline. And beyond sentiment: a joint account
            where <strong>the rules are code</strong> - both owners, one contract, splits agreed upfront.
          </p>
        </div>
      </section>

      {/* Features */}
      <section className="container-cb py-12">
        <h2 className="text-2xl font-bold text-center mb-10">Everything a modern bond needs</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="glass p-6 hover:border-accent transition" style={{ borderColor: "var(--border)" }}>
              <Icon size={22} style={{ color: "var(--accent)" }} className="mb-3" />
              <h3 className="font-semibold mb-2">{title}</h3>
              <p className="text-sm muted leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="container-cb py-12">
        <h2 className="text-2xl font-bold text-center mb-10">Three steps. That&apos;s it.</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="glass p-6">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center font-bold mb-4"
                style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
              >
                {s.n}
              </div>
              <h3 className="font-semibold mb-2">{s.title}</h3>
              <p className="text-sm muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Social proof strip */}
      <section className="container-cb py-12">
        <div className="glass p-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-2xl font-extrabold gradient-text">30s</div>
            <div className="text-xs muted mt-1">to create an account</div>
          </div>
          <div>
            <div className="text-2xl font-extrabold gradient-text">1 click</div>
            <div className="text-xs muted mt-1">to deploy a joint wallet</div>
          </div>
          <div>
            <div className="text-2xl font-extrabold gradient-text">0 keys</div>
            <div className="text-xs muted mt-1">stored on our servers</div>
          </div>
          <div>
            <div className="text-2xl font-extrabold gradient-text">100%</div>
            <div className="text-xs muted mt-1">on-chain, tamper-proof</div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-cb py-16 text-center">
        <h2 className="text-3xl font-extrabold mb-4">
          Ready to make it <span className="gradient-text">forever</span>?
        </h2>
        <Link href="/signup" className="btn btn-primary mt-4">
          Bind your first bond - free <ArrowRight size={16} />
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t py-10" style={{ borderColor: "var(--border)" }}>
        <div className="container-cb flex flex-col md:flex-row items-center justify-between gap-4 text-sm muted">
          <div className="flex items-center gap-2">
            <HeartHandshake size={18} style={{ color: "var(--accent)" }} /> ChainBond © {new Date().getFullYear()}
          </div>
          <div className="flex gap-6">
            <Link href="/pricing" className="hover:text-white">Pricing</Link>
            <a href="/api/health" className="hover:text-white">Status</a>
            <Link href="/login" className="hover:text-white">Sign in</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
