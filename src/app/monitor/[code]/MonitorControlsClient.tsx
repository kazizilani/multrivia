"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Play, SkipForward, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

type MonitorAction = "start" | "advance" | "close";

const TERMINAL_STATUSES = new Set(["expired", "ended", "closed", "archived"]);

export default function MonitorControlsClient(props: {
  code: string;
  status: string;
  questionCount: number;
}) {
  const router = useRouter();
  const [busyAction, setBusyAction] = useState<MonitorAction | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isTerminal = TERMINAL_STATUSES.has(props.status);
  const exportHref = `/api/monitor/${encodeURIComponent(props.code)}/export.xlsx`;

  async function triggerAction(action: MonitorAction) {
    setError(null);
    setStatusMessage(null);
    setBusyAction(action);

    try {
      const res = await fetch(
        `/api/monitor/${encodeURIComponent(props.code)}/${action}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? `Failed to ${action} lobby.`);
        return;
      }

      setStatusMessage(
        `Recorded ${action} -> status ${(data?.room?.status ?? props.status).toUpperCase()}.`
      );
      router.refresh();
    } catch {
      setError(`Network error while sending ${action}.`);
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={busyAction !== null || isTerminal || props.status === "live"}
          onClick={() => triggerAction("start")}
          className="h-8 rounded-sm bg-zinc-950 px-3 font-mono text-[11px] uppercase tracking-[0.14em] text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          <Play className="mr-1.5 h-3.5 w-3.5" />
          {busyAction === "start" ? "Starting..." : "Start"}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busyAction !== null || isTerminal || props.questionCount === 0}
          onClick={() => triggerAction("advance")}
          className="h-8 rounded-sm border-zinc-900/20 bg-white px-3 font-mono text-[11px] uppercase tracking-[0.14em] dark:border-white/20 dark:bg-zinc-950"
        >
          <SkipForward className="mr-1.5 h-3.5 w-3.5" />
          {busyAction === "advance" ? "Advancing..." : "Advance"}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busyAction !== null || isTerminal}
          onClick={() => triggerAction("close")}
          className="h-8 rounded-sm border-zinc-900/25 bg-zinc-100 px-3 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-900 hover:bg-zinc-200 dark:border-white/25 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          <Square className="mr-1.5 h-3.5 w-3.5" />
          {busyAction === "close" ? "Closing..." : "Close"}
        </Button>

        <a
          href={exportHref}
          download
          className="inline-flex h-8 items-center rounded-sm border border-zinc-900/20 bg-white px-3 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-950 hover:bg-zinc-100 dark:border-white/20 dark:bg-zinc-950 dark:text-white dark:hover:bg-zinc-900"
        >
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Export .xlsx
        </a>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-sm border-l-4 border-l-zinc-950 border-y border-r border-zinc-900/15 bg-white px-3 py-1.5 font-mono text-xs dark:border-l-white dark:border-white/15 dark:bg-zinc-950"
        >
          {error}
        </p>
      )}

      {statusMessage && !error && (
        <p className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
          {statusMessage}
        </p>
      )}
    </div>
  );
}