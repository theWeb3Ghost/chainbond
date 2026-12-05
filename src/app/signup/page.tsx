"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthButtons } from "@/components/auth-buttons";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    if (!res.ok) {
      setError(data.message ?? "Sign-up failed");
      setBusy(false);
      return;
    }

    const login = await signIn("credentials", { email, password, redirect: false });
    if (login?.error) {
      router.push("/login");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="glass w-full max-w-md p-8 my-10">
        <Link href="/" className="text-sm muted hover:underline">← Back</Link>
        <h1 className="text-2xl font-bold mt-4">Create your account</h1>
        <p className="muted text-sm mb-6">Start binding bonds in under a minute</p>

        <AuthButtons mode="signup" />

        <form onSubmit={handleSignup} className="flex flex-col gap-3 mt-4">
          <input
            className="input"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
            autoComplete="name"
          />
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
            placeholder="Password (min 12 chars, upper + lower + digit)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={12}
            autoComplete="new-password"
          />
          {error && <p className="text-sm" style={{ color: "#f87171" }}>{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Creating..." : "Sign up with Email"}
          </button>
          <p className="text-xs muted">
            By signing up you agree to our terms. We never store wallet private keys - you stay in control.
          </p>
        </form>

        <p className="text-sm muted mt-6 text-center">
          Already have an account?{" "}
          <Link href="/login" className="hover:underline" style={{ color: "var(--accent-2)" }}>
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
