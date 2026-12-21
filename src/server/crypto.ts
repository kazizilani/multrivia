import { createHash, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";

export function generateLeaseToken(): string {
  return randomUUID();
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function hashSecretWithSalt(secret: string, salt?: string): string {
  const effectiveSalt = salt ?? randomUUID();
  const digest = createHash("sha256")
    .update(`${effectiveSalt}:${secret}`, "utf8")
    .digest("hex");
  return `${effectiveSalt}:${digest}`;
}

export function verifySaltedSecret(secret: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const actualHex = createHash("sha256")
    .update(`${salt}:${secret}`, "utf8")
    .digest("hex");

  const actualBuf = Buffer.from(actualHex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Verifies a plaintext passcode against either a scrypt hash (64-byte / 128-hex digest)
 * or a salted SHA-256 hash (32-byte / 64-hex digest produced by hashSecretWithSalt).
 */
export function verifyPasscodeDigest(
  passcode: string,
  storedHash: string | null | undefined
): boolean {
  if (!passcode || !storedHash) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length === 64) {
    const derived = scryptSync(passcode, salt, 64);
    return timingSafeEqual(derived, expected);
  }
  if (expected.length === 32) {
    return verifySaltedSecret(passcode, storedHash);
  }
  return false;
}