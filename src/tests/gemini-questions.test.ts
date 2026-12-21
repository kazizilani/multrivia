import { describe, expect, it, vi } from "vitest";
import {
  buildGeminiPrompt,
  generateQuestionRequestSchema,
  normalizeGeneratedQuestion,
  parseGeminiPayload,
} from "../domain/gemini-questions";
import { generateQuestionsWithGemini } from "../server/gemini-client";

const sampleMaterial =
  "HTTP/2 introduces binary framing, header compression with HPACK, and multiplexed streams over a single TCP connection to reduce head-of-line blocking at the HTTP layer.";

describe("gemini-questions domain", () => {
  it("validates request schema constraints", () => {
    expect(
      generateQuestionRequestSchema.safeParse({ material: "too short" }).success
    ).toBe(false);
    const valid = generateQuestionRequestSchema.safeParse({
      material: sampleMaterial,
      count: 4,
      questionType: "single",
    });
    expect(valid.success).toBe(true);
  });

  it("includes requested count, topic, and material in prompt", () => {
    const prompt = buildGeminiPrompt({
      material: sampleMaterial,
      count: 3,
      questionType: "true_false",
      topic: "Networking",
      durationSec: 30,
    });
    expect(prompt).toContain("exactly 3");
    expect(prompt).toContain("Networking");
    expect(prompt).toContain("HPACK");
    expect(prompt).toContain("true_false");
  });

  it("normalizes true/false, single, and multi questions safely", () => {
    let counter = 0;
    const idFactory = () => `q_${++counter}`;

    const tf = normalizeGeneratedQuestion(
      {
        kind: "true_false",
        topic: "HTTP",
        prompt: "HTTP/2 uses HPACK for header compression.",
        options: ["True", "False"],
        correctOptionIndices: [0],
      },
      25,
      "General",
      idFactory
    );
    expect(tf?.kind).toBe("True/False");
    expect(tf?.correctOptionIds).toEqual(["true"]);

    const single = normalizeGeneratedQuestion(
      {
        kind: "single",
        topic: "",
        prompt: "Which layer provides multiplexing in HTTP/2?",
        options: ["Option 1", "Option 2", "Option 3", "Option 4"],
        correctOptionIndices: [99], // out of range falls back safely
      },
      30,
      "Fallback",
      idFactory
    );
    expect(single?.topic).toBe("Fallback");
    expect(single?.correctOptionIds).toEqual(["opt_1"]);

    const invalid = normalizeGeneratedQuestion(
      {
        kind: "single",
        topic: "Empty",
        prompt: "Bad question",
        options: ["Only one", "   "],
        correctOptionIndices: [0],
      },
      30,
      "General",
      idFactory
    );
    expect(invalid).toBeNull();
  });

  it("parses valid and rejects malformed Gemini JSON payloads", () => {
    expect(parseGeminiPayload("", { durationSec: 30 }).ok).toBe(false);
    expect(parseGeminiPayload("{broken", { durationSec: 30 }).ok).toBe(false);
    expect(parseGeminiPayload("{\"wrong\":1}", { durationSec: 30 }).ok).toBe(
      false
    );

    const ok = parseGeminiPayload(
      JSON.stringify({
        questions: [
          {
            kind: "multi",
            topic: "HTTP/2",
            prompt: "Which features are in HTTP/2?",
            options: ["Binary framing", "HPACK", "Multiplexing", "UDP only"],
            correctOptionIndices: [0, 1, 2],
          },
        ],
      }),
      { durationSec: 45, idFactory: () => "q_test" }
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.questions[0].correctOptionIds).toEqual([
        "opt_1",
        "opt_2",
        "opt_3",
      ]);
      expect(ok.questions[0].durationSec).toBe(45);
    }
  });
});

describe("gemini-client service", () => {
  it("returns 503 when GEMINI_API_KEY is missing", async () => {
    const res = await generateQuestionsWithGemini(
      {
        material: sampleMaterial,
        count: 2,
        questionType: "mixed",
        durationSec: 30,
      },
      { apiKey: "" }
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(503);
  });

  it("sends x-goog-api-key header and returns normalized questions", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      questions: [
                        {
                          kind: "single",
                          topic: "HTTP/2",
                          prompt: "What compresses headers in HTTP/2?",
                          options: ["HPACK", "GZIP", "TLS", "QUIC"],
                          correctOptionIndices: [0],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await generateQuestionsWithGemini(
      {
        material: sampleMaterial,
        count: 1,
        questionType: "single",
        durationSec: 30,
      },
      {
        apiKey: "test-key",
        model: "gemini-3.5-flash-lite",
        fetchFn: mockFetch,
        idFactory: () => "q_1",
      }
    );

    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledOnce();
    const [, init] = mockFetch.mock.calls[0];
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "test-key"
    );
    if (res.ok) {
      expect(res.model).toBe("gemini-3.5-flash-lite");
      expect(res.questions).toHaveLength(1);
    }
  });

  it("maps 429 and network errors cleanly", async () => {
    const rateLimited = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "Quota exceeded" } }), {
        status: 429,
      })
    );
    const res429 = await generateQuestionsWithGemini(
      { material: sampleMaterial, count: 1, questionType: "mixed", durationSec: 30 },
      { apiKey: "test-key", fetchFn: rateLimited }
    );
    expect(res429.ok).toBe(false);
    if (!res429.ok) expect(res429.status).toBe(429);

    const failing = vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));
    const resErr = await generateQuestionsWithGemini(
      { material: sampleMaterial, count: 1, questionType: "mixed", durationSec: 30 },
      { apiKey: "test-key", fetchFn: failing }
    );
    expect(resErr.ok).toBe(false);
    if (!resErr.ok) expect(resErr.status).toBe(502);
  });
});
