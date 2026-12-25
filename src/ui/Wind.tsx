import type { Breeze } from "../game/types";

const TURNS: Record<Breeze, number> = { right: 0, down: 90, left: 180, up: 270 };

/** Which way the wind blows in the round that is shown: an arrow, going the way the throws are carried. */
export function WindSign({ wind }: { wind: Breeze }) {
  return (
    <em className="piece wind">
      <svg viewBox="-12 -12 24 24" aria-hidden="true">
        <g transform={`rotate(${TURNS[wind]})`} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-9.5 0H9M2.6 -6.6L9.4 0L2.6 6.6" strokeWidth="3.6" />
          <path d="M-9 -6.4H-3.4M-9 6.4H-3.4" strokeWidth="2.2" />
        </g>
      </svg>
    </em>
  );
}
