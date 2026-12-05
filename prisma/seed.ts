/**
 * Seed: creates the first ADMIN from ADMIN_EMAIL / ADMIN_PASSWORD,
 * plus a demo user so the admin panel shows meaningful data locally.
 *
 *   npm run db:seed
 *
 * SECURITY: change ADMIN_PASSWORD immediately in production. The seed
 * refuses weak passwords for the admin account.
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as _scrypt } from "crypto";
import { promisify } from "util";

const scrypt = promisify(_scrypt) as (
  password: string,
  salt: string,
  keylen: number,
  opts: { N: number; r: number; p: number }
) => Promise<Buffer>;

async function hash(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt}$${derived.toString("hex")}`;
}

function genCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  return Array.from(bytes)
    .slice(0, 6)
    .map((b) => alphabet[b % alphabet.length])
    .join("");
}

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL ?? "admin@chainbond.local";
  const password = process.env.ADMIN_PASSWORD ?? "";

  if (!password || password.length < 12) {
    console.error("\n[seed] ADMIN_PASSWORD must be set (min 12 chars) in .env - refusing to create a weak admin.\n");
    process.exit(1);
  }

  const admin = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: {
      email,
      name: "Admin",
      role: "ADMIN",
      hashedPassword: await hash(password),
      partnerCode: genCode(),
      plan: "ENTERPRISE",
    },
  });
  console.log(`[seed] admin ready: ${admin.email}`);

  // Demo users for local admin-panel preview
  const demoEmails = ["demo1@chainbond.local", "demo2@chainbond.local"];
  const demoUsers = [];
  for (const e of demoEmails) {
    demoUsers.push(
      await prisma.user.upsert({
        where: { email: e },
        update: {},
        create: {
          email: e,
          name: e === demoEmails[0] ? "Ada" : "Kofi",
          hashedPassword: await hash("DemoOnly-Never-Login-99"),
          partnerCode: genCode(),
          plan: "FREE",
          walletAddress: null,
        },
      })
    );
  }

  const existingCouple = await prisma.couple.findFirst({
    where: { partnerAId: demoUsers[0].id, partnerBId: demoUsers[1].id },
  });
  if (!existingCouple) {
    await prisma.couple.create({
      data: { partnerAId: demoUsers[0].id, partnerBId: demoUsers[1].id, code: `CB-${genCode()}` },
    });
  }

  await prisma.auditLog.createMany({
    data: [
      { userId: admin.id, action: "AUTH_SIGNUP", detail: JSON.stringify({ seed: true }), severity: "info" },
      { userId: demoUsers[0].id, action: "COUPLE_PAIR", detail: JSON.stringify({ seed: true }), severity: "info" },
    ],
  });

  console.log("[seed] demo users + couple created. Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
