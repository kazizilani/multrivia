"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

/**
 * Dark-mode toggle. Client component — `useTheme` is a client hook.
 * Icon-only below sm; label appears from sm upward so the button fits
 * a 360px header.
 */
export function ThemeToggle() {
    const { resolvedTheme, setTheme } = useTheme();

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Toggle color theme"
        >
            {resolvedTheme === "dark" ? <Sun /> : <Moon />}
            <span className="hidden sm:inline">
                {resolvedTheme === "dark" ? "Light" : "Dark"}
            </span>
        </Button>
    );
}