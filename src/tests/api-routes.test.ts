import { describe, expect, it, vi } from "vitest";
import { cn } from "../lib/utils";
import { POST as generateQuestionsPost } from "../app/api/questions/generate/route";

vi.mock("../server/gemini-client", () => ({
  generateQuestionsWithGemini: vi.fn(async () => ({
    ok: true as const,
    model: "gemini-3.5-flash-lite",
    questions: [
      {
        id: "q_mock",
        kind: "Single Choice" as const,
        topic: "Testing",
        prompt: "What does HTTP 200 indicate?",
        options: [
          { id: "opt_1", label: "OK" },
          { id: "opt_2", label: "Not Found" },
        ],
        correctOptionIds: ["opt_1"],
        multiGrading: "Partial Credit" as const,
        durationSec: 30,
      },
    ],
  })),
}));

describe("lib/utils cn", () => {
  it("merges conditional tailwind classes cleanly", () => {
    expect(cn("px-2 py-1", false && "hidden", "px-4")).toBe("py-1 px-4");
  });
});

describe("POST /api/questions/generate", () => {
  it("rejects malformed JSON bodies with 400", async () => {
    const req = new Request("http://localhost/api/questions/generate", {
      method: "POST",
      body: "{bad",
      headers: { "Content-Type": "application/json" },
    });
    const res = await generateQuestionsPost(req);
    expect(res.status).toBe(400);
  });

  it("rejects short material with 400", async () => {
    const req = new Request("http://localhost/api/questions/generate", {
      method: "POST",
      body: JSON.stringify({ material: "Too short" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await generateQuestionsPost(req);
    expect(res.status).toBe(400);
  });

  it("returns generated questions on valid request", async () => {
    const req = new Request("http://localhost/api/questions/generate", {
      method: "POST",
      body: JSON.stringify({
        material:
          "HTTP status code 200 OK indicates that a client request has succeeded and the server returned the expected payload.",
        count: 1,
        questionType: "single",
      }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await generateQuestionsPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.model).toBe("gemini-3.5-flash-lite");
    expect(json.questions).toHaveLength(1);
    expect(json.questions[0].prompt).toBe("What does HTTP 200 indicate?");
  });
});
