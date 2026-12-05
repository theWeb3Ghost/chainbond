# ChainBond Security Model

## Prime directive: non-custodial

The original prototype stored user private keys in the database. **That is removed
permanently.** ChainBond never sees, generates, stores or transmits private keys:

- Wallets connect client-side (MetaMask/Rabby). The server only ever receives
  **signatures and public addresses**.
- Ownership is proven with Sign-In With Ethereum (EIP-4361): server issues a
  single-use nonce, wallet signs, server recovers the address with
  `ethers.verifyMessage`. Signature is replay-protected (nonce burned) and
  bound to the origin domain.
- The relayer key (`DEPLOYER_PRIVATE_KEY`) is the ONLY key on the server, holds
  gas money only, never user funds, and is optional (demo mode without it).

## Defense layers

| Layer | Mechanism |
| --- | --- |
| Identity | Auth.js v5 JWT sessions (30d), OAuth via GitHub/Discord/X, credentials with scrypt (N=16384, r=8, 64-byte key, constant-time compare) |
| Account takeover | Session role/plan/ban re-checked against DB on every request (jwt callback) - banned users die mid-session |
| CSRF | Origin/Host equality check on every mutation (lib/api.ts) + SameSite cookies + NextAuth built-in CSRF tokens |
| Rate limiting | Redis fixed-window per bucket: auth 10/min, SIWE 20/min, pair 5/5min, deploy 3/h, api 120/min. nginx edge limits on top (30-120 req/m per IP) |
| Input validation | Zod schemas on 100% of mutating endpoints; length/format caps everywhere |
| Injection | Prisma parameterized queries only; zero raw SQL |
| XSS | React escaping + strict CSP (no external scripts, frame-ancestors none) |
| Clickjacking | X-Frame-Options DENY + CSP frame-ancestors |
| Transport | HSTS (2y preload) in production, TLS terminated at nginx |
| Secrets | All server-side env; nothing sensitive hits the client bundle (NEXT_PUBLIC_* limited to URLs/explorer) |
| Payments | Stripe webhook HMAC v1 verification with 5-minute replay tolerance |
| Admin | role RBAC enforced server-side on every admin route + server-side layout guard; self-ban/self-demote blocked |
| Audit | Every sensitive action → AuditLog (actor, IP, UA, severity, JSON detail). Admin UI stream + filters. SOC2-style trail |
| DoS | Edge + app rate limits, 2MB body cap at nginx, bounded in-memory fallback stores |

## Residual risks (honest list)

1. **Session JWT theft** - mitigated by Secure cookies; 2FA (TOTP field ready) is
   the next upgrade. Rotate `AUTH_SECRET` to kill all sessions instantly.
2. **Relayer drain** - fund the deployer wallet with small amounts; it can only
   create contracts (factory restricts `createJoint` to the relayer itself).
3. **Demo-mode false trust** - without RPC config the app clearly labels
   addresses as "testnet mode" and never shows fake on-chain data as real.
4. **OAuth app compromise** - scope OAuth apps minimally; GitHub read:only,
   Discord identify, X offline_access off.

## Incident runbook

1. Rotate `AUTH_SECRET` → all sessions invalidated.
2. Ban abusive accounts in Admin → Users (audit-logged).
3. Check Admin → Audit with severity=critical for blast radius.
4. Rotate `DEPLOYER_PRIVATE_KEY` + move gas funds if compromise suspected.
5. Restore Postgres from snapshot (audit log is your forensic record).
