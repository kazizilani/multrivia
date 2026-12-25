"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
    Check,
    Eye,
    EyeOff,
    Info,
    Pencil,
    Terminal,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    DEFAULT_SESSION_COMMAND,
    parseSessionCommand,
    setExtraFlagInCommand,
    type ParsedSessionCommand,
} from "@/domain/session/command";
import {
    parseStudentIdCsv,
    type RosterParseResult,
} from "@/domain/session/roster";

interface SessionSectionProps {
    initialCommand?: string;
    onParsedChange?: (parsed: ParsedSessionCommand) => void;
}

type PromptStepKey = "email" | "mp" | "sp" | "d" | "q" | "s" | "roster";

const PROMPT_STEPS: {
    key: PromptStepKey;
    label: string;
    flag: string;
    placeholder: string;
    secret?: boolean;
    isRoster?: boolean;
}[] = [
        {
            key: "email",
            label: "email:",
            flag: "-e",
            placeholder: "host@inst.edu",
        },
        {
            key: "mp",
            label: "monitor passcode:",
            flag: "-mp",
            placeholder: "monitor-passcode",
            secret: true,
        },
        {
            key: "sp",
            label: "student passcode:",
            flag: "-sp",
            placeholder: "session-passcode",
            secret: true,
        },
        {
            key: "d",
            label: "schedule:",
            flag: "-d",
            placeholder: "jun20,2026;1020pm;30m",
        },
        {
            key: "q",
            label: "quota (req/bank):",
            flag: "-q",
            placeholder: "5/8",
        },
        {
            key: "s",
            label: "total points:",
            flag: "-s",
            placeholder: "10",
        },
        {
            key: "roster",
            label: "roster? (yes/no):",
            flag: "-r",
            placeholder: "yes or no",
            isRoster: true,
        },
    ];

function upsertFlag(command: string, flag: string, rawValue: string): string {
    const trimmed = rawValue.trim();
    const escapedFlag = flag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const flagPattern = new RegExp(
        `(?:^|\\s)${escapedFlag}\\s+(?:"[^"]*"|'[^']*'|\\S+)`,
        "g"
    );

    const withoutFlag = command
        .replace(flagPattern, " ")
        .replace(/\s{2,}/g, " ")
        .trim();

    if (!trimmed) return withoutFlag;
    const needsQuotes = /\s/.test(trimmed);
    const formatted = needsQuotes ? `"${trimmed}"` : trimmed;
    return `${withoutFlag} ${flag} ${formatted}`.trim();
}

function isAffirmative(raw: string): boolean {
    return /^(y|yes|true|1)$/i.test(raw.trim());
}

export function SessionSection({
    initialCommand = DEFAULT_SESSION_COMMAND,
    onParsedChange,
}: SessionSectionProps) {
    const [command, setCommand] = useState(initialCommand);
    const parsed = useMemo(() => parseSessionCommand(command), [command]);

    // Guided question-box state
    const [stepIndex, setStepIndex] = useState(0);
    const [stepDraft, setStepDraft] = useState("");
    const [rosterFileMode, setRosterFileMode] = useState(false);
    const [revealCommandSecrets, setRevealCommandSecrets] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Summary display & inline edit state
    const [revealSummarySecrets, setRevealSummarySecrets] = useState(false);
    const [editingField, setEditingField] = useState<PromptStepKey | null>(null);
    const [editDraft, setEditDraft] = useState("");

    // Bottom format + (i) explanation
    const [showFormatInfo, setShowFormatInfo] = useState(false);

    // Roster allowlist state
    const [roster, setRoster] = useState<RosterParseResult>({
        studentIds: [],
        rawCount: 0,
        duplicateCount: 0,
        invalidCount: 0,
    });

    useEffect(() => {
        onParsedChange?.(parsed);
    }, [parsed, onParsedChange]);

    const currentStep = PROMPT_STEPS[stepIndex] ?? PROMPT_STEPS[0];

    function getFieldValue(key: PromptStepKey): string {
        switch (key) {
            case "email":
                return parsed.email;
            case "mp":
                return parsed.monitorPasscode;
            case "sp":
                return parsed.studentPasscode;
            case "d":
                return parsed.schedule.durationMinutes !== null
                    ? `${parsed.schedule.dateLabel};${parsed.schedule.timeLabel};${parsed.schedule.durationMinutes}m`
                    : `${parsed.schedule.dateLabel};${parsed.schedule.timeLabel}`;
            case "q":
                return parsed.quota.requiredCount !== null &&
                    parsed.quota.bankCount !== null
                    ? `${parsed.quota.requiredCount}/${parsed.quota.bankCount}`
                    : "";
            case "s":
                return String(parsed.totalPoints);
            case "roster":
                return roster.studentIds.length > 0 ? "yes" : "no";
        }
    }

    function clearRoster() {
        setRoster({
            studentIds: [],
            rawCount: 0,
            duplicateCount: 0,
            invalidCount: 0,
        });
        setRosterFileMode(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    function advanceStep() {
        setStepDraft("");
        setRosterFileMode(false);
        setStepIndex((prev) => (prev + 1) % PROMPT_STEPS.length);
    }

    function applyStepAndAdvance() {
        if (currentStep.isRoster) {
            if (isAffirmative(stepDraft)) {
                setRosterFileMode(true);
                return;
            }
            clearRoster();
            advanceStep();
            return;
        }

        const nextCmd = upsertFlag(command, currentStep.flag, stepDraft);
        setCommand(nextCmd);
        advanceStep();
    }

    async function handleRosterFileChange(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setRoster(parseStudentIdCsv(await file.text()));
        advanceStep();
    }

    function startInlineEdit(key: PromptStepKey) {
        if (key === "roster") {
            setStepIndex(PROMPT_STEPS.findIndex((s) => s.key === "roster"));
            setStepDraft("yes");
            setRosterFileMode(true);
            return;
        }
        setEditingField(key);
        setEditDraft(getFieldValue(key));
    }

    function commitInlineEdit() {
        if (!editingField || editingField === "roster") return;
        const step = PROMPT_STEPS.find((s) => s.key === editingField);
        if (step) {
            setCommand((prev) => upsertFlag(prev, step.flag, editDraft));
        }
        setEditingField(null);
        setEditDraft("");
    }

    const durationText =
        parsed.schedule.durationMinutes !== null
            ? `${parsed.schedule.durationMinutes}m`
            : "—";
    const quotaText =
        parsed.quota.requiredCount !== null && parsed.quota.bankCount !== null
            ? `${parsed.quota.requiredCount}/${parsed.quota.bankCount}`
            : "All";
    const rosterSummary =
        roster.studentIds.length > 0
            ? `${roster.studentIds.length} IDs`
            : "Open";

    const showFileInPrompt = currentStep.isRoster && rosterFileMode;

    return (
        <section className="space-y-4 p-4 sm:p-5">
            {/* 1. Question-by-question prompt box */}
            <div className="space-y-2 rounded-sm border border-border bg-muted/20 p-3">
                <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        Guided Prompt ({stepIndex + 1}/{PROMPT_STEPS.length})
                    </span>
                    <div className="flex items-center gap-1">
                        {PROMPT_STEPS.map((s, idx) => (
                            <button
                                key={s.key}
                                type="button"
                                onClick={() => {
                                    setStepIndex(idx);
                                    setStepDraft(s.isRoster ? "" : getFieldValue(s.key));
                                    setRosterFileMode(false);
                                }}
                                className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] ${idx === stepIndex
                                        ? "bg-foreground text-background"
                                        : "text-muted-foreground hover:bg-muted"
                                    }`}
                            >
                                {s.flag}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <label
                        htmlFor="session-prompt-input"
                        className="shrink-0 font-mono text-xs font-medium text-foreground"
                    >
                        {showFileInPrompt ? "roster csv:" : currentStep.label}
                    </label>

                    {showFileInPrompt ? (
                        <Input
                            ref={fileInputRef}
                            id="session-prompt-input"
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleRosterFileChange}
                            className="h-8 rounded-sm border-zinc-900/20 bg-background font-mono text-xs file:mr-2 file:rounded-sm file:border-0 file:bg-muted file:px-2 file:py-0.5 file:font-mono file:text-[10px] dark:border-white/15"
                        />
                    ) : (
                        <Input
                            id="session-prompt-input"
                            type={
                                currentStep.secret && !revealCommandSecrets
                                    ? "password"
                                    : "text"
                            }
                            value={stepDraft}
                            placeholder={
                                getFieldValue(currentStep.key) ||
                                currentStep.placeholder
                            }
                            onChange={(e) => {
                                const val = e.target.value;
                                setStepDraft(val);
                                if (currentStep.isRoster && isAffirmative(val)) {
                                    setRosterFileMode(true);
                                }
                            }}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    applyStepAndAdvance();
                                }
                            }}
                            className="h-8 rounded-sm border-zinc-900/20 bg-background font-mono text-xs dark:border-white/15"
                        />
                    )}

                    {currentStep.secret && !showFileInPrompt && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setRevealCommandSecrets((v) => !v)}
                            aria-label={
                                revealCommandSecrets
                                    ? "Hide passcode input"
                                    : "Show passcode input"
                            }
                            className="h-8 w-8 shrink-0 p-0"
                        >
                            {revealCommandSecrets ? (
                                <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                                <Eye className="h-3.5 w-3.5" />
                            )}
                        </Button>
                    )}

                    {showFileInPrompt ? (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                clearRoster();
                                advanceStep();
                            }}
                            className="h-8 shrink-0 rounded-sm font-mono text-[10px] uppercase tracking-[0.12em]"
                        >
                            Skip
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            size="sm"
                            onClick={applyStepAndAdvance}
                            className="h-8 shrink-0 rounded-sm font-mono text-[10px] uppercase tracking-[0.12em]"
                        >
                            Set
                        </Button>
                    )}
                </div>

                {currentStep.isRoster && roster.studentIds.length > 0 && (
                    <p className="font-mono text-[10px] text-muted-foreground">
                        Loaded {roster.studentIds.length} valid IDs ({roster.duplicateCount} dupes, {roster.invalidCount} invalid).
                    </p>
                )}
            </div>

            {/* 2. Full command string */}
            <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                    <label
                        htmlFor="session-command-line"
                        className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground"
                    >
                        <Terminal className="h-3 w-3" />
                        Command Line
                    </label>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setRevealCommandSecrets((v) => !v)}
                        className="h-6 gap-1 px-1.5 font-mono text-[10px] text-muted-foreground"
                    >
                        {revealCommandSecrets ? (
                            <>
                                <EyeOff className="h-3 w-3" />
                                Mask codes
                            </>
                        ) : (
                            <>
                                <Eye className="h-3 w-3" />
                                Peek codes
                            </>
                        )}
                    </Button>
                </div>
                <Input
                    id="session-command-line"
                    name="session_command"
                    type="text"
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    spellCheck={false}
                    autoComplete="off"
                    className="h-9 rounded-sm border-zinc-900/20 bg-zinc-50 font-mono text-xs dark:border-white/15 dark:bg-zinc-900/60"
                />
            </div>

            {/* 3. Conditional -m/n extra-question mastery toggle */}
            {parsed.quota.isQuotaSet && (
                <div className="flex items-center justify-between gap-2 rounded-sm border border-border bg-muted/30 px-3 py-2">
                    <div className="space-y-0.5">
                        <p className="font-mono text-[11px] font-medium text-foreground">
                            -m/n Extra Question Mastery
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                            No extra points; answering all items shows 100%
                            mastery (e.g. 5/5 + 3/3).
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant={
                            parsed.allowExtraQuestions ? "default" : "outline"
                        }
                        size="sm"
                        onClick={() =>
                            setCommand((prev) =>
                                setExtraFlagInCommand(
                                    prev,
                                    !parsed.allowExtraQuestions
                                )
                            )
                        }
                        className="h-7 shrink-0 rounded-sm font-mono text-[10px] uppercase tracking-[0.12em]"
                    >
                        {parsed.allowExtraQuestions ? "Enabled" : "Off"}
                    </Button>
                </div>
            )}

            {/* 4. Parsed summary with inline Edit icons + blurred codes by default */}
            <div className="space-y-2 rounded-sm border border-border bg-muted/20 p-3 font-mono text-[11px]">
                <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-1.5">
                    <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        Parsed Session
                    </span>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setRevealSummarySecrets((v) => !v)}
                        className="h-6 gap-1 px-1.5 text-[10px]"
                    >
                        {revealSummarySecrets ? (
                            <>
                                <EyeOff className="h-3 w-3" />
                                Blur codes
                            </>
                        ) : (
                            <>
                                <Eye className="h-3 w-3" />
                                View codes
                            </>
                        )}
                    </Button>
                </div>

                {(
                    [
                        ["email", "Host", parsed.email || "—", false],
                        ["mp", "Monitor (-mp)", parsed.monitorPasscode || "Missing", true],
                        ["sp", "Student (-sp)", parsed.studentPasscode || "Open", true],
                        [
                            "d",
                            "Schedule (-d)",
                            `${parsed.schedule.dateLabel} · ${parsed.schedule.timeLabel} (${durationText})`,
                            false,
                        ],
                        [
                            "q",
                            "Quota (-q)",
                            `${quotaText}${parsed.allowExtraQuestions ? " + bonus" : ""}`,
                            false,
                        ],
                        ["s", "Points (-s)", String(parsed.totalPoints), false],
                        ["roster", "Roster (-r)", rosterSummary, false],
                    ] as const
                ).map(([key, label, value, isSecret]) => (
                    <div
                        key={key}
                        className="flex items-center justify-between gap-2 py-0.5"
                    >
                        <span className="shrink-0 text-muted-foreground">
                            {label}:
                        </span>

                        {editingField === key ? (
                            <div className="flex flex-1 items-center justify-end gap-1">
                                <Input
                                    type={
                                        isSecret && !revealSummarySecrets
                                            ? "password"
                                            : "text"
                                    }
                                    value={editDraft}
                                    onChange={(e) => setEditDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            commitInlineEdit();
                                        }
                                        if (e.key === "Escape") {
                                            setEditingField(null);
                                        }
                                    }}
                                    className="h-6 max-w-[180px] rounded-sm px-2 font-mono text-[11px]"
                                />
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={commitInlineEdit}
                                    aria-label={`Save ${label}`}
                                    className="h-6 w-6 p-0"
                                >
                                    <Check className="h-3 w-3" />
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setEditingField(null)}
                                    aria-label={`Cancel ${label} edit`}
                                    className="h-6 w-6 p-0"
                                >
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                        ) : (
                            <div className="flex min-w-0 items-center gap-1.5">
                                <span
                                    className={`truncate tabular-nums transition ${isSecret && !revealSummarySecrets
                                            ? "select-none blur-sm"
                                            : ""
                                        }`}
                                >
                                    {value}
                                </span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => startInlineEdit(key)}
                                    aria-label={`Edit ${label}`}
                                    className="h-6 w-6 shrink-0 p-0 text-muted-foreground hover:text-foreground"
                                >
                                    <Pencil className="h-3 w-3" />
                                </Button>
                            </div>
                        )}
                    </div>
                ))}

                {parsed.errors.length > 0 && (
                    <p className="pt-1 text-red-800 dark:text-red-300">
                        {parsed.errors[0]}
                    </p>
                )}
                {parsed.errors.length === 0 && parsed.warnings.length > 0 && (
                    <p className="pt-1 text-amber-800 dark:text-amber-300">
                        {parsed.warnings[0]}
                    </p>
                )}
            </div>

            {/* 5. Bottom command format + (i) explanation */}
            <div className="space-y-1.5 border-t border-border pt-2.5">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                    <code className="truncate">
                        -e &lt;email&gt; -mp &lt;pass&gt; -sp &lt;pass&gt; -d
                        &lt;date;time;dur&gt; -q &lt;req/bank&gt; -s &lt;pts&gt;
                    </code>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowFormatInfo((v) => !v)}
                        aria-expanded={showFormatInfo}
                        aria-label="Explain command format"
                        className="h-6 w-6 shrink-0 p-0"
                    >
                        <Info className="h-3.5 w-3.5" />
                    </Button>
                </div>

                {showFormatInfo && (
                    <p className="rounded-sm bg-muted/30 p-2 text-[11px] leading-relaxed text-muted-foreground">
                        Command flags keep session setup portable for copy/paste,
                        reusable templates, and single-pass{" "}
                        <code className="font-mono">FormData</code> submission.
                        Every guided answer or inline edit updates the exact
                        same command string.
                    </p>
                )}
            </div>

            {/* Hidden FormData fields for server submission */}
            <input type="hidden" name="session_email" value={parsed.email} />
            <input
                type="hidden"
                name="monitor_passcode"
                value={parsed.monitorPasscode}
            />
            <input
                type="hidden"
                name="student_passcode"
                value={parsed.studentPasscode}
            />
            <input
                type="hidden"
                name="schedule_date"
                value={parsed.schedule.dateLabel}
            />
            <input
                type="hidden"
                name="schedule_time"
                value={parsed.schedule.timeLabel}
            />
            <input
                type="hidden"
                name="schedule_duration_min"
                value={
                    parsed.schedule.durationMinutes !== null
                        ? String(parsed.schedule.durationMinutes)
                        : ""
                }
            />
            <input
                type="hidden"
                name="quota_required"
                value={
                    parsed.quota.requiredCount !== null
                        ? String(parsed.quota.requiredCount)
                        : ""
                }
            />
            <input
                type="hidden"
                name="quota_bank"
                value={
                    parsed.quota.bankCount !== null
                        ? String(parsed.quota.bankCount)
                        : ""
                }
            />
            <input
                type="hidden"
                name="total_points"
                value={String(parsed.totalPoints)}
            />
            <input
                type="hidden"
                name="allow_extra_questions"
                value={parsed.allowExtraQuestions ? "1" : "0"}
            />
            <input
                type="hidden"
                name="roster_student_ids"
                value={JSON.stringify(roster.studentIds)}
            />
        </section>
    );
}