import type { ReactNode } from "react";
import type { TrophyId } from "../game/types";
import { BARN, BARN_DEEP, CARROT, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../palette";

// A picture of every trophy, for the shelf. What each of them does is in game/trophies.ts.

const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** Everything has the same thin dark edge as the things from the market. */
const edge = { stroke: INK, strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const BURR = (x: number, y: number, r: number) => (
  <g key={`${x}`} transform={`translate(${x} ${y})`}>
    <path d={Array.from({ length: 9 }, (_, i) => `M0 0 L${(Math.cos(i * 0.7) * r * 1.6).toFixed(1)} ${(Math.sin(i * 0.7) * r * 1.6).toFixed(1)}`).join("")} {...line} stroke="#5d4a7a" strokeWidth="1.3" />
    <circle r={r} fill="#7d68a0" />
    <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.36} fill="#a996c9" />
  </g>
);
const MITTEN = (
  <>
    <path d="M-7.4 -7 Q-10.4 2 -8.6 9.6 Q-6 15.4 0.6 15 Q8.4 14.4 8 6 L7.2 3.4 Q13 3 13.4 -1.8 Q12.6 -5.6 8.4 -3.6 L6.6 -2.6 L6.4 -7 Z" fill="#c2946a" {...edge} />
    <path d="M-7.6 8 Q-1 4 7.4 8.6 Q7 14 0.6 14.2 Q-5.6 14.4 -7.6 8 Z" fill="#2b2422" />
    <circle cx="-3.6" cy="-1" r="1.5" fill="#5f4231" />
    <circle cx="2.6" cy="0.6" r="1.5" fill="#5f4231" />
    <circle cx="-3" cy="4.2" r="1.2" fill="#5f4231" />
    <rect x="-8.8" y="-12.4" width="16.6" height="6.4" rx="2.6" fill={CREAM} {...edge} />
    <path d="M-4.6 -11.4 V-7 M-0.6 -11.4 V-7 M3.4 -11.4 V-7" {...line} stroke="#cdb98f" strokeWidth="1.2" />
  </>
);

const PICTURES: Record<TrophyId, ReactNode> = {
  claw: (
    <>
      <path d="M-3 -9 C8 -10 18 0 17 19 C10 10 2 7 -10 5 Z" fill="#4a3a33" {...edge} />
      <path d="M1 -5.6 C9 -4.6 13.6 4 15 13" {...line} stroke="#8d776a" strokeWidth="2.6" />
      <path d="M-22 -8 L-16.6 -10.4 L-19.4 -16.6 L-12.6 -15.4 L-12 -21.6 Q1 -20.6 6.4 -11 L4.4 -10.4 L6.4 -6 L1 -6.4 L1.4 -0.6 L-3.4 -2 L-4.6 4.6 L-8 1.8 L-10.6 8 Q-19.6 3 -22 -8 Z" fill="#7a4f2e" {...edge} />
      <path d="M-13.4 -11.4 Q-5.4 -15.4 1 -10.4 M-15.4 -5.6 Q-10.4 -9.4 -4.4 -6.6 M-13 0.4 Q-10.4 -2.4 -7 -2.4" {...line} stroke="#a5744a" strokeWidth="2" />
    </>
  ),
  fish: (
    <g transform="rotate(-18)">
      <path d="M11 1 L21.6 -8 Q18.4 1 21.6 10 Z" fill="#5c7f9c" {...edge} />
      <path d="M-4 -9 Q3 -16 9 -7.4 Z" fill="#5c7f9c" {...edge} />
      <path d="M-22 1.6 Q-12 -11.4 2 -9.6 Q10 -8 14.4 0.6 Q9 10 0 11 Q-13 12 -22 1.6 Z" fill="#9fc0d6" {...edge} />
      <path d="M-20 3 Q-10 2 13 1.6 Q8 9.4 0 10.2 Q-12 11 -20 3 Z" fill="#e6f0f4" />
      <path d="M-9.6 -6.6 Q-5.6 1.6 -9.6 8.4" {...line} stroke="#5c7f9c" strokeWidth="1.8" />
      <path d="M-3.4 -4.6 Q-1 -2.4 -3.4 -0.2 M2 -4.4 Q4.4 -2.2 2 0 M7 -3 Q9 -1.2 7 0.6" {...line} stroke="#6f94ae" strokeWidth="1.6" />
      <circle cx="-14.4" cy="-1.6" r="2.7" fill="#fff" />
      <circle cx="-14.8" cy="-1.4" r="1.5" fill={INK} />
      <path d="M-22 1.6 Q-19.4 3.4 -17 3" {...line} stroke={INK} strokeWidth="1.3" />
    </g>
  ),
  dust: (
    <>
      <path d="M-7 -11 V-7 Q-15.6 -3.6 -15.6 6 Q-15.6 19.6 -8 19.6 H8 Q15.6 19.6 15.6 6 Q15.6 -3.6 7 -7 V-11 Z" fill="#dfeef0" {...edge} />
      <path d="M-14 6.4 Q-8 1.6 -1 5.4 Q7 9.4 14 3.8 Q15.2 18 8 18 H-8 Q-14.4 18 -14 6.4 Z" fill="#b9da8f" />
      <path d="M-14 6.4 Q-8 1.6 -1 5.4 Q7 9.4 14 3.8 L14 7.4 Q7 13 -1 9 Q-8 5.4 -14 10 Z" fill="#e3f2c5" />
      {[
        [-7, 13, 2.8],
        [5.6, 13.6, 3.4],
        [0, -1, 2.4],
      ].map(([x, y, r]) => (
        <path key={x} d={`M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`} fill="#7a5a9c" />
      ))}
      <path d="M-11.4 0 Q-9.6 -4 -6 -4.8" {...line} stroke="#fff" strokeWidth="2.2" />
      <rect x="-9" y="-12.4" width="18" height="4.4" rx="2" fill="#7a5a9c" {...edge} />
      <path d="M-6.2 -12.4 L-7 -20.4 H7 L6.2 -12.4 Z" fill="#c99a6b" {...edge} />
      <path d="M-3 -17.8 H-2 M2 -15.4 H3" {...line} stroke="#8a6440" strokeWidth="1.4" />
    </>
  ),
  mittens: (
    <>
      <path d="M-10.6 -9 Q-13 -21 0 -17 Q13 -21 10.6 -9" {...line} stroke={BARN} strokeWidth="2.4" />
      <g transform="translate(-11 4.4) rotate(12) scale(-0.92 0.92)">{MITTEN}</g>
      <g transform="translate(11 4.4) rotate(-12) scale(0.92)">{MITTEN}</g>
    </>
  ),
  tusk: (
    <>
      <path d="M-15.6 8 C-10 19 9 20 16.4 3 C19 -4 18.4 -13 14 -20 C14.4 -8 9 1 -1 2.6 C-6 3.2 -9.6 2.4 -11.4 -0.6 Z" fill={CREAM} {...edge} />
      <path d="M-9 11.4 C-1 16.6 10 13.4 14.4 2.4 C16.4 -3.4 16.6 -9 15.6 -13" {...line} stroke="#dccdb0" strokeWidth="3.6" />
      <path d="M-20.6 6 Q-20 -3.4 -12.4 -5 L-7.4 1.8 Q-13 6 -13.4 13 Q-19 11.6 -20.6 6 Z" fill="#7a5a45" {...edge} />
      <path d="M-17 5.4 Q-16 0 -12 -1.6" {...line} stroke="#a98469" strokeWidth="2" />
      <path d="M-6.8 2.2 Q-11.4 6.4 -11 12.8 M-3.4 3.2 Q-7 7.4 -6.6 14.8" {...line} stroke={BARN} strokeWidth="2.2" />
    </>
  ),
  log: (
    <g transform="rotate(-10)">
      <path d="M2 -7 L4.4 -15.6 L9.6 -14 L9 -6 Z" fill="#7d5633" {...edge} />
      <path d="M7 -15 Q9 -23.4 18 -21 Q17 -13 8.4 -13.4 Z" fill={LEAF} {...edge} />
      <path d="M-14 -8.6 H15 Q21.6 -8 21.6 1.4 Q21.6 10.4 15 11 H-14 Z" fill="#8d5a33" {...edge} />
      <path d="M-5 -4.6 H7 M11 -3 H17 M-3 1 H4 M9 2.6 H18.4 M-5 6.6 H11" {...line} stroke="#5f3a20" strokeWidth="1.8" />
      <path d="M-4 -8.4 L-0.4 -3.6 L3 -8.4 Z M9 10.8 L12 6.4 L15 10.8 Z" fill="#e0bd86" />
      <ellipse cx="-14" cy="1.2" rx="7" ry="9.8" fill="#e0bd86" {...edge} />
      <ellipse cx="-14" cy="1.2" rx="4.2" ry="6.2" fill="none" stroke="#b98a54" strokeWidth="1.5" />
      <ellipse cx="-14" cy="1.2" rx="1.5" ry="2.4" fill="#b98a54" />
    </g>
  ),
  scarf: (
    <>
      <path d="M-3 -2 L-13 16.6 L-3.4 20.6 L4.4 2 Z" fill="#4f7fae" {...edge} />
      <path d="M0 -2 L5.4 18.6 L15.4 15.4 L9 -4 Z" fill="#6b9bc9" {...edge} />
      <path d="M-7.4 6.4 L2 10.2 L0.2 14.6 L-9.8 10.8 Z M3 8.6 L12 5.4 L13.4 9.8 L4 13 Z" fill="#fff" />
      <path d="M-12.6 17 L-14 21 M-9.4 18.4 L-10.6 22.4 M-6.2 19.8 L-7 23.4 M6.6 18.4 L7.6 22.4 M10.4 17.2 L11.6 21.2 M14 16 L15.4 19.8" {...line} stroke="#dbe9f5" strokeWidth="2" />
      <path d="M-19 -9.4 Q-18 -19.4 0 -19.4 Q18 -19.4 19 -9.4 Q18.6 2 0 2.4 Q-18.6 2 -19 -9.4 Z" fill="#6b9bc9" {...edge} />
      <path d="M-13 -16.6 L-9.4 -18.2 L-6 1.2 L-11 0 Z M9.4 -18.2 L13 -16.6 L11 0 L6 1.2 Z" fill="#fff" />
      <ellipse cy="-12.4" rx="11.6" ry="3.6" fill="#2f5680" {...edge} />
      <rect x="-5.6" y="-5.6" width="12" height="9.4" rx="4" fill="#4f7fae" {...edge} />
      <path d="M-16 -3.4 L-14.6 4.4 L-12.4 -1.2 M13 -1 L15 5.4 L16.6 -3.6" fill="#cfeefc" stroke="#7fc7e8" strokeWidth="1" strokeLinejoin="round" />
    </>
  ),
  bell: (
    <>
      <path d="M-21 -13.6 Q0 -3.4 21 -13.6 L21.6 -7 Q0 4 -21.6 -7 Z" fill={BARN} {...edge} />
      {[-15, -8.6, 8.6, 15].map((x) => (
        <circle key={x} cx={x} cy={-8.6 + (15 - Math.abs(x)) * 0.32} r="1.4" fill={STRAW} />
      ))}
      <circle cy="-5" r="3.8" fill="none" stroke={STRAW_DEEP} strokeWidth="2.4" />
      <circle cy="8" r="12" fill={STRAW} {...edge} />
      <path d="M-11.4 8.6 Q0 14 11.4 8.6 Q10.4 19 0 19.2 Q-10.4 19 -11.4 8.6 Z" fill={STRAW_DEEP} />
      <path d="M-11.8 8.4 Q0 13.8 11.8 8.4" {...line} stroke={INK} strokeWidth="1.6" />
      <circle cx="0" cy="13.4" r="2" fill={INK} />
      <path d="M0 14 V19.4" {...line} stroke={INK} strokeWidth="1.8" />
      <ellipse cx="-4.6" cy="2" rx="3" ry="2" fill="#fff3bf" transform="rotate(-32 -4.6 2)" />
    </>
  ),
  latch: (
    <>
      <rect x="-21" y="-10" width="17" height="20" rx="3" fill="#8d9aa6" {...edge} />
      <rect x="8" y="-10" width="13" height="20" rx="3" fill="#8d9aa6" {...edge} />
      <rect x="-15" y="-4.6" width="33" height="9.2" rx="4.4" fill="#5d6b78" {...edge} />
      <path d="M-11 -1.6 H14" {...line} stroke="#93a3b1" strokeWidth="2" />
      <path d="M-4 0 V13.4" {...line} stroke={INK} strokeWidth="7" />
      <path d="M-4 0 V13.4" {...line} stroke="#5d6b78" strokeWidth="4.4" />
      <circle cx="-4" cy="14.6" r="4.6" fill="#8d9aa6" {...edge} />
      {[
        [-17.4, -6.6],
        [-17.4, 6.6],
        [17.6, -6.6],
        [17.6, 6.6],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" fill="#3b454e" />
      ))}
    </>
  ),
  carrot: (
    <g transform="rotate(38)">
      <path d="M-2 -11 Q-9 -14.6 -9.6 -22.6 Q-2.6 -21.6 -0.4 -14 Q-0.6 -21 4.4 -25 Q8 -18.6 3.4 -12.4 Q8 -17.4 13 -16.6 Q11.4 -10 3 -9 Z" fill={LEAF} {...edge} />
      <path d="M-9.4 -8 Q0 -14.6 9.4 -8 Q10.4 6 0.6 24 Q-10.4 6 -9.4 -8 Z" fill={CARROT} {...edge} />
      <path d="M-5.6 -8 Q-7 4 -1 16" {...line} stroke="#ffb870" strokeWidth="2.4" />
      <path d="M8.8 -3 H3.6 M8 4.6 H4 M-7 8 H-3.4 M3.6 11.6 H1" {...line} stroke="#b8641c" strokeWidth="1.7" />
      {BURR(6.4, 1, 2.8)}
      {BURR(-5.6, -2.6, 2.3)}
    </g>
  ),
  feather: (
    <g transform="rotate(36)">
      <path d="M0 -23 Q11.6 -14 9.4 3 L5.4 1.4 L7.4 7.4 Q5 12 0.6 13.4 Q-6 12 -8.4 5.4 L-4.6 4.4 L-9.4 0 Q-10.4 -14 0 -23 Z" fill="#a9482b" {...edge} />
      <path d="M0 -23 Q11.6 -14 9.4 3 L5.4 1.4 L7.4 7.4 Q5 12 0.6 13.4 Z" fill="#cf6a3c" />
      <path d="M-9.4 -6.6 L-0.4 -1 M-7.4 -13 L-0.2 -8 M8.8 -9 L0.6 -3.4 M9.2 -2.6 L0.8 3" {...line} stroke="#3b2520" strokeWidth="2.4" />
      <path d="M0 -23 Q5.6 -18.4 7.8 -12.4 Q0 -16.6 -6.6 -13.6 Q-4.4 -19 0 -23 Z" fill="#3b2520" />
      <path d="M0.2 -17 Q0.8 4 0 22.6" {...line} stroke={INK} strokeWidth="4" />
      <path d="M0.2 -17 Q0.8 4 0 22.6" {...line} stroke={CREAM_DEEP} strokeWidth="1.9" />
    </g>
  ),
  whistle: (
    <>
      <path d="M-13.6 2 Q-23 -9 -12.6 -17 Q-3 -22.6 6.6 -18" {...line} stroke={BARN} strokeWidth="2.8" />
      <path d="M-14 -1 H18.6 Q21.6 -1 21.6 2 V6.4 H7.4 Q8 19.4 -5.4 19.6 Q-18.6 18.8 -18.6 7 Q-18.6 1 -14 -1 Z" fill={STRAW} {...edge} />
      <path d="M-17.4 9.4 Q-15.6 18 -5.4 18.4 Q5.6 18.2 6.6 8.6 Q3 13.6 -5.4 13.8 Q-13.6 13.6 -17.4 9.4 Z" fill={STRAW_DEEP} />
      <path d="M3 -1.6 H10.4 L8.4 4.4 H3 Z" fill={INK} />
      <circle cx="-5.6" cy="8.6" r="4.4" fill={INK} />
      <circle cx="-5.2" cy="9.4" r="2.7" fill="#b5392c" />
      <path d="M-13.4 2.4 Q-9 0.8 -2 1.4" {...line} stroke="#fff3bf" strokeWidth="2.2" />
      <circle cx="-15" cy="0" r="3" fill="none" stroke={STRAW_DEEP} strokeWidth="2" />
    </>
  ),
  spyglass: (
    <g transform="rotate(-32)">
      <rect x="-23" y="-4" width="15" height="8" rx="1.6" fill={STRAW_DEEP} {...edge} />
      <rect x="-10" y="-6" width="16" height="12" rx="1.6" fill={BARN_DEEP} {...edge} />
      <rect x="3.6" y="-8" width="16.6" height="16" rx="2" fill={STRAW} {...edge} />
      <rect x="-12.6" y="-6.8" width="4" height="13.6" rx="1.6" fill={STRAW} {...edge} />
      <rect x="17.4" y="-9.6" width="5" height="19.2" rx="2" fill={STRAW_DEEP} {...edge} />
      <path d="M-20 -1.6 H-14.4 M-5.6 -3.4 H1 M6.4 -5 H14.6" {...line} stroke="#fff3bf" strokeWidth="1.9" />
      <path d="M4.6 -7.4 L7.4 -13.6 H12 L15 -7.4 Z" fill="#cfd2ce" {...edge} />
      <path d="M8.4 -11 L7.6 -8.2 M11.4 -11 L12 -8.2" {...line} stroke="#97999a" strokeWidth="1.3" />
      <ellipse cx="9.7" cy="-13.4" rx="2.5" ry="1.3" fill="#4c4a49" />
    </g>
  ),
};

/** One of them, or only the dark shape of it. */
export function TrophyPicture({ id, size, dark }: { id: TrophyId; size?: number; dark?: boolean }) {
  return (
    <svg className={`trophy${dark ? " dark" : ""}`} width={size} height={size} viewBox="-25 -25 50 50" aria-hidden="true">
      {PICTURES[id]}
    </svg>
  );
}

/** Where one would hang, with nothing on it. */
export function EmptyHook({ size }: { size?: number }) {
  return (
    <svg className="trophy" width={size} height={size} viewBox="-25 -25 50 50" aria-hidden="true">
      <circle r="18" fill="none" stroke={CREAM_DEEP} strokeWidth="3" strokeDasharray="7.4 6.7" />
      <path d="M0 -8 V8 M-8 0 H8" {...line} stroke="#a58a63" strokeWidth="3.4" />
    </svg>
  );
}
