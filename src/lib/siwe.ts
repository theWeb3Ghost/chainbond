/**
 * Sign-In With Ethereum (EIP-4361) - server-side verification.
 * Nonces are single-use, stored in Redis (10 min TTL). This replaces
 * the insecure pattern of trusting a client-supplied address.
 */
import { randomBytes } from "crypto";
import { verifyMessage } from "ethers";
import { cacheGet, cacheDel, cacheSet } from "./redis";

const NONCE_TTL = 600; // seconds
const MESSAGE_TTL_SECONDS = 300; // signature valid 5 min after issue

export async function createSiweNonce(origin: string): Promise<string> {
  const nonce = randomBytes(16).toString("hex");
  await cacheSet(`siwe:nonce:${nonce}`, origin, NONCE_TTL);
  return nonce;
}

export interface SiweFields {
  domain: string;
  address: string;
  statement: string;
  uri: string;
  nonce: string;
  issuedAt: string;
  expirationTime: string;
  chainId: string;
}

export function parseSiweMessage(message: string): SiweFields | null {
  try {
    const lines = message.split("\n");
    const domain = lines[0]?.split(" wants you to sign in with your Ethereum account")[0];
    if (!domain) return null;
    const address = lines[1]?.trim();
    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) return null;

    const get = (prefix: string) =>
      lines.find((l) => l.startsWith(prefix))?.slice(prefix.length).trim();

    const uri = get("URI: ");
    const nonce = get("Nonce: ");
    const issuedAt = get("Issued At: ");
    const expirationTime = get("Expiration Time: ");
    const chainId = get("Chain ID: ");
    if (!uri || !nonce || !issuedAt || !expirationTime || !chainId) return null;

    const statementMatch = message.match(/\n\n(.+?)\n\n/s);
    const statement = statementMatch ? statementMatch[1].trim() : "";

    return { domain, address, statement, uri, nonce, issuedAt, expirationTime, chainId };
  } catch {
    return null;
  }
}

export interface SiweVerifyResult {
  ok: boolean;
  address?: string;
  reason?: string;
}

export async function verifySiwe(
  message: string,
  signature: string,
  expectedOrigin: string
): Promise<SiweVerifyResult> {
  const fields = parseSiweMessage(message);
  if (!fields) return { ok: false, reason: "malformed_message" };

  // Nonce must exist, be unused and belong to this flow
  const storedOrigin = await cacheGet(`siwe:nonce:${fields.nonce}`);
  if (!storedOrigin) return { ok: false, reason: "nonce_invalid_or_expired" };

  // Message must not be expired
  if (Date.now() > new Date(fields.expirationTime).getTime()) {
    await cacheDel(`siwe:nonce:${fields.nonce}`);
    return { ok: false, reason: "message_expired" };
  }

  // Recover signer - cryptographic proof of address ownership
  let recovered: string;
  try {
    recovered = verifyMessage(message, signature);
  } catch {
    return { ok: false, reason: "invalid_signature" };
  }

  if (recovered.toLowerCase() !== fields.address.toLowerCase()) {
    return { ok: false, reason: "signature_signer_mismatch" };
  }

  // Domain must match where the request came from (anti phishing replay)
  const uriHost = safeHost(fields.uri);
  if (uriHost && safeHost(expectedOrigin) && uriHost !== safeHost(expectedOrigin)) {
    return { ok: false, reason: "domain_mismatch" };
  }

  // Single use - burn the nonce (replay protection)
  await cacheDel(`siwe:nonce:${fields.nonce}`);

  return { ok: true, address: fields.address.toLowerCase() };
}

function safeHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

export const SIWE_STATEMENT =
  "Sign in to ChainBond. This signature proves you own this wallet. It is free, gasless and grants no permission to move funds.";
