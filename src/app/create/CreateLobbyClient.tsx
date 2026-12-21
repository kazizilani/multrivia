"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { MultriviaMark } from "@/components/MultriviaMark";
import GeminiQuestionGenerator, {
  type GeneratedDraftQuestion,
} from "@/components/GeminiQuestionGenerator";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const ease = [0.2, 0, 0, 1] as const;

type QuestionKind = "Single Choice" | "Multi Select" | "True/False";
type MultiGrading = "Partial Credit" | "All-or-Nothing";
type AvailabilityState =
  | { status: "idle"; message: string }
  | { status: "checking"; message: string }
  | { status: "available"; message: string }
  | { status: "reusable"; message: string; expiredRoomId?: string }
  | { status: "taken"; message: string };

interface DraftQuestion {
  id: string;
  kind: QuestionKind;
  topic: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionIds: string[];
  multiGrading: MultiGrading;
  durationSec: number;
}

const QUESTION_KIND_LABELS: Record<QuestionKind, string> = {
  "Single Choice": "Single Choice",
  "Multi Select": "Multi Select",
  "True/False": "True/False",
};

const MULTI_GRADING_LABELS: Record<MultiGrading, string> = {
  "Partial Credit": "Partial Credit",
  "All-or-Nothing": "All-or-Nothing",
};

function makeDefaultQuestion(durationSec: number): DraftQuestion {
  return {
    id: `q_${crypto.randomUUID().slice(0, 8)}`,
    kind: "Single Choice",
    topic: "Core Systems",
    prompt: "",
    options: [
      { id: "opt_1", label: "" },
      { id: "opt_2", label: "" },
      { id: "opt_3", label: "" },
      { id: "opt_4", label: "" },
    ],
    correctOptionIds: ["opt_1"],
    multiGrading: "Partial Credit",
    durationSec,
  };
}

function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function evaluateSplit(maxPoints: number, count: number): {
  ok: boolean;
  perQuestion: number | null;
  label: string;
} {
  if (!Number.isFinite(maxPoints) || maxPoints <= 0 || count <= 0) {
    return { ok: false, perQuestion: null, label: "INVALID" };
  }
  const exact = maxPoints / count;
  const rounded = Number(exact.toFixed(6));
  if (Math.abs(rounded * count - maxPoints) > 1e-5) {
    return { ok: false, perQuestion: null, label: "NON-TERMINATING" };
  }
  return { ok: true, perQuestion: rounded, label: `${rounded} PTS / Q` };
}

function normalizeLobbyCode(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 64);
}

function validateRoomCode(raw: string): string | null {
  const normalized = normalizeLobbyCode(raw).trim();
  if (!normalized) {
    return "Enter a lobby code so participants have a room URL to join.";
  }
  const parts = normalized.split("-");
  if (parts.length !== 3 || parts.some((p) => !/^[a-z0-9]{2,20}$/.test(p))) {
    return "Use 3 hyphen-separated segments (e.g. brac-rahman-cs101).";
  }
  return null;
}

function validatePasscode(passcode: string): string | null {
  if (!passcode) {
    return "Set a dashboard passcode to lock /monitor before opening live telemetry.";
  }
  if (passcode.length < 4) {
    return "Use at least 4 characters so the dashboard passcode isn't trivially guessed.";
  }
  return null;
}

function LedgerRadioRow({
  id,
  value,
  title,
  detail,
  checked,
}: {
  id: string;
  value: string;
  title: string;
  detail: string;
  checked: boolean;
}) {
  return (
    <Label
      htmlFor={id}
      className={`group relative flex cursor-pointer items-center justify-between gap-2.5 rounded-sm border px-3 py-2.5 transition-colors motion-reduce:transition-none ${
        checked
          ? "border-zinc-950 bg-zinc-950/[0.04] dark:border-zinc-100 dark:bg-white/[0.06]"
          : "border-zinc-200/90 bg-white/80 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950/50 dark:hover:border-zinc-700"
      }`}
    >
      <div className="min-w-0">
        <div className="text-sm font-medium tracking-[-0.01em] text-zinc-950 dark:text-zinc-100">
          {title}
        </div>
        <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500">
          {detail}
        </div>
      </div>
      <RadioGroupItem
        id={id}
        value={value}
        className="h-4 w-4 shrink-0 rounded-full border-zinc-400 text-black data-[state=checked]:border-zinc-950 data-[state=checked]:bg-zinc-200 dark:border-zinc-600 dark:data-[state=checked]:border-zinc-200 dark:data-[state=checked]:bg-zinc-200"
      />
    </Label>
  );
}

export default function CreateLobbyClient() {
  const router = useRouter();
  const [dark, setDark] = useState(false);

  const [roomCode, setRoomCode] = useState("");
  const [availability, setAvailability] = useState<AvailabilityState>({
    status: "idle",
    message: "",
  });
  const [reuseExpired, setReuseExpired] = useState(true);

  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [maxPoints, setMaxPoints] = useState<number>(10);
  const [perQuestionSeconds, setPerQuestionSeconds] = useState<number>(30);
  const [forfeitGraceSeconds, setForfeitGraceSeconds] = useState<number>(4);
  const [scheduledStartLocal, setScheduledStartLocal] = useState<string>("");

  const [lateJoinPolicy, setLateJoinPolicy] = useState<"allow" | "block">("allow");
  const [leaseMode, setLeaseMode] = useState<"strict" | "standard">("strict");

  const [questions, setQuestions] = useState<DraftQuestion[]>(() => [
    makeDefaultQuestion(30),
  ]);
  const [activeQuestionId, setActiveQuestionId] = useState<string>(
    () => questions[0].id
  );
  const [showGemini, setShowGemini] = useState(false);
  const [geminiNotice, setGeminiNotice] = useState<string | null>(null);

  const [touchedSubmit, setTouchedSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdRoom, setCreatedRoom] = useState<{
    id: string;
    code: string;
    status: string;
    perQuestionPoints: string;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const split = useMemo(
    () => evaluateSplit(maxPoints, questions.length),
    [maxPoints, questions.length]
  );

  const roomCodeError = useMemo(() => validateRoomCode(roomCode), [roomCode]);
  const passcodeError = useMemo(() => validatePasscode(passcode), [passcode]);

  // Debounced availability check against /api/availability
  useEffect(() => {
    const code = normalizeLobbyCode(roomCode).trim();
    if (validateRoomCode(code) !== null) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setAvailability({ status: "checking", message: "Checking availability..." });
      try {
        const res = await fetch(
          `/api/availability?code=${encodeURIComponent(code)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setAvailability({
            status: "idle",
            message: "Could not verify availability right now.",
          });
          return;
        }
        const data: {
          state: "available" | "reusable" | "taken";
          expiredRoomId?: string;
        } = await res.json();

        if (data.state === "available") {
          setAvailability({
            status: "available",
            message: "Code is open for a new lobby.",
          });
        } else if (data.state === "reusable") {
          setAvailability({
            status: "reusable",
            expiredRoomId: data.expiredRoomId,
            message:
              "Expired lobby found — old record will be discarded and code reused.",
          });
        } else {
          setAvailability({
            status: "taken",
            message: "Code is already active in another lobby.",
          });
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setAvailability({
            status: "idle",
            message: "Availability lookup timed out.",
          });
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [roomCode]);

  const questionErrors = useMemo(() => {
    return questions.map((q, idx) => {
      const issues: string[] = [];
      if (!q.prompt.trim()) {
        issues.push(`Q${idx + 1} needs a question stem before participants can answer`);
      }
      const emptyOpts = q.options.filter((o) => !o.label.trim()).length;
      if (emptyOpts > 0) {
        issues.push(
          `Q${idx + 1} has ${emptyOpts} blank option${emptyOpts > 1 ? "s" : ""}`
        );
      }
      if (q.correctOptionIds.length === 0) {
        issues.push(`Q${idx + 1} needs at least one graded answer selected`);
      }
      return issues;
    });
  }, [questions]);

  const allQuestionsValid = questionErrors.every((list) => list.length === 0);
  const displayedAvailability: AvailabilityState = roomCodeError
    ? { status: "idle", message: "" }
    : availability;
  const codeBlockedByActiveRoom = displayedAvailability.status === "taken";
  const formValid =
    !roomCodeError &&
    !codeBlockedByActiveRoom &&
    !passcodeError &&
    split.ok &&
    allQuestionsValid;

  const activeQuestion =
    questions.find((q) => q.id === activeQuestionId) ?? questions[0];

  function updateQuestion(id: string, updater: (prev: DraftQuestion) => DraftQuestion) {
    setQuestions((prev) => prev.map((q) => (q.id === id ? updater(q) : q)));
  }

  function handleKindChange(id: string, kind: QuestionKind) {
    updateQuestion(id, (q) => {
      if (kind === "True/False") {
        return {
          ...q,
          kind,
          options: [
            { id: "true", label: "True" },
            { id: "false", label: "False" },
          ],
          correctOptionIds: ["true"],
        };
      }
      const nextOptions =
        q.kind === "True/False"
          ? [
              { id: "opt_1", label: "" },
              { id: "opt_2", label: "" },
              { id: "opt_3", label: "" },
              { id: "opt_4", label: "" },
            ]
          : q.options;

      const valid = q.correctOptionIds.filter((oid) =>
        nextOptions.some((o) => o.id === oid)
      );
      return {
        ...q,
        kind,
        options: nextOptions,
        correctOptionIds:
          valid.length > 0
            ? kind === "Single Choice"
              ? [valid[0]]
              : valid
            : [nextOptions[0]?.id ?? "opt_1"],
      };
    });
  }

  function addQuestion() {
    const next = makeDefaultQuestion(perQuestionSeconds);
    setQuestions((prev) => [...prev, next]);
    setActiveQuestionId(next.id);
  }

  function removeQuestion(id: string) {
    if (questions.length <= 1) return;
    const remaining = questions.filter((q) => q.id !== id);
    setQuestions(remaining);
    if (activeQuestionId === id) {
      setActiveQuestionId(remaining[0].id);
    }
  }

  function setStartPreset(minutesFromNow: number) {
    const target = new Date();
    target.setMinutes(target.getMinutes() + minutesFromNow, 0, 0);
    setScheduledStartLocal(toDatetimeLocalValue(target));
  }

  function handleGeminiGenerated(
    generated: GeneratedDraftQuestion[],
    mode: "append" | "replace",
    model: string
  ) {
    if (mode === "replace") {
      setQuestions(generated);
      setActiveQuestionId(generated[0].id);
    } else {
      setQuestions((prev) => {
        const prevIsBlankSingle =
          prev.length === 1 &&
          !prev[0].prompt.trim() &&
          prev[0].options.every((o) => !o.label.trim());
        const next = prevIsBlankSingle ? generated : [...prev, ...generated];
        setActiveQuestionId(generated[0].id);
        return next;
      });
    }
    setShowGemini(false);
    setGeminiNotice(
      `Added ${generated.length} question${generated.length === 1 ? "" : "s"} generated by ${model}. Review and adjust before creating the lobby.`
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouchedSubmit(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setCreatedRoom(null);

    if (!formValid) {
      const reasons: string[] = [];
      if (roomCodeError) reasons.push(roomCodeError);
      if (codeBlockedByActiveRoom) {
        reasons.push(
          "That lobby code belongs to an active room. Wait for it to expire or pick another code."
        );
      }
      if (passcodeError) reasons.push(passcodeError);
      if (!split.ok) {
        reasons.push(
          `${maxPoints} pts cannot be split into a terminating decimal across ${questions.length} question${questions.length === 1 ? "" : "s"}.`
        );
      }
      if (!allQuestionsValid) {
        reasons.push(questionErrors.flat().join("; "));
      }
      setErrorMessage(reasons[0] ?? "Complete all required lobby and question fields.");
      return;
    }

    const normalizedCode = normalizeLobbyCode(roomCode).trim();
    const scheduledStartAt = scheduledStartLocal
      ? new Date(scheduledStartLocal).toISOString()
      : null;

    setSubmitting(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomCode: normalizedCode,
          recycleExpired: availability.status === "reusable" ? reuseExpired : true,
          passcode,
          maxPoints: Number(maxPoints),
          perQuestionSeconds: Number(perQuestionSeconds),
          forfeitGraceSeconds: Number(forfeitGraceSeconds),
          allowLateJoin: lateJoinPolicy === "allow",
          antiCheatMode: leaseMode,
          scheduledStartAt,
          questions: questions.map((q) => ({
            kind: q.kind,
            topic: q.topic.trim() || "General",
            prompt: q.prompt.trim(),
            options: q.options.map((o) => ({ id: o.id, label: o.label.trim() })),
            correctOptionIds: q.correctOptionIds,
            multiGrading: q.multiGrading,
            durationSec: Number(q.durationSec) || perQuestionSeconds,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(
          data?.error ??
            "The server rejected this lobby payload. Check if the code is still active."
        );
        return;
      }

      setCreatedRoom({
        id: data.room.id,
        code: data.room.code,
        status: data.room.status,
        perQuestionPoints: String(data.perQuestionPoints),
      });
      setStatusMessage(
        data.recycled
          ? `Expired lobby discarded; ${data.room.code} is now open.`
          : `Lobby ${data.room.code} is open for participants.`
      );
    } catch {
      setErrorMessage(
        "Could not reach /api/rooms. Verify the database is running and retry."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="min-h-screen bg-[#F4F4F1] text-base text-zinc-950 antialiased dark:bg-[#09090B] dark:text-zinc-50"
        style={{
          backgroundImage: dark
            ? "radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)"
            : "radial-gradient(rgba(24,24,27,0.07) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      >
        {/* Top Masthead */}
        <header className="sticky top-0 z-30 border-b border-zinc-900/10 bg-[#F4F4F1]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#09090B]/90">
          <div className="mx-auto flex h-13 max-w-7xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Link href="/" className="flex items-center gap-3">
                <MultriviaMark className="h-6 w-6 text-zinc-950 dark:text-white" />
                <span className="font-display text-sm font-bold tracking-[-0.03em]">
                  Multrivia
                </span>
              </Link>
              <span className="hidden border-l border-zinc-300 pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 dark:border-zinc-800 sm:inline">
                LOBBY WORKBENCH
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div
                className={`hidden items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-xs font-medium tabular-nums md:flex ${
                  split.ok
                    ? "border-zinc-900/15 bg-white/85 text-zinc-800 dark:border-white/15 dark:bg-zinc-900/80 dark:text-zinc-200"
                    : "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-black"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 opacity-70" />
                <span>{split.label}</span>
              </div>

              <Link
                href="/"
                className="inline-flex h-8 items-center rounded-sm border border-zinc-900/15 bg-white/90 px-2.5 font-mono text-xs text-zinc-900 hover:border-zinc-950 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-white"
              >
                Join
              </Link>
              <Link
                href="/monitor"
                className="inline-flex h-8 items-center rounded-sm border border-zinc-900/15 bg-white/90 px-2.5 font-mono text-xs text-zinc-900 hover:border-zinc-950 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-white"
              >
                Monitor
              </Link>

              <button
                type="button"
                onClick={() => setDark((d) => !d)}
                aria-label="Toggle color theme"
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-sm border border-zinc-900/15 bg-white/90 px-2.5 font-mono text-xs text-zinc-900 transition-colors motion-reduce:transition-none hover:border-zinc-950 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-white"
              >
                {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{dark ? "Light" : "Dark"}</span>
              </button>
            </div>
          </div>
        </header>

        <motion.main
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease }}
          className="mx-auto max-w-7xl px-4 py-5 sm:px-6"
        >
          {/* Compact Title Band */}
          <div className="mb-4 flex flex-col justify-between gap-3 border-b border-zinc-900/15 pb-4 dark:border-white/15 lg:flex-row lg:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
                Session Setup &amp; Question Authoring
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-3xl">
                Settings &amp; Questions
              </h1>
            </div>

            <div className="grid grid-cols-3 divide-x divide-zinc-900/10 overflow-hidden rounded-sm border border-zinc-900/15 bg-white/90 dark:divide-white/10 dark:border-white/15 dark:bg-zinc-900/70">
              <div className="px-3.5 py-1.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                  Items
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">
                  {String(questions.length).padStart(2, "0")}
                </div>
              </div>
              <div className="px-3.5 py-1.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                  Points
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">
                  {maxPoints}
                </div>
              </div>
              <div className="px-3.5 py-1.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                  Grace
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">
                  {forfeitGraceSeconds}s
                </div>
              </div>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-3 rounded-sm border-y border-r border-l-4 border-zinc-900/15 border-l-zinc-950 bg-white px-4 py-2.5 text-sm text-zinc-950 dark:border-white/15 dark:border-l-white dark:bg-zinc-900 dark:text-zinc-100"
            >
              {errorMessage}
            </div>
          )}

          {geminiNotice && !errorMessage && (
            <div
              role="status"
              className="mb-3 flex items-center justify-between gap-3 rounded-sm border border-zinc-900/15 bg-white px-4 py-2.5 text-sm dark:border-white/15 dark:bg-zinc-900"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-zinc-900 dark:text-white" />
                <span>{geminiNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setGeminiNotice(null)}
                className="cursor-pointer font-mono text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
              >
                Dismiss
              </button>
            </div>
          )}

          {createdRoom && (
            <div
              role="status"
              className="mb-3 flex flex-col justify-between gap-2.5 rounded-sm border-y border-r border-l-4 border-zinc-900/15 border-l-zinc-950 bg-white px-4 py-2.5 dark:border-white/15 dark:border-l-white dark:bg-zinc-900 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2.5 text-sm">
                <Check className="h-4 w-4 text-zinc-950 dark:text-white" />
                <span className="font-mono font-semibold">{createdRoom.code}</span>
                <span className="text-zinc-500">
                  {statusMessage} · {createdRoom.perQuestionPoints} pts/question
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    router.push(`/lobby/${encodeURIComponent(createdRoom.code)}`)
                  }
                  className="rounded-sm border-zinc-900/20 px-3.5 text-sm font-medium dark:border-white/20"
                >
                  Open Lobby
                  <ArrowUpRight className="ml-1 h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    router.push(`/monitor/${encodeURIComponent(createdRoom.code)}`)
                  }
                  className="rounded-sm bg-zinc-950 px-3.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                >
                  Open Monitor
                  <ArrowUpRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Seamless Split Workbench */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="overflow-hidden rounded-lg border border-zinc-900/15 bg-white/95 shadow-[0_12px_36px_-24px_rgba(0,0,0,0.22)] dark:border-white/15 dark:bg-zinc-950/90"
          >
            <div className="grid grid-cols-1 divide-y divide-zinc-900/10 dark:divide-white/10 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left Rail: Lobby Settings & Session Controls */}
              <aside className="flex flex-col justify-between divide-y divide-zinc-900/10 dark:divide-white/10 lg:col-span-4">
                <div className="space-y-3.5 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-zinc-900 dark:text-zinc-100">
                      Lobby Settings
                    </h2>
                    <span className="font-mono text-[11px] text-zinc-400">
                      Customize Lobby Settings
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="roomCode" className="text-sm font-medium">
                      Lobby Code
                    </Label>
                    <Input
                      id="roomCode"
                      required
                      value={roomCode}
                      onChange={(e) => setRoomCode(normalizeLobbyCode(e.target.value))}
                      placeholder="brac-rahman-cs101"
                      aria-invalid={
                        (touchedSubmit && Boolean(roomCodeError)) || codeBlockedByActiveRoom
                      }
                      className="h-9 rounded-sm border-zinc-900/15 bg-zinc-50/70 px-3 font-mono text-sm dark:border-white/15 dark:bg-zinc-900/70"
                    />

                    {touchedSubmit && roomCodeError ? (
                      <p className="font-mono text-xs text-zinc-900 dark:text-zinc-200">
                        {roomCodeError}
                      </p>
                    ) : displayedAvailability.status === "checking" ? (
                      <p className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-500">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>{displayedAvailability.message}</span>
                      </p>
                    ) : displayedAvailability.status === "available" ? (
                      <p className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
                        {displayedAvailability.message}
                      </p>
                    ) : displayedAvailability.status === "reusable" ? (
                      <div className="space-y-1.5 rounded-sm border border-zinc-900/15 bg-zinc-50 p-2.5 dark:border-white/15 dark:bg-zinc-900">
                        <p className="font-mono text-xs text-zinc-800 dark:text-zinc-200">
                          {displayedAvailability.message}
                        </p>
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                          <Checkbox
                            checked={reuseExpired}
                            onCheckedChange={(v) => setReuseExpired(Boolean(v))}
                            className="rounded-sm text-black data-[state=checked]:border-zinc-950 data-[state=checked]:bg-zinc-200"
                          />
                          <span>Discard expired lobby and reuse code</span>
                        </label>
                      </div>
                    ) : displayedAvailability.status === "taken" ? (
                      <p className="font-mono text-xs text-zinc-900 dark:text-zinc-200">
                        {displayedAvailability.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="passcode" className="text-sm font-medium">
                      Dashboard Passcode
                    </Label>
                    <div className="relative flex items-center">
                      <Input
                        id="passcode"
                        type={showPasscode ? "text" : "password"}
                        required
                        minLength={4}
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="Minimum 4 characters"
                        aria-invalid={touchedSubmit && Boolean(passcodeError)}
                        className="h-9 rounded-sm border-zinc-900/15 bg-zinc-50/70 pr-10 pl-3 text-sm dark:border-white/15 dark:bg-zinc-900/70"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((s) => !s)}
                        aria-label={
                          showPasscode
                            ? "Hide dashboard passcode"
                            : "Show dashboard passcode"
                        }
                        className="absolute right-2.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
                      >
                        {showPasscode ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                    {touchedSubmit && passcodeError && (
                      <p className="font-mono text-xs text-zinc-900 dark:text-zinc-200">
                        {passcodeError}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="scheduledStartAt"
                      className="flex items-center gap-1.5 text-sm font-medium"
                    >
                      <Clock className="h-3.5 w-3.5 text-zinc-500" />
                      Scheduled Start{" "}
                      <span className="font-mono text-xs text-zinc-400">(optional)</span>
                    </Label>
                    <Input
                      id="scheduledStartAt"
                      type="datetime-local"
                      value={scheduledStartLocal}
                      onChange={(e) => setScheduledStartLocal(e.target.value)}
                      className="h-9 rounded-sm border-zinc-900/15 bg-zinc-50/70 px-3 font-mono text-xs dark:border-white/15 dark:bg-zinc-900/70"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[2, 5, 10].map((min) => (
                        <button
                          key={min}
                          type="button"
                          onClick={() => setStartPreset(min)}
                          className="cursor-pointer rounded-sm border border-zinc-900/15 bg-white px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-700 hover:border-zinc-950 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-300"
                        >
                          +{min}m
                        </button>
                      ))}
                      {scheduledStartLocal && (
                        <button
                          type="button"
                          onClick={() => setScheduledStartLocal("")}
                          className="cursor-pointer rounded-sm px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Label
                        htmlFor="maxPoints"
                        className="font-mono text-[11px] uppercase tracking-wider text-zinc-500"
                      >
                        Points
                      </Label>
                      <Input
                        id="maxPoints"
                        type="number"
                        step="any"
                        min="0.01"
                        required
                        value={maxPoints}
                        onChange={(e) => setMaxPoints(Number(e.target.value))}
                        className="h-9 rounded-sm border-zinc-900/15 bg-zinc-50/70 px-2.5 font-mono text-sm tabular-nums dark:border-white/15 dark:bg-zinc-900/70"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor="timerSec"
                        className="font-mono text-[11px] uppercase tracking-wider text-zinc-500"
                      >
                        Timer (s)
                      </Label>
                      <Input
                        id="timerSec"
                        type="number"
                        min="5"
                        max="600"
                        value={perQuestionSeconds}
                        onChange={(e) => setPerQuestionSeconds(Number(e.target.value))}
                        className="h-9 rounded-sm border-zinc-900/15 bg-zinc-50/70 px-2.5 font-mono text-sm tabular-nums dark:border-white/15 dark:bg-zinc-900/70"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor="graceSec"
                        className="font-mono text-[11px] uppercase tracking-wider text-zinc-500"
                      >
                        Grace (s)
                      </Label>
                      <Input
                        id="graceSec"
                        type="number"
                        min="3"
                        max="15"
                        value={forfeitGraceSeconds}
                        onChange={(e) => setForfeitGraceSeconds(Number(e.target.value))}
                        className="h-9 rounded-sm border-zinc-900/15 bg-zinc-50/70 px-2.5 font-mono text-sm tabular-nums dark:border-white/15 dark:bg-zinc-900/70"
                      />
                    </div>
                  </div>

                  {!split.ok && (
                    <p className="font-mono text-xs text-zinc-900 dark:text-zinc-200">
                      {maxPoints} pts ÷ {questions.length} questions is a repeating
                      decimal. Try 12, 15, or 20 points—or add/remove a question.
                    </p>
                  )}
                </div>

                <div className="flex-1 space-y-3.5 p-4 sm:p-5">
                  <h2 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-zinc-900 dark:text-zinc-100">
                    Attendance &amp; Lease
                  </h2>

                  <div className="space-y-1.5">
                    <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                      Late Entry
                    </span>
                    <RadioGroup
                      value={lateJoinPolicy}
                      onValueChange={(v) => setLateJoinPolicy(v as "allow" | "block")}
                      className="grid grid-cols-2 gap-2"
                    >
                      <LedgerRadioRow
                        id="late-allow"
                        value="allow"
                        title="Allow Late"
                        detail="Recorded"
                        checked={lateJoinPolicy === "allow"}
                      />
                      <LedgerRadioRow
                        id="late-block"
                        value="block"
                        title="Roster Only"
                        detail="Restricted"
                        checked={lateJoinPolicy === "block"}
                      />
                    </RadioGroup>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                      Session Policy
                    </span>
                    <RadioGroup
                      value={leaseMode}
                      onValueChange={(v) => setLeaseMode(v as "strict" | "standard")}
                      className="grid grid-cols-2 gap-2"
                    >
                      <LedgerRadioRow
                        id="lease-strict"
                        value="strict"
                        title="Strict"
                        detail="Single tab"
                        checked={leaseMode === "strict"}
                      />
                      <LedgerRadioRow
                        id="lease-standard"
                        value="standard"
                        title="Standard"
                        detail="Grace retry"
                        checked={leaseMode === "standard"}
                      />
                    </RadioGroup>
                  </div>
                </div>

                <div className="bg-zinc-50/80 p-4 dark:bg-zinc-900/50 sm:p-5">
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="h-11 w-full justify-between rounded-sm bg-zinc-950 px-4 font-display text-sm font-bold uppercase tracking-[0.14em] text-white transition-colors motion-reduce:transition-none hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-500 dark:bg-white dark:text-black dark:hover:bg-zinc-200 dark:disabled:bg-zinc-800"
                  >
                    <span>{submitting ? "Saving Lobby..." : "Create Lobby"}</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Button>
                </div>
              </aside>

              {/* Right Workspace: Architectural Question Ledger */}
              <section className="flex flex-col divide-y divide-zinc-900/10 dark:divide-white/10 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-50/60 px-4 py-2.5 dark:bg-zinc-900/40 sm:px-5">
                  <div className="flex flex-wrap items-center gap-1">
                    {questions.map((q, idx) => {
                      const isSelected = q.id === activeQuestion.id;
                      const hasErr = touchedSubmit && questionErrors[idx]?.length > 0;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setActiveQuestionId(q.id)}
                          className={`cursor-pointer rounded-sm px-3 py-1.5 font-mono text-sm font-medium tabular-nums transition-colors motion-reduce:transition-none ${
                            isSelected
                              ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                              : hasErr
                                ? "border border-zinc-950 text-zinc-950 dark:border-white dark:text-white"
                                : "text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
                          }`}
                        >
                          Q{String(idx + 1).padStart(2, "0")}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant={showGemini ? "default" : "outline"}
                      size="sm"
                      onClick={() => setShowGemini((open) => !open)}
                      className={`h-8 gap-1.5 rounded-sm px-3 font-mono text-xs uppercase tracking-wider ${
                        showGemini
                          ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                          : "border-zinc-900/15 bg-white dark:border-white/15 dark:bg-zinc-950"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Generate with Gemini
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addQuestion}
                      className="h-8 gap-1.5 rounded-sm border-zinc-900/15 bg-white px-3 font-mono text-xs uppercase tracking-wider dark:border-white/15 dark:bg-zinc-950"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Question
                    </Button>
                  </div>
                </div>

                {showGemini && (
                  <GeminiQuestionGenerator
                    defaultDurationSec={perQuestionSeconds}
                    onGenerated={handleGeminiGenerated}
                    onClose={() => setShowGemini(false)}
                  />
                )}

                <div className="flex-1 space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 pb-3.5 dark:border-white/10">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-0.5 font-mono text-sm font-semibold text-zinc-400">
                        #
                        {String(
                          questions.findIndex((q) => q.id === activeQuestion.id) + 1
                        ).padStart(2, "0")}
                      </span>
                      <Select
                        value={activeQuestion.kind}
                        onValueChange={(v) =>
                          handleKindChange(activeQuestion.id, v as QuestionKind)
                        }
                      >
                        <SelectTrigger className="h-9 w-44 rounded-sm px-3 text-sm">
                          <SelectValue>
                            {QUESTION_KIND_LABELS[activeQuestion.kind]}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Single Choice" className="text-sm">
                            Single Choice
                          </SelectItem>
                          <SelectItem value="Multi Select" className="text-sm">
                            Multi Select
                          </SelectItem>
                          <SelectItem value="True/False" className="text-sm">
                            True/False
                          </SelectItem>
                        </SelectContent>
                      </Select>

                      {activeQuestion.kind === "Multi Select" && (
                        <Select
                          value={activeQuestion.multiGrading}
                          onValueChange={(v) =>
                            updateQuestion(activeQuestion.id, (prev) => ({
                              ...prev,
                              multiGrading: v as MultiGrading,
                            }))
                          }
                        >
                          <SelectTrigger className="h-9 w-44 rounded-sm px-3 text-sm">
                            <SelectValue>
                              {MULTI_GRADING_LABELS[activeQuestion.multiGrading]}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Partial Credit" className="text-sm">
                              Partial Credit
                            </SelectItem>
                            <SelectItem value="All-or-Nothing" className="text-sm">
                              All-or-Nothing
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      )}

                      <Input
                        type="text"
                        value={activeQuestion.topic}
                        onChange={(e) =>
                          updateQuestion(activeQuestion.id, (prev) => ({
                            ...prev,
                            topic: e.target.value,
                          }))
                        }
                        placeholder="Topic label"
                        className="h-9 w-40 rounded-sm px-3 text-sm"
                      />
                    </div>

                    {questions.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeQuestion(activeQuestion.id)}
                        className="h-9 rounded-sm px-2.5 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
                      >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                        Remove
                      </Button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="questionPrompt" className="text-sm font-medium">
                      Question Stem
                    </Label>
                    <Textarea
                      id="questionPrompt"
                      required
                      rows={3}
                      value={activeQuestion.prompt}
                      onChange={(e) =>
                        updateQuestion(activeQuestion.id, (prev) => ({
                          ...prev,
                          prompt: e.target.value,
                        }))
                      }
                      placeholder="Enter the question prompt for participants..."
                      className="rounded-sm bg-zinc-50/60 p-3 text-sm leading-relaxed dark:bg-zinc-900/60"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-medium">Answer Options</Label>
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                        {activeQuestion.kind === "Multi Select"
                          ? "Select all correct options"
                          : "Select one correct option"}
                      </span>
                    </div>

                    {activeQuestion.kind === "Multi Select" ? (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {activeQuestion.options.map((opt, i) => {
                          const checked = activeQuestion.correctOptionIds.includes(opt.id);
                          return (
                            <div
                              key={opt.id}
                              className={`flex items-center gap-3 rounded-sm border px-3.5 py-2.5 transition-colors motion-reduce:transition-none ${
                                checked
                                  ? "border-zinc-950 bg-zinc-950/[0.04] dark:border-zinc-200 dark:bg-white/[0.06]"
                                  : "border-zinc-900/10 bg-white dark:border-white/10 dark:bg-zinc-950/60"
                              }`}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() =>
                                  updateQuestion(activeQuestion.id, (prev) => {
                                    const exists = prev.correctOptionIds.includes(opt.id);
                                    const next = exists
                                      ? prev.correctOptionIds.filter((x) => x !== opt.id)
                                      : [...prev.correctOptionIds, opt.id];
                                    return {
                                      ...prev,
                                      correctOptionIds: next.length ? next : [opt.id],
                                    };
                                  })
                                }
                                aria-label={`Mark option ${i + 1} correct`}
                                className="rounded-sm text-black data-[state=checked]:border-zinc-950 data-[state=checked]:bg-zinc-200"
                              />
                              <span className="font-mono text-xs text-zinc-400">
                                {String.fromCharCode(65 + i)}
                              </span>
                              <input
                                type="text"
                                required
                                value={opt.label}
                                onChange={(e) =>
                                  updateQuestion(activeQuestion.id, (prev) => ({
                                    ...prev,
                                    options: prev.options.map((o) =>
                                      o.id === opt.id ? { ...o, label: e.target.value } : o
                                    ),
                                  }))
                                }
                                placeholder={`Option ${i + 1}`}
                                className="w-full bg-transparent text-sm focus:outline-none"
                              />
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <RadioGroup
                        value={
                          activeQuestion.correctOptionIds[0] ??
                          activeQuestion.options[0]?.id
                        }
                        onValueChange={(val) =>
                          updateQuestion(activeQuestion.id, (prev) => ({
                            ...prev,
                            correctOptionIds: [val],
                          }))
                        }
                        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                      >
                        {activeQuestion.options.map((opt, i) => {
                          const checked = activeQuestion.correctOptionIds[0] === opt.id;
                          return (
                            <div
                              key={opt.id}
                              className={`flex items-center gap-3 rounded-sm border px-3.5 py-2.5 transition-colors motion-reduce:transition-none ${
                                checked
                                  ? "border-zinc-950 bg-zinc-950/[0.04] dark:border-zinc-200 dark:bg-white/[0.06]"
                                  : "border-zinc-900/10 bg-white dark:border-white/10 dark:bg-zinc-950/60"
                              }`}
                            >
                              <RadioGroupItem
                                value={opt.id}
                                aria-label={`Mark option ${i + 1} correct`}
                                className="border-zinc-400 text-black data-[state=checked]:border-zinc-950 data-[state=checked]:bg-zinc-200"
                              />
                              <span className="font-mono text-xs text-zinc-400">
                                {String.fromCharCode(65 + i)}
                              </span>
                              <input
                                type="text"
                                required
                                readOnly={activeQuestion.kind === "True/False"}
                                value={opt.label}
                                onChange={(e) =>
                                  updateQuestion(activeQuestion.id, (prev) => ({
                                    ...prev,
                                    options: prev.options.map((o) =>
                                      o.id === opt.id ? { ...o, label: e.target.value } : o
                                    ),
                                  }))
                                }
                                placeholder={`Option ${i + 1}`}
                                className="w-full bg-transparent text-sm focus:outline-none"
                              />
                            </div>
                          );
                        })}
                      </RadioGroup>
                    )}
                  </div>

                  {touchedSubmit &&
                    questionErrors[
                      questions.findIndex((q) => q.id === activeQuestion.id)
                    ]?.length > 0 && (
                      <div className="rounded-sm border border-zinc-950/25 bg-zinc-50 px-3.5 py-2 font-mono text-xs text-zinc-900 dark:border-white/25 dark:bg-zinc-900 dark:text-zinc-200">
                        {questionErrors[
                          questions.findIndex((q) => q.id === activeQuestion.id)
                        ].join(" · ")}
                      </div>
                    )}
                </div>
              </section>
            </div>
          </form>
        </motion.main>
      </div>
    </MotionConfig>
  );
}
