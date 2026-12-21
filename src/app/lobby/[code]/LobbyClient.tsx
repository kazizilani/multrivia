"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { ArrowLeft, Clock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CountdownCard } from "@/components/lobby/CountdownCard";
import {
  LiveQuestionPanel,
  type AnswerReceipt,
  type LobbyQuestionItem,
} from "@/components/lobby/LiveQuestionPanel";
import {
  ParticipantsList,
  type LobbyParticipant,
} from "@/components/lobby/ParticipantsList";
import { computeCountdownState, isTerminalStatus } from "@/domain/lobby";

interface RoomStateResponse {
  room: {
    id: string;
    code: string;
    status: string;
    maxPoints: number;
    scheduledStartAt: string | null;
    createdAt: string;
  };
  serverTime?: string;
  participants: LobbyParticipant[];
  questions: LobbyQuestionItem[];
}

const NOOP_SUBSCRIBE = () => () => {};

export default function LobbyClient({ code }: { code: string }) {
  const [roomState, setRoomState] = useState<RoomStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState<number | null>(null);

  const storageKey = `multrivia_session_${code.toLowerCase()}`;
  const rawSession = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => {
      try {
        return window.sessionStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null
  );

  const { currentParticipantId, currentStudentId } = useMemo(() => {
    if (!rawSession) {
      return { currentParticipantId: null, currentStudentId: null };
    }
    try {
      const parsed = JSON.parse(rawSession) as {
        participantId?: string;
        studentId?: string;
      };
      return {
        currentParticipantId: parsed.participantId ?? null,
        currentStudentId: parsed.studentId
          ? parsed.studentId.toLowerCase()
          : null,
      };
    } catch {
      return { currentParticipantId: null, currentStudentId: null };
    }
  }, [rawSession]);

  const [selectedQuestionId, setSelectedQuestionId] = useState<string>("");
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [receipts, setReceipts] = useState<Record<string, AnswerReceipt>>({});
  const [totalPoints, setTotalPoints] = useState(0);

  const loadState = useCallback(
    async (isManual = false) => {
      if (isManual) setSyncing(true);
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/state`, {
          cache: "no-store",
        });
        const data = await res.json().catch(() => null);
        if (res.status === 404) {
          setNotFound(true);
          setError(data?.error ?? "Lobby not found.");
          return;
        }
        if (!res.ok || !data?.room) {
          setError(data?.error ?? "Could not load lobby state.");
          return;
        }

        setNotFound(false);
        setError((prev) =>
          prev === "Could not load lobby state." || prev === "Lobby not found."
            ? null
            : prev
        );
        setRoomState(data as RoomStateResponse);

        if (typeof data.serverTime === "string") {
          const parsedServer = Date.parse(data.serverTime);
          if (!Number.isNaN(parsedServer)) {
            setClockOffsetMs(parsedServer - Date.now());
          }
        }

        setSelectedQuestionId((prev) => {
          if (
            prev &&
            data.questions.some((q: LobbyQuestionItem) => q.id === prev)
          ) {
            return prev;
          }
          return data.questions[0]?.id ?? "";
        });
      } catch {
        // Keep last known state on transient failure
      } finally {
        setLoading(false);
        if (isManual) setSyncing(false);
      }
    },
    [code]
  );

  useEffect(() => {
    const initialId = window.setTimeout(() => {
      void loadState(false);
    }, 0);
    const pollId = window.setInterval(() => {
      void loadState(false);
    }, 3000);
    return () => {
      window.clearTimeout(initialId);
      window.clearInterval(pollId);
    };
  }, [loadState]);

  useEffect(() => {
    const initialTick = window.setTimeout(() => {
      setNowMs(Date.now());
    }, 0);
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(tickId);
    };
  }, []);

  const status = roomState?.room.status ?? "loading";
  const scheduledStartIso = roomState?.room.scheduledStartAt ?? null;
  const isTerminal = isTerminalStatus(status);
  const isLive = status === "live";

  const countdown = useMemo(
    () =>
      nowMs === null
        ? {
            mode: "waiting" as const,
            label: isLive ? "LIVE NOW" : isTerminal ? status.toUpperCase() : "--:--",
            detail: isLive
              ? "Session has started."
              : isTerminal
                ? "This lobby has ended."
                : "Synchronizing clock...",
          }
        : computeCountdownState({
            status,
            scheduledStartAt: scheduledStartIso,
            nowMs,
            clockOffsetMs,
          }),
    [status, isLive, isTerminal, scheduledStartIso, nowMs, clockOffsetMs]
  );

  const activeQuestion =
    roomState?.questions.find((q) => q.id === selectedQuestionId) ??
    roomState?.questions[0] ??
    null;

  function toggleOption(optionId: string, kind: string) {
    if (kind === "single" || kind === "true_false") {
      setSelectedOptionIds([optionId]);
      return;
    }
    setSelectedOptionIds((prev) =>
      prev.includes(optionId)
        ? prev.filter((id) => id !== optionId)
        : [...prev, optionId]
    );
  }

  async function handleAnswerSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuestion || selectedOptionIds.length === 0) {
      setError("Select at least one option before submitting.");
      return;
    }

    setError(null);
    setSubmittingAnswer(true);

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: activeQuestion.id,
          selectedOptionIds,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Submission rejected.");
        return;
      }

      const nextReceipt: AnswerReceipt = {
        questionId: activeQuestion.id,
        isCorrect: Boolean(data.isCorrect),
        awardedPoints: Number(data.awardedPoints ?? 0),
      };

      setReceipts((prev) => {
        const previousPoints = prev[activeQuestion.id]?.awardedPoints ?? 0;
        setTotalPoints((pts) => pts - previousPoints + nextReceipt.awardedPoints);
        return { ...prev, [activeQuestion.id]: nextReceipt };
      });
    } catch {
      setError("Network error while submitting answer.");
    } finally {
      setSubmittingAnswer(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-zinc-900/15 bg-white p-8 text-center font-mono text-xs text-zinc-500 dark:border-white/15 dark:bg-zinc-950">
        Connecting to lobby {code}...
      </div>
    );
  }

  if (notFound || !roomState) {
    return (
      <div className="mx-auto max-w-lg rounded-lg border border-zinc-900/15 bg-white p-6 dark:border-white/15 dark:bg-zinc-950">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
          Lobby Status
        </p>
        <h2 className="mt-1 font-display text-xl font-bold">Lobby Not Found</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {error ?? `No active lobby matched "${code}".`}
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-sm bg-zinc-950 px-4 font-mono text-xs uppercase tracking-[0.14em] text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Join
        </Link>
      </div>
    );
  }

  const participants = roomState.participants ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-900/15 pb-4 dark:border-white/15 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
            Waiting Room · {roomState.room.code}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
            Lobby {roomState.room.code}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {isLive
              ? "The session is live. Select a question below and submit your answer."
              : "You're checked in. Stay on this page — questions will appear as soon as the host starts."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="grid grid-cols-3 divide-x divide-zinc-900/10 overflow-hidden rounded-sm border border-zinc-900/15 bg-white dark:divide-white/10 dark:border-white/15 dark:bg-zinc-950">
            <div className="px-3.5 py-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                Status
              </div>
              <div className="font-mono text-xs font-semibold uppercase">
                {status}
              </div>
            </div>
            <div className="px-3.5 py-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                Joined
              </div>
              <div className="font-mono text-xs font-semibold tabular-nums">
                {participants.length}
              </div>
            </div>
            <div className="px-3.5 py-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                Score
              </div>
              <div className="font-mono text-xs font-semibold tabular-nums">
                {totalPoints} pts
              </div>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadState(true)}
            disabled={syncing}
            className="h-9 gap-1.5 rounded-sm border-zinc-900/20 bg-white font-mono text-[11px] uppercase tracking-[0.14em] dark:border-white/20 dark:bg-zinc-950"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            Sync
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-sm border-y border-r border-l-4 border-zinc-900/15 border-l-zinc-950 bg-white px-4 py-2.5 text-sm dark:border-white/15 dark:border-l-white dark:bg-zinc-950"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <aside className="space-y-4 lg:col-span-4">
          <CountdownCard countdown={countdown} />
          <ParticipantsList
            participants={participants}
            currentParticipantId={currentParticipantId}
            currentStudentId={currentStudentId}
          />
        </aside>

        <section className="rounded-lg border border-zinc-900/15 bg-white p-6 dark:border-white/15 dark:bg-zinc-950 lg:col-span-8">
          {!isLive ? (
            <div className="flex h-full flex-col items-center justify-center space-y-4 py-12 text-center">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-sm border border-zinc-900/15 bg-zinc-50 dark:border-white/15 dark:bg-zinc-900">
                <Clock className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold tracking-[-0.02em]">
                  {isTerminal
                    ? "This session has ended"
                    : countdown.mode === "countdown"
                      ? `Starting in ${countdown.label}`
                      : "Waiting for host to start"}
                </h2>
                <p className="mx-auto max-w-md text-sm text-zinc-600 dark:text-zinc-400">
                  {isTerminal
                    ? "Submissions are closed. Ask your host if a new lobby code is available."
                    : `${roomState.questions.length} question${roomState.questions.length === 1 ? "" : "s"} queued · ${roomState.room.maxPoints} total points. Keep this tab open — the page updates automatically.`}
                </p>
              </div>
            </div>
          ) : !activeQuestion ? (
            <div className="py-10 text-center font-mono text-xs text-zinc-500">
              No questions published for this lobby yet.
            </div>
          ) : (
            <LiveQuestionPanel
              questions={roomState.questions}
              activeQuestion={activeQuestion}
              selectedOptionIds={selectedOptionIds}
              receipts={receipts}
              submitting={submittingAnswer}
              isTerminal={isTerminal}
              onSelectQuestion={(id) => {
                setSelectedQuestionId(id);
                setSelectedOptionIds([]);
                setError(null);
              }}
              onToggleOption={toggleOption}
              onSubmit={handleAnswerSubmit}
            />
          )}
        </section>
      </div>
    </div>
  );
}
