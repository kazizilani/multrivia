import { scryptSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashSecretWithSalt } from "../server/crypto";

vi.mock("@/db", () => ({
  db: {},
}));
import {
  fingerprintPasscodeHash,
  monitorCookieName,
  signMonitorSessionToken,
  verifyMonitorSessionToken,
  verifyPasscodeHash,
} from "../server/monitor-auth";

describe("monitor-auth", () => {
  const originalMonitorSecret = process.env.MONITOR_COOKIE_SECRET;
  const originalAuthSecret = process.env.AUTH_SECRET;

  beforeEach(() => {
    process.env.MONITOR_COOKIE_SECRET = "test-monitor-secret-value-123456";
    delete process.env.AUTH_SECRET;
  });

  afterEach(() => {
    if (originalMonitorSecret === undefined) {
      delete process.env.MONITOR_COOKIE_SECRET;
    } else {
      process.env.MONITOR_COOKIE_SECRET = originalMonitorSecret;
    }
    if (originalAuthSecret === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = originalAuthSecret;
    }
  });

  it("builds stable cookie names and passcode hash fingerprints", () => {
    expect(monitorCookieName("room-1")).toBe("multrivia_monitor_room-1");
    expect(fingerprintPasscodeHash("a:b")).toBe(fingerprintPasscodeHash("a:b"));
    expect(fingerprintPasscodeHash("a:b")).toHaveLength(24);
    expect(fingerprintPasscodeHash("a:b")).not.toBe(
      fingerprintPasscodeHash("a:c")
    );
  });

  it("verifies both SHA-256 and scrypt stored room passcode hashes", () => {
    const shaHash = hashSecretWithSalt("teachpass", "salt1");
    expect(verifyPasscodeHash("teachpass", shaHash)).toBe(true);
    expect(verifyPasscodeHash("wrong", shaHash)).toBe(false);

    const scryptHash = `salt2:${scryptSync("teachpass", "salt2", 64).toString("hex")}`;
    expect(verifyPasscodeHash("teachpass", scryptHash)).toBe(true);
    expect(verifyPasscodeHash("wrong", scryptHash)).toBe(false);
  });

  it("signs, verifies, and invalidates monitor tokens on hash/code/room mismatch", () => {
    const hash = hashSecretWithSalt("teachpass", "salt-room-1");
    const token = signMonitorSessionToken({
      roomId: "room-1",
      code: "brac-rahman-cs101",
      monitorPasscodeHash: hash,
      nowMs: Date.now(),
    });

    expect(
      verifyMonitorSessionToken(token, {
        id: "room-1",
        code: "brac-rahman-cs101",
        monitorPasscodeHash: hash,
      })
    ).toBe(true);

    // Different recycled hash invalidates old cookie
    const rotatedHash = hashSecretWithSalt("teachpass", "salt-room-2");
    expect(
      verifyMonitorSessionToken(token, {
        id: "room-1",
        code: "brac-rahman-cs101",
        monitorPasscodeHash: rotatedHash,
      })
    ).toBe(false);

    // Different room ID invalidates cookie
    expect(
      verifyMonitorSessionToken(token, {
        id: "room-2",
        code: "brac-rahman-cs101",
        monitorPasscodeHash: hash,
      })
    ).toBe(false);

    // Tampered signature invalidates cookie
    expect(
      verifyMonitorSessionToken(`${token}tampered`, {
        id: "room-1",
        code: "brac-rahman-cs101",
        monitorPasscodeHash: hash,
      })
    ).toBe(false);

    // Expired token fails verification
    const expired = signMonitorSessionToken({
      roomId: "room-1",
      code: "brac-rahman-cs101",
      monitorPasscodeHash: hash,
      nowMs: Date.now() - 1000 * 60 * 60 * 24,
    });
    expect(
      verifyMonitorSessionToken(expired, {
        id: "room-1",
        code: "brac-rahman-cs101",
        monitorPasscodeHash: hash,
      })
    ).toBe(false);
  });
});
