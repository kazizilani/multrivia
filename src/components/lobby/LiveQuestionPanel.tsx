import React from "react";
import { CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface LobbyQuestionItem {
  id: string;
  orderIndex: number;
  kind: string;
  topic: string;
  stem: string;
  points: string | number;
  durationSec: number;
  options: { id: string; label: string }[];
}

export interface AnswerReceipt {
  questionId: string;
  isCorrect: boolean;
  awardedPoints: number;
}

export function LiveQuestionPanel(props: {
  questions: LobbyQuestionItem[];
  activeQuestion: LobbyQuestionItem;
  selectedOptionIds: string[];
  receipts: Record<string, AnswerReceipt>;
  submitting: boolean;
  isTerminal: boolean;
  onSelectQuestion: (questionId: string) => void;
  onToggleOption: (optionId: string, kind: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const activeReceipt = props.receipts[props.activeQuestion.id];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-900/10 pb-3 dark:border-white/10">
        {props.questions.map((q) => {
          const isActive = props.activeQuestion.id === q.id;
          const receipt = props.receipts[q.id];
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => props.onSelectQuestion(q.id)}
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

      <form onSubmit={props.onSubmit} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-500">
          <span>
            Q{String(props.activeQuestion.orderIndex).padStart(2, "0")} ·{" "}
            {props.activeQuestion.kind} · {props.activeQuestion.topic}
          </span>
          <span className="tabular-nums">
            {props.activeQuestion.points} pts · {props.activeQuestion.durationSec}s
          </span>
        </div>

        <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
          {props.activeQuestion.stem}
        </h2>

        <div className="space-y-2">
          {props.activeQuestion.options.map((opt, idx) => {
            const checked = props.selectedOptionIds.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  props.onToggleOption(opt.id, props.activeQuestion.kind)
                }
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

        {activeReceipt && (
          <div className="flex items-center justify-between rounded-sm border border-zinc-900/15 bg-zinc-50 px-4 py-2.5 font-mono text-xs dark:border-white/15 dark:bg-zinc-900">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4" />
              {activeReceipt.isCorrect
                ? "Correct response recorded"
                : "Response recorded"}
            </span>
            <span className="tabular-nums">
              +{activeReceipt.awardedPoints} pts
            </span>
          </div>
        )}

        <Button
          type="submit"
          disabled={
            props.submitting ||
            props.selectedOptionIds.length === 0 ||
            props.isTerminal
          }
          className="h-10 w-full justify-between rounded-sm bg-zinc-950 px-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          <span>{props.submitting ? "Submitting..." : "Submit Answer"}</span>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
