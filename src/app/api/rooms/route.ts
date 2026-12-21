import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";
import { parseRoomCode } from "@/domain/room-code";
import { allocateExactPoints } from "@/domain/scoring";
import { hashSecretWithSalt, sha256Hex } from "@/server/crypto";

const REUSABLE_ROOM_STATUSES = new Set(["expired", "ended", "closed", "archived"]);

const optionSchema = z.union([
  z.string().trim().min(1).max(500),
  z.object({
    id: z.string().trim().min(1).max(64),
    label: z.string().trim().min(1).max(500),
  }),
]);

const questionKindSchema = z
  .enum(["true_false", "single", "multi", "True/False", "Single Choice", "Multi Select"])
  .transform((val): "true_false" | "single" | "multi" => {
    if (val === "True/False" || val === "true_false") return "true_false";
    if (val === "Multi Select" || val === "multi") return "multi";
    return "single";
  });

const multiGradingSchema = z
  .enum(["partial", "strict", "Partial Credit", "All-or-Nothing"])
  .default("partial")
  .transform((val): "partial" | "strict" =>
    val === "All-or-Nothing" || val === "strict" ? "strict" : "partial"
  );

const questionInputSchema = z.object({
  kind: questionKindSchema,
  topic: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(2000),
  options: z.array(optionSchema).min(2).max(8),
  correctOptionIds: z.array(z.string().trim().min(1)).min(1),
  multiGrading: multiGradingSchema,
  durationSec: z.number().int().min(5).max(600).optional(),
});

const createRoomSchema = z.object({
  roomCode: z.string().trim().min(3).max(80),
  recycleExpired: z.boolean().default(true),
  passcode: z.string().min(4).max(128),
  maxPoints: z.number().positive().max(10000),
  perQuestionSeconds: z.number().int().min(5).max(600).default(30),
  forfeitGraceSeconds: z.number().int().min(3).max(15).default(4),
  allowLateJoin: z.boolean().default(true),
  antiCheatMode: z.enum(["strict", "standard"]).optional(),
  scheduledStartAt: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Invalid scheduled start time",
    })
    .nullable()
    .optional(),
  questions: z.array(questionInputSchema).min(1).max(200),
});

function getPgErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const record = err as { code?: string; cause?: { code?: string } };
  return record.code ?? record.cause?.code;
}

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

  const monitorPasscodeHash = hashSecretWithSalt(data.passcode);
  const perQuestionPoints = allocation.perQuestion;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: rooms.id, status: rooms.status })
        .from(rooms)
        .where(eq(rooms.code, codeCheck.value.code))
        .limit(1);

      let recycled = false;
      let previousRoomId: string | null = null;

      if (existing) {
        if (REUSABLE_ROOM_STATUSES.has(existing.status) && data.recycleExpired) {
          previousRoomId = existing.id;
          // If your schema lacks ON DELETE CASCADE on child tables, delete them here first.
          await tx.delete(rooms).where(eq(rooms.id, existing.id));
          recycled = true;
        } else {
          return { conflict: true as const };
        }
      }

      const scheduledStartAt = data.scheduledStartAt
        ? new Date(data.scheduledStartAt)
        : null;

      const [room] = await tx
        .insert(rooms)
        .values({
          code: codeCheck.value.code,
          monitorPasscodeHash,
          maxPoints: data.maxPoints,
          status: "lobby",
          scheduledStartAt,
        })
        .returning({
          id: rooms.id,
          code: rooms.code,
          status: rooms.status,
          scheduledStartAt: rooms.scheduledStartAt,
        });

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

      if (recycled && previousRoomId) {
        await tx.insert(roomAuditEvents).values({
          roomId: room.id,
          eventType: "room_recycled",
          studentIdNormalized: null,
          metadata: {
            code: room.code,
            previousRoomId,
            previousStatus: existing?.status ?? "expired",
          },
        });
      }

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
          antiCheatMode: data.antiCheatMode ?? "strict",
          recycled,
        },
      });

      return { conflict: false as const, room, recycled };
    });

    if (result.conflict) {
      return NextResponse.json(
        { error: "A room with that code already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        room: result.room,
        perQuestionPoints: allocation.formatted,
        recycled: result.recycled,
      },
      { status: 201 }
    );
  } catch (err) {
    if (getPgErrorCode(err) === "23505") {
      return NextResponse.json(
        { error: "A room with that code already exists" },
        { status: 409 }
      );
    }
    console.error("POST /api/rooms failed:", err);
    return NextResponse.json({ error: "Failed to create room" }, { status: 500 });
  }
}