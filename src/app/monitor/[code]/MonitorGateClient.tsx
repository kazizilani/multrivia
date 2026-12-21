"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Eye, EyeOff, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function MonitorGateClient(props: {
  code: string;
  status: string;
  recycledHint: boolean;
}) {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/monitor/${encodeURIComponent(props.code)}/auth`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "Invalid dashboard passcode.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not verify passcode. Check your connection and retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleUnlock}
      className="space-y-4 overflow-hidden rounded-lg border border-zinc-900/15 bg-white p-6 dark:border-white/15 dark:bg-zinc-950"
    >
      <div className="flex items-center justify-between border-b border-zinc-900/10 pb-3.5 dark:border-white/10">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
            Lobby {props.code} · {props.status.toUpperCase()}
          </p>
          <h1 className="mt-0.5 font-display text-xl font-bold tracking-[-0.02em]">
            Dashboard Passcode Required
          </h1>
        </div>
        <Lock className="h-4 w-4 text-zinc-500" />
      </div>

      {props.recycledHint && (
        <p className="rounded-sm border border-zinc-900/15 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-700 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-300">
          Previous monitor session no longer matches this room instance. Re-enter the
          current passcode.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-sm border-l-4 border-l-zinc-950 border-y border-r border-zinc-900/15 bg-zinc-50 px-3.5 py-2 text-sm dark:border-l-white dark:border-white/15 dark:bg-zinc-900"
        >
          {error}
        </div>
      )}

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
            placeholder="Enter passcode for this lobby"
            className="h-10 rounded-sm border-zinc-900/15 bg-zinc-50/70 pr-10 pl-3 text-sm dark:border-white/15 dark:bg-zinc-900/70"
          />
          <button
            type="button"
            onClick={() => setShowPasscode((s) => !s)}
            aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
            className="absolute right-2.5 inline-flex h-6 w-6 items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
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
        <span>{submitting ? "Verifying..." : "Unlock Monitor"}</span>
        <ArrowUpRight className="h-4 w-4" />
      </Button>
    </form>
  );
}