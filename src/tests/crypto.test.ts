import { scryptSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  generateLeaseToken,
  hashSecretWithSalt,
  sha256Hex,
  verifyPasscodeDigest,
  verifySaltedSecret,
} from "../server/crypto";

describe("server crypto helpers", () => {
  it("generates unique lease tokens", () => {
    const a = generateLeaseToken();
    const b = generateLeaseToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(20);
  });

  it("computes deterministic sha256 hex digests", () => {
    expect(sha256Hex("multrivia")).toBe(sha256Hex("multrivia"));
    expect(sha256Hex("multrivia")).toHaveLength(64);
    expect(sha256Hex("a")).not.toBe(sha256Hex("b"));
  });

  it("hashes and verifies salted sha256 secrets", () => {
    const hashed = hashSecretWithSalt("pass-1234", "fixed-salt");
    expect(hashed).toBe(hashSecretWithSalt("pass-1234", "fixed-salt"));
    expect(verifySaltedSecret("pass-1234", hashed)).toBe(true);
    expect(verifySaltedSecret("wrong-pass", hashed)).toBe(false);
    expect(verifySaltedSecret("pass-1234", "malformed")).toBe(false);
  });

  it("verifies both 64-hex SHA-256 and 128-hex scrypt passcode digests", () => {
    const shaHash = hashSecretWithSalt("my-secret", "salt-sha");
    expect(verifyPasscodeDigest("my-secret", shaHash)).toBe(true);
    expect(verifyPasscodeDigest("nope", shaHash)).toBe(false);

    const scryptSalt = "salt-scrypt";
    const scryptHash = `${scryptSalt}:${scryptSync("my-secret", scryptSalt, 64).toString("hex")}`;
    expect(verifyPasscodeDigest("my-secret", scryptHash)).toBe(true);
    expect(verifyPasscodeDigest("nope", scryptHash)).toBe(false);

    expect(verifyPasscodeDigest("", shaHash)).toBe(false);
    expect(verifyPasscodeDigest("my-secret", "salt:abcd")).toBe(false);
    expect(verifyPasscodeDigest("my-secret", null)).toBe(false);
  });
});
