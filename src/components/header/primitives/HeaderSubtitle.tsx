"use client";

import { useHeader } from "@/components/header/header-context";

/** Area label next to the wordmark — reads from HeaderContext. */
export function HeaderSubtitle() {
    const { subtitle } = useHeader();

    return (
        <span className="hidden border-l border-border pl-3 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground sm:inline">
            {subtitle}
        </span>
    );
}