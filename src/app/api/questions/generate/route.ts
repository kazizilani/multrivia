import { NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  material: z.string().trim().min(20, "Paste at least 20 characters of source material.").max(40000),
  count: z.number().int().min(1).max(20).default(5),
  questionType: z.enum(["mixed", "single", "multi", "true_false"]).default("mixed"),
  topic: z.string().trim().max(120).optional(),
  durationSec: z.number().int().min(5).max(600).default(30),
});

const geminiResponseSchema = z.object({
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

const GEMINI_OUTPUT_SCHEMA = {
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
        required: ["kind", "topic", "prompt", "options", "correctOptionIndices"],
      },
    },
  },
  required: ["questions"],
};

function buildPrompt(input: z.infer<typeof requestSchema>): string {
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

function normalizeGeneratedQuestion(
  q: z.infer<typeof geminiResponseSchema>["questions"][number],
  durationSec: number,
  fallbackTopic: string
) {
  if (q.kind === "true_false") {
    const firstIdx = q.correctOptionIndices[0] ?? 0;
    const isFalse = firstIdx === 1 || q.options[firstIdx]?.trim().toLowerCase() === "false";
    return {
      id: `q_${crypto.randomUUID().slice(0, 8)}`,
      kind: "True/False" as const,
      topic: q.topic.trim() || fallbackTopic,
      prompt: q.prompt.trim(),
      options: [
        { id: "true", label: "True" },
        { id: "false", label: "False" },
      ],
      correctOptionIds: [isFalse ? "false" : "true"],
      multiGrading: "Partial Credit" as const,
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
    id: `q_${crypto.randomUUID().slice(0, 8)}`,
    kind: isMulti ? ("Multi Select" as const) : ("Single Choice" as const),
    topic: q.topic.trim() || fallbackTopic,
    prompt: q.prompt.trim(),
    options: mappedOptions,
    correctOptionIds: isMulti ? safeCorrectIds : [safeCorrectIds[0]],
    multiGrading: "Partial Credit" as const,
    durationSec,
  };
}

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to your .env.local file and restart the server.",
      },
      { status: 503 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid generation parameters.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let geminiRes: Response;
  try {
    geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: buildPrompt(parsed.data) }],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
          responseSchema: GEMINI_OUTPUT_SCHEMA,
        },
      }),
    });
  } catch (err) {
    console.error("Gemini request failed:", err);
    return NextResponse.json(
      { error: "Could not reach the Gemini API. Check your network and try again." },
      { status: 502 }
    );
  }

  if (!geminiRes.ok) {
    const errPayload = await geminiRes.json().catch(() => null);
    const detail =
      errPayload?.error?.message ?? `Gemini API returned HTTP ${geminiRes.status}.`;
    console.error("Gemini API error:", geminiRes.status, detail);
    return NextResponse.json(
      { error: `Gemini generation failed: ${detail}` },
      { status: geminiRes.status === 429 ? 429 : 502 }
    );
  }

  const payload = await geminiRes.json().catch(() => null);
  const text: unknown = payload?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (typeof text !== "string" || !text.trim()) {
    return NextResponse.json(
      { error: "Gemini returned an empty response. Try pasting clearer or shorter text." },
      { status: 502 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    return NextResponse.json(
      { error: "Gemini returned malformed JSON. Please retry." },
      { status: 502 }
    );
  }

  const validated = geminiResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    return NextResponse.json(
      { error: "Generated questions did not match the expected schema. Please retry." },
      { status: 502 }
    );
  }

  const fallbackTopic = parsed.data.topic || "General";
  const normalized = validated.data.questions
    .map((q) => normalizeGeneratedQuestion(q, parsed.data.durationSec, fallbackTopic))
    .filter((q): q is NonNullable<typeof q> => q !== null);

  if (normalized.length === 0) {
    return NextResponse.json(
      { error: "No valid questions could be extracted from the material." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    model,
    questions: normalized,
  });
}
