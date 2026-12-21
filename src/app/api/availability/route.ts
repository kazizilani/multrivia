import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms } from "@/db/schema";

const REUSABLE_STATUSES = new Set(["expired", "archived", "closed", "ended"]);

export async function GET(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get("code") ?? "")
    .trim()
    .toLowerCase();

  if (code.length < 3) {
    return NextResponse.json({ state: "available" });
  }

  const [existing] = await db
    .select({
      id: rooms.id,
      status: rooms.status,
    })
    .from(rooms)
    .where(eq(rooms.code, code))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ state: "available" });
  }

  if (REUSABLE_STATUSES.has(existing.status)) {
    return NextResponse.json({
      state: "reusable",
      expiredRoomId: existing.id,
    });
  }

  return NextResponse.json({ state: "taken" });
}