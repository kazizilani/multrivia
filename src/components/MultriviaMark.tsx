export function MultriviaMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="25"
        height="25"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <line
        x1="10"
        y1="2"
        x2="10"
        y2="26"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.45"
      />
      <path
        d="M6.5 19.5V8.5L14 16L21.5 8.5V19.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
