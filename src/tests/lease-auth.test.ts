import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  deriveParticipantId,
  signLeaseToken,
  verifyLeaseToken,
} from "../server/lease-auth";

describe("lease-auth", () => {
  const originalLeaseSecret = process.env.LEASE_COOKIE_SECRET;
  const originalAuthSecret = process.env.AUTH_SECRET;

  beforeEach(() => {
    process.env.LEASE_COOKIE_SECRET = "test-lease-secret-value-123456";
    delete process.env.AUTH_SECRET;
  });

  afterEach(() => {
    if (originalLeaseSecret === undefined) {
      delete process.env.LEASE_COOKIE_SECRET;
    } else {
      process.env.LEASE_COOKIE_SECRET = originalLeaseSecret;
    }
    if (originalAuthSecret === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = originalAuthSecret;
    }
  });

  it("derives deterministic room-scoped participant IDs", () => {
    const a = deriveParticipantId("room-1", "s-001");
    const b = deriveParticipantId("room-1", "s-001");
    const c = deriveParticipantId("room-2", "s-001");
    expect(a).toBe(b);
    expect(a).toHaveLength(24);
    expect(a).not.toBe(c);
  });

  it("signs and verifies valid lease tokens", () => {
    const now = 1_700_000_000_000;
    const token = signLeaseToken({
      roomId: "room-abc",
      code: "brac-rahman-cs101",
      participantId: "pid-123",
      nowMs: now,
    });

    const verified = verifyLeaseToken(token, now + 1000);
    expect(verified).not.toBeNull();
    expect(verified?.roomId).toBe("room-abc");
    expect(verified?.code).toBe("brac-rahman-cs101");
    expect(verified?.participantId).toBe("pid-123");
  });

  it("rejects expired, tampered, and malformed tokens", () => {
    const now = 1_700_000_000_000;
    const token = signLeaseToken({
      roomId: "room-abc",
      code: "brac-rahman-cs101",
      participantId: "pid-123",
      exp: now + 1000,
    });

    expect(verifyLeaseToken(token, now + 2000)).toBeNull();
    expect(verifyLeaseToken(`${token}x`, now)).toBeNull();
    expect(verifyLeaseToken("not-a-valid-token", now)).toBeNull();
    expect(verifyLeaseToken(undefined, now)).toBeNull();
  });

  it("throws if no secret is configured", () => {
    delete process.env.LEASE_COOKIE_SECRET;
    delete process.env.AUTH_SECRET;
    expect(() =>
      signLeaseToken({ roomId: "r", code: "a-b-c", participantId: "p" })
    ).toThrow(/LEASE_COOKIE_SECRET/);
  });
});
