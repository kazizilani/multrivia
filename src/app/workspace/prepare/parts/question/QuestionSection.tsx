"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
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

export type QuestionKind = "Single Choice" | "Multi Select" | "True/False";
export type MultiGrading = "Partial Credit" | "All-or-Nothing";

export interface DraftQuestion {
    id: string;
    kind: QuestionKind;
    topic: string;
    prompt: string;
    options: { id: string; label: string }[];
    correctOptionIds: string[];
    multiGrading: MultiGrading;
    durationSec: number;
    source?: "manual" | "ai";
}

interface QuestionSectionProps {
    sessionCode?: string;
    onDraftWithAi?: () => void;
    isDrafting?: boolean;
    totalPoints?: number;
    quotaRequired?: number | null;
    quotaBank?: number | null;
    allowExtraQuestions?: boolean;
    defaultDurationSec?: number;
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

function makeDefaultQuestion(
    durationSec: number,
    id?: string
): DraftQuestion {
    return {
        id: id ?? `q_${crypto.randomUUID().slice(0, 8)}`,
        kind: "Single Choice",
        topic: "",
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
        source: "manual",
    };
}

function normalizeGeneratedQuestion(
    q: GeneratedDraftQuestion,
    fallbackDurationSec: number,
    seenIds: Set<string>
): DraftQuestion {
    const safeId =
        q.id && !seenIds.has(q.id)
            ? q.id
            : `q_${crypto.randomUUID().slice(0, 8)}`;
    seenIds.add(safeId);

    if (q.kind === "True/False") {
        const validCorrect = q.correctOptionIds.filter(
            (id) => id === "true" || id === "false"
        );
        return {
            id: safeId,
            kind: "True/False",
            topic: q.topic.trim(),
            prompt: q.prompt.trim(),
            options: [
                { id: "true", label: "True" },
                { id: "false", label: "False" },
            ],
            correctOptionIds: validCorrect.length > 0 ? [validCorrect[0]] : ["true"],
            multiGrading: "All-or-Nothing",
            durationSec: Number(q.durationSec) || fallbackDurationSec,
            source: "ai",
        };
    }

    const options =
        q.options.length >= 2
            ? q.options.map((o, idx) => ({
                id: o.id || `opt_${idx + 1}`,
                label: o.label.trim(),
            }))
            : makeDefaultQuestion(fallbackDurationSec).options;

    const validIds = q.correctOptionIds.filter((id) =>
        options.some((o) => o.id === id)
    );
    const correctOptionIds =
        validIds.length > 0
            ? q.kind === "Single Choice"
                ? [validIds[0]]
                : validIds
            : [options[0].id];

    return {
        id: safeId,
        kind: q.kind,
        topic: q.topic.trim(),
        prompt: q.prompt.trim(),
        options,
        correctOptionIds,
        multiGrading: q.multiGrading ?? "Partial Credit",
        durationSec: Number(q.durationSec) || fallbackDurationSec,
        source: "ai",
    };
}

async function persistQuestions(
    sessionCode: string,
    questions: DraftQuestion[]
): Promise<{ ok: boolean; count: number }> {
    const res = await fetch("/api/questions/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            sessionCode: sessionCode.trim().toLowerCase(),
            questions,
        }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.error || `Save failed (${res.status})`);
    }
    return data as { ok: boolean; count: number };
}

export function QuestionSection({
    sessionCode,
    onDraftWithAi,
    isDrafting = false,
    totalPoints = 10,
    quotaRequired = null,
    quotaBank = null,
    allowExtraQuestions = false,
    defaultDurationSec = 30,
}: QuestionSectionProps) {
    const [questions, setQuestions] = useState<DraftQuestion[]>(() => [
        makeDefaultQuestion(defaultDurationSec, "q_initial_1"),
    ]);
    const [activeQuestionId, setActiveQuestionId] = useState<string>(
        () => questions[0].id
    );
    const [showGemini, setShowGemini] = useState(false);
    const [geminiNotice, setGeminiNotice] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const activeQuestion = useMemo(
        () => questions.find((q) => q.id === activeQuestionId) ?? questions[0],
        [questions, activeQuestionId]
    );

    const activeIndex = questions.findIndex((q) => q.id === activeQuestion.id);

    useEffect(() => {
        const code = sessionCode?.trim();
        if (!code) return;

        const hasContent = questions.some(
            (q) =>
                q.prompt.trim().length > 0 ||
                q.options.some((o) => o.label.trim().length > 0)
        );
        if (!hasContent) return;

        const timer = window.setTimeout(() => {
            persistQuestions(code, questions).catch((err) => {
                setErrorMessage(
                    err instanceof Error ? err.message : "Failed to save questions."
                );
            });
        }, 400);

        return () => window.clearTimeout(timer);
    }, [sessionCode, questions]);

    function updateQuestion(
        id: string,
        updater: (prev: DraftQuestion) => DraftQuestion
    ) {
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
                    multiGrading: "All-or-Nothing",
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
        const next = makeDefaultQuestion(defaultDurationSec);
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

    function handleGeminiGenerated(
        generated: GeneratedDraftQuestion[],
        mode: "append" | "replace"
    ) {
        if (generated.length === 0) {
            setErrorMessage("Gemini returned no draft questions to insert.");
            return;
        }

        setErrorMessage(null);
        const seenIds = new Set<string>(
            mode === "replace" ? [] : questions.map((q) => q.id)
        );
        const normalized = generated.map((q) =>
            normalizeGeneratedQuestion(q, defaultDurationSec, seenIds)
        );

        const nextQuestions =
            mode === "replace"
                ? normalized
                : questions.length === 1 &&
                    !questions[0].prompt.trim() &&
                    questions[0].options.every((o) => !o.label.trim())
                    ? normalized
                    : [...questions, ...normalized];

        setQuestions(nextQuestions);
        setActiveQuestionId(normalized[0].id);
        setShowGemini(false);

        const kindsSummary = Array.from(new Set(normalized.map((q) => q.kind))).join(
            ", "
        );
        setGeminiNotice(
            `${mode === "replace" ? "Replaced with" : "Appended"} ${normalized.length} AI draft${normalized.length === 1 ? "" : "s"} (${kindsSummary}).`
        );

        const code = sessionCode?.trim();
        if (code) {
            persistQuestions(code, nextQuestions).catch((err) => {
                setErrorMessage(
                    err instanceof Error ? err.message : "Failed to save questions."
                );
            });
        }
    }

    const quotaLabel =
        quotaRequired !== null && quotaBank !== null
            ? `${questions.length}/${quotaBank} bank · ${quotaRequired} req`
            : `${questions.length} drafts`;

    return (
        <section className="flex flex-1 flex-col divide-y divide-border">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/30 px-4 py-2.5 sm:px-5">
                <div className="flex flex-wrap items-center gap-1">
                    {questions.map((q, idx) => {
                        const isSelected = q.id === activeQuestion.id;
                        return (
                            <button
                                key={q.id}
                                type="button"
                                onClick={() => setActiveQuestionId(q.id)}
                                className={`rounded-sm px-3 py-1.5 font-mono text-xs font-medium tabular-nums ${isSelected
                                    ? "bg-foreground text-background"
                                    : "text-muted-foreground hover:bg-muted"
                                    }`}
                            >
                                Q{String(idx + 1).padStart(2, "0")}
                                {q.source === "ai" ? "*" : ""}
                            </button>
                        );
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground sm:inline">
                        {quotaLabel} · {totalPoints} pts
                        {allowExtraQuestions ? " · m/n" : ""}
                    </span>

                    <Button
                        type="button"
                        variant={showGemini ? "default" : "outline"}
                        size="sm"
                        disabled={isDrafting}
                        onClick={() => {
                            setShowGemini((open) => {
                                const nextOpen = !open;
                                if (nextOpen) onDraftWithAi?.();
                                return nextOpen;
                            });
                        }}
                        className="h-8 gap-1.5 rounded-sm px-3 font-mono text-xs uppercase tracking-wider"
                    >
                        <Sparkles className="h-3.5 w-3.5" />
                        {isDrafting ? "Drafting..." : "Draft with AI"}
                    </Button>

                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addQuestion}
                        className="h-8 gap-1.5 rounded-sm px-3 font-mono text-xs uppercase tracking-wider"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                    </Button>
                </div>
            </div>

            {errorMessage && (
                <div
                    role="alert"
                    className="bg-muted/60 px-4 py-2 font-mono text-xs text-red-800 dark:text-red-300 sm:px-5"
                >
                    {errorMessage}
                </div>
            )}

            {geminiNotice && !errorMessage && (
                <div
                    role="status"
                    className="flex items-center justify-between gap-2 bg-muted/40 px-4 py-2 text-xs sm:px-5"
                >
                    <span className="flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        {geminiNotice}
                    </span>
                    <button
                        type="button"
                        onClick={() => setGeminiNotice(null)}
                        className="font-mono text-[11px] text-muted-foreground hover:text-foreground"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {showGemini && (
                <GeminiQuestionGenerator
                    defaultDurationSec={defaultDurationSec}
                    onGenerated={handleGeminiGenerated}
                    onClose={() => setShowGemini(false)}
                />
            )}

            <div className="flex-1 space-y-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                            #{String(activeIndex + 1).padStart(2, "0")}
                        </span>

                        <Select
                            value={activeQuestion.kind}
                            onValueChange={(v) =>
                                handleKindChange(
                                    activeQuestion.id,
                                    v as QuestionKind
                                )
                            }
                        >
                            <SelectTrigger className="h-9 w-40 rounded-sm text-sm">
                                <SelectValue>
                                    {QUESTION_KIND_LABELS[activeQuestion.kind]}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Single Choice">
                                    Single Choice
                                </SelectItem>
                                <SelectItem value="Multi Select">
                                    Multi Select
                                </SelectItem>
                                <SelectItem value="True/False">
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
                                <SelectTrigger className="h-9 w-40 rounded-sm text-sm">
                                    <SelectValue>
                                        {
                                            MULTI_GRADING_LABELS[
                                            activeQuestion.multiGrading
                                            ]
                                        }
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Partial Credit">
                                        Partial Credit
                                    </SelectItem>
                                    <SelectItem value="All-or-Nothing">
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
                            className="h-9 w-36 rounded-sm text-sm"
                        />
                    </div>

                    {questions.length > 1 && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeQuestion(activeQuestion.id)}
                            className="h-9 rounded-sm px-2.5 text-muted-foreground hover:text-foreground"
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
                        rows={3}
                        value={activeQuestion.prompt}
                        onChange={(e) =>
                            updateQuestion(activeQuestion.id, (prev) => ({
                                ...prev,
                                prompt: e.target.value,
                            }))
                        }
                        placeholder="Enter the question prompt for participants..."
                        className="rounded-sm text-sm"
                    />
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium">Answer Options</Label>
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                            {activeQuestion.kind === "Multi Select"
                                ? "Select all correct options"
                                : "Select one correct option"}
                        </span>
                    </div>

                    {activeQuestion.kind === "Multi Select" ? (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {activeQuestion.options.map((opt, i) => {
                                const checked =
                                    activeQuestion.correctOptionIds.includes(
                                        opt.id
                                    );
                                return (
                                    <div
                                        key={opt.id}
                                        className={`flex items-center gap-2.5 rounded-sm border px-3 py-2 ${checked
                                            ? "border-foreground bg-muted/40"
                                            : "border-border"
                                            }`}
                                    >
                                        <Checkbox
                                            checked={checked}
                                            onCheckedChange={() =>
                                                updateQuestion(
                                                    activeQuestion.id,
                                                    (prev) => {
                                                        const exists =
                                                            prev.correctOptionIds.includes(
                                                                opt.id
                                                            );
                                                        const next = exists
                                                            ? prev.correctOptionIds.filter(
                                                                (x) =>
                                                                    x !== opt.id
                                                            )
                                                            : [
                                                                ...prev.correctOptionIds,
                                                                opt.id,
                                                            ];
                                                        return {
                                                            ...prev,
                                                            correctOptionIds:
                                                                next.length
                                                                    ? next
                                                                    : [opt.id],
                                                        };
                                                    }
                                                )
                                            }
                                            aria-label={`Mark option ${i + 1} correct`}
                                        />
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {String.fromCharCode(65 + i)}
                                        </span>
                                        <input
                                            type="text"
                                            value={opt.label}
                                            onChange={(e) =>
                                                updateQuestion(
                                                    activeQuestion.id,
                                                    (prev) => ({
                                                        ...prev,
                                                        options: prev.options.map(
                                                            (o) =>
                                                                o.id === opt.id
                                                                    ? {
                                                                        ...o,
                                                                        label: e
                                                                            .target
                                                                            .value,
                                                                    }
                                                                    : o
                                                        ),
                                                    })
                                                )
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
                            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                        >
                            {activeQuestion.options.map((opt, i) => {
                                const checked =
                                    activeQuestion.correctOptionIds[0] ===
                                    opt.id;
                                return (
                                    <div
                                        key={opt.id}
                                        className={`flex items-center gap-2.5 rounded-sm border px-3 py-2 ${checked
                                            ? "border-foreground bg-muted/40"
                                            : "border-border"
                                            }`}
                                    >
                                        <RadioGroupItem
                                            value={opt.id}
                                            aria-label={`Mark option ${i + 1} correct`}
                                        />
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {String.fromCharCode(65 + i)}
                                        </span>
                                        <input
                                            type="text"
                                            readOnly={
                                                activeQuestion.kind ===
                                                "True/False"
                                            }
                                            value={opt.label}
                                            onChange={(e) =>
                                                updateQuestion(
                                                    activeQuestion.id,
                                                    (prev) => ({
                                                        ...prev,
                                                        options: prev.options.map(
                                                            (o) =>
                                                                o.id === opt.id
                                                                    ? {
                                                                        ...o,
                                                                        label: e
                                                                            .target
                                                                            .value,
                                                                    }
                                                                    : o
                                                        ),
                                                    })
                                                )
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
            </div>

            <input
                type="hidden"
                name="draft_count"
                value={String(questions.length)}
            />
            {questions.map((q, idx) => (
                <div key={q.id} className="hidden">
                    <input type="hidden" name={`q_${idx}_id`} value={q.id} />
                    <input type="hidden" name={`q_${idx}_kind`} value={q.kind} />
                    <input type="hidden" name={`q_${idx}_topic`} value={q.topic} />
                    <input type="hidden" name={`q_${idx}_prompt`} value={q.prompt} />
                    <input
                        type="hidden"
                        name={`q_${idx}_options`}
                        value={JSON.stringify(q.options)}
                    />
                    <input
                        type="hidden"
                        name={`q_${idx}_correct`}
                        value={JSON.stringify(q.correctOptionIds)}
                    />
                    <input
                        type="hidden"
                        name={`q_${idx}_multi_grading`}
                        value={q.multiGrading}
                    />
                    <input
                        type="hidden"
                        name={`q_${idx}_duration_sec`}
                        value={String(q.durationSec)}
                    />
                    <input
                        type="hidden"
                        name={`q_${idx}_source`}
                        value={q.source ?? "manual"}
                    />
                </div>
            ))}
        </section>
    );
}