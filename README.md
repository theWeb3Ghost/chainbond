# ChainBond

**Bind your marriage on-chain.** The trust layer for couples: partner-code pairing, real joint wallet smart contracts with predefined dissolution splits, and non-custodial, audited, production-grade infrastructure.

Rebuilt from the original marriage dApp prototype into a shippable product.

---

## What was fixed from the prototype

| Prototype issue | ChainBond solution |
| --- | --- |
| Private keys stored **plaintext** in MongoDB | Non-custodial: keys never touch the server. Wallet ownership proven via EIP-4361 (SIWE) signatures |
| `auth0Id` trusted from client requests | Server-verified JWT sessions; identity derived from signed proof (OAuth / password / wallet signature) |
| Joint wallet deployment was a fake random address | Real `JointWallet` + `ChainBondFactory` Solidity contracts with relayer deployment + receipt parsing; clearly-flagged demo mode when chain config is absent |
| Open CORS, no rate limits, no validation | Same-origin policy enforced, Redis-backed rate limiting per bucket, zod validation on every input, strict CSP/security headers, single-use nonces, replay-protected Stripe webhooks |
| No audit trail | Every sensitive action written to `AuditLog` with actor, IP, UA, severity - viewable in the admin panel |

## Stack

- **Next.js 15 (App Router) + TypeScript** - unified frontend & API
- **PostgreSQL + Prisma** (SQLite for zero-infra local dev)
- **Redis** - rate limiting, SIWE nonce store, cache (in-memory fallback for local dev)
- **Auth.js v5** - email+password (scrypt), GitHub, Discord, X, **wallet sign-in (SIWE)**
- **Solidity** - `JointWallet` (2-owner treasury, 7-day dissolution cooling-off, enforced split) + `ChainBondFactory`
- **Stripe-ready billing** (REST, manual webhook signature verification, replay protection)
- **Admin panel** - KPIs, MRR, users & moderation, audit stream, system health

## Quick start (local dev, zero infra)

```bash
npm install
cp .env.example .env
# minimal local .env:
#   DATABASE_URL="file:./dev.db"
#   AUTH_SECRET="<openssl rand -base64 32>"
#   ADMIN_EMAIL="you@example.com"
#   ADMIN_PASSWORD="StrongPassword123!"
bash scripts/swap-dev-db.sh     # switches prisma to sqlite, pushes schema, seeds
npm run dev                     # http://localhost:3000
```

Sign in with your seeded admin at `/login` → open `/admin`.

## Production setup

1. **Database** - Neon/Supabase/Railway Postgres → `DATABASE_URL`
2. **Redis** - Upstash/Redis Cloud → `REDIS_URL`
3. **OAuth apps** - GitHub, Discord, X (callback URLs in `.env.example`)
4. **Chain** - deploy factory:
   ```bash
   cd contracts && npm install && npx hardhat run scripts/deploy.ts --network sepolia
   # put printed address into FACTORY_ADDRESS
   ```
   Fund the relayer (`DEPLOYER_PRIVATE_KEY`) with a small gas budget.
5. **Stripe** - create Plus/Pro prices → `STRIPE_PRICE_*`; add webhook `https://yourdomain.com/api/billing/webhook` → `STRIPE_WEBHOOK_SECRET`
6. `AUTH_SECRET` must be a fresh 32-byte random value. `AUTH_URL` / `NEXT_PUBLIC_APP_URL` = your domain.

## Security model

- **Non-custodial**: no private keys stored anywhere. Ever.
- Passwords: scrypt (N=16384, r=8) with constant-time comparison.
- Sessions: JWT (Auth.js), 30-day, ban-checked per request.
- Rate limits per IP per bucket (auth 10/min, pair 5/5min, deploy 3/h, api 120/min).
- CSRF: origin checking on all mutations; cookie SameSite.
- CSP, HSTS, X-Frame-Options DENY, nosniff, strict referrer policy.
- Stripe webhooks: HMAC t/v1 verification with 5-min replay window.
- Audit log with severity levels feeds the admin security view.

## Repo layout

```
src/app/(pages)        landing, login, signup, dashboard, pricing, admin
src/app/api            auth, couple, admin, billing, health routes
src/lib                auth, security, redis, siwe, deploy, plan, billing
prisma                 schema + seed
contracts              JointWallet.sol, ChainBondFactory.sol, hardhat config
nginx + docker-compose + ecosystem.config.js   load-balanced deployment
docs/
  SETUP-CHECKLIST.md   ONE-TIME list of every credential you must provide
  SECURITY.md          threat model + defense layers + incident runbook
  PRODUCT_STRATEGY.md  monetization, growth engine, scaling, acquisition thesis
```

## Deployment

Works on Vercel (recommended), Railway, Fly.io or any Node host:

```bash
npm run build && npm start
```

Environment variables are the only configuration - see `.env.example` for the complete list.
