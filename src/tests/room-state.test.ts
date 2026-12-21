import { describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({
  db: {},
}));

import { buildParticipantRoster } from "../server/room-state";

describe("room-state participant roster builder", () => {
  it("deduplicates participants, keeps first joinedAt, and updates latest displayName", () => {
    const t1 = new Date("2026-12-21T06:00:00.000Z");
    const t2 = new Date("2026-12-21T06:01:00.000Z");
    const t3 = new Date("2026-12-21T06:02:00.000Z");

    const roster = buildParticipantRoster([
      {
        studentIdNormalized: "s-001",
        metadata: { displayName: "Alice", participantId: "pid-1" },
        createdAt: t1,
      },
      {
        studentIdNormalized: null,
        metadata: { displayName: "Ignored" },
        createdAt: t2,
      },
      {
        studentIdNormalized: "s-002",
        metadata: {},
        createdAt: t2,
      },
      {
        studentIdNormalized: "s-001",
        metadata: { displayName: "Alice Rahman", participantId: "pid-1" },
        createdAt: t3,
      },
    ]);

    expect(roster).toEqual([
      {
        studentId: "s-001",
        displayName: "Alice Rahman",
        participantId: "pid-1",
        joinedAt: t1.toISOString(),
      },
      {
        studentId: "s-002",
        displayName: "s-002",
        participantId: null,
        joinedAt: t2.toISOString(),
      },
    ]);
  });
});
