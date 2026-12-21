import { describe, expect, it } from "vitest";
import { parseRoomCode, shuffleOptionIndices } from "../domain/room-code";
import { allocateExactPoints, gradeQuestion } from "../domain/scoring";

describe("room-code", () => {
  it("parses valid [org-teach-sub-code] slugs", () => {
    const res = parseRoomCode("  BRAC-Rahman-CS101 ");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.code).toBe("brac-rahman-cs101");
    }
  });

  it("rejects malformed codes", () => {
    expect(parseRoomCode("onlytwo-parts").ok).toBe(false);
    expect(parseRoomCode("a-b-c").ok).toBe(false);
  });

  it("produces deterministic option permutations per seed", () => {
    const a = shuffleOptionIndices(4, "deadbeef01020304");
    const b = shuffleOptionIndices(4, "deadbeef01020304");
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual([0, 1, 2, 3]);
  });
});

describe("allocateExactPoints", () => {
  it("allows terminating decimal splits", () => {
    expect(allocateExactPoints(10, 10)).toEqual({
      ok: true,
      perQuestion: 1,
      formatted: "1",
    });
    expect(allocateExactPoints(5, 10)).toEqual({
      ok: true,
      perQuestion: 0.5,
      formatted: "0.5",
    });
  });

  it("disallows non-terminating splits", () => {
    const res = allocateExactPoints(10, 3);
    expect(res.ok).toBe(false);
  });
});

describe("gradeQuestion", () => {
  it("grades true_false and single accurately", () => {
    expect(
      gradeQuestion({
        kind: "true_false",
        status: "answered",
        selectedOptionIds: ["t"],
        correctOptionIds: ["t"],
        points: 1,
        multiGrading: "partial",
      })
    ).toEqual({ earnedPoints: 1, isCorrect: true });

    expect(
      gradeQuestion({
        kind: "single",
        status: "answered",
        selectedOptionIds: ["b"],
        correctOptionIds: ["a"],
        points: 2,
        multiGrading: "partial",
      })
    ).toEqual({ earnedPoints: 0, isCorrect: false });
  });

  it("awards proportional partial credit on multi-select", () => {
    expect(
      gradeQuestion({
        kind: "multi",
        status: "answered",
        selectedOptionIds: ["a"],
        correctOptionIds: ["a", "b"],
        points: 2,
        multiGrading: "partial",
      })
    ).toEqual({ earnedPoints: 1, isCorrect: false });
  });

  it("awards 0 for passed, forfeited, and missed_late enums", () => {
    for (const status of ["passed", "forfeited", "missed_late"] as const) {
      expect(
        gradeQuestion({
          kind: "single",
          status,
          selectedOptionIds: ["a"],
          correctOptionIds: ["a"],
          points: 1,
          multiGrading: "partial",
        })
      ).toEqual({ earnedPoints: 0, isCorrect: false });
    }
  });
});