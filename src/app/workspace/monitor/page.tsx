"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, Play, RotateCcw, SkipForward, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

type Phase = "lobby" | "live" | "revealed";

interface MockParticipant {
    id: string;
    name: string;
    status: "answered" | "thinking" | "idle";
    score: number;
}

interface MockQuestion {
    id: string;
    kind: "Single Choice" | "Multi Select" | "True/False";
    topic: string;
    prompt: string;
    options: { id: string; label: string; votes: number; correct?: boolean }[];
}

const MOCK_QUESTIONS: MockQuestion[] = [
    {
        id: "q1",
        kind: "Single Choice",
        topic: "Networking",
        prompt: "Which transport protocol guarantees ordered, reliable delivery?",
        options: [
            { id: "a", label: "UDP", votes: 2 },
            { id: "b", label: "TCP", votes: 14, correct: true },
            { id: "c", label: "ICMP", votes: 1 },
            { id: "d", label: "ARP", votes: 0 },
        ],
    },
    {
        id: "q2",
        kind: "True/False",
        topic: "Databases",
        prompt: "A B-tree index can speed up range queries as well as equality lookups.",
        options: [
            { id: "true", label: "True", votes: 15, correct: true },
            { id: "false", label: "False", votes: 2 },
        ],
    },
];

const MOCK_ROSTER: MockParticipant[] = [
    { id: "p1", name: "Amina", status: "answered", score: 240 },
    { id: "p2", name: "Tariq", status: "answered", score: 210 },
    { id: "p3", name: "Nadia", status: "thinking", score: 150 },
    { id: "p4", name: "Rafi", status: "idle", score: 90 },
];

export default function MonitorPage() {
    const [phase, setPhase] = useState<Phase>("live");
    const [qIndex, setQIndex] = useState(0);

    const question = MOCK_QUESTIONS[qIndex] ?? MOCK_QUESTIONS[0];
    const totalVotes = useMemo(
        () => question.options.reduce((sum, o) => sum + o.votes, 0),
        [question]
    );

    function handleNext() {
        setPhase("live");
        setQIndex((prev) => (prev + 1) % MOCK_QUESTIONS.length);
    }

    function handleReset() {
        setPhase("lobby");
        setQIndex(0);
    }

    return (
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                    <Link
                        href="/workspace/prepare"
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Prepare
                    </Link>
                    <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em]">
                        Monitor · UI Preview
                    </span>
                    <span className="rounded-sm border border-border bg-muted/40 px-2 py-0.5 font-mono text-[11px]">
                        {phase.toUpperCase()}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant={phase === "live" ? "default" : "outline"}
                        onClick={() => setPhase("live")}
                        className="gap-1.5 rounded-sm font-mono text-xs"
                    >
                        <Play className="h-3.5 w-3.5" />
                        Live
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={phase === "revealed" ? "default" : "outline"}
                        onClick={() => setPhase("revealed")}
                        className="gap-1.5 rounded-sm font-mono text-xs"
                    >
                        <Eye className="h-3.5 w-3.5" />
                        Reveal
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleNext}
                        className="gap-1.5 rounded-sm font-mono text-xs"
                    >
                        <SkipForward className="h-3.5 w-3.5" />
                        Next Q
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleReset}
                        className="gap-1.5 rounded-sm font-mono text-xs"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <section className="space-y-4 rounded-lg border border-border bg-background p-5 lg:col-span-8">
                    <div className="flex items-center justify-between border-b border-border pb-3 font-mono text-xs text-muted-foreground">
                        <span>
                            Q{String(qIndex + 1).padStart(2, "0")} /{" "}
                            {String(MOCK_QUESTIONS.length).padStart(2, "0")} · {question.kind}
                        </span>
                        <span>{question.topic}</span>
                    </div>

                    <h1 className="text-lg font-semibold leading-snug">
                        {question.prompt}
                    </h1>

                    <div className="space-y-2.5">
                        {question.options.map((opt) => {
                            const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                            const showCorrect = phase === "revealed" && opt.correct;
                            return (
                                <div
                                    key={opt.id}
                                    className={`relative overflow-hidden rounded-sm border px-3.5 py-2.5 ${showCorrect
                                            ? "border-foreground bg-muted/60"
                                            : "border-border"
                                        }`}
                                >
                                    <div
                                        className="pointer-events-none absolute inset-y-0 left-0 bg-muted/50"
                                        style={{ width: phase === "lobby" ? "0%" : `${pct}%` }}
                                    />
                                    <div className="relative flex items-center justify-between gap-3 text-sm">
                                        <span className="font-medium">{opt.label}</span>
                                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                                            {phase === "lobby" ? "—" : `${opt.votes} (${pct}%)`}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <aside className="space-y-3 rounded-lg border border-border bg-background p-5 lg:col-span-4">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                        <span className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em]">
                            <Users className="h-3.5 w-3.5" />
                            Roster ({MOCK_ROSTER.length})
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                            {totalVotes} votes
                        </span>
                    </div>

                    <ul className="divide-y divide-border">
                        {MOCK_ROSTER.map((p) => (
                            <li
                                key={p.id}
                                className="flex items-center justify-between py-2.5 text-sm"
                            >
                                <div>
                                    <p className="font-medium">{p.name}</p>
                                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                        {p.status}
                                    </p>
                                </div>
                                <span className="font-mono text-xs tabular-nums">
                                    {p.score} pts
                                </span>
                            </li>
                        ))}
                    </ul>
                </aside>
            </div>
        </div>
    );
}