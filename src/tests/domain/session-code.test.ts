import { describe, expect, it } from "vitest";
import {
  normalizeSessionCode,
  validateSessionCode,
} from "@/domain/session-code";

describe("session-code", () => {
  it("normalizes casing, spaces, and trims", () => {
    expect(normalizeSessionCode("  BRAC CSE Rahman CS101 ")).toBe(
      "brac-cse-rahman-cs101"
    );
  });

  it("accepts a valid 4-segment code", () => {
    expect(validateSessionCode("brac-cse-rahman-cs101")).toEqual({
      ok: true,
      code: "brac-cse-rahman-cs101",
    });
  });

  it("accepts after normalization (mixed case + spaces)", () => {
    expect(validateSessionCode("MIT EECS Smith Algo2026")).toEqual({
      ok: true,
      code: "mit-eecs-smith-algo2026",
    });
  });

  it("rejects a 3-segment code", () => {
    const res = validateSessionCode("brac-cse-rahman");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toContain("org-dept-name-sub-code");
  });

  it("rejects a 5-segment code", () => {
    expect(validateSessionCode("a-bb-cc-dd-ee").ok).toBe(false);
  });

  it("rejects segments that are too short or too long", () => {
    expect(validateSessionCode("a-bb-cc-dd").ok).toBe(false);
    expect(validateSessionCode("brac-cse-rahman-" + "x".repeat(21)).ok).toBe(false);
  });

  it("rejects invalid characters", () => {
    expect(validateSessionCode("brac-cse-rahman-cs$101").ok).toBe(false);
  });
});