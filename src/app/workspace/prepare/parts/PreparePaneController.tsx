"use client";

import { useState, type ReactNode } from "react";

export type PreparePane = "session" | "question";

const TAB_BASE =
    "flex-1 cursor-pointer rounded-sm px-3 py-2 font-mono text-xs font-medium uppercase tracking-[0.06em]";

export function PreparePaneController({ children }: { children: ReactNode }) {
    const [activePane, setActivePane] = useState<PreparePane>("session");

    const tabClass = (pane: PreparePane) =>
        activePane === pane
            ? `${TAB_BASE} bg-zinc-950 text-white dark:bg-white dark:text-black`
            : `${TAB_BASE} text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white`;

    return (
        <div data-active-pane={activePane} className="group/prepare">
            <div className="border-b border-zinc-900/10 p-3 dark:border-white/10 lg:hidden">
                <div
                    role="tablist"
                    aria-label="Prepare sections"
                    className="flex gap-1 rounded-sm border border-zinc-900/15 bg-zinc-50/90 p-1 dark:border-white/15 dark:bg-zinc-900/70"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activePane === "session"}
                        onClick={() => setActivePane("session")}
                        className={tabClass("session")}
                    >
                        Session
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activePane === "question"}
                        onClick={() => setActivePane("question")}
                        className={tabClass("question")}
                    >
                        Question Settings
                    </button>
                </div>
            </div>

            {children}
        </div>
    );
}