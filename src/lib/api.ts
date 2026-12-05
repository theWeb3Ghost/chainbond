/**
 * API route wrapper: auth + RBAC + rate limiting + CSRF origin check +
 * zod body validation + typed JSON errors, in one place so no route
 * forgets a layer. This is the "make sure security is tight" spine.
 */
import { NextRequest, NextResponse } from "next/server";
import { auth } from "./auth";
import { clientIp, rateLimit, RateBucket } from "./rate-limit";
import { audit, AuditAction } from "./audit";
import { ZodSchema } from "zod";

export interface ApiSession {
  userId: string;
  email: string;
  role: string;
  plan: string;
  name?: string | null;
  walletAddress?: string | null;
}

interface Options<TBody> {
  rateLimitBucket?: RateBucket;
  /** Require an authenticated session */
  requireAuth?: boolean;
  /** Require role ADMIN (implies requireAuth) */
  requireAdmin?: boolean;
  /** Validate JSON body against this zod schema */
  bodySchema?: ZodSchema<TBody>;
  /** Audit this request under the given action */
  auditAction?: AuditAction;
}

export interface ApiContext<TBody = unknown> {
  req: NextRequest;
  session: ApiSession | null;
  body: TBody | null;
  ip: string;
  userAgent: string;
}

export function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(data, { status, headers });
}

export function apiError(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: code, message, ...extra }, { status });
}

function sameOrigin(req: NextRequest): boolean {
  const method = req.method;
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const origin = req.headers.get("origin");
  if (!origin) {
    // No origin header: native clients / curl. Only allow in dev.
    return process.env.NODE_ENV !== "production";
  }
  try {
    const originHost = new URL(origin).host;
    const host = req.headers.get("host");
    return !!host && originHost === host;
  } catch {
    return false;
  }
}

export function withApi<TBody = unknown>(
  handler: (ctx: ApiContext<TBody>) => Promise<NextResponse> | NextResponse,
  options: Options<TBody> = {}
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const ip = clientIp(req);
    const userAgent = req.headers.get("user-agent") ?? "unknown";

    try {
      // 1. CSRF: mutations must originate from our own origin
      if (!sameOrigin(req)) {
        return apiError(403, "csrf_blocked", "Cross-origin request blocked");
      }

      // 2. Rate limit per IP (+ bucket)
      if (options.rateLimitBucket) {
        const rl = await rateLimit(options.rateLimitBucket, ip);
        if (!rl.ok) {
          return NextResponse.json(
            { error: "rate_limited", message: "Too many requests. Slow down." },
            { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
          );
        }
      }

      // 3. Session
      let session: ApiSession | null = null;
      if (options.requireAuth || options.requireAdmin) {
        const raw = await auth();
        if (!raw?.user?.id || !raw.user.email) {
          return apiError(401, "unauthorized", "Sign in required");
        }
        // Banned users are locked out of everything
        const banned = (raw.user as { banned?: boolean }).banned;
        if (banned) {
          return apiError(403, "banned", "Account suspended");
        }
        session = {
          userId: raw.user.id,
          email: raw.user.email,
          role: (raw.user as { role?: string }).role ?? "USER",
          plan: (raw.user as { plan?: string }).plan ?? "FREE",
          name: (raw.user as { name?: string }).name,
          walletAddress: (raw.user as { walletAddress?: string }).walletAddress,
        };
        if (options.requireAdmin && session.role !== "ADMIN") {
          await audit({ userId: session.userId, action: "ADMIN_VIEW", detail: { path: req.nextUrl.pathname, denied: true }, ip, userAgent, severity: "warn" });
          return apiError(403, "forbidden", "Admin access required");
        }
      }

      // 4. Body validation
      let body: TBody | null = null;
      if (options.bodySchema) {
        let rawBody: unknown;
        try {
          rawBody = await req.json();
        } catch {
          return apiError(400, "bad_json", "Request body must be valid JSON");
        }
        const parsed = options.bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          return apiError(400, "validation_error", "Invalid input", {
            issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
          });
        }
        body = parsed.data;
      }

      // 5. Handler
      const res = await handler({ req, session, body, ip, userAgent });

      // 6. Optional audit
      if (options.auditAction) {
        await audit({
          userId: session?.userId ?? null,
          action: options.auditAction,
          detail: { path: req.nextUrl.pathname, status: res.status, method: req.method },
          ip,
          userAgent,
          severity: res.status >= 500 ? "critical" : res.status >= 400 ? "warn" : "info",
        });
      }

      return res;
    } catch (err) {
      console.error("[api] unhandled", req.nextUrl.pathname, err);
      return apiError(500, "internal_error", "Something went wrong. Try again.");
    }
  };
}
