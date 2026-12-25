"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
    ArrowLeft,
    Award,
    CheckCircle2,
    CircleDashed,
    Eye,
    EyeOff,
    Lock,
    XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface QuestionResultRow {
    id: string;
    kind: "Single Choice" | "True/False" | "Multi Select";
    topic: string;
    prompt: string;
    status: "answered" | "absent";
    isCorrect?: boolean;
    submittedLabel: string;
    correctLabel: string;
    pointsEarned: number;
    pointsMax: number;
}

const MOCK_RESULTS: QuestionResultRow[] = [
    {
        id: "q1",
        kind: "Single Choice",
        topic: "Networking",
        prompt: "Which transport protocol guarantees ordered, reliable delivery?",
        status: "answered",
        isCorrect: true,
        submittedLabel: "TCP",
        correctLabel: "TCP",
        pointsEarned: 100,
        pointsMax: 100,
    },
    {
        id: "q2",
        kind: "True/False",
        topic: "Databases",
        prompt:
            "A B-tree index can speed up range queries as well as equality lookups.",
        status: "answered",
        isCorrect: true,
        submittedLabel: "True",
        correctLabel: "True",
        pointsEarned: 100,
        pointsMax: 100,
    },
    {
        id: "q3",
        kind: "Multi Select",
        topic: "Web Systems",
        prompt: "Which HTTP methods are idempotent by specification?",
        status: "absent",
        submittedLabel: "No submission",
        correctLabel: "GET, PUT, DELETE",
        pointsEarned: 0,
        pointsMax: 140,
    },
];

function JoinResultsContent() {
    const searchParams = useSearchParams();
    const [released, setReleased] = useState(true);

    const code = (searchParams.get("code") ?? "local-9f4a2c").trim().toLowerCase();
    const studentId = (searchParams.get("id") ?? "u105").trim().toLowerCase();
    const studentName = (searchParams.get("name") ?? "Participant").trim();
    const sp = searchParams.get("sp") ?? "";

    const rosterLabel = useMemo(
        () => `${studentId}(${studentName})`,
        [studentId, studentName]
    );

    const totalEarned = useMemo(
        () => MOCK_RESULTS.reduce((sum, r) => sum + r.pointsEarned, 0),
        []
    );
    const totalMax = useMemo(
        () => MOCK_RESULTS.reduce((sum, r) => sum + r.pointsMax, 0),
        []
    );
    const answeredCount = useMemo(
        () => MOCK_RESULTS.filter((r) => r.status === "answered").length,
        []
    );
    const correctCount = useMemo(
        () => MOCK_RESULTS.filter((r) => r.isCorrect).length,
        []
    );

    const questionHref = useMemo(() => {
        const params = new URLSearchParams({
            code,
            id: studentId,
            name: studentName,
        });
        if (sp) params.set("sp", sp);
        return `/join/q?${params.toString()}`;
    }, [code, studentId, studentName, sp]);

    return (
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6">
            {/* Top bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-3">
                <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                        href={questionHref}
                        className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Questions
                    </Link>
                    <span className="font-mono text-xs font-semibold">{rosterLabel}</span>
                    <span className="rounded-sm border border-border bg-muted/40 px-2 py-0.5 font-mono text-[10px]">
                        {code}
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setReleased((prev) => !prev)}
                        className="gap-1.5 rounded-sm font-mono text-xs"
                    >
                        {released ? (
                            <>
                                <EyeOff className="h-3.5 w-3.5" />
                                Preview Locked
                            </>
                        ) : (
                            <>
                                <Eye className="h-3.5 w-3.5" />
                                Preview Released
                            </>
                        )}
                    </Button>
                    <Link
                        href="/monitor/dashboard"
                        className="inline-flex h-8 items-center rounded-sm bg-foreground px-3 font-mono text-xs text-background hover:opacity-90"
                    >
                        Dashboard
                    </Link>
                </div>
            </div>

            {!released ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-background px-6 py-14 text-center">
                    <Lock className="h-6 w-6 text-muted-foreground" />
                    <h1 className="mt-3 text-base font-semibold">
                        Results Not Released Yet
                    </h1>
                    <p className="mt-1 max-w-md font-mono text-xs text-muted-foreground">
                        Submissions for {rosterLabel} are recorded for {code}. The host
                        has not published scores or answer keys yet.
                    </p>
                </div>
            ) : (
                <>
                    {/* Summary KPIs */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg border border-border bg-background px-4 py-3">
                            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                                Score
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-lg font-semibold tabular-nums">
                                <Award className="h-4 w-4 text-muted-foreground" />
                                {totalEarned} / {totalMax}
                            </p>
                        </div>
                        <div className="rounded-lg border border-border bg-background px-4 py-3">
                            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                                Accuracy
                            </p>
                            <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                                {answeredCount > 0
                                    ? `${Math.round((correctCount / answeredCount) * 100)}%`
                                    : "—"}
                            </p>
                        </div>
                        <div className="rounded-lg border border-border bg-background px-4 py-3">
                            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                                Answered
                            </p>
                            <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                                {answeredCount} / {MOCK_RESULTS.length}
                            </p>
                        </div>
                        <div className="rounded-lg border border-border bg-background px-4 py-3">
                            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                                Standing
                            </p>
                            <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                                #2 · Top 50%
                            </p>
                        </div>
                    </div>

                    {/* Per-question breakdown */}
                    <div className="overflow-hidden rounded-lg border border-border bg-background">
                        <div className="flex items-center justify-between border-b border-border bg-muted/30 px-5 py-3 font-mono text-xs">
                            <span className="font-semibold uppercase tracking-[0.12em]">
                                Question Breakdown
                            </span>
                            <span className="text-muted-foreground">
                                UI Preview · Answer Keys Visible
                            </span>
                        </div>

                        <ul className="divide-y divide-border">
                            {MOCK_RESULTS.map((row, idx) => {
                                const isAnswered = row.status === "answered";
                                return (
                                    <li key={row.id} className="space-y-2 px-5 py-4">
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="flex items-start gap-2.5">
                                                {isAnswered ? (
                                                    row.isCorrect ? (
                                                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                                    ) : (
                                                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                                                    )
                                                ) : (
                                                    <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                                )}
                                                <div>
                                                    <p className="font-mono text-[11px] text-muted-foreground">
                                                        Q{String(idx + 1).padStart(2, "0")} · {row.kind} ·{" "}
                                                        {row.topic}
                                                    </p>
                                                    <p className="mt-0.5 text-sm font-medium">
                                                        {row.prompt}
                                                    </p>
                                                </div>
                                            </div>

                                            <span className="font-mono text-xs font-semibold tabular-nums">
                                                {row.pointsEarned} / {row.pointsMax} pts
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap gap-x-6 gap-y-1 pl-6 font-mono text-xs">
                                            <span className="text-muted-foreground">
                                                Your answer:{" "}
                                                <span className="text-foreground">
                                                    {row.submittedLabel}
                                                </span>
                                            </span>
                                            <span className="text-muted-foreground">
                                                Correct:{" "}
                                                <span className="text-emerald-700 dark:text-emerald-300">
                                                    {row.correctLabel}
                                                </span>
                                            </span>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </>
            )}
        </div>
    );
}

export default function JoinResultsPage() {
    return (
        <Suspense
            fallback={
                <div className="mx-auto max-w-4xl px-4 py-12 font-mono text-xs text-muted-foreground">
                    Loading results...
                </div>
            }
        >
            <JoinResultsContent />
        </Suspense>
    );
}