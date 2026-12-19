"use client";

import { Suspense, use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Flame,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const ease = [0.2, 0, 0, 1] as const;

type GameMode = "classic" | "tournament";

interface StandingEntry {
  id: string;
  callsign: string;
  score: number;
  accuracy: string;
  maxStreak: number;
  delta: string;
  bracketTag: string;
  isSelf?: boolean;
}

const FINAL_STANDINGS: StandingEntry[] = [
  {
    id: "p3",
    callsign: "SORA",
    score: 4620,
    accuracy: "100%",
    maxStreak: 4,
    delta: "+2",
    bracketTag: "CHAMPION",
    isSelf: true,
  },
  {
    id: "p1",
    callsign: "MAYA_K",
    score: 4390,
    accuracy: "75%",
    maxStreak: 3,
    delta: "-1",
    bracketTag: "FINALIST",
  },
  {
    id: "p2",
    callsign: "DEV_09",
    score: 3810,
    accuracy: "75%",
    maxStreak: 2,
    delta: "-1",
    bracketTag: "SEMIS",
  },
  {
    id: "p4",
    callsign: "KAI_L",
    score: 2940,
    accuracy: "50%",
    maxStreak: 2,
    delta: "0",
    bracketTag: "ELIMINATED",
  },
];

function StandingsFallback() {
  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      <header className="grid w-full grid-cols-12 shadow-[inset_0_-1px_0_rgba(0,0,0,0.08)]">
        <div className="col-span-7 flex h-14 items-center gap-2.5 bg-background px-5 sm:px-8 xl:px-12">
          <span className="h-2.5 w-2.5 bg-accent-orange" aria-hidden="true" />
          <span className="text-sm font-semibold uppercase tracking-[0.14em]">
            multrivia
          </span>
        </div>
        <div className="col-span-5 flex h-14 items-center justify-between bg-[#0A0A0A] px-5 sm:px-8 xl:px-12 text-white font-mono text-[11px] uppercase tracking-[0.2em]">
          <span>Finalizing Standings</span>
          <span className="text-accent-orange">SYNC</span>
        </div>
      </header>
    </div>
  );
}

function StandingsContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const roomCode = (code || "A4K92").toUpperCase();
  const mode: GameMode =
    searchParams.get("mode") === "tournament" ? "tournament" : "classic";
  const topic = (searchParams.get("topic") || "general").toUpperCase();

  const [feed, setFeed] = useState(
    `Match ${roomCode} finalized · Static prototype standings`
  );

  const leader = FINAL_STANDINGS[0];
  const selfEntry = useMemo(
    () => FINAL_STANDINGS.find((p) => p.isSelf) ?? FINAL_STANDINGS[0],
    []
  );

  function handleRematch() {
    setFeed(`Re-opening lobby ${roomCode}...`);
    router.push(`/lobby/${roomCode}?mode=${mode}&topic=${topic.toLowerCase()}`);
  }

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      <header className="grid w-full grid-cols-12 shadow-[inset_0_-1px_0_rgba(0,0,0,0.08)]">
        <div className="col-span-7 flex h-14 items-center justify-between bg-background px-5 sm:px-8 xl:px-12 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)]">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Entry
            </Link>
            <span className="h-3.5 w-px bg-black/15" aria-hidden="true" />
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 bg-accent-orange" aria-hidden="true" />
              <span className="text-sm font-semibold uppercase tracking-[0.14em]">
                multrivia
              </span>
            </div>
          </div>

          <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground tabular-nums">
            04 / Standings · {roomCode}
          </span>
        </div>

        <button
          type="button"
          onClick={handleRematch}
          className="col-span-5 flex h-14 items-center justify-between bg-[#0A0A0A] px-5 sm:px-8 xl:px-12 text-white transition-colors hover:bg-accent-orange cursor-pointer"
        >
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em]">
            Rematch in Lobby
          </span>
          <RotateCcw className="h-4 w-4 shrink-0" />
        </button>
      </header>

      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease }}
        className="w-full flex-1 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[1fr_auto]"
      >
        <section
          aria-label="Final match standings"
          className="flex flex-col justify-between bg-background lg:col-span-7 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)]"
        >
          <div>
            <div className="flex items-center justify-between bg-[#F6F6F4] px-6 py-4 sm:px-8 xl:px-12">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em]">
                <Trophy className="h-3.5 w-3.5 text-accent-orange" />
                Final Classification
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground tabular-nums">
                {mode} · {topic}
              </span>
            </div>

            <div className="grid grid-cols-12 bg-[#EFEFEA]/70 px-6 py-2.5 sm:px-8 xl:px-12 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              <span className="col-span-1">Pos</span>
              <span className="col-span-4">Callsign</span>
              <span className="col-span-2 text-right">Acc</span>
              <span className="col-span-2 text-right">Streak</span>
              <span className="col-span-2 text-right">Score</span>
              <span className="col-span-1 text-right">Δ</span>
            </div>
          </div>

          <div className="flex-1 divide-y divide-black/[0.06]">
            {FINAL_STANDINGS.map((entry, idx) => (
              <div
                key={entry.id}
                className={`grid grid-cols-12 items-center px-6 py-5 sm:px-8 xl:px-12 transition-colors ${
                  idx === 0 ? "bg-[#FAFAFA]" : "hover:bg-[#F6F6F4]"
                }`}
              >
                <span
                  className={`col-span-1 font-mono text-lg font-semibold tabular-nums ${
                    idx === 0 ? "text-accent-orange" : "text-foreground"
                  }`}
                >
                  0{idx + 1}
                </span>

                <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-sm font-semibold uppercase tracking-wider truncate">
                    {entry.callsign}
                  </span>
                  {entry.isSelf && (
                    <span className="bg-[#0A0A0A] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-accent-orange">
                      You
                    </span>
                  )}
                </div>

                <span className="col-span-2 text-right font-mono text-xs text-muted-foreground tabular-nums">
                  {entry.accuracy}
                </span>

                <span className="col-span-2 text-right font-mono text-xs text-muted-foreground tabular-nums">
                  x{entry.maxStreak}
                </span>

                <span className="col-span-2 text-right font-mono text-sm font-semibold tabular-nums">
                  {entry.score.toLocaleString()}
                </span>

                <span className="col-span-1 text-right font-mono text-xs tabular-nums">
                  {entry.delta}
                </span>
              </div>
            ))}
          </div>

          <div className="bg-[#F4F4F2] px-6 py-4 sm:px-8 xl:px-12 shadow-[inset_0_1px_0_rgba(0,0,0,0.06)] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-accent-orange" />
              LLM Deck Audit · {topic}
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-foreground tabular-nums">
              0 Disputes · 100% Schema Validated
            </span>
          </div>
        </section>

        <section
          aria-label="Winner highlight and next actions"
          className="flex flex-col justify-between bg-[#0A0A0A] text-white lg:col-span-5 p-6 sm:p-10 xl:p-12"
        >
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-5 shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                  Match Winner
                </p>
                <h1 className="mt-1 text-2xl font-semibold uppercase tracking-wider">
                  {leader.callsign}
                </h1>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-orange">
                <Award className="h-4 w-4" />
                {leader.bracketTag}
              </span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/10 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]">
              <div className="p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                  Winning Score
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold text-accent-orange tabular-nums">
                  {leader.score.toLocaleString()}
                </p>
              </div>
              <div className="p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                  Peak Streak
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-2xl font-semibold tabular-nums">
                  <Flame className="h-5 w-5 text-accent-orange" />
                  x{leader.maxStreak}
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                Your Run
              </p>
              <div className="flex items-center justify-between bg-white/[0.04] px-4 py-3.5 font-mono text-xs tabular-nums shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]">
                <span>
                  {selfEntry.callsign} · {selfEntry.accuracy} ACC
                </span>
                <span className="text-accent-orange font-semibold">
                  {selfEntry.score.toLocaleString()} PTS ({selfEntry.delta})
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-3 pt-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <motion.div whileTap={{ scale: 0.99 }}>
              <Button
                type="button"
                onClick={handleRematch}
                className="h-13 w-full rounded-none bg-accent-orange text-xs font-semibold uppercase tracking-[0.2em] text-white hover:bg-white hover:text-black justify-between px-5 transition-colors"
              >
                <span>Queue Rematch</span>
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </motion.div>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setFeed("Returning to matchmaking entry.");
                router.push("/");
              }}
              className="h-11 w-full rounded-none border-white/15 bg-transparent text-xs font-semibold uppercase tracking-[0.2em] text-white hover:bg-white hover:text-black justify-between px-5 transition-colors"
            >
              <span>New Matchmaking Queue</span>
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </div>
        </section>

        <div className="border-t-2 border-t-black/20 bg-[#F4F4F2] p-6 sm:px-8 xl:px-12 lg:col-span-3 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.06)]">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Format Clock
          </p>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums">
            {mode === "tournament" ? "12s / HEAT" : "15s / DROP"}
          </p>
        </div>

        <div className="border-t-2 border-t-black/20 bg-[#F4F4F2] p-6 sm:px-8 xl:px-12 lg:col-span-3 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.06)]">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Top Accuracy
          </p>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums">
            {leader.accuracy}
          </p>
        </div>

        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-4 border-t-2 border-t-accent-orange bg-[#FAFAFA] p-6 lg:col-span-6 lg:px-8 xl:px-12"
        >
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Settlement feed
            </p>
            <p className="truncate font-mono text-xs sm:text-sm font-medium text-foreground tabular-nums">
              {feed}
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent-orange shrink-0">
            COMMITTED
          </span>
        </div>
      </motion.main>
    </div>
  );
}

export default function StandingsPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<StandingsFallback />}>
      <StandingsContent params={params} />
    </Suspense>
  );
}