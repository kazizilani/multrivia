"use client";

import { useState } from "react";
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

export type GeneratedQuestionKind =
    | "Single Choice"
    | "Multi Select"
    | "True/False";

export type GeneratorKindOption = GeneratedQuestionKind | "Mixed";

export interface GeneratedDraftQuestion {
    id: string;
    kind: GeneratedQuestionKind;
    topic: string;
    prompt: string;
    options: { id: string; label: string }[];
    correctOptionIds: string[];
    multiGrading: "Partial Credit" | "All-or-Nothing";
    durationSec: number;
}

interface GeminiQuestionGeneratorProps {
    defaultDurationSec?: number;
    onGenerated: (
        questions: GeneratedDraftQuestion[],
        mode: "append" | "replace"
    ) => void;
    onClose: () => void;
}

export default function GeminiQuestionGenerator({
    defaultDurationSec = 30,
    onGenerated,
    onClose,
}: GeminiQuestionGeneratorProps) {
    const [topic, setTopic] = useState("");
    const [notes, setNotes] = useState("");
    const [count, setCount] = useState(3);
    const [kind, setKind] = useState<GeneratorKindOption>("Mixed");
    const [mode, setMode] = useState<"append" | "replace">("append");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleGenerate() {
        setError(null);
        setLoading(true);

        try {
            const res = await fetch("/api/questions/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    topic,
                    notes,
                    count,
                    kind,
                    defaultDurationSec,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data?.error ?? "Generation failed.");
                return;
            }

            const list = Array.isArray(data?.questions)
                ? (data.questions as GeneratedDraftQuestion[])
                : [];
            if (list.length === 0) {
                setError("No questions returned.");
                return;
            }

            onGenerated(list, mode);
        } catch {
            setError("Network error while calling /api/questions/generate.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="sticky top-0 z-20 space-y-3 border-b border-border bg-background/95 px-4 py-3.5 backdrop-blur-sm sm:px-5">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Draft with AI</span>
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onClose}
                    aria-label="Close AI generator"
                    className="h-7 w-7 p-0"
                >
                    <X className="h-3.5 w-3.5" />
                </Button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="ai-topic" className="text-xs">
                        Topic hint (optional)
                    </Label>
                    <Input
                        id="ai-topic"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="Auto-generated if left blank"
                        className="h-8 rounded-sm text-xs"
                    />
                </div>

                <div className="space-y-1">
                    <Label htmlFor="ai-kind" className="text-xs">
                        Mix / Type
                    </Label>
                    <Select
                        value={kind}
                        onValueChange={(v) => setKind(v as GeneratorKindOption)}
                    >
                        <SelectTrigger id="ai-kind" className="h-8 rounded-sm text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="Mixed">Mixed (All Types)</SelectItem>
                            <SelectItem value="Single Choice">Single Choice</SelectItem>
                            <SelectItem value="Multi Select">Multi Select</SelectItem>
                            <SelectItem value="True/False">True/False</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="space-y-1">
                    <Label htmlFor="ai-count" className="text-xs">
                        Count
                    </Label>
                    <Input
                        id="ai-count"
                        type="number"
                        min={1}
                        max={10}
                        value={count}
                        onChange={(e) => setCount(Number(e.target.value) || 1)}
                        className="h-8 rounded-sm font-mono text-xs"
                    />
                </div>
            </div>

            <div className="space-y-1">
                <Label htmlFor="ai-notes" className="text-xs">
                    Source Notes / Materials
                </Label>
                <Textarea
                    id="ai-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Paste lecture notes, slides, or rubric constraints..."
                    className="rounded-sm text-xs"
                />
            </div>

            {error && (
                <p
                    role="alert"
                    className="font-mono text-xs text-red-700 dark:text-red-300"
                >
                    {error}
                </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
                <Select
                    value={mode}
                    onValueChange={(v) => setMode(v as "append" | "replace")}
                >
                    <SelectTrigger className="h-8 w-28 rounded-sm font-mono text-xs">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="append">Append</SelectItem>
                        <SelectItem value="replace">Replace</SelectItem>
                    </SelectContent>
                </Select>

                <Button
                    type="button"
                    size="sm"
                    disabled={loading}
                    onClick={handleGenerate}
                    className="h-8 gap-1.5 rounded-sm font-mono text-xs uppercase tracking-wider"
                >
                    {loading ? (
                        <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Generating...
                        </>
                    ) : (
                        <>
                            <Sparkles className="h-3.5 w-3.5" />
                            Generate Drafts
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}