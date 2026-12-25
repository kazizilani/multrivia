/**
 * Server-rendered header for the Prepare workbench.
 * Keeps the title and short framing copy static so it ships zero client JS.
 */
export function PrepareHeader() {
    return (
        <header className="space-y-1 border-b border-border pb-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Workspace · Prepare
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Settings &amp; Questions
            </h1>
            <p className="text-sm text-muted-foreground">
                Configure your session rules and add questions before launching.
            </p>
        </header>
    );
}