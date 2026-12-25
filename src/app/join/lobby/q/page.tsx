"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Clock,
    Lock,
    RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type QuestionKind = "Single Choice" | "Multi Select" | "True/False";

interface QuestionOption {
    id: string;
    label: string;
}

interface LiveQuestion {
    id: string;
    kind: QuestionKind;
    topic: string;
    durationSec: number;
    prompt: string;
    options: QuestionOption[];
}

const MOCK_QUESTIONS: LiveQuestion[] = [
    {
        id: "q1",
        kind: "Single Choice",
        topic: "Networking",
        durationSec: 30,
        prompt: "Which transport protocol guarantees ordered, reliable delivery?",
        options: [
            { id: "a", label: "UDP" },
            { id: "b", label: "TCP" },
            { id: "c", label: "ICMP" },
            { id: "d", label: "ARP" },
        ],
    },
    {
        id: "q2",
        kind: "True/False",
        topic: "Databases",
        durationSec: 20,
        prompt:
            "A B-tree index can speed up range queries as well as equality lookups.",
        options: [
            { id: "true", label: "True" },
            { id: "false", label: "False" },
        ],
    },
    {
        id: "q3",
        kind: "Multi Select",
        topic: "Web Systems",
        durationSec: 40,
        prompt: "Which HTTP methods are idempotent by specification?",
        options: [
            { id: "get", label: "GET" },
            { id: "put", label: "PUT" },
            { id: "post", label: "POST" },
            { id: "delete", label: "DELETE" },
        ],
    },
];

function JoinQuestionContent() {
    const searchParams = useSearchParams();

    const code = (searchParams.get("code") ?? "local-9f4a2c").trim().toLowerCase();
    const studentId = (searchParams.get("id") ?? "u105").trim().toLowerCase();
    const studentName = (searchParams.get("name") ?? "Participant").trim();
    const sp = searchParams.get("sp") ?? "";

    const rosterLabel = useMemo(
        () => `${studentId}(${studentName})`,
        [studentId, studentName]
    );

    const [qIndex, setQIndex] = useState(0);
    const [selections, setSelections] = useState<Record<string, string[]>>({});
    const [submittedByQ, setSubmittedByQ] = useState<Record<string, boolean>>({});
    const [secondsLeft, setSecondsLeft] = useState<number>(
        MOCK_QUESTIONS[0].durationSec
    );

    const question = MOCK_QUESTIONS[qIndex] ?? MOCK_QUESTIONS[0];
    const selectedIds = selections[question.id] ?? [];
    const isSubmitted = Boolean(submittedByQ[question.id]);

    useEffect(() => {
        setSecondsLeft(question.durationSec);
    }, [question.id, question.durationSec]);

    useEffect(() => {
        if (isSubmitted) return;
        const timer = window.setInterval(() => {
            setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [question.id, isSubmitted]);

    function handleSelectSingle(optionId: string) {
        if (isSubmitted) return;
        setSelections((prev) => ({ ...prev, [question.id]: [optionId] }));
    }

    function handleToggleMulti(optionId: string) {
        if (isSubmitted) return;
        setSelections((prev) => {
            const current = prev[question.id] ?? [];
            const exists = current.includes(optionId);
            const next = exists
                ? current.filter((id) => id !== optionId)
                : [...current, optionId];
            return { ...prev, [question.id]: next };
        });
    }

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (selectedIds.length === 0) return;
        setSubmittedByQ((prev) => ({ ...prev, [question.id]: true }));
    }

    function handleUnlockEdit() {
        setSubmittedByQ((prev) => ({ ...prev, [question.id]: false }));
    }

    const lobbyHref = useMemo(() => {
        const params = new URLSearchParams({
            code,
            id: studentId,
            name: studentName,
        });
        if (sp) params.set("sp", sp);
        return `/join/lobby?${params.toString()}`;
    }, [code, studentId, studentName, sp]);

    const progressPct = Math.max(
        0,
        Math.min(100, Math.round((secondsLeft / question.durationSec) * 100))
    );

    const answeredCount = Object.values(submittedByQ).filter(Boolean).length;

    return (
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col justify-center px-4 py-6 sm:px-6">
            {/* Top status bar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                        href={lobbyHref}
                        className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Lobby
                    </Link>
                    <span className="font-mono text-xs font-semibold">{rosterLabel}</span>
                    <span className="rounded-sm border border-border bg-muted/40 px-2 py-0.5 font-mono text-[10px]">
                        {code}
                    </span>
                </div>

                <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
                    <span>
                        {answeredCount}/{MOCK_QUESTIONS.length} submitted
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        {secondsLeft}s
                    </span>
                </div>
            </div>

            {/* Question switcher tabs for UI preview */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                    {MOCK_QUESTIONS.map((q, idx) => {
                        const active = idx === qIndex;
                        const done = Boolean(submittedByQ[q.id]);
                        return (
                            <button
                                key={q.id}
                                type="button"
                                onClick={() => setQIndex(idx)}
                                className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-xs ${active
                                        ? "border-foreground bg-foreground text-background"
                                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                                    }`}
                            >
                                <span>Q{String(idx + 1).padStart(2, "0")}</span>
                                {done && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                            </button>
                        );
                    })}
                </div>

                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    UI Preview · No Answer Key
                </span>
            </div>

            {/* Main question card */}
            <form
                onSubmit={handleSubmit}
                className="overflow-hidden rounded-lg border border-border bg-background"
            >
                <div className="h-1 w-full bg-muted">
                    <div
                        className="h-full bg-foreground transition-[width] duration-500"
                        style={{ width: `${progressPct}%` }}
                    />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-5 py-3 font-mono text-xs text-muted-foreground">
                    <span>
                        Q{String(qIndex + 1).padStart(2, "0")} /{" "}
                        {String(MOCK_QUESTIONS.length).padStart(2, "0")} · {question.kind}
                    </span>
                    <span>{question.topic}</span>
                </div>

                <div className="space-y-5 p-5">
                    <h1 className="text-lg font-semibold leading-snug">
                        {question.prompt}
                    </h1>

                    {question.kind === "Multi Select" ? (
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {question.options.map((opt, idx) => {
                                const checked = selectedIds.includes(opt.id);
                                return (
                                    <label
                                        key={opt.id}
                                        className={`flex cursor-pointer items-center gap-3 rounded-sm border px-3.5 py-3 text-sm transition-colors ${checked
                                                ? "border-foreground bg-muted/50"
                                                : "border-border hover:bg-muted/20"
                                            } ${isSubmitted ? "cursor-default opacity-80" : ""}`}
                                    >
                                        <Checkbox
                                            checked={checked}
                                            disabled={isSubmitted}
                                            onCheckedChange={() => handleToggleMulti(opt.id)}
                                        />
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {String.fromCharCode(65 + idx)}
                                        </span>
                                        <span className="font-medium">{opt.label}</span>
                                    </label>
                                );
                            })}
                        </div>
                    ) : (
                        <RadioGroup
                            value={selectedIds[0] ?? ""}
                            onValueChange={handleSelectSingle}
                            disabled={isSubmitted}
                            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                        >
                            {question.options.map((opt, idx) => {
                                const checked = selectedIds[0] === opt.id;
                                return (
                                    <label
                                        key={opt.id}
                                        className={`flex cursor-pointer items-center gap-3 rounded-sm border px-3.5 py-3 text-sm transition-colors ${checked
                                                ? "border-foreground bg-muted/50"
                                                : "border-border hover:bg-muted/20"
                                            } ${isSubmitted ? "cursor-default opacity-80" : ""}`}
                                    >
                                        <RadioGroupItem value={opt.id} />
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {String.fromCharCode(65 + idx)}
                                        </span>
                                        <span className="font-medium">{opt.label}</span>
                                    </label>
                                );
                            })}
                        </RadioGroup>
                    )}

                    {isSubmitted && (
                        <div
                            role="status"
                            className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-muted/40 px-3.5 py-2.5 font-mono text-xs"
                        >
                            <span className="inline-flex items-center gap-2">
                                <Lock className="h-3.5 w-3.5 text-emerald-600" />
                                Response locked locally ({selectedIds.join(", ")})
                            </span>
                            <button
                                type="button"
                                onClick={handleUnlockEdit}
                                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                            >
                                <RotateCcw className="h-3 w-3" />
                                Change Answer
                            </button>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={qIndex === 0}
                            onClick={() => setQIndex((prev) => Math.max(0, prev - 1))}
                            className="rounded-sm font-mono text-xs"
                        >
                            Previous
                        </Button>

                        <div className="flex items-center gap-2">
                            {!isSubmitted ? (
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={selectedIds.length === 0}
                                    className="gap-1.5 rounded-sm font-mono text-xs uppercase tracking-wider"
                                >
                                    Submit Answer
                                </Button>
                            ) : qIndex < MOCK_QUESTIONS.length - 1 ? (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => setQIndex((prev) => prev + 1)}
                                    className="gap-1.5 rounded-sm font-mono text-xs uppercase tracking-wider"
                                >
                                    Next Question
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                            ) : (
                                <Link
                                    href="/monitor/dashboard"
                                    className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-foreground px-3 font-mono text-xs text-background hover:opacity-90"
                                >
                                    View Dashboard
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}

export default function JoinQuestionPage() {
    return (
        <Suspense
            fallback={
                <div className="mx-auto max-w-3xl px-4 py-12 font-mono text-xs text-muted-foreground">
                    Loading question...
                </div>
            }
        >
            <JoinQuestionContent />
        </Suspense>
    );
}