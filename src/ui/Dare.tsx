import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Dare, DareId, Game, Point } from "../game/types";
import { murkOf } from "../game/dared";
import { DARES, secondsLeft } from "../game/dares";
import { BirdPicture, RaiderPicture } from "./Pictures";
import { Corn, Icon } from "./Icons";
import { HIGHEST, RIGHT, dareSeat } from "./dareSeat";

// A dare, before and during its round: a card beside the Send button, which folds away to a tag on the hedge once it is
// taken; a small mark in the round's counter that says it is still good; and a word across the yard when it is won or lost.

const CREAM = "#fff6e3";
const INK = "#2b1a12";
const BARN = "#b5392c";
const STRAW = "#f0c24f";
const STRAW_DEEP = "#c99a2a";

const fox = (key: number = 0) => <RaiderPicture key={key} kind="fox" w={48} h={36} />;
const over = (what: ReactNode) => (
  <svg viewBox="-30 -30 60 60" aria-hidden="true">
    {what}
  </svg>
);
const z = (x: number, y: number, size: number) => (
  <text x={x} y={y} fontSize={size} fontWeight="700" fill={CREAM} stroke={INK} strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">
    z
  </text>
);
const strike = (
  <>
    <path d="M-19 19 L19 -19" stroke="#3f2316" strokeWidth="11" strokeLinecap="round" />
    <path d="M-19 19 L19 -19" stroke="#e0523f" strokeWidth="5.4" strokeLinecap="round" />
  </>
);

/** The same picture wherever it is shown. Those with grass under them have somebody standing on it. */
const PICTURES: Record<Exclude<DareId, "sleep" | "murk">, { grass?: boolean; draw: ReactNode }> = {
  tricks: {
    draw: over(
      <>
        <path d="M0 -21 L6 -7 L21 -5.6 L9.6 4.4 L13 19 L0 11 L-13 19 L-9.6 4.4 L-21 -5.6 L-6 -7 Z" fill={STRAW} />
        {strike}
      </>,
    ),
  },
  line: {
    grass: true,
    draw: (
      <>
        <div className="heads one">{fox()}</div>
        {over(
          <>
            <path d="M-19 -13 V22 M19 -13 V22" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M-19 -13 V22 M19 -13 V22" stroke={CREAM} strokeWidth="3" strokeLinecap="round" />
            <path d="M-19 13 H19" stroke={INK} strokeWidth="10" />
            <path d="M-19 13 H19" stroke={CREAM} strokeWidth="7" />
            <path d="M-19 13 H19" stroke={BARN} strokeWidth="7" strokeDasharray="6 5.6" />
          </>,
        )}
      </>
    ),
  },
  rush: { grass: true, draw: <div className="heads crowd">{[0, 1, 2, 3].map(fox)}</div> },
  tough: {
    grass: true,
    draw: (
      <>
        <div className="heads one">
          <RaiderPicture kind="bucket" w={52} h={42} />
        </div>
        {over(
          <>
            <path d="M14 -4 C1 -13 5 -25 14 -18 C23 -25 27 -13 14 -4 Z" fill={BARN} stroke={CREAM} strokeWidth="2.6" strokeLinejoin="round" />
            <path d="M14 -16.6 V-9.4 M10.4 -13 H17.6" stroke={CREAM} strokeWidth="2.6" strokeLinecap="round" />
          </>,
        )}
      </>
    ),
  },
  clock: {
    draw: over(
      <>
        <path d="M0 -17 V-23 M-5 -23.6 H5 M13 -14 L17 -18" stroke={STRAW} strokeWidth="5" strokeLinecap="round" />
        <circle cy="3" r="18" fill={CREAM} stroke={STRAW} strokeWidth="5" />
        <path d="M0 3 V-15.4 A18.4 18.4 0 0 1 17.6 -1.4 Z" fill={BARN} />
        <path d="M0 -7 V3 L7 8" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </>,
    ),
  },
  both: {
    draw: over(
      <>
        <g transform="translate(-8 -6) rotate(-9)">
          <rect x="-13" y="-16" width="26" height="32" rx="5" fill={STRAW_DEEP} stroke={INK} strokeWidth="2" />
          <path d="M-1 8 V-8 L-6 -4" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g transform="translate(8 6) rotate(7)">
          <rect x="-13" y="-16" width="26" height="32" rx="5" fill={STRAW} stroke={INK} strokeWidth="2" />
          <path d="M-6 -4 A6 6 0 1 1 4.6 0 L-6 9 H7" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </>,
    ),
  },
};

const CLOUDS = over(
  <>
    <circle cx="4" cy="-7" r="12" fill="#fbf0b8" />
    <path d="M-27 1 Q-14 -7 -3 0 T27 -2 V11 Q14 4 3 10 T-27 9 Z" fill="#eef4f7" opacity="0.92" />
    <path d="M-27 15 Q-12 8 0 14 T27 12 V22 Q12 17 0 22 T-27 21 Z" fill="#d5dfe5" />
  </>,
);
const LAMP = over(
  <>
    <path d="M-8 -15 A8 8 0 0 1 8 -15" fill="none" stroke={STRAW_DEEP} strokeWidth="4" />
    <path d="M-12 -14 H12 L15 -7 H-15 Z M-15 15 H15 L12 22 H-12 Z" fill={STRAW_DEEP} />
    <rect x="-11" y="-7" width="22" height="22" fill="#ffe39a" />
    {strike}
  </>,
);

/** What a dare is, as a picture. */
export function DarePicture({ map, dare }: { map: number; dare: Pick<Dare, "id" | "kind"> }) {
  const { id, kind } = dare;
  if (id === "sleep")
    return (
      <span className="dare-picture night" aria-hidden="true">
        {kind && <BirdPicture kind={kind} w={56} h={54} />}
        {over(
          <>
            {z(8, -4, 21)}
            {z(17, -15, 16)}
          </>,
        )}
      </span>
    );
  if (id === "murk")
    return (
      <span className={`dare-picture${murkOf(map) === "fog" ? " sky" : ""}`} aria-hidden="true">
        {murkOf(map) === "fog" ? CLOUDS : LAMP}
      </span>
    );
  const { grass, draw } = PICTURES[id];
  return (
    <span className={`dare-picture${grass ? " grass" : ""}`} aria-hidden="true">
      {draw}
    </span>
  );
}

/** How wide a letter is, near enough, and the rest of the card. */
const LETTER = { phone: 14.2, desk: 11 };
const REST = { phone: 118, desk: 100 };
const TALL = { phone: 88, desk: 74 };
const TAG = { phone: { wide: 84, tall: 110 }, desk: { wide: 82, tall: 95 } };
const FOOT = 710;
/** The room the line of help takes up below it, if there is one. */
const HINT = { phone: 88, desk: 52 };

/** Where the foot of the open card is, or null if it would be over somebody wherever it was. */
function footOf(g: Game, dare: Dare, small: boolean, hint: boolean, keep: readonly Point[], highest: number): number | null {
  const size = small ? "phone" : "desk";
  const top = dareSeat(g, REST[size] + DARES[dare.id].says(g, dare).length * LETTER[size], TALL[size], lowest(small, hint), keep, highest);
  return top === null ? null : top + TALL[size];
}
/** The same for the tag, which is hardly wider than the hedge, and so is nearly always right by the Send button. */
function tagFoot(g: Game, small: boolean, hint: boolean, keep: readonly Point[]): number {
  const { wide, tall } = TAG[small ? "phone" : "desk"];
  const foot = lowest(small, hint) + TALL[small ? "phone" : "desk"];
  return (dareSeat(g, wide, tall, foot - tall, keep) ?? foot - tall) + tall;
}
const lowest = (small: boolean, hint: boolean) => {
  const size = small ? "phone" : "desk";
  return FOOT - TALL[size] - (hint ? HINT[size] : 0);
};

/** How long the card lies open before it folds away, in milliseconds. */
const LOOK = 6000;

/** Whether the card is open. It opens by itself once for each dare, as soon as it is `clear` of anything else there is to read, and after that only for a tap. It folds away as soon as there is something in the `hand` to be put down, so as not to be over her when she is. */
export function useLook(g: Game, small: boolean, hint: boolean, clear: boolean, hand: boolean): [open: boolean, look: (open: boolean) => void] {
  const [open, look] = useState(false);
  const seen = useRef<Dare | null>(null);
  const dare = g.phase === "build" ? g.dare : null;
  useEffect(() => {
    if (!dare) look(false);
    else if (clear && seen.current !== dare) {
      seen.current = dare;
      look(dare.state === "open" && footOf(g, dare, small, hint, [], HIGHEST.itself) !== null);
    }
  }, [dare, clear]);
  useEffect(() => {
    if (hand) look(false);
  }, [hand]);
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => look(false), LOOK);
    return () => window.clearTimeout(timer);
  }, [open]);
  return [open, look];
}

/** What is dared, and what it pays. Folded away it is only a tag on the hedge: a tap opens it out, another takes it, and one on the tag of a dare that has been taken puts it back. */
export function DareCard({ g, open, small, hint, keep, onTap }: { g: Game; open: boolean; small: boolean; hint: boolean; keep: readonly Point[]; onTap(): void }) {
  const { dare } = g;
  if (!dare) return null;
  const size = small ? "phone" : "desk";
  const says = DARES[dare.id].says(g, dare);
  const taken = dare.state === "taken";
  const foot = (open ? footOf(g, dare, small, hint, keep, HIGHEST.asked) : tagFoot(g, small, hint, keep)) ?? lowest(small, hint) + TALL[size];
  const pay = (
    <small>
      <Corn size={small ? 22 : 17} />+{dare.pay}
    </small>
  );
  return (
    <button
      key={dare.round}
      className={`dare${open ? "" : " tag"}${taken ? " taken" : ""}`}
      style={{ bottom: 720 - foot, right: `calc(100% - ${RIGHT}px)` }}
      onClick={onTap}
      aria-pressed={taken}
      aria-label={`Dare: ${says}, for ${dare.pay} corn`}
    >
      {open && (
        <span className="dare-says">
          <b>{says}</b>
          <span>
            <em>Dare</em>
            {pay}
          </span>
        </span>
      )}
      <DarePicture map={g.map} dare={dare} />
      {!open && pay}
      {taken && (
        <i>
          <Icon name="tick" size={small ? 24 : 20} />
        </i>
      )}
    </button>
  );
}

/** In the round's counter while one is on. The clock counts down there. */
export function DareMark({ g }: { g: Game }) {
  const { dare } = g;
  if (!dare || g.phase !== "wave") return null;
  const lost = dare.state === "lost";
  const clock = !lost && dare.id === "clock";
  return (
    <span className={`dare-mark${lost ? " lost" : ""}`} role="img" aria-label={`Dare: ${DARES[dare.id].says(g, dare)}. ${lost ? "Lost" : "Still good"}`}>
      <DarePicture map={g.map} dare={dare} />
      {clock && <u className={secondsLeft(g) <= 5 ? "soon" : ""}>{secondsLeft(g)}</u>}
    </span>
  );
}

/** How one turned out. */
export interface Outcome {
  dare: Pick<Dare, "id" | "kind">;
  won: boolean;
  n: number;
}
export function DareCall({ map, end }: { map: number; end: Outcome }) {
  return (
    <div className={`dare-call${end.won ? "" : " lost"}`} role="status">
      <DarePicture map={map} dare={end.dare} />
      <b>{end.won ? "Dare held" : "Dare lost"}</b>
      {end.won && (
        <span>
          <Corn size={34} />+{end.n}
        </span>
      )}
    </div>
  );
}
