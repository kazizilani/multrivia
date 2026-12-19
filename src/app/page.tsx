"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Plus, Radio, Swords, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ease = [0.2, 0, 0, 1] as const;

type GameMode = "classic" | "tournament";
type DeckTopic = "general" | "science" | "history" | "systems";
type QueueState = "idle" | "searching" | "matched";

interface LeaderboardRow {
  rank: string;
  name: string;
  score: string;
  streak: string;
  delta: string;
}

interface ModeConfig {
  id: GameMode;
  code: string;
  label: string;
  clockLabel: string;
  questionCount: string;
  bracketNote: string;
  poolSize: string;
}

const MODE_CONFIGS: Record<GameMode, ModeConfig> = {
  classic: {
    id: "classic",
    code: "MODE 01",
    label: "Classic",
    clockLabel: "15s",
    questionCount: "15Q",
    bracketNote: "Drop-in lobby · Cumulative points",
    poolSize: "2–12",
  },
  tournament: {
    id: "tournament",
    code: "MODE 02",
    label: "Tournament",
    clockLabel: "12s",
    questionCount: "20Q",
    bracketNote: "Elimination heats · Seeded finals",
    poolSize: "16–64",
  },
};

const DECK_TOPICS: { id: DeckTopic; label: string }[] = [
  { id: "general", label: "Mixed LLM" },
  { id: "science", label: "Science" },
  { id: "history", label: "History" },
  { id: "systems", label: "Tech" },
];

const LEADERBOARD: LeaderboardRow[] = [
  { rank: "01", name: "MAYA_K", score: "14,820", streak: "x7", delta: "+3" },
  { rank: "02", name: "DEV_09", score: "13,410", streak: "x5", delta: "+1" },
  { rank: "03", name: "SORA", score: "12,950", streak: "x4", delta: "-1" },
  { rank: "04", name: "KAI_L", score: "11,600", streak: "x2", delta: "+2" },
];

export default function HomePage() {
  const [roomCode, setRoomCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [mode, setMode] = useState<GameMode>("classic");
  const [topic, setTopic] = useState<DeckTopic>("general");
  const [queueState, setQueueState] = useState<QueueState>("idle");
  const [status, setStatus] = useState(
    "LLM Deck Engine online · Classic & Tournament queues open"
  );
  const [errorField, setErrorField] = useState<"code" | "name" | null>(null);

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const code = roomCode.trim().toUpperCase();
    const name = nickname.trim();

    if (code.length < 4) {
      setErrorField("code");
      setStatus("Room code must be at least 4 characters.");
      return;
    }

    if (!name) {
      setErrorField("name");
      setStatus("Display name is required to enter a lobby.");
      return;
    }

    setErrorField(null);
    setQueueState("matched");
    setStatus(
      `Queued ${code} · ${name} (${MODE_CONFIGS[mode].label.toUpperCase()} · ${topic.toUpperCase()})`
    );
  }

  function handleMatchmake() {
    const name = nickname.trim() || "GUEST";
    setErrorField(null);

    if (queueState === "searching") {
      setQueueState("idle");
      setStatus("Matchmaking cancelled.");
      return;
    }

    setQueueState("searching");
    setStatus(
      `Searching ${MODE_CONFIGS[mode].label.toUpperCase()} pool for ${name} · LLM deck: ${topic.toUpperCase()}`
    );
  }

  function handleHost() {
    setErrorField(null);
    setQueueState("idle");
    setStatus(
      `Host draft ready · ${MODE_CONFIGS[mode].label.toUpperCase()} · LLM topic: ${topic.toUpperCase()}`
    );
  }

  function selectMode(nextMode: GameMode) {
    setMode(nextMode);
    setQueueState("idle");
    const preset = MODE_CONFIGS[nextMode];
    setStatus(
      `Preset locked: ${preset.label.toUpperCase()} (${preset.clockLabel} · ${preset.questionCount} · ${preset.poolSize}P)`
    );
  }

  const activeMode = MODE_CONFIGS[mode];

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      {/* Fullscreen Top Bar (7 / 5 split matching main grid) */}
      <header className="grid w-full grid-cols-12 shadow-[inset_0_-1px_0_rgba(0,0,0,0.08)]">
        <div className="col-span-7 flex h-14 items-center justify-between bg-background px-5 sm:px-8 xl:px-12 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)]">
          <div className="flex items-center gap-3">
            <span
              className="h-2.5 w-2.5 bg-accent-orange"
              aria-hidden="true"
            />
            <span className="text-sm font-semibold uppercase tracking-[0.14em]">
              multrivia
            </span>
          </div>
          <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            01 / Matchmaking &amp; Entry
          </span>
        </div>

        <button
          type="button"
          onClick={handleHost}
          className="col-span-5 flex h-14 items-center justify-between bg-[#0A0A0A] px-5 sm:px-8 xl:px-12 text-white transition-colors hover:bg-accent-orange cursor-pointer"
        >
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em]">
            Host LLM Room
          </span>
          <Plus className="h-4 w-4 shrink-0" />
        </button>
      </header>

      {/* Fullscreen 12-Column Dynamic Bento Grid (gap-0, rounded-none) */}
      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease }}
        className="w-full flex-1 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[1fr_auto]"
      >
        {/* Partial Leaderboard + LLM Deck Strip (7 cols) */}
        <section
          aria-label="Top standings and LLM deck selector"
          className="flex flex-col justify-between bg-background lg:col-span-7 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)]"
        >
          <div>
            <div className="flex items-center justify-between bg-[#F6F6F4] px-6 py-4 sm:px-8 xl:px-12">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em]">
                <span
                  className="h-1.5 w-1.5 bg-accent-orange"
                  aria-hidden="true"
                />
                Top Standings
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground tabular-nums">
                {activeMode.label} · Live
              </span>
            </div>

            <div className="grid grid-cols-12 bg-[#EFEFEA]/70 px-6 py-2.5 sm:px-8 xl:px-12 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              <span className="col-span-2">Rank</span>
              <span className="col-span-4">Player</span>
              <span className="col-span-3 text-right">Score</span>
              <span className="col-span-2 text-right">Streak</span>
              <span className="col-span-1 text-right">Δ</span>
            </div>
          </div>

          <div className="flex-1 divide-y divide-black/[0.06]">
            {LEADERBOARD.map((entry, idx) => (
              <div
                key={entry.rank}
                className="group grid grid-cols-12 items-center px-6 py-5 sm:px-8 xl:px-12 transition-colors hover:bg-[#0A0A0A] hover:text-white"
              >
                <span
                  className={`col-span-2 font-mono text-lg font-semibold tabular-nums ${
                    idx === 0
                      ? "text-accent-orange"
                      : "text-foreground group-hover:text-white"
                  }`}
                >
                  {entry.rank}
                </span>
                <span className="col-span-4 font-mono text-sm font-medium tracking-wider uppercase truncate">
                  {entry.name}
                </span>
                <span className="col-span-3 text-right font-mono text-sm font-semibold tabular-nums">
                  {entry.score}
                </span>
                <span className="col-span-2 text-right font-mono text-xs text-muted-foreground group-hover:text-neutral-300 tabular-nums">
                  {entry.streak}
                </span>
                <span className="col-span-1 text-right font-mono text-[11px] tabular-nums">
                  {entry.delta}
                </span>
              </div>
            ))}
          </div>

          {/* LLM Generation Topic Selector Row */}
          <div className="bg-[#F4F4F2]">
            <div className="flex items-center justify-between px-6 py-2.5 sm:px-8 xl:px-12 shadow-[inset_0_1px_0_rgba(0,0,0,0.06)]">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                LLM Question Seed
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-foreground tabular-nums">
                {activeMode.questionCount} · Grounded
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-black/[0.06]">
              {DECK_TOPICS.map((item) => {
                const selected = topic === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setTopic(item.id);
                      setStatus(
                        `LLM seed set to ${item.label.toUpperCase()} for ${activeMode.label.toUpperCase()}`
                      );
                    }}
                    className={`px-4 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#0A0A0A] text-accent-orange"
                        : "bg-background text-foreground hover:bg-[#0A0A0A] hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Compact High-Contrast Matchmaking + Join Cell (5 cols) */}
        <section
          aria-label="Matchmaking and room join"
          className="flex flex-col justify-between bg-[#0A0A0A] text-white lg:col-span-5 p-6 sm:p-10 xl:p-12"
        >
          <div className="space-y-4 pb-5 shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                  Operator Entry
                </p>
                <h1 className="mt-1 text-xl font-semibold uppercase tracking-wider">
                  Queue or Join
                </h1>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-orange">
                <span
                  className="h-1.5 w-1.5 bg-accent-orange"
                  aria-hidden="true"
                />
                {queueState === "searching" ? "Queueing" : activeMode.label}
              </span>
            </div>

            <p className="font-mono text-[11px] text-[#A3A3A3]">
              {activeMode.bracketNote} · Pool {activeMode.poolSize}
            </p>

            <motion.div whileTap={{ scale: 0.99 }}>
              <Button
                type="button"
                onClick={handleMatchmake}
                className={`group h-12 w-full rounded-none text-xs font-semibold uppercase tracking-[0.2em] justify-between px-5 transition-colors ${
                  queueState === "searching"
                    ? "bg-white text-black hover:bg-accent-orange hover:text-white"
                    : "bg-accent-orange text-white hover:bg-white hover:text-black"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {mode === "tournament" ? (
                    <Trophy className="h-4 w-4" />
                  ) : (
                    <Swords className="h-4 w-4" />
                  )}
                  {queueState === "searching"
                    ? `Cancel ${activeMode.label} Queue`
                    : `Find ${activeMode.label} Match`}
                </span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Button>
            </motion.div>
          </div>

          <form onSubmit={handleJoin} noValidate className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="room-code"
                  className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]"
                >
                  Private code
                </label>
                <Input
                  id="room-code"
                  value={roomCode}
                  onChange={(e) => {
                    setRoomCode(e.target.value.toUpperCase());
                    if (errorField === "code") setErrorField(null);
                  }}
                  placeholder="A4K92"
                  maxLength={8}
                  aria-invalid={errorField === "code"}
                  className={`h-11 rounded-none bg-white/[0.04] font-mono text-sm uppercase tracking-[0.2em] text-white placeholder:text-neutral-600 focus-visible:border-accent-orange focus-visible:ring-0 ${
                    errorField === "code"
                      ? "border-accent-orange"
                      : "border-white/15"
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="nickname"
                  className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]"
                >
                  Callsign
                </label>
                <Input
                  id="nickname"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (errorField === "name") setErrorField(null);
                  }}
                  placeholder="Sam"
                  maxLength={20}
                  aria-invalid={errorField === "name"}
                  className={`h-11 rounded-none bg-white/[0.04] font-mono text-sm text-white placeholder:text-neutral-600 focus-visible:border-accent-orange focus-visible:ring-0 ${
                    errorField === "name"
                      ? "border-accent-orange"
                      : "border-white/15"
                  }`}
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="outline"
              className="h-11 w-full rounded-none border-white/15 bg-transparent text-xs font-semibold uppercase tracking-[0.2em] text-white hover:bg-white hover:text-black justify-between px-5 transition-colors"
            >
              Join by Code
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </form>
        </section>

        {/* Bottom Row: Classic vs Tournament Mode Presets + Live Feed (3 / 3 / 6) */}
        {(["classic", "tournament"] as const).map((modeKey, idx) => {
          const cfg = MODE_CONFIGS[modeKey];
          const active = mode === modeKey;

          return (
            <button
              key={cfg.id}
              type="button"
              aria-pressed={active}
              onClick={() => selectMode(cfg.id)}
              className={`flex flex-col justify-between border-t-2 p-6 sm:px-8 xl:px-12 text-left transition-colors cursor-pointer lg:col-span-3 ${
                idx === 0 ? "lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.06)]" : ""
              } ${
                active
                  ? "border-t-accent-orange bg-[#0A0A0A] text-white"
                  : "border-t-black/20 bg-[#F4F4F2] text-foreground hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`font-mono text-[10px] font-semibold uppercase tracking-[0.2em] ${
                    active ? "text-accent-orange" : "text-muted-foreground"
                  }`}
                >
                  {cfg.code}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] tabular-nums opacity-70">
                  {cfg.clockLabel}
                </span>
              </div>
              <div className="mt-5 flex items-baseline justify-between">
                <p className="text-2xl font-semibold uppercase tracking-tight">
                  {cfg.label}
                </p>
                <span className="font-mono text-[10px] uppercase opacity-70 tabular-nums">
                  {cfg.questionCount}
                </span>
              </div>
            </button>
          );
        })}

        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-4 border-t-2 border-t-accent-orange bg-[#FAFAFA] p-6 lg:col-span-6 lg:px-8 xl:px-12"
        >
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Matchmaker feed
            </p>
            <p className="truncate font-mono text-xs sm:text-sm font-medium text-foreground tabular-nums">
              {status}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#EFEFEA] text-accent-orange shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]">
            <Radio className="h-4 w-4" />
          </div>
        </div>
      </motion.main>
    </div>
  );
}