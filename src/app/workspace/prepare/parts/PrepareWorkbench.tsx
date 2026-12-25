"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { SessionSection } from "./session/SessionSection";
import { QuestionSection } from "./question/QuestionSection";
import { Button } from "@/components/ui/button";

export interface PrepareWorkbenchProps {
    totalPoints?: number;
    quotaRequired?: number | null;
    quotaBank?: number | null;
    allowExtraQuestions?: boolean;
    defaultDurationSec?: number;
}

export function PrepareWorkbench({
    totalPoints = 10,
    quotaRequired = null,
    quotaBank = null,
    allowExtraQuestions = false,
    defaultDurationSec = 30,
}: PrepareWorkbenchProps) {
    const [points, setPoints] = useState<number>(totalPoints);
    const [durationSec, setDurationSec] = useState<number>(defaultDurationSec);
    const [reqQuota, setReqQuota] = useState<number | null>(quotaRequired);
    const [bankQuota, setBankQuota] = useState<number | null>(quotaBank);
    const [extraQuestions, setExtraQuestions] = useState<boolean>(
        allowExtraQuestions
    );
    const [sessionCode, setSessionCode] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const joinPath = sessionCode
        ? `/join?code=${encodeURIComponent(sessionCode)}`
        : "/join";

    function handleCopyJoinPath() {
        navigator.clipboard?.writeText(joinPath);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
    }

    function handleCreateSessionUi() {
        const code = `local-${Math.random().toString(36).slice(2, 8)}`;
        setSessionCode(code);
    }

    return (
        <div className=" space-y-4 sm:px-6">
            {sessionCode && (
                <div
                    role="status"
                    className="flex flex-col justify-between gap-3 rounded-sm border border-border bg-muted/40 px-4 py-3 sm:flex-row sm:items-center"
                >
                    <div className="space-y-0.5 text-sm">
                        <div className="flex items-center gap-2 font-mono font-semibold">
                            <Check className="h-4 w-4" />
                            <span>{sessionCode}</span>
                            <span className="text-xs font-normal text-muted-foreground">
                                · local UI preview
                            </span>
                        </div>
                        <p className="font-mono text-xs text-muted-foreground">
                            Share {joinPath} with students (plus -sp passcode).
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleCopyJoinPath}
                            className="gap-1.5 rounded-sm font-mono text-xs"
                        >
                            {copied ? (
                                <Check className="h-3.5 w-3.5" />
                            ) : (
                                <Copy className="h-3.5 w-3.5" />
                            )}
                            {copied ? "Copied" : "Copy Join Path"}
                        </Button>
                        <Link
                            href={`/lobby/${encodeURIComponent(sessionCode)}`}
                            className="inline-flex h-8 items-center gap-1 rounded-sm border border-border bg-background px-3 font-mono text-xs hover:bg-muted"
                        >
                            Lobby
                            <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                            href="/monitor"
                            className="inline-flex h-8 items-center gap-1 rounded-sm bg-foreground px-3 font-mono text-xs text-background hover:opacity-90"
                        >
                            Monitor
                            <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                </div>
            )}

            <div className="overflow-hidden rounded-lg border border-border bg-background">
                <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                    <aside className="flex flex-col justify-between lg:col-span-4">
                        <div className="p-4 sm:p-5">
                            <SessionSection
                                totalPoints={points}
                                quotaRequired={reqQuota}
                                quotaBank={bankQuota}
                                allowExtraQuestions={extraQuestions}
                                defaultDurationSec={durationSec}
                                onTotalPointsChange={setPoints}
                                onDurationChange={setDurationSec}
                                onQuotaRequiredChange={setReqQuota}
                                onQuotaBankChange={setBankQuota}
                                onAllowExtraQuestionsChange={setExtraQuestions}
                            />
                        </div>
                        <div className="border-t border-border bg-muted/30 p-4 sm:p-5">
                            <Button
                                type="button"
                                onClick={handleCreateSessionUi}
                                className="h-11 w-full justify-between rounded-sm font-mono text-xs font-bold uppercase tracking-[0.14em]"
                            >
                                <span>Create Session</span>
                                <ArrowUpRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </aside>

                    <div className="flex flex-col lg:col-span-8">
                        <QuestionSection
                            totalPoints={points}
                            quotaRequired={reqQuota}
                            quotaBank={bankQuota}
                            allowExtraQuestions={extraQuestions}
                            defaultDurationSec={durationSec}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
