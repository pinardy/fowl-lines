import type { Heads } from "../game/rounds";
import type { SetPieceId } from "../game/setpieces";
import { Corn } from "./Icons";

// Who is next, on a small phone, where there is no room for the words beside them.

const PATHS: Record<Exclude<SetPieceId, "cart">, string> = {
  fog: "M4 7.5h11M7 12h13M4 16.5h11M18.5 7.5h1.5M18.5 16.5h1.5",
  moon: "M19.5 14.5A8.5 8.5 0 119.5 4.5 7 7 0 0019.5 14.5z",
  storm: "M13.5 2.5L5.5 13.5h5.5l-1.5 8 9-11.5h-6z",
  chick: "M12 21a6.5 6.5 0 006.5-6.5c0-2.6-1.6-4.3-3-5.2a3.8 3.8 0 10-7 0c-1.4.9-3 2.6-3 5.2A6.5 6.5 0 0012 21zM15.7 7.5l3 .8-3 1.2",
  lamps: "M9 9h6l1.5 8h-9zM10 9a2 2 0 014 0M7 20h10M4 4l16 16",
};

/** A picture of what is different about the round, in place of its name. */
export function PieceMark({ piece }: { piece: SetPieceId }) {
  if (piece === "cart") return <Corn size={30} />;
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill={piece === "moon" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[piece]} />
    </svg>
  );
}

/** The room there is there, in the stage's own units, and what each thing takes up, with the gap after it. */
const ROOM = 153;
const MARK = 38;
const DIGIT = 14;
const HEAD = 5;
const REST = 14;

const wide = (n: number, digits: number = `${n}`.length) => digits * DIGIT;

/** How many kinds of raider there is room for, along with how many more there are if that is not all of them. `marks` is what else has to go in: the wind, and a picture. */
export function fitting(heads: readonly Heads[], marks: number): number {
  const room = ROOM - marks * MARK;
  const upTo = (k: number) => heads.slice(0, k).reduce((sum, [, n]) => sum + wide(n) + HEAD, 0);
  if (upTo(heads.length) <= room) return heads.length;
  const more = (k: number) => REST + wide(heads.slice(k).reduce((sum, [, n]) => sum + n, 0));
  let k = heads.length - 1;
  while (k > 0 && upTo(k) + more(k) > room) k--;
  return k;
}
