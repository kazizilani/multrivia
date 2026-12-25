"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { useHeader } from "@/components/header/header-context";

/** Cross-area nav link — label + href come from HeaderContext; hidden if null. */
export function HeaderAreaLink() {
    const { link } = useHeader();
    if (!link) return null;

    return (
        <Link
            href={link.href}
            className={buttonVariants({ variant: "outline", size: "sm" })}
        >
            {link.label}
        </Link>
    );
}