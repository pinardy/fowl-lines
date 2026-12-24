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
/** The other two, Z and X, are on the henhouse wall, above where the door is in any yard. */
const WALL = { left: 1, top: 58, width: 60 };

const KINDS = FLOCK_ORDER.filter((kind) => ABILITIES[kind]);

/** The place that is always hers. */
export function seatOf(kind: FlockId): Seat {
  const n = KINDS.indexOf(kind);
  const { left, top, width } = n < ON_HEDGE ? HEDGE : WALL;
  return { left, top: top + (n % ON_HEDGE) * APART, width, height: TALL };
}
