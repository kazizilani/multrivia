import type { AnswerStatus, QuestionKind } from "./scoring";

export interface DiagnosticAnswerRow {
  questionId: string;
  orderIndex: number;
  kind: QuestionKind;
  topic: string;
  status: AnswerStatus;
  earnedPoints: number;
  maxPoints: number;
  responseMs: number | null;
}

export interface TopicSummary {
  topic: string;
  questionCount: number;
  earnedPoints: number;
  maxPoints: number;
  accuracyPct: number;
  passedCount: number;
  forfeitedCount: number;
}

export interface ItemSummary {
  questionId: string;
  orderIndex: number;
  kind: QuestionKind;
  topic: string;
  attemptCount: number;
  answeredCount: number;
  passedCount: number;
  forfeitedCount: number;
  missedLateCount: number;
  avgResponseMs: number | null;
  avgEarnedPoints: number;
}

export function buildTopicDiagnostics(rows: DiagnosticAnswerRow[]): {
  topics: TopicSummary[];
  strongest: TopicSummary[];
  weakest: TopicSummary[];
} {
  const map = new Map<string, TopicSummary>();

  for (const r of rows) {
    const cur = map.get(r.topic) ?? {
      topic: r.topic,
      questionCount: 0,
      earnedPoints: 0,
      maxPoints: 0,
      accuracyPct: 0,
      passedCount: 0,
      forfeitedCount: 0,
    };
    cur.questionCount += 1;
    cur.earnedPoints = Number((cur.earnedPoints + r.earnedPoints).toFixed(6));
    cur.maxPoints = Number((cur.maxPoints + r.maxPoints).toFixed(6));
    if (r.status === "passed") cur.passedCount += 1;
    if (r.status === "forfeited") cur.forfeitedCount += 1;
    map.set(r.topic, cur);
  }

  const topics = [...map.values()].map((t) => ({
    ...t,
    accuracyPct:
      t.maxPoints > 0 ? Number(((t.earnedPoints / t.maxPoints) * 100).toFixed(1)) : 0,
  }));

  const sortedByAccuracy = [...topics].sort((a, b) => b.accuracyPct - a.accuracyPct);
  const strongest = sortedByAccuracy.slice(0, 3);
  const weakest = [...topics]
    .sort((a, b) => a.accuracyPct - b.accuracyPct)
    .slice(0, 3);

  return { topics, strongest, weakest };
}

export function buildItemAnalysis(rows: DiagnosticAnswerRow[]): ItemSummary[] {
  const grouped = new Map<string, DiagnosticAnswerRow[]>();
  for (const r of rows) {
    const list = grouped.get(r.questionId) ?? [];
    list.push(r);
    grouped.set(r.questionId, list);
  }

  return [...grouped.values()]
    .map((list) => {
      const first = list[0];
      const answered = list.filter((x) => x.status === "answered");
      const latencies = list
        .map((x) => x.responseMs)
        .filter((ms): ms is number => typeof ms === "number" && ms >= 0);

      const totalEarned = list.reduce((acc, x) => acc + x.earnedPoints, 0);
      return {
        questionId: first.questionId,
        orderIndex: first.orderIndex,
        kind: first.kind,
        topic: first.topic,
        attemptCount: list.length,
        answeredCount: answered.length,
        passedCount: list.filter((x) => x.status === "passed").length,
        forfeitedCount: list.filter((x) => x.status === "forfeited").length,
        missedLateCount: list.filter((x) => x.status === "missed_late").length,
        avgResponseMs:
          latencies.length > 0
            ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
            : null,
        avgEarnedPoints:
          list.length > 0 ? Number((totalEarned / list.length).toFixed(4)) : 0,
      };
    })
    .sort((a, b) => a.orderIndex - b.orderIndex);
}