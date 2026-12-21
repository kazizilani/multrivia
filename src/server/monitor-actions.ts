// src/server/monitor-actions.ts
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roomAuditEvents, rooms } from "@/db/schema";
import { parseRoomCode } from "@/domain/room-code";
import { authorizeMonitorByCode } from "@/server/monitor-auth";

export type MonitorAction = "start" | "advance" | "close";

const TERMINAL_STATUSES = new Set(["expired", "ended", "closed", "archived"]);

export async function runMonitorAction(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
  action: MonitorAction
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

  let body: { questionIndex?: number; reason?: string } = {};
  try {
    const raw = await req.json();
    if (raw && typeof raw === "object") {
      body = raw as { questionIndex?: number; reason?: string };
    }
  } catch {
    // Empty body is allowed for start/close/advance.
  }

  const result = await db.transaction(async (tx) => {
    const [room] = await tx
      .select({
        id: rooms.id,
        code: rooms.code,
        status: rooms.status,
      })
      .from(rooms)
      .where(eq(rooms.id, auth.room.id))
      .limit(1);

    if (!room) {
      return { ok: false as const, status: 404, error: "Lobby not found." };
    }

    if (TERMINAL_STATUSES.has(room.status) && action !== "close") {
      return {
        ok: false as const,
        status: 409,
        error: `Cannot ${action} a lobby in '${room.status}' state.`,
      };
    }

    let nextStatus = room.status;
    let eventType = "monitor_action";

    if (action === "start") {
      nextStatus = "live";
      eventType = "room_started";
    } else if (action === "advance") {
      nextStatus = room.status === "draft" ? "live" : room.status;
      eventType = "question_advanced";
    } else if (action === "close") {
      nextStatus = "closed";
      eventType = "room_closed";
    }

    if (nextStatus !== room.status) {
      await tx
        .update(rooms)
        .set({ status: nextStatus })
        .where(eq(rooms.id, room.id));
    }

    await tx.insert(roomAuditEvents).values({
      roomId: room.id,
      eventType,
      studentIdNormalized: null,
      metadata: {
        code: room.code,
        previousStatus: room.status,
        nextStatus,
        questionIndex: body.questionIndex ?? null,
        reason: body.reason ?? null,
      },
    });

    return {
      ok: true as const,
      room: {
        id: room.id,
        code: room.code,
        status: nextStatus,
      },
      eventType,
    };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}