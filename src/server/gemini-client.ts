import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_OUTPUT_SCHEMA,
  buildGeminiPrompt,
  parseGeminiPayload,
  type GenerateQuestionRequest,
  type NormalizedDraftQuestion,
} from "@/domain/gemini-questions";

export type GeminiGenerationResult =
  | { ok: true; model: string; questions: NormalizedDraftQuestion[] }
  | { ok: false; status: number; error: string };

export async function generateQuestionsWithGemini(
  input: GenerateQuestionRequest,
  deps?: {
    apiKey?: string;
    model?: string;
    fetchFn?: typeof fetch;
    idFactory?: () => string;
  }
): Promise<GeminiGenerationResult> {
  const apiKey = (deps?.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error:
        "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to your .env.local file and restart the server.",
    };
  }

  const model =
    (deps?.model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL).trim() ||
    DEFAULT_GEMINI_MODEL;
  const fetchFn = deps?.fetchFn ?? fetch;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let geminiRes: Response;
  try {
    geminiRes = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: buildGeminiPrompt(input) }],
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
    return {
      ok: false,
      status: 502,
      error:
        "Could not reach the Gemini API. Check your network and try again.",
    };
  }

  if (!geminiRes.ok) {
    const errPayload = await geminiRes.json().catch(() => null);
    const detail =
      errPayload?.error?.message ??
      `Gemini API returned HTTP ${geminiRes.status}.`;
    console.error("Gemini API error:", geminiRes.status, detail);
    return {
      ok: false,
      status: geminiRes.status === 429 ? 429 : 502,
      error: `Gemini generation failed: ${detail}`,
    };
  }

  const payload = await geminiRes.json().catch(() => null);
  const text: unknown = payload?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (typeof text !== "string") {
    return {
      ok: false,
      status: 502,
      error:
        "Gemini returned an empty response. Try pasting clearer or shorter text.",
    };
  }

  const parsed = parseGeminiPayload(text, {
    durationSec: input.durationSec,
    fallbackTopic: input.topic,
    idFactory: deps?.idFactory,
  });

  if (!parsed.ok) {
    return { ok: false, status: 502, error: parsed.error };
  }

  return { ok: true, model, questions: parsed.questions };
}
