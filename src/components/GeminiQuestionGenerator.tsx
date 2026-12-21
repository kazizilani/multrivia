"use client";

import React, { useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export interface GeneratedDraftQuestion {
  id: string;
  kind: "Single Choice" | "Multi Select" | "True/False";
  topic: string;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionIds: string[];
  multiGrading: "Partial Credit" | "All-or-Nothing";
  durationSec: number;
}

type QuestionTypeOption = "mixed" | "single" | "multi" | "true_false";
type InsertMode = "append" | "replace";

const TYPE_LABELS: Record<QuestionTypeOption, string> = {
  mixed: "Mixed Types",
  single: "Single Choice",
  multi: "Multi Select",
  true_false: "True / False",
};

export default function GeminiQuestionGenerator(props: {
  defaultDurationSec: number;
  onGenerated: (
    questions: GeneratedDraftQuestion[],
    mode: InsertMode,
    model: string
  ) => void;
  onClose: () => void;
}) {
  const [material, setMaterial] = useState("");
  const [count, setCount] = useState<number>(5);
  const [questionType, setQuestionType] =
    useState<QuestionTypeOption>("mixed");
  const [topic, setTopic] = useState("");
  const [mode, setMode] = useState<InsertMode>("append");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setError(null);
    if (material.trim().length < 20) {
      setError("Paste at least 20 characters of text material first.");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/questions/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          material: material.trim(),
          count: Math.min(20, Math.max(1, Number(count) || 5)),
          questionType,
          topic: topic.trim() || undefined,
          durationSec: Math.min(
            600,
            Math.max(5, Number(props.defaultDurationSec) || 30)
          ),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Failed to generate questions with Gemini.");
        return;
      }

      const generated = Array.isArray(data?.questions)
        ? (data.questions as GeneratedDraftQuestion[])
        : [];
      if (generated.length === 0) {
        setError("Gemini returned no usable questions. Try different text.");
        return;
      }

      props.onGenerated(generated, mode, String(data?.model ?? "gemini"));
      setMaterial("");
    } catch {
      setError(
        "Network error while contacting /api/questions/generate. Please retry."
      );
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-3 border-b border-zinc-900/10 bg-zinc-50/90 p-4 dark:border-white/10 dark:bg-zinc-900/60 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-zinc-900 dark:text-zinc-100" />
          <h3 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-zinc-950 dark:text-zinc-100">
            Generate Questions from Text (Gemini)
          </h3>
        </div>
        <button
          type="button"
          onClick={props.onClose}
          aria-label="Close Gemini generator"
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-950 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-sm border-y border-r border-l-4 border-zinc-900/15 border-l-zinc-950 bg-white px-3 py-2 text-xs text-zinc-900 dark:border-white/15 dark:border-l-white dark:bg-zinc-950 dark:text-zinc-100"
        >
          {error}
        </div>
      )}

      <div className="space-y-1">
        <Label htmlFor="geminiMaterial" className="text-xs font-medium">
          Source Material
        </Label>
        <Textarea
          id="geminiMaterial"
          rows={5}
          value={material}
          onChange={(e) => setMaterial(e.target.value)}
          placeholder="Paste lecture notes, article paragraphs, documentation, or study material here..."
          className="rounded-sm bg-white p-3 text-sm leading-relaxed dark:bg-zinc-950"
        />
        <div className="flex justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-500">
          <span>Minimum 20 characters</span>
          <span className="tabular-nums">
            {material.length.toLocaleString()} / 40,000 chars
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
        <div className="space-y-1">
          <Label
            htmlFor="geminiCount"
            className="font-mono text-[10px] uppercase tracking-wider text-zinc-500"
          >
            Count
          </Label>
          <Input
            id="geminiCount"
            type="number"
            min={1}
            max={20}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="h-9 rounded-sm bg-white px-2.5 font-mono text-sm tabular-nums dark:bg-zinc-950"
          />
        </div>

        <div className="space-y-1">
          <Label className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Format
          </Label>
          <Select
            value={questionType}
            onValueChange={(v) => setQuestionType(v as QuestionTypeOption)}
          >
            <SelectTrigger className="h-9 w-full rounded-sm bg-white px-2.5 text-sm dark:bg-zinc-950">
              <SelectValue>{TYPE_LABELS[questionType]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mixed">Mixed Types</SelectItem>
              <SelectItem value="single">Single Choice</SelectItem>
              <SelectItem value="multi">Multi Select</SelectItem>
              <SelectItem value="true_false">True / False</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label
            htmlFor="geminiTopic"
            className="font-mono text-[10px] uppercase tracking-wider text-zinc-500"
          >
            Topic (optional)
          </Label>
          <Input
            id="geminiTopic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Auto-detect"
            className="h-9 rounded-sm bg-white px-2.5 text-sm dark:bg-zinc-950"
          />
        </div>

        <div className="space-y-1">
          <Label className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Insert Mode
          </Label>
          <Select
            value={mode}
            onValueChange={(v) => setMode(v as InsertMode)}
          >
            <SelectTrigger className="h-9 w-full rounded-sm bg-white px-2.5 text-sm dark:bg-zinc-950">
              <SelectValue>
                {mode === "append" ? "Append" : "Replace All"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="append">Append</SelectItem>
              <SelectItem value="replace">Replace All</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={props.onClose}
          disabled={generating}
          className="h-9 rounded-sm px-3 font-mono text-xs uppercase tracking-wider"
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() => void handleGenerate()}
          disabled={generating || material.trim().length < 20}
          className="h-9 gap-1.5 rounded-sm bg-zinc-950 px-4 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          {generating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Generate Questions
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
