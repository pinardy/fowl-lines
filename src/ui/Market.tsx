import { useRef, type ReactNode } from "react";
import type { Game, PerkId } from "../game/types";
import { perkOf } from "../game/market";

// The stall on market day, and the things that have been bought there.

/** Milliseconds before a card will take a tap. The sheet comes up by itself, perhaps under a finger that meant something else. */
const SETTLE = 650;

const EGG = "M0 -10 C5.5 -10 8.5 -2 8.5 2.6 C8.5 7.4 4.8 10 0 10 C-4.8 10 -8.5 7.4 -8.5 2.6 C-8.5 -2 -5.5 -10 0 -10 Z";
const HEART = "M0 9 C-17 -3 -9 -14 0 -4 C9 -14 17 -3 0 9 Z";
const INK = "#2b1a12";
const CREAM = "#fff6e3";
const DEEP = "#e9d9b8";
const STRAW = "#f0c24f";
const STRAW_DEEP = "#c99a2a";
const BARN = "#b5392c";
const LEAF = "#2f8f6f";
const SOIL = "#7a5233";

const egg = (x: number, y: number, z: number, key?: string) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${z})`}>
    <path d={EGG} fill={CREAM} stroke={INK} strokeWidth={1.6 / z} />
    <ellipse cx="1.2" cy="5" rx="5.2" ry="3.4" fill={DEEP} />
  </g>
);
const cob = (x: number, y: number, z: number) => (
  <g transform={`translate(${x} ${y}) rotate(-24) scale(${z})`}>
    <path d="M0 9.5 Q10.5 7 8 -2.5 Q4.5 3 0 9.5 Z M0 9.5 Q-10.5 7 -8 -2.5 Q-4.5 3 0 9.5 Z" fill={LEAF} />
    <ellipse rx="5" ry="10" fill={STRAW} stroke={STRAW_DEEP} strokeWidth="1.2" />
  </g>
);
/** A chicken's head, looking right. */
const head = (x: number, y: number, z: number, body: string = CREAM, comb: string = BARN) => (
  <g transform={`translate(${x} ${y}) scale(${z})`}>
    <path d="M-7 -9 Q-9 -17 -3 -13 Q-1 -20 3 -13 Q9 -16 6 -8 Z" fill={comb} />
    <path d="M-10 14 Q-12 -11 0 -11 Q11 -11 10 2 Q11 8 12 14 Z" fill={body} stroke={INK} strokeWidth={1.4 / z} />
    <path d="M9 -4 L18 0 L9 4 Z" fill={STRAW} />
    <circle cx="4" cy="-2" r="1.9" fill={INK} />
  </g>
);
const rosette = (colour: string, dark: string) => (
  <>
    <path d="M-7 4 L-13 21 L-6 17 L-2 22 L0 6 L2 22 L6 17 L13 21 L7 4 Z" fill={dark} />
    {Array.from({ length: 10 }, (_, i) => (
      <circle key={i} cx={Math.cos((i / 10) * Math.PI * 2) * 11} cy={-5 + Math.sin((i / 10) * Math.PI * 2) * 11} r="5" fill={colour} />
    ))}
    <circle cy="-5" r="9" fill={CREAM} />
    {cob(0, -5, 0.68)}
  </>
);

const ICONS: Record<PerkId, ReactNode> = {
  faces: (
    <>
      {head(-4, 3, 1.15)}
      <circle cx="13" cy="-12" r="9" fill={BARN} />
      <text x="13" y="-7" textAnchor="middle" fontSize="14" fontWeight="700" fill={CREAM}>
        ½
      </text>
    </>
  ),
  red: rosette(BARN, "#7d2a22"),
  blue: rosette("#3a6ea5", "#284d75"),
  money: (
    <>
      {cob(9, -3, 1.45)}
      {egg(-7, 5, 1.35)}
    </>
  ),
  door: (
    <>
      <path d="M-17 20 V-6 L-1 -20 L15 -6 V20 Z" fill={BARN} />
      <path d="M-9 20 V2 Q-1 -8 7 2 V20 Z" fill={INK} />
      {cob(10, 9, 1.15)}
    </>
  ),
  hurry: (
    <>
      <circle r="18" cy="1" fill={CREAM} stroke={BARN} strokeWidth="4" />
      <path d="M0 -10 V1 L8 6" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-15 -16 L-21 -10 M15 -16 L21 -10" stroke={BARN} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  hay: (
    <>
      {[
        [-10, 12],
        [10, 12],
        [0, -4],
      ].map(([x, y]) => (
        <g key={`${x}`} transform={`translate(${x} ${y})`}>
          <rect x="-10" y="-8" width="20" height="15" rx="3" fill={STRAW} stroke={STRAW_DEEP} strokeWidth="1.6" />
          <path d="M-4 -8 V7 M4 -8 V7" stroke={STRAW_DEEP} strokeWidth="2" />
        </g>
      ))}
      <path d="M0 -12 V-21 M-4 -17 L0 -21 L4 -17" fill="none" stroke={LEAF} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  mud: (
    <>
      <ellipse cy="10" rx="22" ry="10" fill={SOIL} />
      <path d="M-13 8 L-14 -17 L-6 -10 Q0 -12 6 -10 L14 -17 L13 8 Z" fill="#c8713a" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M-13 4 Q-6 -2 0 6 Q6 -2 13 4 V9 H-13 Z" fill={CREAM} />
      <circle cx="-6" cy="-3" r="2" fill={INK} />
      <circle cx="6" cy="-3" r="2" fill={INK} />
      <ellipse cy="5" rx="2.6" ry="2" fill={INK} />
      <path d="M-19 8 Q0 4 19 8 Q19 18 0 18 Q-19 18 -19 8 Z" fill="#5a3b22" />
      <circle cx="19" cy="-3" r="2.8" fill={SOIL} />
      <circle cx="-19" cy="-7" r="2" fill={SOIL} />
    </>
  ),
  elbow: (
    <>
      {head(-1, 2, 0.9)}
      <path d="M-15 2 H-22 M-18 -3 L-23 2 L-18 7 M17 2 H22 M18 -3 L23 2 L18 7" transform="translate(0 6)" fill="none" stroke={LEAF} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  friends: (
    <>
      <path d={HEART} transform="translate(-7 -3) scale(1.25)" fill="#ee6f80" stroke={INK} strokeWidth="1.2" />
      <path d={HEART} transform="translate(9 7) scale(0.95)" fill={STRAW} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  warm: (
    <>
      <path d="M-9 4 C-13 -6 -4 -9 -6 -20 C3 -16 1 -9 5 -15 C13 -8 13 -2 9 4 Z" fill="#e8622c" />
      <path d="M-4 4 C-6 -3 0 -5 0 -11 C6 -6 7 -2 4 4 Z" fill={STRAW} />
      <path d="M-15 3 H15 L10 14 H-10 Z M-7 14 L-11 21 M7 14 L11 21" fill="#4b3f41" stroke="#4b3f41" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  honey: (
    <>
      <path d="M-9 -2 Q-26 -18 -23 -1 Q-20 8 -9 6 Z M9 -2 Q26 -18 23 -1 Q20 8 9 6 Z" fill={CREAM} stroke={INK} strokeWidth="1.4" />
      <path d="M-11 -5 Q-16 18 0 19 Q16 18 11 -5 Z" fill="#c98a2a" stroke={INK} strokeWidth="1.4" />
      <path d="M-11 -5 H11 Q12 4 7 5 Q6 13 2 7 Q-3 4 -6 9 Q-11 8 -11 -5 Z" fill="#f6c44e" />
      <rect x="-12" y="-11" width="24" height="7" rx="3" fill="#8a5a22" />
    </>
  ),
  bounce: (
    <>
      <path d="M-20 -8 Q-17 14 -9 14 Q-7 -8 2 -11" fill="none" stroke={LEAF} strokeWidth="3.4" strokeDasharray="5 5" strokeLinecap="round" />
      <path d="M-20 18 H20" stroke={SOIL} strokeWidth="4.5" strokeLinecap="round" />
      {egg(11, -5, 1.15)}
    </>
  ),
  light: (
    <>
      <circle r="22" cy="2" fill="#fbe08a" opacity="0.55" />
      <path d="M-7 -11 Q0 -23 7 -11" fill="none" stroke={INK} strokeWidth="2.6" />
      <rect x="-10" y="-11" width="20" height="5" rx="2" fill={BARN} />
      <rect x="-8" y="-6" width="16" height="19" rx="3" fill={STRAW} stroke={INK} strokeWidth="1.6" />
      <path d="M0 -4 Q7 4 3 9 Q0 12 -3 9 Q-7 4 0 -4 Z" fill="#e8622c" />
      <rect x="-11" y="13" width="22" height="6" rx="2" fill={BARN} />
    </>
  ),
  twice: (
    <>
      {[
        [-7, -4, 13, "#dc5038"],
        [9, 8, 10, STRAW],
      ].map(([x, y, r, colour]) => (
        <path
          key={`${x}`}
          transform={`translate(${x} ${y})`}
          d={`${Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            const d = Number(r) * (i % 2 ? 0.62 : 1.2);
            return `${i ? "L" : "M"}${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`;
          }).join("")}Z`}
          fill={`${colour}`}
          stroke={INK}
          strokeWidth="1.4"
        />
      ))}
    </>
  ),
  encore: (
    <>
      <path d="M-15 9 A17 17 0 1 1 -3 18" fill="none" stroke={LEAF} strokeWidth="4.4" strokeLinecap="round" />
      <path d="M-22 5 L-15 15 L-8 6 Z" fill={LEAF} />
      <path d="M0 -11 L3.4 -3.6 L11.4 -2.7 L5.5 2.7 L7 10.6 L0 6.7 L-7 10.6 L-5.5 2.7 L-11.4 -2.7 L-3.4 -3.6 Z" fill={STRAW} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
    </>
  ),
  tom: (
    <>
      {[-64, -38, -12, 14, 40, 66].map((a, i) => (
        <ellipse key={a} transform={`rotate(${a})`} cy="-13" rx="5.6" ry="10" fill={i % 2 ? "#8a6440" : "#6b4a34"} stroke={INK} strokeWidth="1.2" />
      ))}
      {head(0, 6, 0.95, "#a57a52", "#c23b3b")}
    </>
  ),
  nests: (
    <>
      {egg(-7, -3, 1.05)}
      {egg(7, -3, 1.05)}
      <path d="M-22 1 Q-19 19 0 19 Q19 19 22 1 Q0 10 -22 1 Z" fill={STRAW_DEEP} stroke={INK} strokeWidth="1.4" />
      <path d="M-16 8 Q0 15 16 8 M-12 13 Q0 18 12 13" fill="none" stroke={STRAW} strokeWidth="2" />
    </>
  ),
};

export function PerkIcon({ id, size }: { id: PerkId; size?: number }) {
  return (
    <svg className="perk-icon" width={size} height={size} viewBox="-24 -24 48 48" aria-hidden="true">
      {ICONS[id]}
    </svg>
  );
}

/** The stall, with everything on it. A tap on a card takes it. */
export function MarketSheet({ g, onPick, onAside }: { g: Game; onPick(id: PerkId): void; onAside(): void }) {
  const opened = useRef(performance.now());
  return (
    <div className="sheet-back market">
      <div className="sheet" role="dialog" aria-label="Market day">
        <h2>Market day</h2>
        <p>Pick one to keep for the rest of this game.</p>
        <div className="stall">
          {g.offer.map((id) => {
            const { name, text } = perkOf(id);
            return (
              <button key={id} onClick={() => performance.now() - opened.current >= SETTLE && onPick(id)}>
                <PerkIcon id={id} />
                <b>{name}</b>
                <span>{text}</span>
              </button>
            );
          })}
        </div>
        <button className="big plain" onClick={onAside}>
          Look at the yard first
        </button>
      </div>
    </div>
  );
}

/** By the counters: the way back to the stall if there is something on it, or else what has been picked so far. */
export function MarketCorner({ g, onOpen, onShow }: { g: Game; onOpen(): void; onShow(): void }) {
  if (g.offer.length)
    return (
      <button className="stall-btn" onClick={onOpen}>
        Market day
      </button>
    );
  if (!g.perks.length) return null;
  return (
    <button className={`perks${g.perks.length > 5 ? " many" : ""}`} onClick={onShow} aria-label={`From the market: ${g.perks.map((id) => perkOf(id).name).join(", ")}`}>
      {g.perks.map((id) => (
        <PerkIcon key={id} id={id} />
      ))}
      {g.perks.length > 2 && <b>{g.perks.length}</b>}
    </button>
  );
}

/** For the pause sheet: what each of them does. */
export function PerkList({ perks }: { perks: readonly PerkId[] }) {
  return (
    <ul className={`perk-list${perks.length > 5 ? " many" : ""}`} aria-label="From the market">
      {perks.map((id) => (
        <li key={id}>
          <PerkIcon id={id} />
          <div>
            <b>{perkOf(id).name}</b>
            <span>{perkOf(id).text}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
