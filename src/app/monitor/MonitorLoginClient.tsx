"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Eye, EyeOff, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function MonitorLoginClient() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("");
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const normalizedCode = roomCode.trim().toLowerCase();
    if (!normalizedCode) {
      setError("Enter the lobby code for the dashboard you want to open.");
      return;
    }
    if (!passcode) {
      setError("Enter the dashboard passcode.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/monitor/${encodeURIComponent(normalizedCode)}/auth`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode }),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Invalid lobby code or passcode.");
        return;
      }

      const targetCode = data?.room?.code ?? normalizedCode;
      router.push(`/monitor/${encodeURIComponent(targetCode)}`);
      router.refresh();
    } catch {
      setError("Could not verify credentials. Check your connection and retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-lg space-y-4 overflow-hidden rounded-lg border border-zinc-900/15 bg-white p-6 dark:border-white/15 dark:bg-zinc-950"
    >
      <div className="flex items-center justify-between border-b border-zinc-900/10 pb-3.5 dark:border-white/10">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
            Host Verification
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold tracking-[-0.02em]">
            Dashboard Credentials
          </h2>
        </div>
        <Lock className="h-4 w-4 text-zinc-500" />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-sm border-y border-r border-l-4 border-zinc-900/15 border-l-zinc-950 bg-zinc-50 px-3.5 py-2 text-sm dark:border-white/15 dark:border-l-white dark:bg-zinc-900"
        >
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="monitorRoomCode" className="text-sm font-medium">
          Lobby Code
        </Label>
        <Input
          id="monitorRoomCode"
          required
          value={roomCode}
          onChange={(e) => setRoomCode(e.target.value.toLowerCase())}
          placeholder="org-teach-sub"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="h-10 rounded-sm border-zinc-900/15 bg-zinc-50/70 font-mono text-sm lowercase dark:border-white/15 dark:bg-zinc-900/70"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="monitorPasscode" className="text-sm font-medium">
          Dashboard Passcode
        </Label>
        <div className="relative flex items-center">
          <Input
            id="monitorPasscode"
            type={showPasscode ? "text" : "password"}
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter lobby passcode"
            className="h-10 rounded-sm border-zinc-900/15 bg-zinc-50/70 pr-10 pl-3 text-sm dark:border-white/15 dark:bg-zinc-900/70"
          />
          <button
            type="button"
            onClick={() => setShowPasscode((s) => !s)}
            aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
            className="absolute right-2.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
          >
            {showPasscode ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        disabled={submitting}
        className="h-10 w-full justify-between rounded-sm bg-zinc-950 px-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
      >
        <span>{submitting ? "Verifying..." : "Open Monitor Dashboard"}</span>
        <ArrowUpRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
