import { Suspense } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import LobbyClient from "./LobbyClient";

async function LobbyContent(props: { params: Promise<{ code: string }> }) {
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
      <AppHeader subtitle={`LOBBY · ${decodedCode}`} maxWidthClass="max-w-6xl">
        <Link
          href="/monitor"
          className="rounded-sm border border-zinc-900/15 bg-white px-3 py-1 font-mono text-xs uppercase tracking-wider hover:border-zinc-950 dark:border-white/15 dark:bg-zinc-900 dark:hover:border-white"
        >
          Monitor
        </Link>
      </AppHeader>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <LobbyClient code={decodedCode} />
      </main>
    </div>
  );
}

function LobbyShellFallback() {
  return (
    <div className="min-h-screen bg-[#F4F4F1] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50">
      <AppHeader subtitle="LOBBY" maxWidthClass="max-w-6xl">
        <Link
          href="/monitor"
          className="rounded-sm border border-zinc-900/15 bg-white px-3 py-1 font-mono text-xs uppercase tracking-wider dark:border-white/15 dark:bg-zinc-900"
        >
          Monitor
        </Link>
      </AppHeader>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <div className="rounded-lg border border-zinc-900/15 bg-white p-8 text-center font-mono text-xs text-zinc-500 dark:border-white/15 dark:bg-zinc-950">
          Loading lobby...
        </div>
      </main>
    </div>
  );
}

export default function LobbyPage(props: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<LobbyShellFallback />}>
      <LobbyContent params={props.params} />
    </Suspense>
  );
}
