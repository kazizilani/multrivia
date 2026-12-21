// src/app/api/monitor/[code]/advance/route.ts
import { NextRequest } from "next/server";
import { runMonitorAction } from "@/server/monitor-actions";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  return runMonitorAction(req, context, "advance");
}