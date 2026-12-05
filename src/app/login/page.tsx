"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthButtons } from "@/components/auth-buttons";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await signIn("credentials", { email, password, redirect: false });
    if (res?.error) {
      setError("Invalid email or password");
      setBusy(false);
    } else {
      router.push("/dashboard");
      router.refresh();
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="glass w-full max-w-md p-8 my-10">
        <Link href="/" className="text-sm muted hover:underline">← Back</Link>
        <h1 className="text-2xl font-bold mt-4">Welcome back</h1>
        <p className="muted text-sm mb-6">Sign in to your ChainBond account</p>

        <AuthButtons mode="login" />

        <form onSubmit={handleEmailLogin} className="flex flex-col gap-3 mt-4">
          <input
            className="input"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <input
            className="input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
          {error && <p className="text-sm" style={{ color: "#f87171" }}>{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Signing in..." : "Sign in with Email"}
          </button>
        </form>

        <p className="text-sm muted mt-6 text-center">
          New here?{" "}
          <Link href="/signup" className="hover:underline" style={{ color: "var(--accent-2)" }}>
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
