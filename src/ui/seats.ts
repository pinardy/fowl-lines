import type { FlockId } from "../game/types";
import { ABILITIES } from "../game/abilities";
import { FLOCK_ORDER } from "../game/flock";

// Where the trick buttons go. The hedge is as tall as the yard and nobody is ever seen in front of it: raiders come out
// from behind it, and no bird can be put down there. So the buttons stand on that, one above the other. Each kind keeps a
// place of her own, whoever else is about, so that a thumb can learn it.

/** The room a button takes up on the stage. */
interface Seat {
  left: number;
  top: number;
  width: number;
  height: number;
}

const TALL = 60;
/** From the top of one to the top of the next. */
const APART = 64.5;
/** There is room on the hedge, below the pause button, for as many as there are keys from Q to P. */
export const ON_HEDGE = 10;
const HEDGE = { left: 960, top: 72, width: 76 };
/** The others are down the henhouse wall: three in the corner above where the door is in any yard, and the last at the foot of it, below them all. */
const WALL = { left: 1, width: 60, tops: [3, 65, 127, 656] };

const KINDS = FLOCK_ORDER.filter((kind) => ABILITIES[kind]);

/** The place that is always hers. */
export function seatOf(kind: FlockId): Seat {
  const n = KINDS.indexOf(kind);
  if (n < ON_HEDGE) return { left: HEDGE.left, top: HEDGE.top + n * APART, width: HEDGE.width, height: TALL };
  return { left: WALL.left, top: WALL.tops[n - ON_HEDGE], width: WALL.width, height: TALL };
}
