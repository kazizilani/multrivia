// src/app/api/submissions/route.ts
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";

const LEASE_COOKIE_NAME = "multrivia_lease";
const CLOSED_STATUSES = new Set(["expired", "ended", "closed", "archived"]);

const submissionSchema = z.object({
  questionId: z.string().trim().min(1).max(128),
  selectedOptionIds: z.array(z.string().trim().min(1)).min(1).max(8),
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

function verifyLeaseToken(token: string | undefined): LeaseCookiePayload | null {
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

function normalizeIds(ids: string[]): string[] {
  return [...new Set(ids)].sort();
}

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

  if (CLOSED_STATUSES.has(room.status)) {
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

  const expectedIds = normalizeIds(
    Array.isArray(question.correctOptionIds)
      ? (question.correctOptionIds as string[])
      : []
  );
  const submittedIds = normalizeIds(parsed.data.selectedOptionIds);

  const isCorrect =
    expectedIds.length > 0 &&
    expectedIds.length === submittedIds.length &&
    expectedIds.every((id, idx) => id === submittedIds[idx]);

  const awardedPoints = isCorrect ? Number(question.points ?? 0) : 0;

  await db.insert(roomAuditEvents).values({
    roomId: room.id,
    eventType: "answer_submitted",
    studentIdNormalized: lease.participantId,
    metadata: {
      code: room.code,
      questionId: question.id,
      selectedOptionIds: submittedIds,
      isCorrect,
      awardedPoints,
    },
  });

  return NextResponse.json({
    ok: true,
    roomId: room.id,
    questionId: question.id,
    isCorrect,
    awardedPoints,
  });
}