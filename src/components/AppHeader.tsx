import React from "react";
import Link from "next/link";
import { MultriviaMark } from "@/components/MultriviaMark";

export function AppHeader(props: {
  subtitle: string;
  maxWidthClass?: string;
  children?: React.ReactNode;
}) {
  const maxWidth = props.maxWidthClass ?? "max-w-5xl";

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-900/10 bg-[#F4F4F1]/90 backdrop-blur-md dark:border-white/10 dark:bg-[#09090B]/90">
      <div
        className={`mx-auto flex h-13 ${maxWidth} items-center justify-between px-4 sm:px-6`}
      >
        <Link href="/" className="flex items-center gap-3">
          <MultriviaMark className="h-6 w-6 text-zinc-950 dark:text-white" />
          <span className="font-display text-sm font-bold tracking-[-0.03em]">
            Multrivia
          </span>
          <span className="hidden border-l border-zinc-300 pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 dark:border-zinc-800 sm:inline">
            {props.subtitle}
          </span>
        </Link>

        <div className="flex items-center gap-3">{props.children}</div>
      </div>
    </header>
  );
}
