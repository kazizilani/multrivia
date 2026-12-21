"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface QuestionOption {
  id: string;
  label: string;
}

interface RoomQuestion {
  id: string;
  orderIndex: number;
  kind: string;
  topic: string;
  stem: string;
  points: string | number;
  durationSec: number;
  options: QuestionOption[];
}

interface ParticipantEntry {
  studentId: string;
  displayName: string;
  participantId: string | null;
  joinedAt: string;
}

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
  participants: ParticipantEntry[];
  questions: RoomQuestion[];
}

interface SubmissionReceipt {
  questionId: string;
  isCorrect: boolean;
  awardedPoints: number;
}

const TERMINAL_STATUSES = new Set(["expired", "ended", "closed", "archived"]);

const NOOP_SUBSCRIBE = () => () => {};

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function LobbyClient({ code }: { code: string }) {
  const [roomState, setRoomState] = useState<RoomStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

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
  const [receipts, setReceipts] = useState<Record<string, SubmissionReceipt>>({});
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
          if (prev && data.questions.some((q: RoomQuestion) => q.id === prev)) {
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
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(tickId);
  }, []);

  const status = roomState?.room.status ?? "loading";
  const scheduledStartIso = roomState?.room.scheduledStartAt ?? null;
  const isTerminal = TERMINAL_STATUSES.has(status);
  const isLive = status === "live";

  const countdown = useMemo(() => {
    if (isLive) {
      return { mode: "live" as const, label: "LIVE NOW", detail: "Session has started." };
    }
    if (isTerminal) {
      return {
        mode: "closed" as const,
        label: status.toUpperCase(),
        detail: "This lobby has ended.",
      };
    }

    if (!scheduledStartIso) {
      return {
        mode: "waiting" as const,
        label: "STANDBY",
        detail: "Waiting for host to start the session.",
      };
    }

    const targetMs = Date.parse(scheduledStartIso);
    if (Number.isNaN(targetMs)) {
      return {
        mode: "waiting" as const,
        label: "STANDBY",
        detail: "Waiting for host to start the session.",
      };
    }

    const adjustedNow = nowMs + clockOffsetMs;
    const remainingMs = targetMs - adjustedNow;

    if (remainingMs <= 0) {
      return {
        mode: "overdue" as const,
        label: "00:00",
        detail: "Scheduled start time reached — waiting for host to launch.",
      };
    }

    return {
      mode: "countdown" as const,
      label: formatCountdown(remainingMs),
      detail: `Scheduled for ${new Date(targetMs).toLocaleString()}`,
    };
  }, [isLive, isTerminal, status, scheduledStartIso, nowMs, clockOffsetMs]);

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

      const nextReceipt: SubmissionReceipt = {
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
      {/* Top Banner */}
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

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Countdown + Participants */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Time Until Start Card */}
          <section className="overflow-hidden rounded-lg border border-zinc-900/15 bg-white dark:border-white/15 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-900/10 bg-zinc-50/70 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-600 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-300">
              <span>Time Until Start</span>
              <Clock className="h-3.5 w-3.5" />
            </div>
            <div className="space-y-1.5 px-4 py-5 text-center">
              <div className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                {countdown.label}
              </div>
              <p className="text-xs text-zinc-500">{countdown.detail}</p>
            </div>
          </section>

          {/* Joined Participants List */}
          <section className="overflow-hidden rounded-lg border border-zinc-900/15 bg-white dark:border-white/15 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-900/10 bg-zinc-50/70 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-600 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-300">
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                Joined Participants
              </span>
              <span className="tabular-nums font-semibold">{participants.length}</span>
            </div>

            {participants.length === 0 ? (
              <div className="px-4 py-6 text-center font-mono text-xs text-zinc-500">
                No participants have joined yet.
              </div>
            ) : (
              <ul className="max-h-80 divide-y divide-zinc-900/10 overflow-y-auto dark:divide-white/10">
                {participants.map((p) => {
                  const isYou =
                    (currentParticipantId && p.participantId === currentParticipantId) ||
                    (currentStudentId && p.studentId === currentStudentId);
                  return (
                    <li
                      key={p.studentId}
                      className={`flex items-center justify-between gap-2 px-4 py-2.5 text-sm ${
                        isYou ? "bg-zinc-950/[0.04] dark:bg-white/[0.06]" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-zinc-950 dark:text-zinc-100">
                            {p.displayName}
                          </span>
                          {isYou && (
                            <span className="rounded-sm border border-zinc-950/20 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider dark:border-white/20">
                              You
                            </span>
                          )}
                        </div>
                        <div className="truncate font-mono text-[11px] text-zinc-500">
                          {p.studentId}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
                        {new Date(p.joinedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="border-t border-zinc-900/10 bg-zinc-50/60 px-4 py-2.5 dark:border-white/10 dark:bg-zinc-900/40">
              <Link
                href="/"
                className="inline-flex w-full items-center justify-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Switch Lobby or Participant
              </Link>
            </div>
          </section>
        </aside>

        {/* Right Column: Waiting Screen OR Live Questions */}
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
            <div className="space-y-5">
              {/* Question selector strip */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-900/10 pb-3 dark:border-white/10">
                {roomState.questions.map((q) => {
                  const isActive = activeQuestion.id === q.id;
                  const receipt = receipts[q.id];
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setSelectedQuestionId(q.id);
                        setSelectedOptionIds([]);
                        setError(null);
                      }}
                      className={`cursor-pointer rounded-sm px-3 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                        isActive
                          ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                          : receipt
                            ? "border border-zinc-900/25 bg-zinc-100 text-zinc-900 dark:border-white/25 dark:bg-zinc-900 dark:text-zinc-100"
                            : "border border-zinc-900/10 text-zinc-600 hover:bg-zinc-100 dark:border-white/10 dark:text-zinc-400 dark:hover:bg-zinc-900"
                      }`}
                    >
                      Q{String(q.orderIndex).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleAnswerSubmit} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                  <span>
                    Q{String(activeQuestion.orderIndex).padStart(2, "0")} ·{" "}
                    {activeQuestion.kind} · {activeQuestion.topic}
                  </span>
                  <span className="tabular-nums">
                    {activeQuestion.points} pts · {activeQuestion.durationSec}s
                  </span>
                </div>

                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
                  {activeQuestion.stem}
                </h2>

                <div className="space-y-2">
                  {activeQuestion.options.map((opt, idx) => {
                    const checked = selectedOptionIds.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleOption(opt.id, activeQuestion.kind)}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-sm border px-4 py-3 text-left text-sm transition-colors ${
                          checked
                            ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-black"
                            : "border-zinc-900/15 bg-zinc-50/70 text-zinc-950 hover:border-zinc-900/40 dark:border-white/15 dark:bg-zinc-900/70 dark:text-zinc-100"
                        }`}
                      >
                        <span className="font-medium">{opt.label}</span>
                        <span className="font-mono text-[11px] uppercase tracking-wider opacity-75">
                          {String.fromCharCode(65 + idx)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {receipts[activeQuestion.id] && (
                  <div className="flex items-center justify-between rounded-sm border border-zinc-900/15 bg-zinc-50 px-4 py-2.5 font-mono text-xs dark:border-white/15 dark:bg-zinc-900">
                    <span className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4" />
                      {receipts[activeQuestion.id].isCorrect
                        ? "Correct response recorded"
                        : "Response recorded"}
                    </span>
                    <span className="tabular-nums">
                      +{receipts[activeQuestion.id].awardedPoints} pts
                    </span>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={
                    submittingAnswer ||
                    selectedOptionIds.length === 0 ||
                    isTerminal
                  }
                  className="h-10 w-full justify-between rounded-sm bg-zinc-950 px-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                >
                  <span>
                    {submittingAnswer ? "Submitting..." : "Submit Answer"}
                  </span>
                  <Send className="h-4 w-4" />
                </Button>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
