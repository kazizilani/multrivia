import { z } from "zod";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export const generateQuestionRequestSchema = z.object({
  material: z
    .string()
    .trim()
    .min(20, "Paste at least 20 characters of source material.")
    .max(40000),
  count: z.number().int().min(1).max(20).default(5),
  questionType: z
    .enum(["mixed", "single", "multi", "true_false"])
    .default("mixed"),
  topic: z.string().trim().max(120).optional(),
  durationSec: z.number().int().min(5).max(600).default(30),
});

export type GenerateQuestionRequest = z.infer<
  typeof generateQuestionRequestSchema
>;

export const geminiResponseSchema = z.object({
  questions: z.array(
    z.object({
      kind: z.enum(["single", "multi", "true_false"]),
      topic: z.string().min(1).max(120),
      prompt: z.string().min(1).max(2000),
      options: z.array(z.string().min(1).max(500)).min(2).max(6),
      correctOptionIndices: z.array(z.number().int().min(0).max(5)).min(1),
    })
  ),
});

export type GeminiRawQuestion = z.infer<
  typeof geminiResponseSchema
>["questions"][number];

export interface NormalizedDraftQuestion {
  id: string;
  kind: "Single Choice" | "Multi Select" | "True/False";
  topic: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionIds: string[];
  multiGrading: "Partial Credit" | "All-or-Nothing";
  durationSec: number;
}

export const GEMINI_OUTPUT_SCHEMA = {
  type: "OBJECT",
  properties: {
    questions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          kind: {
            type: "STRING",
            enum: ["single", "multi", "true_false"],
          },
          topic: { type: "STRING" },
          prompt: { type: "STRING" },
          options: {
            type: "ARRAY",
            items: { type: "STRING" },
          },
          correctOptionIndices: {
            type: "ARRAY",
            items: { type: "INTEGER" },
          },
        },
        required: [
          "kind",
          "topic",
          "prompt",
          "options",
          "correctOptionIndices",
        ],
      },
    },
  },
  required: ["questions"],
};

export function buildGeminiPrompt(input: GenerateQuestionRequest): string {
  const typeInstruction =
    input.questionType === "mixed"
      ? "Mix question types thoughtfully between single-choice ('single'), multi-select ('multi'), and true/false ('true_false')."
      : input.questionType === "single"
        ? "Generate only single-choice questions with kind 'single' and exactly 4 distinct options and 1 correct option index."
        : input.questionType === "multi"
          ? "Generate only multi-select questions with kind 'multi', 4 distinct options, and 2 or 3 correct option indices."
          : "Generate only true/false questions with kind 'true_false', options ['True', 'False'], and 1 correct option index (0 for True, 1 for False).";

  const topicInstruction = input.topic
    ? `Use "${input.topic}" as the topic label for all questions unless a tighter subtopic is clearer.`
    : "Assign a concise 1-3 word topic label to each question based on the material.";

  return [
    `You are an assessment author. Generate exactly ${input.count} clear, accurate, non-ambiguous quiz questions grounded strictly in the provided source material.`,
    typeInstruction,
    topicInstruction,
    "Rules:",
    "- Every question stem must be self-contained and answerable directly from the material.",
    "- For 'true_false', options MUST be ['True', 'False'].",
    "- For 'single' and 'multi', provide 4 plausible, concise options with no letter prefixes (like 'A.').",
    "- correctOptionIndices must be zero-based indices into options and must contain at least one valid index.",
    "- Avoid 'All of the above' or 'None of the above'.",
    "",
    "Source material:",
    `"""\n${input.material}\n"""`,
  ].join("\n");
}

export function normalizeGeneratedQuestion(
  q: GeminiRawQuestion,
  durationSec: number,
  fallbackTopic: string,
  idFactory: () => string = () => `q_${crypto.randomUUID().slice(0, 8)}`
): NormalizedDraftQuestion | null {
  if (q.kind === "true_false") {
    const firstIdx = q.correctOptionIndices[0] ?? 0;
    const isFalse =
      firstIdx === 1 || q.options[firstIdx]?.trim().toLowerCase() === "false";
    return {
      id: idFactory(),
      kind: "True/False",
      topic: q.topic.trim() || fallbackTopic,
      prompt: q.prompt.trim(),
      options: [
        { id: "true", label: "True" },
        { id: "false", label: "False" },
      ],
      correctOptionIds: [isFalse ? "false" : "true"],
      multiGrading: "Partial Credit",
      durationSec,
    };
  }

  const cleanedOptions = q.options
    .map((label) => label.trim())
    .filter(Boolean)
    .slice(0, 6);

  if (cleanedOptions.length < 2) {
    return null;
  }

  const mappedOptions = cleanedOptions.map((label, idx) => ({
    id: `opt_${idx + 1}`,
    label,
  }));

  const validCorrectIds = Array.from(
    new Set(
      q.correctOptionIndices
        .filter((idx) => idx >= 0 && idx < mappedOptions.length)
        .map((idx) => mappedOptions[idx].id)
    )
  );

  const safeCorrectIds =
    validCorrectIds.length > 0 ? validCorrectIds : [mappedOptions[0].id];

  const isMulti = q.kind === "multi";

  return {
    id: idFactory(),
    kind: isMulti ? "Multi Select" : "Single Choice",
    topic: q.topic.trim() || fallbackTopic,
    prompt: q.prompt.trim(),
    options: mappedOptions,
    correctOptionIds: isMulti ? safeCorrectIds : [safeCorrectIds[0]],
    multiGrading: "Partial Credit",
    durationSec,
  };
}

export function parseGeminiPayload(
  rawText: string,
  options: {
    durationSec: number;
    fallbackTopic?: string;
    idFactory?: () => string;
  }
):
  | { ok: true; questions: NormalizedDraftQuestion[] }
  | { ok: false; error: string } {
  if (!rawText.trim()) {
    return {
      ok: false,
      error:
        "Gemini returned an empty response. Try pasting clearer or shorter text.",
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: "Gemini returned malformed JSON. Please retry.",
    };
  }

  const validated = geminiResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      error:
        "Generated questions did not match the expected schema. Please retry.",
    };
  }

  const fallbackTopic = options.fallbackTopic?.trim() || "General";
  const normalized = validated.data.questions
    .map((q) =>
      normalizeGeneratedQuestion(
        q,
        options.durationSec,
        fallbackTopic,
        options.idFactory
      )
    )
    .filter((q): q is NormalizedDraftQuestion => q !== null);

  if (normalized.length === 0) {
    return {
      ok: false,
      error: "No valid questions could be extracted from the material.",
    };
  }

  return { ok: true, questions: normalized };
}
