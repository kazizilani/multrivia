import React from "react";
import Link from "next/link";
import { Logo } from "@/components/header/primitives/Logo";
import { HeaderSubtitle } from "@/components/header/primitives/HeaderSubtitle";
import { HeaderAreaLink } from "@/components/header/primitives/HeaderAreaLink";
import { ThemeToggle } from "@/components/header/primitives/ThemeToggle";
import { HeaderProvider } from "@/components/header/header-context";

/**
 * Persistent top bar. Server component — the path-aware client parts
 * share one usePathname via HeaderProvider.
 *
 * Left: logo + wordmark (link home) + area subtitle (plain text).
 * Right: page-provided actions, cross-area link, theme toggle.
 */
export function Header(props: {
    maxWidthClass?: string;
    children?: React.ReactNode;
}) {
    const maxWidth = props.maxWidthClass ?? "max-w-5xl";

    return (
        <HeaderProvider>
            <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
                <div
                    className={`mx-auto flex h-13 ${maxWidth} items-center justify-between px-4 sm:px-6`}
                >
                    <div className="flex items-center gap-3">
                        <Link href="/" aria-label="Multrivia home" className="flex items-center gap-3">
                            <Logo className="h-6 w-6 text-foreground" />
                            <span className="font-display text-sm font-bold tracking-[-0.03em]">
                                Multrivia
                            </span>
                        </Link>
                        <HeaderSubtitle />
                    </div>

                    <div className="flex items-center gap-3">
                        {props.children}
                        <HeaderAreaLink />
                        <ThemeToggle />
                    </div>
                </div>
            </header>
        </HeaderProvider>
    );
}