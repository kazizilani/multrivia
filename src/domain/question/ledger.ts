export type QuestionKind = "Single Choice" | "Multi Select" | "True/False";
export type MultiGrading = "Partial Credit" | "All-or-Nothing";

export interface QuestionOptionDraft {
  id: string;
  label: string;
}

export interface QuestionDraft {
  id: string;
  kind: QuestionKind;
  multiGrading: MultiGrading;
  topic: string;
  prompt: string;
  options: QuestionOptionDraft[];
  correctOptionIds: string[];
  manualPoints?: number | null;
}

export interface PointAllocation {
  totalPoints: number;
  manualSum: number;
  autoCount: number;
  perAutoQuestion: number | null;
  overAllocated: boolean;
}

export function questionFieldName(questionId: string, field: string): string {
  return `q_${questionId}_${field}`;
}

export function makeDefaultQuestion(id?: string): QuestionDraft {
  return {
    id: id ?? `q_${crypto.randomUUID().slice(0, 8)}`,
    kind: "Single Choice",
    multiGrading: "Partial Credit",
    topic: "",
    prompt: "",
    options: [
      { id: "opt_1", label: "" },
      { id: "opt_2", label: "" },
      { id: "opt_3", label: "" },
      { id: "opt_4", label: "" },
    ],
    correctOptionIds: ["opt_1"],
    manualPoints: null,
  };
}

export function switchQuestionKind(
  draft: QuestionDraft,
  kind: QuestionKind
): QuestionDraft {
  if (kind === "True/False") {
    return {
      ...draft,
      kind,
      options: [
        { id: "true", label: "True" },
        { id: "false", label: "False" },
      ],
      correctOptionIds: ["true"],
    };
  }

  const nextOptions =
    draft.kind === "True/False"
      ? [
          { id: "opt_1", label: "" },
          { id: "opt_2", label: "" },
          { id: "opt_3", label: "" },
          { id: "opt_4", label: "" },
        ]
      : draft.options;

  const validIds = draft.correctOptionIds.filter((id) =>
    nextOptions.some((o) => o.id === id)
  );

  return {
    ...draft,
    kind,
    options: nextOptions,
    correctOptionIds:
      validIds.length > 0
        ? kind === "Single Choice"
          ? [validIds[0]]
          : validIds
        : [nextOptions[0]?.id ?? "opt_1"],
  };
}

export function evaluateRemainderPoints(
  totalPoints: number,
  questions: QuestionDraft[]
): PointAllocation {
  let manualSum = 0;
  let autoCount = 0;

  for (const q of questions) {
    if (typeof q.manualPoints === "number" && Number.isFinite(q.manualPoints)) {
      manualSum += q.manualPoints;
    } else {
      autoCount += 1;
    }
  }

  const remaining = totalPoints - manualSum;
  const overAllocated = remaining < 0 || (autoCount === 0 && remaining !== 0);

  return {
    totalPoints,
    manualSum,
    autoCount,
    perAutoQuestion:
      autoCount > 0 && remaining >= 0 ? remaining / autoCount : null,
    overAllocated,
  };
}