# ChainBond — ONE-TIME SETUP CHECKLIST

Everything you must provide, in one list. Fill it once, and the whole stack runs.
Work top to bottom. Items marked **[required]** block startup; the rest enable
features and can be added later without code changes.

---

## 1. CORE — required to boot anywhere

| # | Variable | What it is | Where to get it |
| --- | --- | --- | --- |
| 1 | `DATABASE_URL` | PostgreSQL connection string | Free tier of **Neon** (neon.tech), **Supabase** or **Railway** → copy the connection string. Format: `postgresql://user:pass@host:5432/chainbond` |
| 2 | `AUTH_SECRET` | Session signing secret | Run in your terminal: `openssl rand -base64 32` → paste output |
| 3 | `AUTH_URL` | Your app's public URL | Your domain, e.g. `https://chainbond.xyz` (local dev: `http://localhost:3000`) |
| 4 | `NEXT_PUBLIC_APP_URL` | Same as AUTH_URL (client side) | Same value as #3 |
| 5 | `ADMIN_EMAIL` + `ADMIN_PASSWORD` | First admin account (used once by `npm run db:seed`) | Choose your login email + a **12+ char password** |

## 2. REDIS — required for production scale (rate limits + nonces across instances)

| # | Variable | What it is | Where to get it |
| --- | --- | --- | --- |
| 6 | `REDIS_URL` | Managed Redis connection | Free tier of **Upstash** (upstash.com) or **Redis Cloud** → `redis://default:PASSWORD@host:6379` |

## 3. OAUTH PROVIDERS — each one adds a login button

All callbacks follow the pattern: `https://YOUR_DOMAIN/api/auth/callback/PROVIDER`

| # | Variable | Where to get it |
| --- | --- | --- |
| 7 | `GITHUB_ID`, `GITHUB_SECRET` | github.com → Settings → Developer settings → **OAuth Apps** → New. Callback: `https://YOUR_DOMAIN/api/auth/callback/github` |
| 8 | `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | discord.com/developers → New Application → OAuth2 → Add redirect: `https://YOUR_DOMAIN/api/auth/callback/discord` |
| 9 | `TWITTER_CLIENT_ID`, `TWITTER_CLIENT_SECRET` | developer.x.com → Project → User authentication settings → OAuth 2.0 → Callback: `https://YOUR_DOMAIN/api/auth/callback/x` |

*Skip any of these and that button simply disappears from the login page.*

## 4. BLOCKCHAIN — turns on real on-chain deployment

| # | Variable | What it is | Where to get it |
| --- | --- | --- | --- |
| 10 | `RPC_PROVIDER_URL` | JSON-RPC endpoint | Free **Alchemy** or **Infura** account → create app (Ethereum Sepolia for testing) → copy HTTPS endpoint |
| 11 | `CHAIN_ID` + `CHAIN_NAME` | Target network | Sepolia testnet: `11155111` / `sepolia`. Base mainnet: `8453` / `base` |
| 12 | `DEPLOYER_PRIVATE_KEY` | Gas-paying relayer wallet | Create a **fresh burner wallet**, fund it with ~$20 gas. ⚠️ Gas only — never your main wallet |
| 13 | `FACTORY_ADDRESS` | Deployed factory contract | Run: `cd contracts && npm install && npm run deploy:sepolia` → copy the printed address |
| 14 | `NEXT_PUBLIC_CHAIN_EXPLORER` | Explorer for tx links | `https://sepolia.etherscan.io` (or basescan for Base) |

## 5. BILLING — turns on real revenue

| # | Variable | What it is | Where to get it |
| --- | --- | --- | --- |
| 15 | `STRIPE_SECRET_KEY` | Stripe API key | dashboard.stripe.com → Developers → API keys → Secret key |
| 16 | `STRIPE_PRICE_PLUS`, `STRIPE_PRICE_PRO` | Recurring price IDs | Stripe → Products → create "Plus" $4.99/mo and "Pro" $9.99/mo → copy `price_...` IDs |
| 17 | `STRIPE_WEBHOOK_SECRET` | Webhook signing secret | Stripe → Developers → Webhooks → Add endpoint `https://YOUR_DOMAIN/api/billing/webhook` (events: checkout.session.completed, customer.subscription.deleted/updated) → copy signing secret |

## 6. EMAIL (optional — notifications)

| # | Variable | What it is |
| --- | --- | --- |
| 18 | `RESEND_API_KEY` | resend.com free API key |
| 19 | `EMAIL_FROM` | e.g. `ChainBond <noreply@yourdomain.com>` |

---

## THE 5-MINUTE LAUNCH PATH (minimum viable)

1. Paste core block (#1–5) into `.env`
2. `npm install && bash scripts/swap-dev-db.sh && npm run dev`
3. That's it — app runs with: email login, wallet login, pairing, demo-mode
   joint wallets, admin panel. OAuth/chain/billing activate as you add their keys.

## PRODUCTION LAUNCH PATH

1. Get all of #1–17
2. `docker compose up -d --build` (or Vercel deploy — set the same envs in dashboard)
3. Stripe webhook → test with a real checkout
4. `npm run db:seed` once against production DB to create your admin
