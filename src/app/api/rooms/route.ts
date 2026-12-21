import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";
import { parseRoomCode } from "@/domain/room-code";
import { allocateExactPoints } from "@/domain/scoring";
import { hashSecretWithSalt, sha256Hex } from "@/server/crypto";

const optionSchema = z.union([
  z.string().trim().min(1).max(500),
  z.object({
    id: z.string().trim().min(1).max(64),
    label: z.string().trim().min(1).max(500),
  }),
]);

const questionInputSchema = z.object({
  kind: z.enum(["true_false", "single", "multi"]),
  topic: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(2000),
  options: z.array(optionSchema).min(2).max(8),
  correctOptionIds: z.array(z.string().trim().min(1)).min(1),
  multiGrading: z.enum(["partial", "strict"]).default("partial"),
  durationSec: z.number().int().min(5).max(600).optional(),
});

const createRoomSchema = z.object({
  roomCode: z.string().trim().min(5).max(80),
  passcode: z.string().min(4).max(128),
  maxPoints: z.number().positive().max(10000),
  perQuestionSeconds: z.number().int().min(5).max(600).default(30),
  forfeitGraceSeconds: z.number().int().min(3).max(15).default(4),
  allowLateJoin: z.boolean().default(true),
  questions: z.array(questionInputSchema).min(1).max(200),
});

export async function POST(req: Request) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createRoomSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const codeCheck = parseRoomCode(data.roomCode);
  if (!codeCheck.ok) {
    return NextResponse.json({ error: codeCheck.reason }, { status: 400 });
  }

  const allocation = allocateExactPoints(data.maxPoints, data.questions.length);
  if (!allocation.ok) {
    return NextResponse.json(
      {
        error:
          "maxPoints must divide evenly across questions using a terminating decimal (e.g., 10 across 10)",
      },
      { status: 400 }
    );
  }

  const existing = await db
    .select({ id: rooms.id })
    .from(rooms)
    .where(eq(rooms.code, codeCheck.value.code))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json(
      { error: "A room with that code already exists" },
      { status: 409 }
    );
  }

  const monitorPasscodeHash = hashSecretWithSalt(data.passcode);
  const perQuestionPoints = allocation.perQuestion;

  try {
    const created = await db.transaction(async (tx) => {
      const [room] = await tx
        .insert(rooms)
        .values({
          code: codeCheck.value.code,
          monitorPasscodeHash,
          maxPoints: data.maxPoints,
          status: "draft",
        })
        .returning({ id: rooms.id, code: rooms.code, status: rooms.status });

      const questionRows = data.questions.map((q, idx) => {
        const formattedOptions = q.options.map((opt, optIdx) =>
          typeof opt === "string"
            ? { id: `opt_${optIdx + 1}`, label: opt }
            : opt
        );

        return {
          roomId: room.id,
          orderIndex: idx + 1,
          kind: q.kind,
          topic: q.topic,
          stem: q.prompt,
          stemHash: sha256Hex(q.prompt),
          options: formattedOptions,
          correctOptionIds: q.correctOptionIds,
          points: String(perQuestionPoints),
          durationSec: q.durationSec ?? data.perQuestionSeconds,
        };
      });

      await tx.insert(questions).values(questionRows);

      await tx.insert(roomAuditEvents).values({
        roomId: room.id,
        eventType: "room_created",
        studentIdNormalized: null,
        metadata: {
          code: room.code,
          questionCount: data.questions.length,
          perQuestionPoints: allocation.formatted,
          perQuestionSeconds: data.perQuestionSeconds,
          forfeitGraceSeconds: data.forfeitGraceSeconds,
          allowLateJoin: data.allowLateJoin,
        },
      });

      return room;
    });

    return NextResponse.json(
      {
        room: created,
        perQuestionPoints: allocation.formatted,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/rooms failed:", err);
    return NextResponse.json({ error: "Failed to create room" }, { status: 500 });
  }
}