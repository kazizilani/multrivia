import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import MonitorLoginClient from "./MonitorLoginClient";

export default function MonitorEntryPage() {
  return (
    <div
      className="min-h-screen bg-[#F4F4F1] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50"
      style={{
        backgroundImage:
          "radial-gradient(rgba(24,24,27,0.07) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
    >
      <AppHeader subtitle="MONITOR ACCESS">
        <Link
          href="/create"
          className="font-mono text-xs text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
        >
          Create Lobby
        </Link>
        <Link
          href="/"
          className="rounded-sm border border-zinc-900/15 bg-white px-3 py-1 font-mono text-xs uppercase tracking-wider hover:border-zinc-950 dark:border-white/15 dark:bg-zinc-900 dark:hover:border-white"
        >
          Join
        </Link>
      </AppHeader>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <div className="mx-auto mb-6 max-w-lg border-b border-zinc-900/15 pb-3.5 dark:border-white/15">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
            Host Console
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
            Monitor Login
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Enter your lobby code and dashboard passcode to open live controls and
            results.
          </p>
        </div>

        <MonitorLoginClient />
      </main>
    </div>
  );
}
