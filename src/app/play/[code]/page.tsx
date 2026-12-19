import { Suspense } from "react";
import { PlayArena } from "./PlayArena";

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

export default function PlayPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<PlayFallback />}>
      <PlayArena params={params} />
    </Suspense>
  );
}