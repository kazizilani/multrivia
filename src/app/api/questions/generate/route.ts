import { NextResponse } from "next/server";
import { generateQuestionRequestSchema } from "@/domain/gemini-questions";
import { generateQuestionsWithGemini } from "@/server/gemini-client";

export async function POST(req: Request) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = generateQuestionRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid generation parameters.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const result = await generateQuestionsWithGemini(parsed.data);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({
    model: result.model,
    questions: result.questions,
  });
}
