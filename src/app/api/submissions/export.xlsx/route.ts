// src/app/api/monitor/[code]/export.xlsx/route.ts
import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import * as XLSX from "xlsx";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";
import { parseRoomCode } from "@/domain/room-code";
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

  const workbook = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet([
    {
      roomId: room.id,
      code: room.code,
      status: room.status,
      maxPoints: room.maxPoints,
      questionCount: roomQuestions.length,
      auditEventCount: auditRows.length,
      exportedAt: new Date().toISOString(),
    },
  ]);
  XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

  const questionSheet = XLSX.utils.json_to_sheet(
    roomQuestions.map((q) => ({
      order: q.orderIndex,
      id: q.id,
      kind: q.kind,
      topic: q.topic,
      stem: q.stem,
      points: q.points,
      durationSec: q.durationSec,
    }))
  );
  XLSX.utils.book_append_sheet(workbook, questionSheet, "Questions");

  const scoreMap = new Map<
    string,
    {
      participantId: string;
      submissions: number;
      correct: number;
      points: number;
      lastEventAt: string;
    }
  >();

  for (const ev of auditRows) {
    if (!ev.studentIdNormalized) continue;
    const entry = scoreMap.get(ev.studentIdNormalized) ?? {
      participantId: ev.studentIdNormalized,
      submissions: 0,
      correct: 0,
      points: 0,
      lastEventAt: new Date(ev.createdAt).toISOString(),
    };

    if (ev.eventType === "answer_submitted") {
      const meta = (ev.metadata ?? {}) as {
        isCorrect?: unknown;
        awardedPoints?: unknown;
      };
      entry.submissions += 1;
      if (meta.isCorrect === true) entry.correct += 1;
      if (typeof meta.awardedPoints === "number") {
        entry.points += meta.awardedPoints;
      }
    }

    scoreMap.set(ev.studentIdNormalized, entry);
  }

  const ledgerSheet = XLSX.utils.json_to_sheet(
    Array.from(scoreMap.values()).sort((a, b) => b.points - a.points)
  );
  XLSX.utils.book_append_sheet(workbook, ledgerSheet, "Ledger");

  const auditSheet = XLSX.utils.json_to_sheet(
    auditRows.map((ev) => ({
      id: ev.id,
      eventType: ev.eventType,
      participantOrStudentId: ev.studentIdNormalized ?? "",
      timestamp: new Date(ev.createdAt).toISOString(),
      metadata: JSON.stringify(ev.metadata ?? {}),
    }))
  );
  XLSX.utils.book_append_sheet(workbook, auditSheet, "AuditLog");

  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  const safeCode = room.code.replace(/[^a-z0-9-]/gi, "_");

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="multrivia-${safeCode}-ledger.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}