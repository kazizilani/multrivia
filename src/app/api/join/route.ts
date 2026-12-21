// src/app/api/join/route.ts
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { roomAuditEvents, rooms } from "@/db/schema";
import { parseRoomCode } from "@/domain/room-code";

const CLOSED_STATUSES = new Set(["expired", "ended", "closed", "archived"]);
const LEASE_COOKIE_NAME = "multrivia_lease";

const joinSchema = z.object({
  roomCode: z.string().trim().min(3).max(80),
  studentId: z.string().trim().min(2).max(64),
  displayName: z.string().trim().min(1).max(80).optional(),
});

interface LeaseCookiePayload {
  roomId: string;
  code: string;
  participantId: string;
  exp: number;
}

function getLeaseSecret(): string {
  const secret = process.env.LEASE_COOKIE_SECRET ?? process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("LEASE_COOKIE_SECRET (or AUTH_SECRET) must be set");
  }
  return secret;
}

function signLeaseToken(payload: LeaseCookiePayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getLeaseSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

function readLeaseToken(token: string | undefined): LeaseCookiePayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getLeaseSecret())
    .update(body)
    .digest("base64url");

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as LeaseCookiePayload;
    if (parsed.exp <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function deriveParticipantId(roomId: string, normalizedStudentId: string): string {
  return crypto
    .createHash("sha256")
    .update(`${roomId}:${normalizedStudentId}`)
    .digest("hex")
    .slice(0, 24);
}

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

  if (CLOSED_STATUSES.has(room.status)) {
    return NextResponse.json(
      { error: "This lobby has ended. Ask your host for a new code." },
      { status: 410 }
    );
  }

  const priorLease = readLeaseToken(req.cookies.get(LEASE_COOKIE_NAME)?.value);
  const recycledMismatch = priorLease !== null && priorLease.roomId !== room.id;
  const participantId = deriveParticipantId(room.id, normalizedStudentId);

  await db.insert(roomAuditEvents).values({
    roomId: room.id,
    eventType: recycledMismatch ? "participant_rejoined_recycled" : "participant_joined",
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
    exp: Date.now() + 1000 * 60 * 60 * 6,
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
    maxAge: 60 * 60 * 6,
  });

  return res;
}