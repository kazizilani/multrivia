"use client";

import { Suspense, use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const ease = [0.2, 0, 0, 1] as const;

type GameMode = "classic" | "tournament";
type Phase = "answering" | "revealed";

interface ArenaQuestion {
  id: string;
  tag: string;
  stem: string;
  options: [string, string, string, string];
  correctIndex: number;
  sourceNote: string;
}

interface PlayerScore {
  id: string;
  callsign: string;
  score: number;
  streak: number;
  locked: boolean;
  isSelf?: boolean;
}

const QUESTIONS: ArenaQuestion[] = [
  {
    id: "q1",
    tag: "DIST-SYS",
    stem: "Which consensus family tolerates Byzantine faults up to (n - 1) / 3 replicas in asynchronous networks?",
    options: [
      "Raft / Multi-Paxos",
      "PBFT / Tendermint",
      "Two-Phase Commit",
      "Chandy-Lamport",
    ],
    correctIndex: 1,
    sourceNote: "Grounded: BFT state-machine replication bounds",
  },
  {
    id: "q2",
    tag: "ASTRO",
    stem: "Which Sun-Earth Lagrange point hosts the James Webb Space Telescope for thermal stability?",
    options: ["L1", "L2", "L3", "L4"],
    correctIndex: 1,
    sourceNote: "Grounded: JWST halo orbit telemetry",
  },
  {
    id: "q3",
    tag: "GEO-POL",
    stem: "Which treaty established the Maastricht convergence criteria for European monetary union?",
    options: [
      "Treaty of Rome",
      "Treaty of Lisbon",
      "Treaty on European Union",
      "Single European Act",
    ],
    correctIndex: 2,
    sourceNote: "Grounded: EU monetary integration records",
  },
  {
    id: "q4",
    tag: "PROTOCOLS",
    stem: "Which HTTP status code indicates that a precondition given in the request evaluated to false?",
    options: ["409 Conflict", "412 Precondition Failed", "422 Unprocessable", "428 Required"],
    correctIndex: 1,
    sourceNote: "Grounded: RFC 9110 status semantics",
  },
];

const INITIAL_STANDINGS: PlayerScore[] = [
  { id: "p1", callsign: "MAYA_K", score: 2840, streak: 3, locked: true },
  { id: "p2", callsign: "DEV_09", score: 2510, streak: 2, locked: true },
  { id: "p3", callsign: "SORA", score: 2390, streak: 2, locked: false, isSelf: true },
  { id: "p4", callsign: "KAI_L", score: 1920, streak: 1, locked: true },
];

const OPTION_KEYS = ["A", "B", "C", "D"] as const;

function PlayFallback() {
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
          <span>Syncing Arena</span>
          <span className="text-accent-orange">LIVE</span>
        </div>
      </header>
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        <div className="bg-background lg:col-span-7 p-8 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Loading LLM round deck...
        </div>
        <div className="bg-[#0A0A0A] lg:col-span-5 p-8 font-mono text-xs uppercase tracking-[0.2em] text-[#A3A3A3]">
          Connecting heat standings...
        </div>
      </div>
    </div>
  );
}

function PlayContent({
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
  const roundSeconds = mode === "tournament" ? 12 : 15;

  const [qIndex, setQIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("answering");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(roundSeconds);
  const [standings, setStandings] = useState<PlayerScore[]>(INITIAL_STANDINGS);
  const [feed, setFeed] = useState(
    `Round 01 locked · ${mode.toUpperCase()} clock ${roundSeconds}s`
  );

  const currentQuestion = QUESTIONS[qIndex];
  const isLastQuestion = qIndex === QUESTIONS.length - 1;
  const progressPct = Math.max(0, Math.min(100, (timeLeft / roundSeconds) * 100));
  const isUrgent = phase === "answering" && timeLeft <= 4;

  const selfPlayer = useMemo(
    () => standings.find((p) => p.isSelf) ?? standings[0],
    [standings]
  );

  useEffect(() => {
    if (phase !== "answering") return;

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setPhase("revealed");
          setFeed("Time expired · Revealing grounded answer.");
          setStandings((curr) =>
            curr.map((p) => (p.isSelf ? { ...p, streak: 0, locked: true } : p))
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase, qIndex]);

  function handleLockAnswer(index: number) {
    if (phase !== "answering" || selectedIndex !== null) return;

    setSelectedIndex(index);
    setPhase("revealed");

    const isCorrect = index === currentQuestion.correctIndex;
    const speedBonus = timeLeft * 65;
    const delta = isCorrect ? 500 + speedBonus : 0;

    setStandings((prev) =>
      prev
        .map((p) => {
          if (!p.isSelf) return p;
          const nextStreak = isCorrect ? p.streak + 1 : 0;
          return {
            ...p,
            score: p.score + delta,
            streak: nextStreak,
            locked: true,
          };
        })
        .sort((a, b) => b.score - a.score)
    );

    setFeed(
      isCorrect
        ? `Locked ${OPTION_KEYS[index]} · +${delta} PTS (${timeLeft}s left)`
        : `Locked ${OPTION_KEYS[index]} · Answer was ${OPTION_KEYS[currentQuestion.correctIndex]}`
    );
  }

  function handleNext() {
    if (isLastQuestion) {
      router.push(`/standings/${roomCode}?mode=${mode}&topic=${topic.toLowerCase()}`);
      return;
    }

    const nextIdx = qIndex + 1;
    setQIndex(nextIdx);
    setSelectedIndex(null);
    setPhase("answering");
    setTimeLeft(roundSeconds);
    setStandings((prev) =>
      prev.map((p) => (p.isSelf ? { ...p, locked: false } : p))
    );
    setFeed(`Round 0${nextIdx + 1} live · ${QUESTIONS[nextIdx].tag}`);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (phase === "answering") {
        const map: Record<string, number> = {
          "1": 0,
          a: 0,
          "2": 1,
          b: 1,
          "3": 2,
          c: 2,
          "4": 3,
          d: 3,
        };
        const idx = map[e.key.toLowerCase()];
        if (idx !== undefined) {
          handleLockAnswer(idx);
        }
      } else if (e.key === "Enter") {
        handleNext();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      <header className="grid w-full grid-cols-12 shadow-[inset_0_-1px_0_rgba(0,0,0,0.08)]">
        <div className="col-span-7 flex h-14 items-center justify-between bg-background px-5 sm:px-8 xl:px-12 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)]">
          <div className="flex items-center gap-4">
            <Link
              href={`/lobby/${roomCode}`}
              className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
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
            03 / Arena · Q0{qIndex + 1}/0{QUESTIONS.length}
          </span>
        </div>

        <div className="col-span-5 flex h-14 items-center justify-between bg-[#0A0A0A] px-5 sm:px-8 xl:px-12 text-white">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
            {mode} · {topic}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums ${
              isUrgent ? "text-accent-orange" : "text-white"
            }`}
          >
            <Clock className="h-4 w-4 text-accent-orange" />
            {String(timeLeft).padStart(2, "0")}s
          </span>
        </div>
      </header>

      <div className="h-1 w-full bg-[#EFEFEA]">
        <div
          className={`h-full transition-[width] duration-500 ease-linear ${
            isUrgent ? "bg-accent-orange" : "bg-[#0A0A0A]"
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <motion.main
        key={currentQuestion.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease }}
        className="w-full flex-1 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[1fr_auto]"
      >
        <section
          aria-label="Active trivia question"
          className="flex flex-col justify-between bg-background lg:col-span-7 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)]"
        >
          <div className="p-6 sm:p-8 xl:p-12 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 bg-[#F6F6F4] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em]">
                <Sparkles className="h-3 w-3 text-accent-orange" />
                {currentQuestion.tag}
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground tabular-nums">
                Room {roomCode}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl xl:text-4xl font-semibold leading-[1.15] tracking-[-0.02em] text-foreground">
              {currentQuestion.stem}
            </h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:grid-rows-2 shadow-[inset_0_1px_0_rgba(0,0,0,0.08)]">
            {currentQuestion.options.map((option, idx) => {
              const isSelected = selectedIndex === idx;
              const isCorrect = idx === currentQuestion.correctIndex;

              let tileClass =
                "bg-background text-foreground hover:bg-[#0A0A0A] hover:text-white";
              let badgeClass =
                "bg-[#F4F4F2] text-foreground group-hover:bg-accent-orange group-hover:text-white";

              if (phase === "revealed") {
                if (isCorrect) {
                  tileClass = "bg-[#0A0A0A] text-white";
                  badgeClass = "bg-accent-orange text-white";
                } else if (isSelected) {
                  tileClass = "bg-[#EFEFEA] text-muted-foreground";
                  badgeClass = "bg-black/20 text-foreground";
                } else {
                  tileClass = "bg-[#FAFAFA] text-muted-foreground/70";
                  badgeClass = "bg-black/[0.06] text-muted-foreground";
                }
              }

              return (
                <button
                  key={option}
                  type="button"
                  disabled={phase === "revealed"}
                  onClick={() => handleLockAnswer(idx)}
                  className={`group flex min-h-28 flex-col justify-between p-6 sm:p-8 text-left transition-colors cursor-pointer disabled:cursor-default ${
                    idx % 2 === 0 ? "sm:shadow-[inset_-1px_0_0_rgba(0,0,0,0.06)]" : ""
                  } ${idx < 2 ? "sm:shadow-[inset_0_-1px_0_rgba(0,0,0,0.06)]" : ""} ${tileClass}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center font-mono text-xs font-semibold transition-colors ${badgeClass}`}
                    >
                      {OPTION_KEYS[idx]}
                    </span>

                    {phase === "revealed" && isCorrect && (
                      <CheckCircle2 className="h-4 w-4 text-accent-orange" />
                    )}
                    {phase === "revealed" && isSelected && !isCorrect && (
                      <XCircle className="h-4 w-4 text-muted-foreground" />
                    )}
                    {phase === "answering" && (
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-50">
                        Key {idx + 1}
                      </span>
                    )}
                  </div>

                  <p className="mt-4 text-base sm:text-lg font-medium leading-snug">
                    {option}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Live match standings"
          className="flex flex-col justify-between bg-[#0A0A0A] text-white lg:col-span-5 p-6 sm:p-10 xl:p-12"
        >
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-5 shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                  Live Board
                </p>
                <h2 className="mt-1 text-xl font-semibold uppercase tracking-wider">
                  Heat Standings
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-orange">
                <Flame className="h-3.5 w-3.5" />
                x{selfPlayer.streak}
              </span>
            </div>

            <div className="divide-y divide-white/10">
              {standings.map((player, rankIdx) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between py-4 ${
                    player.isSelf ? "text-white" : "text-[#A3A3A3]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        rankIdx === 0 ? "text-accent-orange" : ""
                      }`}
                    >
                      0{rankIdx + 1}
                    </span>
                    <span className="font-mono text-sm uppercase tracking-wider truncate">
                      {player.callsign}
                    </span>
                    {player.isSelf && (
                      <span className="bg-white/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-accent-orange">
                        You
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono text-sm font-semibold tabular-nums text-white">
                      {player.score.toLocaleString()}
                    </span>
                    <Lock
                      className={`h-3.5 w-3.5 ${
                        player.locked ? "text-accent-orange" : "text-white/20"
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 space-y-4 pt-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <p className="font-mono text-[11px] text-[#A3A3A3]">
              {currentQuestion.sourceNote}
            </p>

            {phase === "revealed" ? (
              <motion.div whileTap={{ scale: 0.99 }}>
                <Button
                  type="button"
                  onClick={handleNext}
                  className="h-13 w-full rounded-none bg-accent-orange text-xs font-semibold uppercase tracking-[0.2em] text-white hover:bg-white hover:text-black justify-between px-5 transition-colors"
                >
                  <span>
                    {isLastQuestion ? "View Final Standings" : "Next Question"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </motion.div>
            ) : (
              <div className="flex h-13 items-center justify-between bg-white/[0.04] px-5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]">
                <span>Select A–D or keys 1–4</span>
                <span className="text-accent-orange tabular-nums">
                  {selfPlayer.score.toLocaleString()} PTS
                </span>
              </div>
            )}
          </div>
        </section>

        <div className="border-t-2 border-t-black/20 bg-[#F4F4F2] p-6 sm:px-8 xl:px-12 lg:col-span-3 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.06)]">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Your Score
          </p>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums">
            {selfPlayer.score.toLocaleString()}
          </p>
        </div>

        <div className="border-t-2 border-t-black/20 bg-[#F4F4F2] p-6 sm:px-8 xl:px-12 lg:col-span-3 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.06)]">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Active Streak
          </p>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums">
            x{selfPlayer.streak}
          </p>
        </div>

        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-4 border-t-2 border-t-accent-orange bg-[#FAFAFA] p-6 lg:col-span-6 lg:px-8 xl:px-12"
        >
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Arena feed
            </p>
            <p className="truncate font-mono text-xs sm:text-sm font-medium text-foreground tabular-nums">
              {feed}
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent-orange shrink-0">
            {phase === "revealed" ? "REVEALED" : "LIVE"}
          </span>
        </div>
      </motion.main>
    </div>
  );
}

export default function PlayPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<PlayFallback />}>
      <PlayContent params={params} />
    </Suspense>
  );
}