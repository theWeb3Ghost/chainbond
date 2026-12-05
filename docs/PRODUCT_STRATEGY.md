# ChainBond — Product Strategy: Usage, Revenue, and the Acquisition Thesis

## 1. Positioning

ChainBond is not "a crypto app for couples" — that positioning caps the market. It is
**the trust layer for high-value two-party relationships**, starting with marriage:

- B2C wedge: couples who want to formalize commitment + shared money.
- B2B expansion: the same `JointWallet` contract + admin/audit stack is a **joint
  account engine** for marketplaces (buyer/seller escrow), agencies (client/firm),
  content duos, and family offices. One codebase, two revenue lines.

The prototype insight stays: blockchain is the one witness that never forgets and
never lies — and code-enforced fund splits remove the most expensive part of a
breakup: the fight.

## 2. Monetization (already wired into the product)

| Lever | Mechanics | Where it lives |
| --- | --- | --- |
| Subscriptions | FREE (hook) → Plus $4.99 (NFT certificate, reminders) → Pro $9.99 (on-chain deploy, API) | `src/lib/plan.ts`, `/pricing`, Stripe checkout + webhook |
| Enterprise | SSO, audit export, dedicated relayer, white-label, SLA | plan gate `ENTERPRISE`, admin panel |
| Transaction economics | Optional protocol fee on deposits/splits once volume is meaningful (e.g. 0.25% capped) | contract + relayer policy |
| API / platform | Pro plan unlocks REST API: embed joint accounts in other apps | plan gate in API layer |
| Certification NFT | One-time mint fee on Plus/Pro — margin ≈ gas | Plus plan feature |
| White-label licensing | For exchanges/wallets who want "joint accounts" as a feature | Enterprise tier |

Pricing psychology: free tier proves value within 30 seconds (bind with a code).
The upgrade trigger is *the moment of real commitment* — deploying the joint wallet
is gated on Pro, which is exactly when the user's willingness to pay peaks.

## 3. Growth engine (product-led)

1. **Partner-code loop** (already built): one user needs a second to complete the
   bond — every activation markets to a friend. This is your K-factor.
2. **Shareable couple pages** (Plus): public proof page `chainbond.app/c/CB-XXXXXX`
   with both avatars + bond date → social sharing → new signups.
3. **Anniversary on-chain reminders**: the app emails/notifications yearly —
   retention + re-engagement built into the product.
4. **Ceremonies**: mint the certificate at a wedding; QR code on the table.
5. **Web3-native acquisition**: MetaMask Portfolio/Snaps ecosystem, Base/Buzz
   campaigns, airdrop for verified couples ("bond-to-earn" reputation, capped).

Key metrics to watch in the admin panel: signup → pair rate, pair → deploy rate
(the money moment), 30-day retention, paid conversion (already displayed).

## 4. What makes it enterprise-buyable

Big companies buy **compliance, reliability, and integration** — all present:

- Full audit trail with severity + IP (SOC2-ready pattern), exportable.
- RBAC admin, ban/role/plan moderation, rate limiting, CSP/HSTS, replay-protected
  webhooks — the security questionnaire answers are in the repo.
- Prisma + Postgres + Redis: the stack their platform team expects.
- Relayer architecture: their treasury team controls the deployer key.
- White-label path: their brand, your engine.

Acquisition thesis: once ChainBond shows retention >30% and a documented
enterprise pipeline, it becomes a feature acquisition for a wallet (MetaMask),
an exchange (joint accounts), or a wedding platform (on-chain certificates).
Features that touch **shared money** get bought because building them in-house
means owning liability for other people's funds — buyers prefer to acquire the
liability *with* the team that understands it.

## 5. Scaling plan

| Stage | Load | Moves |
| --- | --- | --- |
| Launch (0–10k users) | 1 instance | Neon Postgres + Upstash Redis + Vercel. Nothing else needed. |
| Growth (10k–100k) | Multi-instance | Already safe: Redis-backed rate limits & nonces, JWT sessions, stateless API. Add read replica, queue (BullMQ) for deployment receipts. |
| Scale (100k+) | Regional | Move relayer to dedicated signer service (AWS KMS / Fireblocks), L2-first (Base) for gas costs, CDNs for landing, DB partitioning on audit log. |

The codebase was built so that **no stage requires a rewrite**: state is externalized
(Redis/Postgres), deployments are queue-ready, contracts are upgrade-path friendly
(factory pattern).

## 6. 90-day execution checklist

- [ ] Week 1–2: Deploy to Vercel, point a real domain, enable Stripe test mode.
- [ ] Week 2–4: On-chain on Sepolia end-to-end; record a demo video.
- [ ] Week 4–6: Launch on Product Hunt + r/ethfinance + Farcaster frame
      ("bind with a code" frame is inherently viral).
- [ ] Week 6–8: Couple pages + certificate NFT (Plus) shipping.
- [ ] Week 8–12: 3 design partners for Enterprise (agencies/marketplaces using
      JointWallet as escrow); write the SOC2 controls doc from the audit table.
