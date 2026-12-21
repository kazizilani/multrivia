import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";
import { isTerminalStatus } from "@/domain/lobby";
import {
  gradeQuestion,
  type MultiGradingMode,
  type QuestionKind,
} from "@/domain/scoring";
import { LEASE_COOKIE_NAME, verifyLeaseToken } from "@/server/lease-auth";

const submissionSchema = z.object({
  questionId: z.string().trim().min(1).max(128),
  selectedOptionIds: z.array(z.string().trim().min(1)).min(1).max(8),
});

export async function POST(req: NextRequest) {
  const lease = verifyLeaseToken(req.cookies.get(LEASE_COOKIE_NAME)?.value);
  if (!lease) {
    return NextResponse.json(
      { error: "Participant lease missing or expired. Rejoin the lobby." },
      { status: 401 }
    );
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = submissionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Select at least one option before submitting." },
      { status: 400 }
    );
  }

  const [room] = await db
    .select({
      id: rooms.id,
      code: rooms.code,
      status: rooms.status,
      multiGrading: rooms.multiGrading,
    })
    .from(rooms)
    .where(eq(rooms.id, lease.roomId))
    .limit(1);

  if (!room) {
    return NextResponse.json(
      { error: "Lobby no longer exists. Rejoin with a current code." },
      { status: 410 }
    );
  }

  if (isTerminalStatus(room.status)) {
    return NextResponse.json(
      { error: "This lobby is closed for submissions." },
      { status: 409 }
    );
  }

  const [question] = await db
    .select({
      id: questions.id,
      roomId: questions.roomId,
      kind: questions.kind,
      points: questions.points,
      correctOptionIds: questions.correctOptionIds,
    })
    .from(questions)
    .where(
      and(
        eq(questions.id, parsed.data.questionId),
        eq(questions.roomId, room.id)
      )
    )
    .limit(1);

  if (!question) {
    return NextResponse.json(
      { error: "Question not found in this lobby." },
      { status: 404 }
    );
  }

  const expectedIds = Array.isArray(question.correctOptionIds)
    ? question.correctOptionIds
    : [];
  const submittedIds = [...new Set(parsed.data.selectedOptionIds)].sort();

  const grade = gradeQuestion({
    kind: question.kind as QuestionKind,
    status: "answered",
    selectedOptionIds: submittedIds,
    correctOptionIds: expectedIds,
    points: Number(question.points ?? 0),
    multiGrading: (room.multiGrading === "strict"
      ? "strict"
      : "partial") as MultiGradingMode,
  });

  await db.insert(roomAuditEvents).values({
    roomId: room.id,
    eventType: "answer_submitted",
    studentIdNormalized: lease.participantId,
    metadata: {
      code: room.code,
      questionId: question.id,
      selectedOptionIds: submittedIds,
      isCorrect: grade.isCorrect,
      awardedPoints: grade.earnedPoints,
    },
  });

  return NextResponse.json({
    ok: true,
    roomId: room.id,
    questionId: question.id,
    isCorrect: grade.isCorrect,
    awardedPoints: grade.earnedPoints,
  });
}
