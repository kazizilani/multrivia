/**
 * Multrivia logo — a student at a desk inside a rounded square.
 *
 * Atom: a single branded element. shadcn has no equivalent, so it's ours.
 * Fixed fills (not `currentColor`); inverts in dark mode via `dark:invert`.
 * Decorative: hidden from assistive tech (the wordmark carries the name).
 */
export function Logo({ className = "h-6 w-6" }: { className?: string }) {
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