// src/app/api/monitor/[code]/auth/route.ts
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { roomAuditEvents, rooms } from "@/db/schema";
import { parseRoomCode } from "@/domain/room-code";
import {
  authorizeMonitorByCode,
  monitorCookieName,
  signMonitorSessionToken,
} from "@/server/monitor-auth";

const authBodySchema = z.object({
  passcode: z.string().min(1).max(128),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = authBodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter the dashboard passcode to unlock this lobby." },
      { status: 400 }
    );
  }

  const { code: rawCode } = await context.params;
  const codeCheck = parseRoomCode(rawCode);
  if (!codeCheck.ok) {
    return NextResponse.json({ error: codeCheck.reason }, { status: 400 });
  }

  const auth = await authorizeMonitorByCode(
    codeCheck.value.code,
    parsed.data.passcode
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.status });
  }

  const [room] = await db
    .select({
      id: rooms.id,
      code: rooms.code,
      status: rooms.status,
      monitorPasscodeHash: rooms.monitorPasscodeHash,
    })
    .from(rooms)
    .where(eq(rooms.id, auth.room.id))
    .limit(1);

  if (!room?.monitorPasscodeHash) {
    return NextResponse.json(
      { error: "Monitor passcode is not configured for this lobby." },
      { status: 409 }
    );
  }

  const token = signMonitorSessionToken({
    roomId: room.id,
    code: room.code,
    monitorPasscodeHash: room.monitorPasscodeHash,
  });

  await db.insert(roomAuditEvents).values({
    roomId: room.id,
    eventType: "monitor_authenticated",
    studentIdNormalized: null,
    metadata: { code: room.code },
  });

  const res = NextResponse.json({
    ok: true,
    room: {
      id: room.id,
      code: room.code,
      status: room.status,
    },
  });

  const cookieName = monitorCookieName(room.id);
  res.cookies.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  // Drop stale multrivia_monitor_* cookies from any prior recycled room instance.
  for (const cookie of req.cookies.getAll()) {
    if (
      cookie.name.startsWith("multrivia_monitor_") &&
      cookie.name !== cookieName
    ) {
      res.cookies.set(cookie.name, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
      });
    }
  }

  return res;
}
