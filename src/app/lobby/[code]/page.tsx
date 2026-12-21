import Link from "next/link";
import { MultriviaMark } from "@/components/MultriviaMark";
import LobbyClient from "./LobbyClient";

export default async function LobbyPage(props: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await props.params;
  const decodedCode = decodeURIComponent(code).trim().toLowerCase();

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
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <MultriviaMark className="h-6 w-6 text-zinc-950 dark:text-white" />
            <span className="font-display text-sm font-bold tracking-[-0.03em]">
              Multrivia
            </span>
            <span className="hidden border-l border-zinc-300 pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 dark:border-zinc-800 sm:inline">
              LOBBY · {decodedCode}
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/monitor"
              className="rounded-sm border border-zinc-900/15 bg-white px-3 py-1 font-mono text-xs uppercase tracking-wider hover:border-zinc-950 dark:border-white/15 dark:bg-zinc-900 dark:hover:border-white"
            >
              Monitor
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <LobbyClient code={decodedCode} />
      </main>
    </div>
  );
}
