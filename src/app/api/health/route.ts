import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { usingRedis, redisHealthy } from "@/lib/redis";
import { deployConfigured } from "@/lib/deploy";
import { billingConfigured } from "@/lib/billing";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let db = "down";
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = "up";
  } catch {
    db = "down";
  }
  const dbLatency = Date.now() - started;

  return NextResponse.json({
    status: db === "up" ? "ok" : "degraded",
    services: {
      database: db,
      redis: usingRedis() ? ((await redisHealthy()) ? "up" : "down") : "memory-fallback",
      onchain: deployConfigured() ? "production" : "demo",
      billing: billingConfigured() ? "stripe" : "demo",
    },
    dbLatencyMs: dbLatency,
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
}
