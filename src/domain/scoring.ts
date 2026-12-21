export type QuestionKind = "true_false" | "single" | "multi";
export type AnswerStatus = "answered" | "passed" | "forfeited" | "missed_late" | "timed_out";
export type MultiGradingMode = "partial" | "strict";

/**
 * Enforces terminating decimal splits (powers of 2 and 5 in lowest terms)
 * so room-level maxPoints distributes cleanly across questionCount.
 */
export function allocateExactPoints(
  maxPoints: number,
  questionCount: number
): { ok: true; perQuestion: number; formatted: string } | { ok: false; reason: string } {
  if (!Number.isInteger(maxPoints) || maxPoints <= 0) {
    return { ok: false, reason: "maxPoints must be a positive integer" };
  }
  if (!Number.isInteger(questionCount) || questionCount <= 0) {
    return { ok: false, reason: "questionCount must be a positive integer" };
  }

  let a = maxPoints;
  let b = questionCount;
  while (b !== 0) {
    const t = b;
    b = a % b;
    a = t;
  }
  let denom = questionCount / a;
  while (denom % 2 === 0) denom /= 2;
  while (denom % 5 === 0) denom /= 5;

  if (denom !== 1) {
    return {
      ok: false,
      reason: `Non-terminating split: ${maxPoints} / ${questionCount} is disallowed`,
    };
  }

  const perQuestion = maxPoints / questionCount;
  return { ok: true, perQuestion, formatted: perQuestion.toString() };
}

export function gradeQuestion(input: {
  kind: QuestionKind;
  status: AnswerStatus;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  points: number;
  multiGrading: MultiGradingMode;
}): { earnedPoints: number; isCorrect: boolean } {
  if (input.status !== "answered") {
    return { earnedPoints: 0, isCorrect: false };
  }

  const selected = new Set(input.selectedOptionIds);
  const correct = new Set(input.correctOptionIds);

  if (input.kind === "true_false" || input.kind === "single") {
    const isCorrect =
      selected.size === 1 &&
      correct.size === 1 &&
      [...selected].every((id) => correct.has(id));
    return { earnedPoints: isCorrect ? input.points : 0, isCorrect };
  }

  // multi-select
  const exactMatch =
    selected.size === correct.size &&
    [...selected].every((id) => correct.has(id));

  if (input.multiGrading === "strict") {
    return { earnedPoints: exactMatch ? input.points : 0, isCorrect: exactMatch };
  }

  if (correct.size === 0) return { earnedPoints: 0, isCorrect: false };
  let hits = 0;
  for (const id of selected) {
    if (correct.has(id)) hits += 1;
  }
  const ratio = Math.min(1, Math.max(0, hits / correct.size));
  const earnedPoints = Number((input.points * ratio).toFixed(6));
  return { earnedPoints, isCorrect: exactMatch };
}