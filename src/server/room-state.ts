import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";

export interface ParticipantEntry {
  studentId: string;
  displayName: string;
  participantId: string | null;
  joinedAt: string;
}

export interface JoinEventRow {
  studentIdNormalized: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export function buildParticipantRoster(
  events: JoinEventRow[]
): ParticipantEntry[] {
  const participantMap = new Map<string, ParticipantEntry>();

  for (const ev of events) {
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

    const existing = participantMap.get(ev.studentIdNormalized);
    if (!existing) {
      participantMap.set(ev.studentIdNormalized, {
        studentId: ev.studentIdNormalized,
        displayName,
        participantId,
        joinedAt: ev.createdAt.toISOString(),
      });
    } else {
      existing.displayName = displayName;
      if (participantId) existing.participantId = participantId;
    }
  }

  return Array.from(participantMap.values());
}

export async function getRoomStateSnapshot(roomCode: string) {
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
    .where(eq(rooms.code, roomCode))
    .limit(1);

  if (!room) return null;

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

  return {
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
    participants: buildParticipantRoster(joinEvents),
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
  };
}
