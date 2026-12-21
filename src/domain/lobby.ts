import { allocateExactPoints } from "./scoring";

export const TERMINAL_ROOM_STATUSES = new Set([
  "expired",
  "ended",
  "closed",
  "archived",
]);

export const REUSABLE_ROOM_STATUSES = TERMINAL_ROOM_STATUSES;

export function isTerminalStatus(status: string): boolean {
  return TERMINAL_ROOM_STATUSES.has(status.toLowerCase());
}

export function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export type CountdownState =
  | { mode: "live"; label: string; detail: string }
  | { mode: "closed"; label: string; detail: string }
  | { mode: "waiting"; label: string; detail: string }
  | { mode: "overdue"; label: string; detail: string }
  | { mode: "countdown"; label: string; detail: string };

export function computeCountdownState(input: {
  status: string;
  scheduledStartAt: string | null;
  nowMs: number;
  clockOffsetMs?: number;
  formatLocaleTime?: (targetMs: number) => string;
}): CountdownState {
  if (input.status === "live") {
    return {
      mode: "live",
      label: "LIVE NOW",
      detail: "Session has started.",
    };
  }
  if (isTerminalStatus(input.status)) {
    return {
      mode: "closed",
      label: input.status.toUpperCase(),
      detail: "This lobby has ended.",
    };
  }

  if (!input.scheduledStartAt) {
    return {
      mode: "waiting",
      label: "STANDBY",
      detail: "Waiting for host to start the session.",
    };
  }

  const targetMs = Date.parse(input.scheduledStartAt);
  if (Number.isNaN(targetMs)) {
    return {
      mode: "waiting",
      label: "STANDBY",
      detail: "Waiting for host to start the session.",
    };
  }

  const adjustedNow = input.nowMs + (input.clockOffsetMs ?? 0);
  const remainingMs = targetMs - adjustedNow;

  if (remainingMs <= 0) {
    return {
      mode: "overdue",
      label: "00:00",
      detail: "Scheduled start time reached — waiting for host to launch.",
    };
  }

  const formattedTarget = input.formatLocaleTime
    ? input.formatLocaleTime(targetMs)
    : new Date(targetMs).toLocaleString();

  return {
    mode: "countdown",
    label: formatCountdown(remainingMs),
    detail: `Scheduled for ${formattedTarget}`,
  };
}

export function evaluatePointSplit(
  maxPoints: number,
  questionCount: number
): { ok: boolean; perQuestion: number | null; label: string } {
  const result = allocateExactPoints(maxPoints, questionCount);
  if (!result.ok) {
    if (
      !Number.isFinite(maxPoints) ||
      maxPoints <= 0 ||
      !Number.isInteger(questionCount) ||
      questionCount <= 0
    ) {
      return { ok: false, perQuestion: null, label: "INVALID" };
    }
    return { ok: false, perQuestion: null, label: "NON-TERMINATING" };
  }
  return {
    ok: true,
    perQuestion: result.perQuestion,
    label: `${result.formatted} PTS / Q`,
  };
}

export function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function validateDraftPasscode(passcode: string): string | null {
  if (!passcode) {
    return "Set a dashboard passcode to lock /monitor before opening live telemetry.";
  }
  if (passcode.length < 4) {
    return "Use at least 4 characters so the dashboard passcode isn't trivially guessed.";
  }
  return null;
}

export interface DraftQuestionLike {
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionIds: string[];
}

export function validateDraftQuestions(
  questions: DraftQuestionLike[]
): string[][] {
  return questions.map((q, idx) => {
    const issues: string[] = [];
    if (!q.prompt.trim()) {
      issues.push(
        `Q${idx + 1} needs a question stem before participants can answer`
      );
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
}
