"use client";

import { Suspense, use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const ease = [0.2, 0, 0, 1] as const;

type GameMode = "classic" | "tournament";
type DeckTopic = "general" | "science" | "history" | "systems";
type Difficulty = "standard" | "hard" | "adversarial";

interface LobbyPlayer {
  id: string;
  callsign: string;
  seed: string;
  pingMs: number;
  ready: boolean;
  isHost?: boolean;
}

interface DeckPreviewItem {
  index: string;
  stem: string;
  tag: string;
}

const DECK_SAMPLES: Record<DeckTopic, DeckPreviewItem[]> = {
  general: [
    { index: "01", stem: "Which treaty established the eurozone's convergence criteria?", tag: "GEO-POL" },
    { index: "02", stem: "What mineral sits at Mohs hardness 7 and is piezoelectric?", tag: "MAT-SCI" },
    { index: "03", stem: "In what decade did packet-switched ARPANET host-to-host messaging begin?", tag: "COMPUTING" },
  ],
  science: [
    { index: "01", stem: "Which particle mediates the strong nuclear force between quarks?", tag: "PARTICLE" },
    { index: "02", stem: "What enzyme unwinds the DNA double helix ahead of replication?", tag: "BIOCHEM" },
    { index: "03", stem: "Which Lagrange point hosts the James Webb Space Telescope?", tag: "ASTRO" },
  ],
  history: [
    { index: "01", stem: "Which 1648 treaties ended the Thirty Years' War in Europe?", tag: "DIPLOMACY" },
    { index: "02", stem: "What ancient trade network linked Chang'an to the Mediterranean?", tag: "MARITIME/LAND" },
    { index: "03", stem: "Which empire built the Qanat underground aqueduct system?", tag: "INFRA" },
  ],
  systems: [
    { index: "01", stem: "Which consensus family tolerates Byzantine faults up to (n-1)/3?", tag: "DIST-SYS" },
    { index: "02", stem: "What HTTP status code signals that a precondition failed?", tag: "PROTOCOLS" },
    { index: "03", stem: "Which data structure backs LSM-tree memtables for ordered writes?", tag: "STORAGE" },
  ],
};

const INITIAL_PLAYERS: LobbyPlayer[] = [
  { id: "p1", callsign: "MAYA_K", seed: "S-01", pingMs: 18, ready: true, isHost: true },
  { id: "p2", callsign: "DEV_09", seed: "S-02", pingMs: 24, ready: true },
  { id: "p3", callsign: "SORA", seed: "S-03", pingMs: 31, ready: false },
  { id: "p4", callsign: "KAI_L", seed: "S-04", pingMs: 19, ready: true },
];

function LobbyFallback() {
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
          <span>Syncing Lobby</span>
          <span className="text-accent-orange">WS_SYNC</span>
        </div>
      </header>
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        <div className="bg-background lg:col-span-7 p-8 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Loading room roster &amp; LLM deck...
        </div>
        <div className="bg-[#0A0A0A] lg:col-span-5 p-8 font-mono text-xs uppercase tracking-[0.2em] text-[#A3A3A3]">
          Preparing match controls...
        </div>
      </div>
    </div>
  );
}

function LobbyContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const router = useRouter();
  const roomCode = (code || "A4K92").toUpperCase();

  const [mode, setMode] = useState<GameMode>("classic");
  const [topic, setTopic] = useState<DeckTopic>("general");
  const [difficulty, setDifficulty] = useState<Difficulty>("hard");
  const [players, setPlayers] = useState<LobbyPlayer[]>(INITIAL_PLAYERS);
  const [copied, setCopied] = useState(false);
  const [deckVersion, setDeckVersion] = useState(1);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [feed, setFeed] = useState(
    `Room ${roomCode} synced · Grounded LLM deck v1 ready`
  );

  const readyCount = useMemo(
    () => players.filter((p) => p.ready).length,
    [players]
  );

  const minRequired = mode === "tournament" ? 4 : 2;
  const canStart = readyCount >= minRequired && players.length >= minRequired;

  const samples = DECK_SAMPLES[topic];

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setFeed(`Copied invite code ${roomCode} to clipboard.`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setFeed(`Invite code: ${roomCode}`);
    }
  }

  function handleToggleSelfReady() {
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === "p3" ? { ...p, ready: !p.ready } : p
      )
    );
    setFeed("Updated SORA readiness state.");
  }

  function handleRegenerateDeck() {
    setIsRegenerating(true);
    setFeed(`Requesting LLM deck (${topic.toUpperCase()} · ${difficulty.toUpperCase()})...`);
    window.setTimeout(() => {
      const nextVer = deckVersion + 1;
      setDeckVersion(nextVer);
      setIsRegenerating(false);
      setFeed(`LLM deck v${nextVer} verified · 0 duplicate stems detected.`);
    }, 450);
  }

  function handleStartMatch() {
    if (!canStart) {
      setFeed(`Waiting for at least ${minRequired} ready players to lock heats.`);
      return;
    }
    setFeed(`Locking room ${roomCode} · Launching arena...`);
    router.push(`/play/${roomCode}?mode=${mode}&topic=${topic}`);
  }

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      {/* Fullscreen Top Bar (7 / 5 split) */}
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
            02 / Lobby · {roomCode}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyCode}
          className="col-span-5 flex h-14 items-center justify-between bg-[#0A0A0A] px-5 sm:px-8 xl:px-12 text-white transition-colors hover:bg-accent-orange cursor-pointer"
        >
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] tabular-nums">
            {copied ? "Copied Code" : `Code ${roomCode}`}
          </span>
          {copied ? (
            <Check className="h-4 w-4 shrink-0" />
          ) : (
            <Copy className="h-4 w-4 shrink-0" />
          )}
        </button>
      </header>

      {/* Fullscreen 12-Column Grid */}
      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease }}
        className="w-full flex-1 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[1fr_auto]"
      >
        {/* Roster + LLM Deck Samples (7 cols) */}
        <section
          aria-label="Lobby roster and LLM deck preview"
          className="flex flex-col justify-between bg-background lg:col-span-7 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)]"
        >
          <div>
            <div className="flex items-center justify-between bg-[#F6F6F4] px-6 py-4 sm:px-8 xl:px-12">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em]">
                <Users className="h-3.5 w-3.5 text-accent-orange" />
                Connected Roster
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground tabular-nums">
                {readyCount}/{players.length} Ready · Min {minRequired}
              </span>
            </div>

            <div className="grid grid-cols-12 bg-[#EFEFEA]/70 px-6 py-2.5 sm:px-8 xl:px-12 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              <span className="col-span-2">Seed</span>
              <span className="col-span-5">Callsign</span>
              <span className="col-span-2 text-right">Ping</span>
              <span className="col-span-3 text-right">Status</span>
            </div>
          </div>

          <div className="divide-y divide-black/[0.06]">
            {players.map((player) => {
              const isSelf = player.id === "p3";
              return (
                <div
                  key={player.id}
                  className="grid grid-cols-12 items-center px-6 py-4 sm:px-8 xl:px-12 transition-colors hover:bg-[#F6F6F4]"
                >
                  <span className="col-span-2 font-mono text-xs text-muted-foreground tabular-nums">
                    {player.seed}
                  </span>
                  <div className="col-span-5 flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-sm font-medium uppercase tracking-wider truncate">
                      {player.callsign}
                    </span>
                    {player.isHost && (
                      <span className="inline-flex items-center gap-1 bg-[#0A0A0A] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-accent-orange">
                        <Shield className="h-2.5 w-2.5" />
                        Host
                      </span>
                    )}
                  </div>
                  <span className="col-span-2 text-right font-mono text-xs text-muted-foreground tabular-nums">
                    {player.pingMs}ms
                  </span>
                  <div className="col-span-3 flex justify-end">
                    {isSelf ? (
                      <button
                        type="button"
                        onClick={handleToggleSelfReady}
                        className={`px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                          player.ready
                            ? "bg-[#0A0A0A] text-accent-orange"
                            : "bg-accent-orange text-white hover:bg-[#0A0A0A]"
                        }`}
                      >
                        {player.ready ? "Ready (You)" : "Mark Ready"}
                      </button>
                    ) : (
                      <span
                        className={`font-mono text-[10px] font-semibold uppercase tracking-[0.18em] ${
                          player.ready ? "text-foreground" : "text-muted-foreground"
                        }`}
                      >
                        {player.ready ? "Ready" : "Syncing"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Grounded LLM Deck Sample Strip */}
          <div className="bg-[#F4F4F2] shadow-[inset_0_1px_0_rgba(0,0,0,0.06)]">
            <div className="flex items-center justify-between px-6 py-3 sm:px-8 xl:px-12 shadow-[inset_0_-1px_0_rgba(0,0,0,0.06)]">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-accent-orange" />
                LLM Deck Preview · v{deckVersion}
              </div>
              <button
                type="button"
                onClick={handleRegenerateDeck}
                disabled={isRegenerating}
                className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground hover:text-accent-orange transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isRegenerating ? "animate-spin" : ""}`}
                />
                {isRegenerating ? "Generating" : "Regenerate"}
              </button>
            </div>

            <div className="divide-y divide-black/[0.06] bg-background">
              {samples.map((q) => (
                <div
                  key={q.index}
                  className="grid grid-cols-12 items-center gap-3 px-6 py-3.5 sm:px-8 xl:px-12"
                >
                  <span className="col-span-1 font-mono text-xs font-semibold text-accent-orange tabular-nums">
                    {q.index}
                  </span>
                  <p className="col-span-8 truncate text-xs sm:text-sm text-foreground">
                    {q.stem}
                  </p>
                  <span className="col-span-3 text-right font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    {q.tag}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Host Controls & Match Launch (5 cols) */}
        <section
          aria-label="Lobby configuration and launch"
          className="flex flex-col justify-between bg-[#0A0A0A] text-white lg:col-span-5 p-6 sm:p-10 xl:p-12"
        >
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-5 shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                  Match Control
                </p>
                <h1 className="mt-1 text-xl font-semibold uppercase tracking-wider">
                  Lobby {roomCode}
                </h1>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-orange">
                <span className="h-1.5 w-1.5 bg-accent-orange" aria-hidden="true" />
                {mode}
              </span>
            </div>

            {/* Mode Switch */}
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                Format
              </p>
              <div className="grid grid-cols-2 divide-x divide-white/10 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.15)]">
                {(["classic", "tournament"] as const).map((m) => {
                  const active = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMode(m);
                        setFeed(`Format switched to ${m.toUpperCase()}.`);
                      }}
                      className={`py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer ${
                        active
                          ? "bg-white text-black"
                          : "bg-transparent text-white hover:bg-white/[0.06]"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Topic Seed */}
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                LLM Seed
              </p>
              <div className="grid grid-cols-2 divide-x divide-y divide-white/10 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.15)]">
                {(["general", "science", "history", "systems"] as const).map(
                  (t) => {
                    const active = topic === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setTopic(t);
                          setFeed(`Deck topic updated to ${t.toUpperCase()}.`);
                        }}
                        className={`py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                          active
                            ? "bg-accent-orange text-white"
                            : "bg-transparent text-white hover:bg-white/[0.06]"
                        }`}
                      >
                        {t}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Difficulty */}
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A3A3A3]">
                Calibration
              </p>
              <div className="grid grid-cols-3 divide-x divide-white/10 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.15)]">
                {(["standard", "hard", "adversarial"] as const).map((d) => {
                  const active = difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDifficulty(d);
                        setFeed(`Calibration set to ${d.toUpperCase()}.`);
                      }}
                      className={`py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                        active
                          ? "bg-white text-black"
                          : "bg-transparent text-[#A3A3A3] hover:text-white"
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-3 pt-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <motion.div whileTap={{ scale: 0.99 }}>
              <Button
                type="button"
                onClick={handleStartMatch}
                className={`group h-13 w-full rounded-none text-xs font-semibold uppercase tracking-[0.2em] justify-between px-5 transition-colors ${
                  canStart
                    ? "bg-accent-orange text-white hover:bg-white hover:text-black"
                    : "bg-white/15 text-white/70 hover:bg-white/20"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Play className="h-4 w-4" />
                  {canStart ? "Lock & Start Match" : `Need ${minRequired} Ready`}
                </span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Button>
            </motion.div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A3A3A3] tabular-nums">
              {mode === "tournament"
                ? "Bracket seeds lock on start · 12s clock"
                : "Drop-in scoring active · 15s clock"}
            </p>
          </div>
        </section>

        {/* Bottom Telemetry Row (3 / 3 / 6) */}
        <div className="border-t-2 border-t-black/20 bg-[#F4F4F2] p-6 sm:px-8 xl:px-12 lg:col-span-3 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.06)]">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Round Clock
          </p>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums">
            {mode === "tournament" ? "12s / 20Q" : "15s / 15Q"}
          </p>
        </div>

        <div className="border-t-2 border-t-black/20 bg-[#F4F4F2] p-6 sm:px-8 xl:px-12 lg:col-span-3 lg:shadow-[inset_-1px_0_0_rgba(0,0,0,0.06)]">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Deck Revision
          </p>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums">
            v{deckVersion} · {difficulty.slice(0, 3).toUpperCase()}
          </p>
        </div>

        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-4 border-t-2 border-t-accent-orange bg-[#FAFAFA] p-6 lg:col-span-6 lg:px-8 xl:px-12"
        >
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Lobby feed
            </p>
            <p className="truncate font-mono text-xs sm:text-sm font-medium text-foreground tabular-nums">
              {feed}
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent-orange shrink-0">
            WS_SYNC
          </span>
        </div>
      </motion.main>
    </div>
  );
}

export default function LobbyPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<LobbyFallback />}>
      <LobbyContent params={params} />
    </Suspense>
  );
}