"use client";

import { createContext, useContext, useMemo } from "react";
import { usePathname } from "next/navigation";

/**
 * Header context — computes everything path-dependent once, so the
 * header's client parts (subtitle + area link) share one usePathname.
 *
 * Link map:
 *   student area                → "Workspace" → /workspace
 *   /workspace                  → hidden (you're there)
 *   /workspace/prepare          → "Monitor"   → /workspace/monitor
 *   /workspace/monitor          → "Prepare"   → /workspace/prepare
 *   /workspace/monitor/[code]   → "Monitor"   → /workspace/monitor
 */
type HeaderLink = { label: string; href: string };

interface HeaderContextValue {
    subtitle: "WORKSPACE" | "PARTICIPATION";
    link: HeaderLink | null;
}

const HeaderContext = createContext<HeaderContextValue | null>(null);

export function HeaderProvider({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    const value = useMemo<HeaderContextValue>(() => {
        const isWorkspace = pathname.startsWith("/workspace");

        if (!isWorkspace) {
            return {
                subtitle: "PARTICIPATION",
                link: { label: "Workspace", href: "/workspace" },
            };
        }

        if (pathname === "/workspace") {
            return { subtitle: "WORKSPACE", link: null };
        }

        if (pathname === "/workspace/monitor") {
            return {
                subtitle: "WORKSPACE",
                link: { label: "Prepare", href: "/workspace/prepare" },
            };
        }

        if (pathname.startsWith("/workspace/monitor/")) {
            return {
                subtitle: "WORKSPACE",
                link: { label: "Monitor", href: "/workspace/monitor" },
            };
        }

        return {
            subtitle: "WORKSPACE",
            link: { label: "Monitor", href: "/workspace/monitor" },
        };
    }, [pathname]);

    return (
        <HeaderContext.Provider value={value}>{children}</HeaderContext.Provider>
    );
}

export function useHeader() {
    const ctx = useContext(HeaderContext);
    if (!ctx) throw new Error("useHeader must be used within HeaderProvider");
    return ctx;
}