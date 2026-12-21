import { describe, expect, it } from "vitest";
import {
  normalizeLobbyCodeInput,
  normalizeRoomCode,
  parseRoomCode,
  shuffleOptionIndices,
} from "../domain/room-code";

describe("room-code utilities", () => {
  it("normalizes whitespace and casing", () => {
    expect(normalizeRoomCode("  BRAC Rahman  CS101 ")).toBe("brac-rahman-cs101");
  });

  it("sanitizes live lobby code input", () => {
    expect(normalizeLobbyCodeInput("BRAC--Rahman!!_CS101")).toBe("brac-rahmancs101");
    expect(normalizeLobbyCodeInput("brac--rahman--cs101")).toBe("brac-rahman-cs101");
    expect(normalizeLobbyCodeInput("a".repeat(80)).length).toBe(64);
  });

  it("parses valid 3-segment room codes", () => {
    const res = parseRoomCode("MIT-Smith-Algo2026");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual({
        org: "mit",
        teacher: "smith",
        subject: "algo2026",
        code: "mit-smith-algo2026",
        normalized: "mit-smith-algo2026",
      });
    }
  });

  it("rejects codes with wrong segment count or bad segment length", () => {
    expect(parseRoomCode("two-segments").ok).toBe(false);
    expect(parseRoomCode("one-two-three-four").ok).toBe(false);
    expect(parseRoomCode("a-bb-cc").ok).toBe(false);
    expect(parseRoomCode("org-teach-sub$").ok).toBe(false);
  });

  it("shuffles deterministically for the same seed and covers all indices", () => {
    const a = shuffleOptionIndices(5, "0123456789abcdef");
    const b = shuffleOptionIndices(5, "0123456789abcdef");
    expect(a).toEqual(b);
    expect([...a].sort((x, y) => x - y)).toEqual([0, 1, 2, 3, 4]);
  });
});
