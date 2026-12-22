/**
 * Multrivia logo — a student at a desk inside a rounded square.
 *
 * Monochrome by design: black field, white circles. Auto-inverts in dark
 * mode via Tailwind's `dark:invert` so it stays legible on the dark canvas.
 *
 * Sizing comes from the caller via `className`. Dark-mode behavior does NOT
 * — the logo owns its own color handling so every usage site is correct
 * without per-consumer rules.
 *
 * Decorative: sits inside a <Link> whose visible text ("Multrivia") carries
 * the accessible name, so the SVG itself is hidden from assistive tech.
 */
export function MultriviaMark({
    className = "h-6 w-6",
}: {
    className?: string;
}) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 256 256"
            width="256"
            height="256"
            className={`${className} dark:invert`}
            aria-hidden="true"
        >
            <rect x="8" y="8" width="240" height="240" rx="52" fill="#000000" />
            <circle cx="120" cy="120" r="50" fill="#ffffff" />
            <circle cx="146" cy="146" r="34" fill="#000000" />
            <circle cx="146" cy="146" r="14" fill="#ffffff" />
        </svg>
    );
}