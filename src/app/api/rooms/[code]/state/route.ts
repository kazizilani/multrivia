// src/app/api/rooms/[code]/state/route.ts
import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";
import { parseRoomCode } from "@/domain/room-code";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await context.params;
  const codeCheck = parseRoomCode(rawCode);
  if (!codeCheck.ok) {
    return NextResponse.json({ error: codeCheck.reason }, { status: 400 });
  }

  const [room] = await db
    .select({
      id: rooms.id,
      code: rooms.code,
      status: rooms.status,
      maxPoints: rooms.maxPoints,
      scheduledStartAt: rooms.scheduledStartAt,
      createdAt: rooms.createdAt,
    })
    .from(rooms)
    .where(eq(rooms.code, codeCheck.value.code))
    .limit(1);

  if (!room) {
    return NextResponse.json({ error: "Lobby not found." }, { status: 404 });
  }

  const [roomQuestions, joinEvents] = await Promise.all([
    db
      .select({
        id: questions.id,
        orderIndex: questions.orderIndex,
        kind: questions.kind,
        topic: questions.topic,
        stem: questions.stem,
        options: questions.options,
        points: questions.points,
        durationSec: questions.durationSec,
      })
      .from(questions)
      .where(eq(questions.roomId, room.id))
      .orderBy(asc(questions.orderIndex)),
    db
      .select({
        studentIdNormalized: roomAuditEvents.studentIdNormalized,
        metadata: roomAuditEvents.metadata,
        createdAt: roomAuditEvents.createdAt,
      })
      .from(roomAuditEvents)
      .where(
        and(
          eq(roomAuditEvents.roomId, room.id),
          inArray(roomAuditEvents.eventType, [
            "participant_joined",
            "participant_rejoined_recycled",
          ])
        )
      )
      .orderBy(asc(roomAuditEvents.createdAt)),
  ]);

  const participantMap = new Map<
    string,
    {
      studentId: string;
      displayName: string;
      participantId: string | null;
      joinedAt: string;
    }
  >();

  for (const ev of joinEvents) {
    if (!ev.studentIdNormalized) continue;
    const meta = (ev.metadata ?? {}) as {
      displayName?: unknown;
      participantId?: unknown;
    };
    const displayName =
      typeof meta.displayName === "string" && meta.displayName.trim()
        ? meta.displayName.trim()
        : ev.studentIdNormalized;
    const participantId =
      typeof meta.participantId === "string" ? meta.participantId : null;

    if (!participantMap.has(ev.studentIdNormalized)) {
      participantMap.set(ev.studentIdNormalized, {
        studentId: ev.studentIdNormalized,
        displayName,
        participantId,
        joinedAt: ev.createdAt.toISOString(),
      });
    } else {
      const existing = participantMap.get(ev.studentIdNormalized)!;
      existing.displayName = displayName;
      if (participantId) existing.participantId = participantId;
    }
  }

  return NextResponse.json(
    {
      room: {
        id: room.id,
        code: room.code,
        status: room.status,
        maxPoints: room.maxPoints,
        scheduledStartAt: room.scheduledStartAt
          ? room.scheduledStartAt.toISOString()
          : null,
        createdAt: room.createdAt.toISOString(),
      },
      serverTime: new Date().toISOString(),
      participants: Array.from(participantMap.values()),
      questions: roomQuestions.map((q) => ({
        id: q.id,
        orderIndex: q.orderIndex,
        kind: q.kind,
        topic: q.topic,
        stem: q.stem,
        points: q.points,
        durationSec: q.durationSec,
        options:
          Array.isArray(q.options) && q.options.length > 0
            ? q.options
            : q.kind === "true_false"
              ? [
                  { id: "true", label: "True" },
                  { id: "false", label: "False" },
                ]
              : [],
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}