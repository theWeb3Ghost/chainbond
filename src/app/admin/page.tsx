"use client";

/**
 * ChainBond Admin - monitor everything: KPIs, revenue, users,
 * moderation actions, security audit stream, system health.
 */
import { useCallback, useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { HeartHandshake, LogOut, Users, Heart, DollarSign, Activity, ShieldAlert, Server, Search } from "lucide-react";

type Tab = "overview" | "users" | "audit" | "system";

interface Overview {
  kpis: {
    totalUsers: number;
    newUsers30: number;
    newUsers24: number;
    activeCouples: number;
    dissolved: number;
    deployedCouples: number;
    bannedUsers: number;
    walletLinked: number;
    conversionRate: string;
    paidUsers: number;
  };
  revenue: { mrr: number; arr: number; planCounts: Record<string, number> };
  system: { database: string; redis: string; onchain: string; billing: string; criticalEvents30d: number };
  recentUsers: { id: string; email: string; name?: string | null; plan: string; createdAt: string }[];
}

interface UsersRes {
  users: {
    id: string;
    email: string;
    name?: string | null;
    role: string;
    plan: string;
    banned: boolean;
    walletAddress?: string | null;
    partnerCode?: string | null;
    couples: number;
    createdAt: string;
  }[];
  total: number;
}

interface AuditRes {
  logs: {
    id: string;
    action: string;
    detail?: string | null;
    ip?: string | null;
    severity: string;
    createdAt: string;
    user?: { email?: string | null; name?: string | null } | null;
  }[];
  total: number;
}

interface HealthRes {
  services: { database: string; redis: string; onchain: string; billing: string };
  dbLatencyMs?: number;
  version?: string;
}

function StatCard({ icon: Icon, label, value, sub, color }: { icon: typeof Users; label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div className="glass p-5">
      <div className="flex items-center gap-2 text-xs muted mb-2">
        <Icon size={14} style={{ color: color ?? "var(--accent)" }} /> {label}
      </div>
      <div className="text-2xl font-extrabold">{value}</div>
      {sub && <div className="text-xs muted mt-1">{sub}</div>}
    </div>
  );
}

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<UsersRes | null>(null);
  const [query, setQuery] = useState("");
  const [auditLogs, setAuditLogs] = useState<AuditRes | null>(null);
  const [severityFilter, setSeverityFilter] = useState("");
  const [health, setHealth] = useState<HealthRes | null>(null);

  const load = useCallback(async () => {
    const [o, u, a, h] = await Promise.all([
      fetch("/api/admin/overview").then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/admin/users?q=${encodeURIComponent(query)}`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/admin/audit?severity=${severityFilter}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/health").then((r) => r.json()),
    ]);
    if (o) setOverview(o as Overview);
    if (u) setUsers(u as UsersRes);
    if (a) setAuditLogs(a as AuditRes);
    setHealth(h);
  }, [query, severityFilter]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const userAction = async (userId: string, action: string) => {
    await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, action }),
    });
    await load();
  };

  const sevColor = (s: string) =>
    s === "critical" ? "#f87171" : s === "warn" ? "#f5b342" : "var(--muted)";

  return (
    <main className="min-h-screen pb-16">
      <header className="border-b" style={{ borderColor: "var(--border)" }}>
        <div className="container-cb flex items-center justify-between py-4">
          <Link href="/" className="font-bold text-lg flex items-center gap-2">
            <HeartHandshake size={22} style={{ color: "var(--accent)" }} /> ChainBond <span className="badge ml-2">Admin</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-sm muted hover:text-white">My dashboard</Link>
            <button className="btn btn-secondary !py-1.5 !px-3 text-xs" onClick={() => signOut({ callbackUrl: "/" })}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
        <div className="container-cb flex gap-1 pb-0 overflow-auto">
          {["overview", "users", "audit", "system"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="px-4 py-2 text-sm capitalize border-b-2"
              style={{
                borderColor: tab === t ? "var(--accent)" : "transparent",
                color: tab === t ? "var(--text)" : "var(--muted)",
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </header>

      <div className="container-cb mt-6">
        {/* ---------------- OVERVIEW ---------------- */}
        {tab === "overview" && overview && (
          <div className="flex flex-col gap-6">
            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
              <StatCard icon={Users} label="Total users" value={overview.kpis.totalUsers} sub={`+${overview.kpis.newUsers30} in 30d · +${overview.kpis.newUsers24} 24h`} />
              <StatCard icon={Heart} label="Active couples" value={overview.kpis.activeCouples} sub={`${overview.kpis.deployedCouples} deployed on-chain`} color="var(--accent-2)" />
              <StatCard icon={DollarSign} label="MRR" value={`$${overview.revenue.mrr.toFixed(2)}`} sub={`ARR $${overview.revenue.arr.toFixed(0)}`} color="#4ade80" />
              <StatCard icon={Activity} label="Paid conversion" value={`${overview.kpis.conversionRate}%`} sub={`${overview.kpis.paidUsers} paying users`} color="var(--gold)" />
              <StatCard icon={Users} label="Wallets linked" value={overview.kpis.walletLinked} sub={`${overview.kpis.bannedUsers} banned`} />
              <StatCard icon={ShieldAlert} label="Critical events 30d" value={overview.system.criticalEvents30d} color={overview.system.criticalEvents30d > 0 ? "#f87171" : "#4ade80"} />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="glass p-6">
                <h3 className="font-semibold mb-4">Plan distribution</h3>
                <div className="flex flex-col gap-3">
                  {Object.entries(overview.revenue.planCounts).map(([plan, n]) => {
                    const max = Math.max(1, ...Object.values(overview.revenue.planCounts));
                    return (
                      <div key={plan}>
                        <div className="flex justify-between text-sm mb-1">
                          <span>{plan}</span>
                          <span className="muted">{n}</span>
                        </div>
                        <div className="h-2 rounded-full" style={{ background: "var(--surface-2)" }}>
                          <div
                            className="h-2 rounded-full"
                            style={{ width: `${(n / max) * 100}%`, background: "linear-gradient(90deg, var(--accent), var(--accent-2))" }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="glass p-6">
                <h3 className="font-semibold mb-4">Newest users</h3>
                <table className="table">
                  <thead>
                    <tr><th>User</th><th>Plan</th><th>Joined</th></tr>
                  </thead>
                  <tbody>
                    {overview.recentUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="truncate max-w-[220px]">{u.name ?? u.email}</td>
                        <td><span className="badge">{u.plan}</span></td>
                        <td className="muted text-xs">{new Date(u.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- USERS ---------------- */}
        {tab === "users" && users && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-md">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 muted" />
                <input
                  className="input pl-9"
                  placeholder="Search by email, name, wallet or code..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <span className="text-sm muted">{users.total} users</span>
            </div>
            <div className="glass overflow-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>User</th><th>Plan</th><th>Role</th><th>Wallet</th><th>Couples</th><th>Status</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div className="font-medium">{u.name ?? "—"}</div>
                        <div className="text-xs muted">{u.email}</div>
                      </td>
                      <td><span className="badge">{u.plan}</span></td>
                      <td>{u.role}</td>
                      <td className="text-xs">{u.walletAddress ? `${u.walletAddress.slice(0, 8)}...` : "—"}</td>
                      <td>{u.couples}</td>
                      <td>
                        {u.banned ? <span className="badge badge-red">BANNED</span> : <span className="badge badge-green">OK</span>}
                      </td>
                      <td>
                        <div className="flex gap-1 flex-wrap">
                          {u.banned ? (
                            <button className="btn btn-secondary !py-1 !px-2 text-xs" onClick={() => userAction(u.id, "unban")}>Unban</button>
                          ) : (
                            <button className="btn btn-secondary !py-1 !px-2 text-xs" style={{ color: "#f87171" }} onClick={() => userAction(u.id, "ban")}>Ban</button>
                          )}
                          {u.plan !== "PRO" && <button className="btn btn-secondary !py-1 !px-2 text-xs" onClick={() => userAction(u.id, "grant_pro")}>Grant Pro</button>}
                          {u.plan !== "FREE" && <button className="btn btn-secondary !py-1 !px-2 text-xs" onClick={() => userAction(u.id, "revoke_plan")}>Revoke</button>}
                          {u.role !== "ADMIN" && <button className="btn btn-secondary !py-1 !px-2 text-xs" onClick={() => userAction(u.id, "promote")}>Make admin</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---------------- AUDIT ---------------- */}
        {tab === "audit" && auditLogs && (
          <div className="flex flex-col gap-4">
            <div className="flex gap-2 items-center">
              {["", "info", "warn", "critical"].map((s) => (
                <button
                  key={s}
                  className={`badge ${severityFilter === s ? "badge-gold" : ""}`}
                  onClick={() => setSeverityFilter(s)}
                >
                  {s === "" ? "all" : s}
                </button>
              ))}
              <span className="text-sm muted ml-auto">{auditLogs.total} events</span>
            </div>
            <div className="glass overflow-auto" style={{ maxHeight: 600 }}>
              <table className="table">
                <thead>
                  <tr><th>Time</th><th>Severity</th><th>Action</th><th>User</th><th>Detail</th><th>IP</th></tr>
                </thead>
                <tbody>
                  {auditLogs.logs.map((l) => (
                    <tr key={l.id}>
                      <td className="text-xs muted whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                      <td><span style={{ color: sevColor(l.severity) }}>●</span></td>
                      <td className="font-medium">{l.action}</td>
                      <td className="text-xs">{l.user?.email ?? "—"}</td>
                      <td className="text-xs muted max-w-[280px] truncate">{l.detail ?? "—"}</td>
                      <td className="text-xs muted">{l.ip ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---------------- SYSTEM ---------------- */}
        {tab === "system" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="glass p-6">
              <h3 className="font-semibold mb-4 flex items-center gap-2"><Server size={16} /> Service health</h3>
              <table className="table">
                <tbody>
                  <tr><td>Database</td><td style={{ color: health?.services?.database === "up" ? "#4ade80" : "#f87171" }}>{String(health?.services?.database ?? "—")}</td></tr>
                  <tr><td>Redis</td><td style={{ color: health?.services?.redis === "up" ? "#4ade80" : "var(--gold)" }}>{String(health?.services?.redis ?? "—")}</td></tr>
                  <tr><td>On-chain mode</td><td style={{ color: health?.services?.onchain === "production" ? "#4ade80" : "var(--gold)" }}>{String(health?.services?.onchain ?? "—")}</td></tr>
                  <tr><td>Billing</td><td style={{ color: health?.services?.billing === "stripe" ? "#4ade80" : "var(--gold)" }}>{String(health?.services?.billing ?? "—")}</td></tr>
                  <tr><td>DB latency</td><td className="muted">{health?.dbLatencyMs ?? "—"} ms</td></tr>
                  <tr><td>Version</td><td className="muted">{health?.version ?? "—"}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="glass p-6">
              <h3 className="font-semibold mb-4">Operator runbook</h3>
              <ul className="text-sm muted flex flex-col gap-2 leading-relaxed">
                <li>• <strong style={{ color: "var(--text)" }}>Redis &quot;memory-fallback&quot;</strong>: set REDIS_URL for multi-instance safety.</li>
                <li>• <strong style={{ color: "var(--text)" }}>On-chain &quot;demo&quot;</strong>: set RPC_PROVIDER_URL + DEPLOYER_PRIVATE_KEY + FACTORY_ADDRESS.</li>
                <li>• <strong style={{ color: "var(--text)" }}>Billing &quot;demo&quot;</strong>: set STRIPE_SECRET_KEY + STRIPE_PRICE_* and the webhook endpoint in Stripe.</li>
                <li>• Check critical audit events after any incident; export for compliance.</li>
                <li>• Rotate AUTH_SECRET to force all sessions to re-authenticate.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
