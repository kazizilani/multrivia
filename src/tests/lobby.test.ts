import { describe, expect, it } from "vitest";
import {
  computeCountdownState,
  evaluatePointSplit,
  formatCountdown,
  isTerminalStatus,
  toDatetimeLocalValue,
  validateDraftPasscode,
  validateDraftQuestions,
} from "../domain/lobby";

describe("lobby domain helpers", () => {
  it("classifies terminal room statuses", () => {
    for (const s of ["expired", "ended", "closed", "archived", "CLOSED"]) {
      expect(isTerminalStatus(s)).toBe(true);
    }
    for (const s of ["draft", "lobby", "live", "paused"]) {
      expect(isTerminalStatus(s)).toBe(false);
    }
  });

  it("formats countdown durations for minutes and hours", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(65_000)).toBe("01:05");
    expect(formatCountdown(3_661_000)).toBe("01:01:01");
    expect(formatCountdown(-5000)).toBe("00:00");
  });

  it("computes countdown states across room phases", () => {
    const now = Date.parse("2026-12-21T10:00:00.000Z");

    expect(
      computeCountdownState({ status: "live", scheduledStartAt: null, nowMs: now })
        .mode
    ).toBe("live");
    expect(
      computeCountdownState({ status: "closed", scheduledStartAt: null, nowMs: now })
        .mode
    ).toBe("closed");
    expect(
      computeCountdownState({ status: "lobby", scheduledStartAt: null, nowMs: now })
        .mode
    ).toBe("waiting");
    expect(
      computeCountdownState({
        status: "lobby",
        scheduledStartAt: "not-a-date",
        nowMs: now,
      }).mode
    ).toBe("waiting");
    expect(
      computeCountdownState({
        status: "lobby",
        scheduledStartAt: "2026-12-21T09:59:00.000Z",
        nowMs: now,
      }).mode
    ).toBe("overdue");

    const active = computeCountdownState({
      status: "lobby",
      scheduledStartAt: "2026-12-21T10:02:30.000Z",
      nowMs: now,
      clockOffsetMs: 0,
      formatLocaleTime: () => "10:02 AM",
    });
    expect(active).toEqual({
      mode: "countdown",
      label: "02:30",
      detail: "Scheduled for 10:02 AM",
    });
  });

  it("evaluates exact point splits", () => {
    expect(evaluatePointSplit(10, 4)).toEqual({
      ok: true,
      perQuestion: 2.5,
      label: "2.5 PTS / Q",
    });
    expect(evaluatePointSplit(10, 3)).toEqual({
      ok: false,
      perQuestion: null,
      label: "NON-TERMINATING",
    });
    expect(evaluatePointSplit(0, 5)).toEqual({
      ok: false,
      perQuestion: null,
      label: "INVALID",
    });
  });

  it("formats datetime-local strings", () => {
    const dt = new Date(2026, 0, 5, 8, 7);
    expect(toDatetimeLocalValue(dt)).toBe("2026-01-05T08:07");
  });

  it("validates passcodes and draft questions", () => {
    expect(validateDraftPasscode("")).not.toBeNull();
    expect(validateDraftPasscode("abc")).not.toBeNull();
    expect(validateDraftPasscode("abcd")).toBeNull();

    const issues = validateDraftQuestions([
      {
        prompt: "What is 2+2?",
        options: [
          { id: "a", label: "4" },
          { id: "b", label: "5" },
        ],
        correctOptionIds: ["a"],
      },
      {
        prompt: "",
        options: [
          { id: "a", label: "" },
          { id: "b", label: "ok" },
        ],
        correctOptionIds: [],
      },
    ]);
    expect(issues[0]).toEqual([]);
    expect(issues[1]).toHaveLength(3);
  });
});
