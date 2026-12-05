/**
 * Audit logging - every sensitive action is recorded with actor, IP and
 * user agent. This is your compliance backbone (SOC2-ready pattern) and
 * the data source for the admin security view.
 */
import { prisma } from "./prisma";

export type AuditSeverity = "info" | "warn" | "critical";

export type AuditAction =
  | "AUTH_SIGNUP"
  | "AUTH_LOGIN"
  | "AUTH_LOGIN_FAILED"
  | "AUTH_WALLET"
  | "WALLET_LINK"
  | "WALLET_VERIFY"
  | "COUPLE_CREATE"
  | "COUPLE_PAIR"
  | "COUPLE_PAIR_FAILED"
  | "COUPLE_DISSOLVE"
  | "CONTRACT_DEPLOY_REQUEST"
  | "CONTRACT_DEPLOYED"
  | "CONTRACT_DEPLOY_FAILED"
  | "PLAN_CHANGE"
  | "BILLING_CHECKOUT"
  | "BILLING_WEBHOOK"
  | "ADMIN_VIEW"
  | "ADMIN_BAN"
  | "ADMIN_UNBAN"
  | "ADMIN_ROLE_CHANGE"
  | "ADMIN_PLAN_GRANT"
  | "RATE_LIMIT_HIT";

export async function audit(entry: {
  userId?: string | null;
  action: AuditAction;
  detail?: Record<string, unknown>;
  ip?: string | null;
  userAgent?: string | null;
  severity?: AuditSeverity;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        action: entry.action,
        detail: entry.detail ? JSON.stringify(entry.detail) : null,
        ip: entry.ip ?? null,
        userAgent: entry.userAgent?.slice(0, 300) ?? null,
        severity: entry.severity ?? "info",
      },
    });
  } catch (err) {
    // Audit must never break the request path - log server-side and move on
    console.error("[audit] failed to persist", entry.action, err);
  }
}
