"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    CheckCircle2,
    CircleDashed,
    Eye,
    EyeOff,
    Play,
    RotateCcw,
    Search,
    SkipForward,
    Users,
    XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Phase = "lobby" | "live";
type RosterTab = "answered" | "absent";
type PresenceTab = "attendees" | "absent";

interface AnswerRecord {
    status: "answered" | "absent";
    isCorrect?: boolean;
    selectedOptionId?: string;
}

interface MockParticipant {
    id: string;
    name: string;
    presence: "active" | "inactive";
    score: number;
    answersByQuestion: Record<string, AnswerRecord>;
}

interface MockOption {
    id: string;
    label: string;
    votes: number;
    correct?: boolean;
}

interface MockQuestion {
    id: string;
    kind: "Single Choice" | "Multi Select" | "True/False";
    topic: string;
    prompt: string;
    options: MockOption[];
}

const SESSION_CODE = "local-9f4a2c";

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
            q1: { status: "answered", isCorrect: true, selectedOptionId: "b" },
            q2: { status: "answered", isCorrect: true, selectedOptionId: "true" },
        },
    },
    {
        id: "u102",
        name: "Tariq",
        presence: "active",
        score: 210,
        answersByQuestion: {
            q1: { status: "answered", isCorrect: false, selectedOptionId: "a" },
            q2: { status: "answered", isCorrect: true, selectedOptionId: "true" },
        },
    },
    {
        id: "u103",
        name: "Nadia",
        presence: "active",
        score: 150,
        answersByQuestion: {
            q1: { status: "answered", isCorrect: true, selectedOptionId: "b" },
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

export default function MonitorDashboardPage() {
    const [phase, setPhase] = useState<Phase>("live");
    const [qIndex, setQIndex] = useState(0);
    const [showAnswerKey, setShowAnswerKey] = useState(false);
    const [presenceTab, setPresenceTab] = useState<PresenceTab>("attendees");
    const [rosterTab, setRosterTab] = useState<RosterTab>("answered");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedStudentId, setSelectedStudentId] = useState<string>(
        MOCK_ROSTER[0].id
    );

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

    const currentQuestionAccuracy = useMemo(() => {
        if (answeredRoster.length === 0) return 0;
        const rightCount = answeredRoster.filter(
            (p) => p.answersByQuestion[question.id]?.isCorrect
        ).length;
        return Math.round((rightCount / answeredRoster.length) * 100);
    }, [answeredRoster, question.id]);

    const avgScore = useMemo(() => {
        const sum = MOCK_ROSTER.reduce((acc, p) => acc + p.score, 0);
        return Math.round(sum / MOCK_ROSTER.length);
    }, []);

    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filteredPresenceList = useMemo(() => {
        const source = presenceTab === "attendees" ? activeRoster : inactiveRoster;
        if (!normalizedQuery) return source;
        return source.filter((p) =>
            `${p.id}(${p.name})`.toLowerCase().includes(normalizedQuery)
        );
    }, [presenceTab, activeRoster, inactiveRoster, normalizedQuery]);

    const filteredRosterList = useMemo(() => {
        const source = rosterTab === "answered" ? answeredRoster : absentRoster;
        if (!normalizedQuery) return source;
        return source.filter((p) =>
            `${p.id}(${p.name})`.toLowerCase().includes(normalizedQuery)
        );
    }, [rosterTab, answeredRoster, absentRoster, normalizedQuery]);

    const selectedStudent = useMemo(
        () =>
            MOCK_ROSTER.find((p) => p.id === selectedStudentId) ?? MOCK_ROSTER[0],
        [selectedStudentId]
    );

    function handleNext() {
        setPhase("live");
        setQIndex((prev) => (prev + 1) % MOCK_QUESTIONS.length);
    }

    function handleReset() {
        setPhase("lobby");
        setQIndex(0);
        setShowAnswerKey(false);
    }

    return (
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
            {/* Top command bar */}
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
                        Monitor Dashboard
                    </span>
                    <span className="rounded-sm border border-border bg-muted/40 px-2 py-0.5 font-mono text-[11px]">
                        {SESSION_CODE}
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

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        href="/monitor/live"
                        className="inline-flex h-8 items-center rounded-sm border border-border bg-background px-3 font-mono text-xs hover:bg-muted"
                    >
                        Open Live View
                    </Link>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowAnswerKey((prev) => !prev)}
                        className="gap-1.5 rounded-sm font-mono text-xs"
                    >
                        {showAnswerKey ? (
                            <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                            <Eye className="h-3.5 w-3.5" />
                        )}
                        {showAnswerKey ? "Hide Key" : "Answer Key"}
                    </Button>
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

            {/* KPI summary strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-border bg-background px-4 py-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        Attendance
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                        {activeRoster.length} / {MOCK_ROSTER.length}
                    </p>
                </div>
                <div className="rounded-lg border border-border bg-background px-4 py-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        Response Rate
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                        {answeredRoster.length} / {MOCK_ROSTER.length}
                    </p>
                </div>
                <div className="rounded-lg border border-border bg-background px-4 py-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        Question Accuracy
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                        {currentQuestionAccuracy}%
                    </p>
                </div>
                <div className="rounded-lg border border-border bg-background px-4 py-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        Average Score
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                        {avgScore} pts
                    </p>
                </div>
            </div>

            {/* Filter bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-2.5">
                <div className="relative w-full max-w-xs">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter id(name)..."
                        className="h-8 rounded-sm pl-8 font-mono text-xs"
                    />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                    {MOCK_QUESTIONS.map((q, idx) => (
                        <button
                            key={q.id}
                            type="button"
                            onClick={() => setQIndex(idx)}
                            className={`rounded-sm border px-2.5 py-1 font-mono text-xs transition-colors ${idx === qIndex
                                    ? "border-foreground bg-foreground text-background"
                                    : "border-border text-muted-foreground hover:text-foreground"
                                }`}
                        >
                            Q{String(idx + 1).padStart(2, "0")} · {q.topic}
                        </button>
                    ))}
                </div>
            </div>

            {/* Three-pane telemetry workspace */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Far-left pane: Attendees / Absent tabs */}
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
                        {filteredPresenceList.length === 0 ? (
                            <li className="py-3 font-mono text-xs text-muted-foreground">
                                No matching participants.
                            </li>
                        ) : (
                            filteredPresenceList.map((p) => {
                                const isAttendee = presenceTab === "attendees";
                                const isSelected = p.id === selectedStudent.id;
                                return (
                                    <li key={p.id}>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedStudentId(p.id)}
                                            className={`flex w-full items-center justify-between py-2 text-left text-xs ${isSelected ? "font-semibold" : ""
                                                } ${isAttendee ? "" : "text-muted-foreground"}`}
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
                                        </button>
                                    </li>
                                );
                            })
                        )}
                    </ul>
                </aside>

                {/* Center pane: Question vote bars + optional answer key + question matrix */}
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
                            const highlightCorrect = showAnswerKey && opt.correct;
                            return (
                                <div
                                    key={opt.id}
                                    className={`relative overflow-hidden rounded-sm border px-3.5 py-2.5 ${highlightCorrect
                                            ? "border-emerald-600 bg-emerald-500/5"
                                            : "border-border"
                                        }`}
                                >
                                    <div
                                        className="pointer-events-none absolute inset-y-0 left-0 bg-muted/50"
                                        style={{ width: phase === "lobby" ? "0%" : `${pct}%` }}
                                    />
                                    <div className="relative flex items-center justify-between gap-3 text-sm">
                                        <span className="flex items-center gap-2 font-medium">
                                            {opt.label}
                                            {highlightCorrect && (
                                                <span className="rounded-sm bg-emerald-600/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-emerald-700 dark:text-emerald-300">
                                                    Correct
                                                </span>
                                            )}
                                        </span>
                                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                                            {phase === "lobby" ? "—" : `${opt.votes} (${pct}%)`}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Selected student history */}
                    <div className="space-y-2 rounded-sm border border-border bg-muted/20 p-3.5">
                        <div className="flex items-center justify-between">
                            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                                Participant Breakdown · {selectedStudent.id}({selectedStudent.name})
                            </p>
                            <span className="font-mono text-xs font-medium tabular-nums">
                                {selectedStudent.score} pts
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {MOCK_QUESTIONS.map((q, idx) => {
                                const record = selectedStudent.answersByQuestion[q.id];
                                return (
                                    <div
                                        key={q.id}
                                        className="flex items-center justify-between rounded-sm border border-border bg-background px-2.5 py-1.5 font-mono text-xs"
                                    >
                                        <span>Q{String(idx + 1).padStart(2, "0")}</span>
                                        {record?.status === "answered" ? (
                                            record.isCorrect ? (
                                                <span className="inline-flex items-center gap-1 text-emerald-600">
                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                    Right
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-red-600">
                                                    <XCircle className="h-3.5 w-3.5" />
                                                    Wrong
                                                </span>
                                            )
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                                                <CircleDashed className="h-3.5 w-3.5" />
                                                Absent
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Right pane: Answered / Absent roster for current question */}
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
                        {filteredRosterList.length === 0 ? (
                            <li className="py-4 font-mono text-xs text-muted-foreground">
                                No matching participants.
                            </li>
                        ) : (
                            filteredRosterList.map((p) => {
                                const entry = p.answersByQuestion[question.id];
                                const isAnswered = entry?.status === "answered";
                                const isSelected = p.id === selectedStudent.id;
                                return (
                                    <li key={p.id}>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedStudentId(p.id)}
                                            className={`flex w-full items-center justify-between py-2.5 text-left text-sm ${isSelected ? "bg-muted/40 px-2 rounded-sm" : ""
                                                }`}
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
                                        </button>
                                    </li>
                                );
                            })
                        )}
                    </ul>
                </aside>
            </div>
        </div>
    );
}