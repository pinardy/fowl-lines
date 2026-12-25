import type { ReactNode } from "react";

/** A cob of corn: what things cost. */
export function Corn({ size: size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
      <g transform="rotate(-28)">
        <path d="M0 9.5 Q10.5 7 8 -2.5 Q4.5 3 0 9.5 Z M0 9.5 Q-10.5 7 -8 -2.5 Q-4.5 3 0 9.5 Z" fill="#2f8f6f" />
        <ellipse rx="5" ry="10" fill="#c99a2a" />
        <ellipse cy="-0.4" rx="4.3" ry="9.3" fill="#f0c24f" />
        <g fill="#fbe08a">{[-6, -3.6, -1.2, 1.2, 3.6, 6].map((y) => [-2.2, 0, 2.2].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.85" />))}</g>
      </g>
    </svg>
  );
}

/** An egg: what is at stake. `gold` is for the golden one. */
export function Egg({ size: size = 22, gold }: { size?: number; gold?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
      <path d="M0 -10 C5.5 -10 8.5 -2 8.5 2.6 C8.5 7.4 4.8 10 0 10 C-4.8 10 -8.5 7.4 -8.5 2.6 C-8.5 -2 -5.5 -10 0 -10 Z" fill={gold ? "#f0c24f" : "#fff6e3"} />
      <ellipse cx="1.2" cy="5" rx="5.2" ry="3.6" fill={gold ? "#d09a2c" : "#e9d9b8"} />
      <ellipse cx="-3" cy="-4" rx="1.6" ry="2.4" fill="#fff" opacity="0.8" transform="rotate(24 -3 -4)" />
    </svg>
  );
}

const PATHS = {
  pause: <path d="M7 5h4v14H7zM13 5h4v14h-4z" />,
  play: <path d="M8 5l11 7-11 7z" />,
  fast: <path d="M4 5l8 7-8 7zM12 5l8 7-8 7z" />,
  sound: <path d="M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" />,
  mute: <path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6" />,
  music: <path d="M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  tick: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  undo: <path d="M9 4L4 9l5 5M4 9h10a5.5 5.5 0 010 11H9" />,
  menu: <path d="M5 7h14M5 12h14M5 17h14" />,
  auto: <path d="M5 12a7 7 0 0112-5l2-2v6h-6l2.2-2.2A4.5 4.5 0 007.5 12M19 12a7 7 0 01-12 5l-2 2v-6h6l-2.2 2.2A4.5 4.5 0 0016.5 12" />,
} satisfies Record<string, ReactNode>;

export function Icon({ name, size: size = 22 }: { name: keyof typeof PATHS; size?: number }) {
  const solid = name === "pause" || name === "play" || name === "fast" || name === "auto";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={solid ? "currentColor" : "none"}
      stroke={solid ? "none" : "currentColor"}
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
