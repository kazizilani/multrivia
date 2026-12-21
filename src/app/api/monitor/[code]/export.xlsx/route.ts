import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";
import { buildItemAnalysis, type DiagnosticAnswerRow } from "@/domain/diagnostics";
import { parseRoomCode } from "@/domain/room-code";
import type { QuestionKind } from "@/domain/scoring";
import {
  buildRoomWorkbookBuffer,
  type AuditRecord,
  type TelemetryAnswerRecord,
} from "@/domain/spreadsheet";
import { authorizeMonitorByCode } from "@/server/monitor-auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await context.params;
  const codeCheck = parseRoomCode(rawCode);
  if (!codeCheck.ok) {
    return NextResponse.json({ error: codeCheck.reason }, { status: 400 });
  }

  const auth = await authorizeMonitorByCode(codeCheck.value.code);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  const [room] = await db
    .select({
      id: rooms.id,
      code: rooms.code,
      status: rooms.status,
      maxPoints: rooms.maxPoints,
      createdAt: rooms.createdAt,
    })
    .from(rooms)
    .where(eq(rooms.id, auth.room.id))
    .limit(1);

  if (!room) {
    return NextResponse.json({ error: "Lobby not found." }, { status: 404 });
  }

  const [roomQuestions, auditRows] = await Promise.all([
    db
      .select({
        id: questions.id,
        orderIndex: questions.orderIndex,
        kind: questions.kind,
        topic: questions.topic,
        stem: questions.stem,
        points: questions.points,
        durationSec: questions.durationSec,
      })
      .from(questions)
      .where(eq(questions.roomId, room.id))
      .orderBy(asc(questions.orderIndex)),
    db
      .select({
        id: roomAuditEvents.id,
        eventType: roomAuditEvents.eventType,
        studentIdNormalized: roomAuditEvents.studentIdNormalized,
        metadata: roomAuditEvents.metadata,
        createdAt: roomAuditEvents.createdAt,
      })
      .from(roomAuditEvents)
      .where(eq(roomAuditEvents.roomId, room.id))
      .orderBy(desc(roomAuditEvents.createdAt)),
  ]);

  const questionById = new Map(roomQuestions.map((q) => [q.id, q]));
  const uniqueParticipants = new Set<string>();
  const telemetry: TelemetryAnswerRecord[] = [];
  const diagnosticRows: DiagnosticAnswerRow[] = [];

  for (const ev of auditRows) {
    if (ev.studentIdNormalized) {
      uniqueParticipants.add(ev.studentIdNormalized);
    }
    if (ev.eventType !== "answer_submitted") continue;

    const meta = (ev.metadata ?? {}) as {
      questionId?: unknown;
      awardedPoints?: unknown;
      responseMs?: unknown;
    };
    const questionId =
      typeof meta.questionId === "string" ? meta.questionId : null;
    if (!questionId) continue;

    const q = questionById.get(questionId);
    if (!q) continue;

    const earnedPoints =
      typeof meta.awardedPoints === "number" ? meta.awardedPoints : 0;
    const responseMs =
      typeof meta.responseMs === "number" ? meta.responseMs : null;

    telemetry.push({
      studentId: ev.studentIdNormalized ?? "unknown",
      joinedLate: false,
      conflictCount: 0,
      forfeitedCount: 0,
      questionOrder: q.orderIndex,
      topic: q.topic,
      status: "answered",
      responseMs,
      earnedPoints,
    });

    diagnosticRows.push({
      questionId: q.id,
      orderIndex: q.orderIndex,
      kind: q.kind as QuestionKind,
      topic: q.topic,
      status: "answered",
      earnedPoints,
      maxPoints: Number(q.points ?? 0),
      responseMs,
    });
  }

  const audit: AuditRecord[] = auditRows.map((ev) => ({
    createdAtIso: ev.createdAt.toISOString(),
    eventType: ev.eventType,
    studentId: ev.studentIdNormalized,
    detail: JSON.stringify(ev.metadata ?? {}),
  }));

  const buffer = await buildRoomWorkbookBuffer({
    roomCode: room.code,
    maxPoints: room.maxPoints,
    participantCount: uniqueParticipants.size,
    telemetry,
    items: buildItemAnalysis(diagnosticRows),
    audit,
  });

  const safeCode = room.code.replace(/[^a-z0-9-]/gi, "_");

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="multrivia-${safeCode}-ledger.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
