import { randomBytes, createHash } from "node:crypto";

/**
 * Generates a new API key pair: the raw key (shown once) and its SHA-256 hash
 * (stored in DB for lookup).
 */
export function generateApiKey(): { raw: string; hash: string; prefix: string } {
  const raw = `llmpeek_sk_${randomBytes(24).toString("base64url")}`;
  const hash = createHash("sha256").update(raw).digest("hex");
  const prefix = raw.slice(0, 16);
  return { raw, hash, prefix };
}

/**
 * Hashes a raw API key for DB lookup.
 */
export function hashApiKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}
