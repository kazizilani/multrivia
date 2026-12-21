import Link from "next/link";
import { MultriviaMark } from "@/components/MultriviaMark";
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
      <header className="sticky top-0 z-30 border-b border-zinc-900/10 bg-[#F4F4F1]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#09090B]/90">
        <div className="mx-auto flex h-13 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <MultriviaMark className="h-6 w-6 text-zinc-950 dark:text-white" />
            <span className="font-display text-sm font-bold tracking-[-0.03em]">
              Multrivia
            </span>
            <span className="hidden border-l border-zinc-300 pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 dark:border-zinc-800 sm:inline">
              MONITOR ACCESS
            </span>
          </Link>

          <div className="flex items-center gap-3">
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
          </div>
        </div>
      </header>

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
