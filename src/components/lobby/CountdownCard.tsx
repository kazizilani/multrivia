import { Clock } from "lucide-react";
import type { CountdownState } from "@/domain/lobby";

export function CountdownCard({ countdown }: { countdown: CountdownState }) {
  return (
    <section className="overflow-hidden rounded-lg border border-zinc-900/15 bg-white dark:border-white/15 dark:bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-900/10 bg-zinc-50/70 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-600 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-300">
        <span>Time Until Start</span>
        <Clock className="h-3.5 w-3.5" />
      </div>
      <div className="space-y-1.5 px-4 py-5 text-center">
        <div className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-white">
          {countdown.label}
        </div>
        <p className="text-xs text-zinc-500">{countdown.detail}</p>
      </div>
    </section>
  );
}
