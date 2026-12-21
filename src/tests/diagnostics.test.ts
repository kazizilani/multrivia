import { describe, expect, it } from "vitest";
import {
  buildItemAnalysis,
  buildTopicDiagnostics,
  type DiagnosticAnswerRow,
} from "../domain/diagnostics";

const sampleRows: DiagnosticAnswerRow[] = [
  {
    questionId: "q1",
    orderIndex: 1,
    kind: "single",
    topic: "Networking",
    status: "answered",
    earnedPoints: 2,
    maxPoints: 2,
    responseMs: 1200,
  },
  {
    questionId: "q1",
    orderIndex: 1,
    kind: "single",
    topic: "Networking",
    status: "passed",
    earnedPoints: 0,
    maxPoints: 2,
    responseMs: null,
  },
  {
    questionId: "q2",
    orderIndex: 2,
    kind: "multi",
    topic: "Databases",
    status: "forfeited",
    earnedPoints: 0,
    maxPoints: 2,
    responseMs: 500,
  },
  {
    questionId: "q2",
    orderIndex: 2,
    kind: "multi",
    topic: "Databases",
    status: "answered",
    earnedPoints: 2,
    maxPoints: 2,
    responseMs: 1500,
  },
];

describe("diagnostics", () => {
  it("computes topic accuracy and strongest/weakest summaries", () => {
    const res = buildTopicDiagnostics(sampleRows);
    expect(res.topics).toHaveLength(2);
    const networking = res.topics.find((t) => t.topic === "Networking");
    expect(networking).toMatchObject({
      questionCount: 2,
      earnedPoints: 2,
      maxPoints: 4,
      accuracyPct: 50,
      passedCount: 1,
      forfeitedCount: 0,
    });
    const databases = res.topics.find((t) => t.topic === "Databases");
    expect(databases?.forfeitedCount).toBe(1);
    expect(res.strongest).toHaveLength(2);
    expect(res.weakest).toHaveLength(2);
  });

  it("computes ordered item analysis with response latency averages", () => {
    const items = buildItemAnalysis(sampleRows);
    expect(items.map((i) => i.orderIndex)).toEqual([1, 2]);
    expect(items[0]).toMatchObject({
      attemptCount: 2,
      answeredCount: 1,
      passedCount: 1,
      avgResponseMs: 1200,
      avgEarnedPoints: 1,
    });
    expect(items[1]).toMatchObject({
      attemptCount: 2,
      answeredCount: 1,
      forfeitedCount: 1,
      avgResponseMs: 1000,
      avgEarnedPoints: 1,
    });
  });
});
