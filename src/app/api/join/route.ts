import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { roomAuditEvents, rooms } from "@/db/schema";
import { isTerminalStatus } from "@/domain/lobby";
import { parseRoomCode } from "@/domain/room-code";
import {
  LEASE_COOKIE_NAME,
  LEASE_TTL_MS,
  deriveParticipantId,
  signLeaseToken,
  verifyLeaseToken,
} from "@/server/lease-auth";

const joinSchema = z.object({
  roomCode: z.string().trim().min(3).max(80),
  studentId: z.string().trim().min(2).max(64),
  displayName: z.string().trim().min(1).max(80).optional(),
});

export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = joinSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a valid lobby code and participant ID." },
      { status: 400 }
    );
  }

  const codeCheck = parseRoomCode(parsed.data.roomCode);
  if (!codeCheck.ok) {
    return NextResponse.json({ error: codeCheck.reason }, { status: 400 });
  }

  const normalizedStudentId = parsed.data.studentId.toLowerCase();
  const displayName = parsed.data.displayName ?? parsed.data.studentId;

  const [room] = await db
    .select({
      id: rooms.id,
      code: rooms.code,
      status: rooms.status,
    })
    .from(rooms)
    .where(eq(rooms.code, codeCheck.value.code))
    .limit(1);

  if (!room) {
    return NextResponse.json({ error: "Lobby not found." }, { status: 404 });
  }

  if (isTerminalStatus(room.status)) {
    return NextResponse.json(
      { error: "This lobby has ended. Ask your host for a new code." },
      { status: 410 }
    );
  }

  const priorLease = verifyLeaseToken(req.cookies.get(LEASE_COOKIE_NAME)?.value);
  const recycledMismatch = priorLease !== null && priorLease.roomId !== room.id;
  const participantId = deriveParticipantId(room.id, normalizedStudentId);

  await db.insert(roomAuditEvents).values({
    roomId: room.id,
    eventType: recycledMismatch
      ? "participant_rejoined_recycled"
      : "participant_joined",
    studentIdNormalized: normalizedStudentId,
    metadata: {
      code: room.code,
      displayName,
      participantId,
      clearedStaleLease: recycledMismatch,
    },
  });

  const leaseToken = signLeaseToken({
    roomId: room.id,
    code: room.code,
    participantId,
  });

  const res = NextResponse.json({
    roomId: room.id,
    code: room.code,
    participantId,
    recycledLeaseRotated: recycledMismatch,
  });

  res.cookies.set(LEASE_COOKIE_NAME, leaseToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(LEASE_TTL_MS / 1000),
  });

  return res;
}
