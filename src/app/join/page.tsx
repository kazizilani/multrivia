"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, KeyRound, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function JoinPage() {
    const router = useRouter();

    const [sessionCode, setSessionCode] = useState("local-9f4a2c");
    const [passcode, setPasscode] = useState("");
    const [studentId, setStudentId] = useState("u105");
    const [studentName, setStudentName] = useState("");
    const [error, setError] = useState<string | null>(null);

    const normalizedCode = sessionCode.trim().toLowerCase();
    const normalizedId = studentId.trim().toLowerCase();
    const normalizedName = studentName.trim();

    const rosterPreview = useMemo(() => {
        const idPart = normalizedId || "id";
        const namePart = normalizedName || "Name";
        return `${idPart}(${namePart})`;
    }, [normalizedId, normalizedName]);

    function handleJoin(e: React.FormEvent) {
        e.preventDefault();
        if (!normalizedCode) {
            setError("Enter a session code to join.");
            return;
        }
        if (!normalizedId || !normalizedName) {
            setError("Enter both your ID and name.");
            return;
        }

        setError(null);
        const params = new URLSearchParams({
            code: normalizedCode,
            id: normalizedId,
            name: normalizedName,
        });
        if (passcode.trim()) {
            params.set("sp", passcode.trim());
        }
        router.push(`/join/lobby?${params.toString()}`);
    }

    return (
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-xl flex-col justify-center px-4 py-8 sm:px-6">
            <div className="mb-4 flex items-center justify-between">
                <Link
                    href="/workspace/prepare"
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Prepare
                </Link>
                <span className="rounded-sm border border-border bg-muted/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    UI Preview · Local Only
                </span>
            </div>

            <div className="overflow-hidden rounded-lg border border-border bg-background">
                <div className="border-b border-border bg-muted/30 px-5 py-4">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                        Participant Entry
                    </p>
                    <h1 className="mt-1 text-lg font-semibold">Join Trivia Session</h1>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Roster displays entries in <code className="font-mono">id(name)</code>{" "}
                        format once checked in.
                    </p>
                </div>

                <form onSubmit={handleJoin} className="space-y-4 p-5">
                    {error && (
                        <div
                            role="alert"
                            className="rounded-sm border border-red-500/40 bg-red-500/10 px-3.5 py-2 font-mono text-xs text-red-700 dark:text-red-300"
                        >
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="sessionCode"
                                className="font-mono text-[11px] uppercase tracking-wider"
                            >
                                Session Code
                            </Label>
                            <Input
                                id="sessionCode"
                                value={sessionCode}
                                onChange={(e) => setSessionCode(e.target.value)}
                                placeholder="e.g. local-9f4a2c"
                                className="h-10 rounded-sm font-mono text-sm"
                                autoComplete="off"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label
                                htmlFor="passcode"
                                className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider"
                            >
                                <KeyRound className="h-3 w-3 text-muted-foreground" />
                                Passcode (-sp)
                            </Label>
                            <Input
                                id="passcode"
                                value={passcode}
                                onChange={(e) => setPasscode(e.target.value)}
                                placeholder="Optional"
                                className="h-10 rounded-sm font-mono text-sm"
                                autoComplete="off"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="studentId"
                                className="font-mono text-[11px] uppercase tracking-wider"
                            >
                                Student ID
                            </Label>
                            <Input
                                id="studentId"
                                value={studentId}
                                onChange={(e) => setStudentId(e.target.value)}
                                placeholder="e.g. u105"
                                className="h-10 rounded-sm font-mono text-sm"
                                autoComplete="off"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label
                                htmlFor="studentName"
                                className="font-mono text-[11px] uppercase tracking-wider"
                            >
                                Display Name
                            </Label>
                            <Input
                                id="studentName"
                                value={studentName}
                                onChange={(e) => setStudentName(e.target.value)}
                                placeholder="e.g. Farhana"
                                className="h-10 rounded-sm text-sm"
                                autoComplete="name"
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-between rounded-sm border border-border bg-muted/30 px-3.5 py-2.5">
                        <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                            <UserCheck className="h-3.5 w-3.5" />
                            Roster preview
                        </span>
                        <span className="font-mono text-xs font-semibold">
                            {rosterPreview}
                        </span>
                    </div>

                    <Button
                        type="submit"
                        className="h-11 w-full justify-between rounded-sm font-mono text-xs font-bold uppercase tracking-[0.14em]"
                    >
                        <span>Enter Waiting Room</span>
                        <ArrowRight className="h-4 w-4" />
                    </Button>
                </form>
            </div>
        </div>
    );
}