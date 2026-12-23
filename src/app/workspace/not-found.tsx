import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function WorkspaceNotFound() {
    return (
        <main className="mx-auto flex min-h-[60vh] max-w-5xl flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                404
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em]">
                This page does not exist in your workspace
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Check the address, or start a new session from the prepare page.
            </p>
            <Link
                href="/workspace/prepare"
                className={`mt-6 ${buttonVariants({ variant: "outline", size: "default" })}`}
            >
                Back to workspace
            </Link>
        </main>
    );
}