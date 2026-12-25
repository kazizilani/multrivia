"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    CheckCircle2,
    CircleDashed,
    Play,
    RotateCcw,
    SkipForward,
    Users,
    XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type Phase = "lobby" | "live";
type RosterTab = "answered" | "absent";

interface MockParticipant {
    id: string;
    name: string;
    presence: "active" | "inactive";
    score: number;
    answersByQuestion: Record<
        string,
        { status: "answered" | "absent"; isCorrect?: boolean }
    >;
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
    {
        id: "u101",
        name: "Amina",
        presence: "active",
        score: 240,
        answersByQuestion: {
            q1: { status: "answered", isCorrect: true },
            q2: { status: "answered", isCorrect: true },
        },
    },
    {
        id: "u102",
        name: "Tariq",
        presence: "active",
        score: 210,
        answersByQuestion: {
            q1: { status: "answered", isCorrect: false },
            q2: { status: "answered", isCorrect: true },
        },
    },
    {
        id: "u103",
        name: "Nadia",
        presence: "active",
        score: 150,
        answersByQuestion: {
            q1: { status: "answered", isCorrect: true },
            q2: { status: "absent" },
        },
    },
    {
        id: "u104",
        name: "Rafi",
        presence: "inactive",
        score: 90,
        answersByQuestion: {
            q1: { status: "absent" },
            q2: { status: "absent" },
        },
    },
];

export default function MonitorPage() {
    const [phase, setPhase] = useState<Phase>("live");
    const [qIndex, setQIndex] = useState(0);
    const [rosterTab, setRosterTab] = useState<RosterTab>("answered");

    const question = MOCK_QUESTIONS[qIndex] ?? MOCK_QUESTIONS[0];
    const totalVotes = useMemo(
        () => question.options.reduce((sum, o) => sum + o.votes, 0),
        [question]
    );

    const activeRoster = useMemo(
        () => MOCK_ROSTER.filter((p) => p.presence === "active"),
        []
    );
    const inactiveRoster = useMemo(
        () => MOCK_ROSTER.filter((p) => p.presence === "inactive"),
        []
    );

    const answeredRoster = useMemo(
        () =>
            MOCK_ROSTER.filter(
                (p) => p.answersByQuestion[question.id]?.status === "answered"
            ),
        [question.id]
    );
    const absentRoster = useMemo(
        () =>
            MOCK_ROSTER.filter(
                (p) => p.answersByQuestion[question.id]?.status !== "answered"
            ),
        [question.id]
    );

    const visibleRoster = rosterTab === "answered" ? answeredRoster : absentRoster;

    function handleNext() {
        setPhase("live");
        setQIndex((prev) => (prev + 1) % MOCK_QUESTIONS.length);
    }

    function handleReset() {
        setPhase("lobby");
        setQIndex(0);
    }
    const [presenceTab, setPresenceTab] = useState<"attendees" | "absent">("attendees");
    const presenceList = presenceTab === "attendees" ? activeRoster : inactiveRoster;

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

                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-muted/40 px-2 py-0.5 font-mono text-[11px]">
                        <span className="relative flex h-2 w-2">
                            {phase === "live" && (
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                            )}
                            <span
                                className={`relative inline-flex h-2 w-2 rounded-full ${phase === "live" ? "bg-emerald-500" : "bg-muted-foreground"
                                    }`}
                            />
                        </span>
                        {phase.toUpperCase()}
                    </span>
                </div>


            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Far-left pane: Active / Inactive presence */}
                <aside className="space-y-4 rounded-lg border border-border bg-background p-5 lg:col-span-3">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                        <span className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em]">
                            <Users className="h-3.5 w-3.5" />
                            Presence
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                            {activeRoster.length} in · {inactiveRoster.length} out
                        </span>
                    </div>

                    <div className="inline-flex w-full rounded-sm border border-border bg-muted/30 p-0.5 font-mono text-xs">
                        <button
                            type="button"
                            onClick={() => setPresenceTab("attendees")}
                            className={`flex-1 rounded-sm px-2.5 py-1 transition-colors ${presenceTab === "attendees"
                                ? "bg-foreground text-background"
                                : "text-muted-foreground hover:text-foreground"
                                }`}
                        >
                            Attendees ({activeRoster.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setPresenceTab("absent")}
                            className={`flex-1 rounded-sm px-2.5 py-1 transition-colors ${presenceTab === "absent"
                                ? "bg-foreground text-background"
                                : "text-muted-foreground hover:text-foreground"
                                }`}
                        >
                            Absent ({inactiveRoster.length})
                        </button>
                    </div>

                    <ul className="divide-y divide-border rounded-sm border border-border px-3">
                        {presenceList.length === 0 ? (
                            <li className="py-3 font-mono text-xs text-muted-foreground">
                                {presenceTab === "attendees" ? "No attendees" : "None absent"}
                            </li>
                        ) : (
                            presenceList.map((p) => {
                                const isAttendee = presenceTab === "attendees";
                                return (
                                    <li
                                        key={p.id}
                                        className={`flex items-center justify-between py-2 text-xs ${isAttendee ? "" : "text-muted-foreground"
                                            }`}
                                    >
                                        <span className="font-mono">
                                            {p.id}({p.name})
                                        </span>
                                        <span
                                            className={`h-2 w-2 rounded-full ${isAttendee
                                                ? "bg-emerald-500"
                                                : "bg-muted-foreground/40"
                                                }`}
                                        />
                                    </li>
                                );
                            })
                        )}
                    </ul>
                </aside>

                {/* Center pane: Question & vote bars (correct options intentionally hidden) */}
                <section className="space-y-4 rounded-lg border border-border bg-background p-5 lg:col-span-5">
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
                            const pct =
                                totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                            return (
                                <div
                                    key={opt.id}
                                    className="relative overflow-hidden rounded-sm border border-border px-3.5 py-2.5"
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

                {/* Right pane: Answered / Absent tabs per question */}
                <aside className="space-y-3 rounded-lg border border-border bg-background p-5 lg:col-span-4">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                        <div className="inline-flex rounded-sm border border-border bg-muted/30 p-0.5 font-mono text-xs">
                            <button
                                type="button"
                                onClick={() => setRosterTab("answered")}
                                className={`rounded-sm px-2.5 py-1 transition-colors ${rosterTab === "answered"
                                    ? "bg-foreground text-background"
                                    : "text-muted-foreground hover:text-foreground"
                                    }`}
                            >
                                Answered ({answeredRoster.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setRosterTab("absent")}
                                className={`rounded-sm px-2.5 py-1 transition-colors ${rosterTab === "absent"
                                    ? "bg-foreground text-background"
                                    : "text-muted-foreground hover:text-foreground"
                                    }`}
                            >
                                Absent ({absentRoster.length})
                            </button>
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground">
                            {totalVotes} votes
                        </span>
                    </div>

                    <ul className="divide-y divide-border">
                        {visibleRoster.map((p) => {
                            const entry = p.answersByQuestion[question.id];
                            const isAnswered = entry?.status === "answered";
                            return (
                                <li
                                    key={p.id}
                                    className="flex items-center justify-between py-2.5 text-sm"
                                >
                                    <div className="flex items-center gap-2">
                                        {isAnswered ? (
                                            entry?.isCorrect ? (
                                                <CheckCircle2
                                                    className="h-4 w-4 shrink-0 text-emerald-600"
                                                    aria-label="Correct"
                                                />
                                            ) : (
                                                <XCircle
                                                    className="h-4 w-4 shrink-0 text-red-600"
                                                    aria-label="Incorrect"
                                                />
                                            )
                                        ) : (
                                            <CircleDashed
                                                className="h-4 w-4 shrink-0 text-muted-foreground"
                                                aria-label="Absent"
                                            />
                                        )}
                                        <div>
                                            <p className="font-mono text-xs font-medium">
                                                {p.id}({p.name})
                                            </p>
                                            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                                {isAnswered
                                                    ? entry?.isCorrect
                                                        ? "Right"
                                                        : "Wrong"
                                                    : "No submission"}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="font-mono text-xs tabular-nums">
                                        {p.score} pts
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </aside>
            </div>
        </div>
    );
}