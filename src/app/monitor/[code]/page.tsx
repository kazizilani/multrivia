// src/app/monitor/[code]/page.tsx
import { cookies } from "next/headers";
import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { questions, roomAuditEvents, rooms } from "@/db/schema";
import { parseRoomCode } from "@/domain/room-code";
import {
  monitorCookieName,
  verifyMonitorSessionToken,
} from "@/server/monitor-auth";
import { MultriviaMark } from "@/components/MultriviaMark";
import MonitorControlsClient from "./MonitorControlsClient";
import MonitorGateClient from "./MonitorGateClient";

export default async function MonitorPage(props: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await props.params;
  const codeCheck = parseRoomCode(rawCode);

  if (!codeCheck.ok) {
    return (
      <div className="min-h-screen bg-[#F4F4F1] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50">
        <div className="mx-auto max-w-2xl px-4 py-12">
          <div className="rounded-lg border border-zinc-900/15 bg-white p-6 dark:border-white/15 dark:bg-zinc-950">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
              Monitor Gate
            </p>
            <h1 className="mt-1 font-display text-xl font-bold">Invalid Lobby Code</h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {codeCheck.reason}
            </p>
            <Link
              href="/monitor"
              className="mt-5 inline-flex h-9 items-center rounded-sm bg-zinc-950 px-4 font-mono text-xs uppercase tracking-[0.14em] text-white dark:bg-white dark:text-black"
            >
              Back to Monitor Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const normalizedCode = codeCheck.value.code;
  const [room] = await db
    .select({
      id: rooms.id,
      code: rooms.code,
      status: rooms.status,
      maxPoints: rooms.maxPoints,
      scheduledStartAt: rooms.scheduledStartAt,
      monitorPasscodeHash: rooms.monitorPasscodeHash,
      createdAt: rooms.createdAt,
    })
    .from(rooms)
    .where(eq(rooms.code, normalizedCode))
    .limit(1);

  if (!room) {
    return (
      <div className="min-h-screen bg-[#F4F4F1] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50">
        <div className="mx-auto max-w-2xl px-4 py-12">
          <div className="rounded-lg border border-zinc-900/15 bg-white p-6 dark:border-white/15 dark:bg-zinc-950">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
              Monitor Gate
            </p>
            <h1 className="mt-1 font-display text-xl font-bold">Lobby Not Found</h1>
            <p className="mt-2 font-mono text-xs text-zinc-600 dark:text-zinc-400">
              No active record matched {normalizedCode}. If it was recycled, create or
              open the new lobby from the workbench.
            </p>
            <Link
              href="/create"
              className="mt-5 inline-flex h-9 items-center rounded-sm bg-zinc-950 px-4 font-mono text-xs uppercase tracking-[0.14em] text-white dark:bg-white dark:text-black"
            >
              Open Lobby Workbench
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const jar = await cookies();
  const cookieToken = jar.get(monitorCookieName(room.id))?.value;
  const authorized =
    Boolean(room.monitorPasscodeHash) &&
    verifyMonitorSessionToken(cookieToken, {
      id: room.id,
      code: room.code,
      monitorPasscodeHash: room.monitorPasscodeHash ?? "",
    });

  if (!authorized) {
    return (
      <div
        className="min-h-screen bg-[#F4F4F1] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50"
        style={{
          backgroundImage:
            "radial-gradient(rgba(24,24,27,0.07) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      >
        <header className="border-b border-zinc-900/10 bg-[#F4F4F1]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#09090B]/90">
          <div className="mx-auto flex h-13 max-w-5xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <MultriviaMark className="h-6 w-6 text-zinc-950 dark:text-white" />
              <span className="font-display text-sm font-bold tracking-[-0.03em]">
                Multrivia
              </span>
              <span className="border-l border-zinc-300 pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 dark:border-zinc-800">
                MONITOR LOCK
              </span>
            </div>
            <Link
              href="/monitor"
              className="font-mono text-xs text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Switch Lobby
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-lg px-4 py-12">
          <MonitorGateClient
            code={room.code}
            status={room.status}
            recycledHint={Boolean(cookieToken)}
          />
        </main>
      </div>
    );
  }

  const [roomQuestions, auditRows] = await Promise.all([
    db
      .select({
        id: questions.id,
        orderIndex: questions.orderIndex,
        kind: questions.kind,
        topic: questions.topic,
        stem: questions.stem,
        points: questions.points,
        durationSec: questions.durationSec,
      })
      .from(questions)
      .where(eq(questions.roomId, room.id))
      .orderBy(asc(questions.orderIndex)),
    db
      .select({
        id: roomAuditEvents.id,
        eventType: roomAuditEvents.eventType,
        studentIdNormalized: roomAuditEvents.studentIdNormalized,
        createdAt: roomAuditEvents.createdAt,
      })
      .from(roomAuditEvents)
      .where(eq(roomAuditEvents.roomId, room.id))
      .orderBy(desc(roomAuditEvents.createdAt))
      .limit(25),
  ]);

  const uniqueParticipants = new Set(
    auditRows
      .map((r) => r.studentIdNormalized)
      .filter((id): id is string => Boolean(id))
  );

  return (
    <div
      className="min-h-screen bg-[#F4F4F1] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50"
      style={{
        backgroundImage:
          "radial-gradient(rgba(24,24,27,0.07) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
    >
      <header className="sticky top-0 z-30 border-b border-zinc-900/10 bg-[#F4F4F1]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#09090B]/90">
        <div className="mx-auto flex h-13 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <MultriviaMark className="h-6 w-6 text-zinc-950 dark:text-white" />
            <span className="font-display text-sm font-bold tracking-[-0.03em]">
              Multrivia
            </span>
            <span className="border-l border-zinc-300 pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 dark:border-zinc-800">
              MONITOR · {room.code}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/lobby/${encodeURIComponent(room.code)}`}
              className="rounded-sm border border-zinc-900/15 bg-white px-3 py-1 font-mono text-xs uppercase tracking-wider dark:border-white/15 dark:bg-zinc-900"
            >
              Lobby View
            </Link>
            <Link
              href="/"
              className="font-mono text-xs text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Join
            </Link>
            <Link
              href="/create"
              className="font-mono text-xs text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Workbench
            </Link>
            <Link
              href="/monitor"
              className="font-mono text-xs text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Switch
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-900/15 pb-4 dark:border-white/15 lg:flex-row lg:items-end">
          <div className="space-y-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
                Room ID {room.id.slice(0, 8)}… · Status {room.status.toUpperCase()}
                {room.scheduledStartAt
                  ? ` · Start ${new Date(room.scheduledStartAt).toLocaleString()}`
                  : ""}
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
                Live Lobby Ledger
              </h1>
            </div>

            <MonitorControlsClient
              code={room.code}
              status={room.status}
              questionCount={roomQuestions.length}
            />
          </div>

          <div className="grid grid-cols-3 divide-x divide-zinc-900/10 overflow-hidden rounded-sm border border-zinc-900/15 bg-white dark:divide-white/10 dark:border-white/15 dark:bg-zinc-950">
            <div className="px-4 py-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                Questions
              </div>
              <div className="font-mono text-sm font-semibold tabular-nums">
                {roomQuestions.length}
              </div>
            </div>
            <div className="px-4 py-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                Max Pts
              </div>
              <div className="font-mono text-sm font-semibold tabular-nums">
                {room.maxPoints}
              </div>
            </div>
            <div className="px-4 py-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                Entrants
              </div>
              <div className="font-mono text-sm font-semibold tabular-nums">
                {uniqueParticipants.size}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="overflow-hidden rounded-lg border border-zinc-900/15 bg-white dark:border-white/15 dark:bg-zinc-950 lg:col-span-7">
            <div className="border-b border-zinc-900/10 bg-zinc-50/70 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-zinc-600 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-300">
              Question Ledger
            </div>
            <div className="divide-y divide-zinc-900/10 dark:divide-white/10">
              {roomQuestions.map((q) => (
                <div key={q.id} className="space-y-1 px-4 py-3">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                    <span>
                      Q{String(q.orderIndex).padStart(2, "0")} · {q.kind} · {q.topic}
                    </span>
                    <span className="tabular-nums">
                      {q.points} pts · {q.durationSec}s
                    </span>
                  </div>
                  <p className="text-sm text-zinc-950 dark:text-zinc-100">{q.stem}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-zinc-900/15 bg-white dark:border-white/15 dark:bg-zinc-950 lg:col-span-5">
            <div className="border-b border-zinc-900/10 bg-zinc-50/70 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-zinc-600 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-300">
              Audit Log (Current Room)
            </div>
            <div className="divide-y divide-zinc-900/10 dark:divide-white/10">
              {auditRows.length === 0 ? (
                <div className="px-4 py-6 font-mono text-xs text-zinc-500">
                  No events recorded for this room instance yet.
                </div>
              ) : (
                auditRows.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-medium text-zinc-950 dark:text-zinc-100">
                        {ev.eventType}
                      </span>
                      {ev.studentIdNormalized && (
                        <span className="ml-2 font-mono text-zinc-500">
                          {ev.studentIdNormalized}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                      {new Date(ev.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}