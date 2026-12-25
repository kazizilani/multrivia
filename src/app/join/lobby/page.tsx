"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Radio, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

function JoinLobbyContent() {
    const searchParams = useSearchParams();
    const [ready, setReady] = useState(true);
    const [previewLivePrompt, setPreviewLivePrompt] = useState(false);

    const code = (searchParams.get("code") ?? "local-9f4a2c").trim().toLowerCase();
    const studentId = (searchParams.get("id") ?? "u105").trim().toLowerCase();
    const studentName = (searchParams.get("name") ?? "Participant").trim();
    const hasPasscode = Boolean(searchParams.get("sp"));

    const rosterLabel = useMemo(
        () => `${studentId}(${studentName})`,
        [studentId, studentName]
    );

    return (
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col justify-center px-4 py-8 sm:px-6">
            <div className="mb-4 flex items-center justify-between">
                <Link
                    href="/join"
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change Details
                </Link>
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-muted/40 px-2.5 py-0.5 font-mono text-[11px]">
                    <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    LOBBY · {code}
                </span>
            </div>

            <div className="overflow-hidden rounded-lg border border-border bg-background">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-4">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                            Waiting Room
                        </p>
                        <h1 className="mt-1 text-lg font-semibold">{rosterLabel}</h1>
                    </div>

                    <Button
                        type="button"
                        size="sm"
                        variant={ready ? "default" : "outline"}
                        onClick={() => setReady((prev) => !prev)}
                        className="gap-1.5 rounded-sm font-mono text-xs"
                    >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {ready ? "Ready" : "Mark Ready"}
                    </Button>
                </div>

                <div className="space-y-4 p-5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-sm border border-border px-3.5 py-2.5">
                            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                Session
                            </p>
                            <p className="mt-1 font-mono text-xs font-semibold">{code}</p>
                        </div>
                        <div className="rounded-sm border border-border px-3.5 py-2.5">
                            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                Passcode
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-semibold">
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                                {hasPasscode ? "Provided" : "None"}
                            </p>
                        </div>
                        <div className="rounded-sm border border-border px-3.5 py-2.5">
                            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                Presence
                            </p>
                            <p className="mt-1 font-mono text-xs font-semibold">
                                {ready ? "Attendee" : "Away"}
                            </p>
                        </div>
                    </div>

                    {!previewLivePrompt ? (
                        <div className="flex flex-col items-center justify-center rounded-sm border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
                            <Clock className="h-5 w-5 text-muted-foreground" />
                            <p className="mt-2 text-sm font-medium">
                                Waiting for host to open Question 01
                            </p>
                            <p className="mt-1 max-w-sm font-mono text-xs text-muted-foreground">
                                Keep this tab open. Correct answers are never shown during the
                                session.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3 rounded-sm border border-border bg-muted/30 p-4">
                            <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                                <span className="inline-flex items-center gap-1.5 text-foreground">
                                    <Radio className="h-3.5 w-3.5 text-emerald-600" />
                                    Q01 · Preview
                                </span>
                                <span>Single Choice</span>
                            </div>
                            <p className="text-sm font-semibold">
                                Which transport protocol guarantees ordered, reliable delivery?
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {["UDP", "TCP", "ICMP", "ARP"].map((opt) => (
                                    <button
                                        key={opt}
                                        type="button"
                                        className="rounded-sm border border-border bg-background px-3 py-2 text-left font-mono text-xs hover:bg-muted"
                                    >
                                        {opt}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setPreviewLivePrompt((prev) => !prev)}
                            className="rounded-sm font-mono text-xs"
                        >
                            {previewLivePrompt ? "Back to Waiting State" : "Preview Live Card"}
                        </Button>

                        <div className="flex items-center gap-2">
                            <Link
                                href="/monitor/live"
                                className="inline-flex h-8 items-center rounded-sm border border-border bg-background px-3 font-mono text-xs hover:bg-muted"
                            >
                                Monitor Live
                            </Link>
                            <Link
                                href="/monitor/dashboard"
                                className="inline-flex h-8 items-center rounded-sm bg-foreground px-3 font-mono text-xs text-background hover:opacity-90"
                            >
                                Dashboard
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function JoinLobbyPage() {
    return (
        <Suspense
            fallback={
                <div className="mx-auto max-w-2xl px-4 py-12 font-mono text-xs text-muted-foreground">
                    Loading waiting room...
                </div>
            }
        >
            <JoinLobbyContent />
        </Suspense>
    );
}