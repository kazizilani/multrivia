"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, KeyRound } from "lucide-react";
import { MultriviaMark } from "@/components/MultriviaMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function JoinEntryClient() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("");
  const [studentId, setStudentId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const normalizedCode = roomCode.trim().toLowerCase();
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomCode: normalizedCode,
          studentId: studentId.trim(),
          displayName: displayName.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Unable to join lobby.");
        return;
      }

      const targetCode = String(data.code ?? normalizedCode);
      try {
        window.sessionStorage.setItem(
          `multrivia_session_${targetCode.toLowerCase()}`,
          JSON.stringify({
            roomId: data.roomId,
            code: targetCode,
            participantId: data.participantId,
            studentId: studentId.trim().toLowerCase(),
            displayName: displayName.trim() || studentId.trim(),
          })
        );
      } catch {
        // Non-fatal if sessionStorage is unavailable
      }

      router.push(`/lobby/${encodeURIComponent(targetCode)}`);
    } catch {
      setError("Network error while joining lobby. Check your connection.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="min-h-screen bg-[#F4F4F1] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50"
      style={{
        backgroundImage:
          "radial-gradient(rgba(24,24,27,0.07) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
    >
      <header className="sticky top-0 z-30 border-b border-zinc-900/10 bg-[#F4F4F1]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#09090B]/90">
        <div className="mx-auto flex h-13 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <MultriviaMark className="h-6 w-6 text-zinc-950 dark:text-white" />
            <span className="font-display text-sm font-bold tracking-[-0.03em]">
              Multrivia
            </span>
            <span className="hidden border-l border-zinc-300 pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 dark:border-zinc-800 sm:inline">
              PARTICIPANT ENTRY
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/create"
              className="font-mono text-xs text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Create Lobby
            </Link>
            <Link
              href="/monitor"
              className="rounded-sm border border-zinc-900/15 bg-white px-3 py-1 font-mono text-xs uppercase tracking-wider hover:border-zinc-950 dark:border-white/15 dark:bg-zinc-900 dark:hover:border-white"
            >
              Monitor
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <div className="mx-auto mb-5 max-w-lg border-b border-zinc-900/15 pb-3.5 dark:border-white/15">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
            Room-Scoped Lease
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
            Join Lobby
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Enter the lowercase lobby code and your participant ID to enter the
            waiting room.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mx-auto mb-4 max-w-lg rounded-sm border-y border-r border-l-4 border-zinc-900/15 border-l-zinc-950 bg-white px-4 py-2.5 text-sm dark:border-white/15 dark:border-l-white dark:bg-zinc-950"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={handleJoinSubmit}
          className="mx-auto max-w-lg space-y-4 rounded-lg border border-zinc-900/15 bg-white p-6 dark:border-white/15 dark:bg-zinc-950"
        >
          <div className="flex items-center justify-between border-b border-zinc-900/10 pb-3 dark:border-white/10">
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
              Entry Credentials
            </span>
            <KeyRound className="h-4 w-4 text-zinc-500" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="roomCode" className="text-sm font-medium">
              Lobby Code
            </Label>
            <Input
              id="roomCode"
              required
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toLowerCase())}
              placeholder="brac-rahman-cs101"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="h-10 rounded-sm border-zinc-900/15 bg-zinc-50/70 font-mono text-sm lowercase dark:border-white/15 dark:bg-zinc-900/70"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="studentId" className="text-sm font-medium">
              Participant ID
            </Label>
            <Input
              id="studentId"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="e.g. s-2026-014"
              className="h-10 rounded-sm border-zinc-900/15 bg-zinc-50/70 font-mono text-sm dark:border-white/15 dark:bg-zinc-900/70"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="displayName" className="text-sm font-medium">
              Display Name{" "}
              <span className="font-mono text-xs text-zinc-400">(optional)</span>
            </Label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Shown in lobby and ledger exports"
              className="h-10 rounded-sm border-zinc-900/15 bg-zinc-50/70 text-sm dark:border-white/15 dark:bg-zinc-900/70"
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="h-10 w-full justify-between rounded-sm bg-zinc-950 px-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            <span>{submitting ? "Entering Lobby..." : "Join Lobby"}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Button>
        </form>
      </main>
    </div>
  );
}
