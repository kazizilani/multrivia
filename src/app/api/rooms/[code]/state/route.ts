import { NextRequest, NextResponse } from "next/server";
import { parseRoomCode } from "@/domain/room-code";
import { getRoomStateSnapshot } from "@/server/room-state";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await context.params;
  const codeCheck = parseRoomCode(rawCode);
  if (!codeCheck.ok) {
    return NextResponse.json({ error: codeCheck.reason }, { status: 400 });
  }

  const snapshot = await getRoomStateSnapshot(codeCheck.value.code);
  if (!snapshot) {
    return NextResponse.json({ error: "Lobby not found." }, { status: 404 });
  }

  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store" },
  });
}
