import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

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
  const actualHex = createHash("sha256")
    .update(`${salt}:${secret}`, "utf8")
    .digest("hex");

  const actualBuf = Buffer.from(actualHex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}