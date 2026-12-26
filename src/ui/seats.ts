import type { FlockId } from "../game/types";
import { ABILITIES } from "../game/abilities";
import { FLOCK_ORDER } from "../game/flock";
import { PATH_HALF, pathsOf } from "../game/yards";
import { goldNest } from "../render/golden";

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
const ON_HEDGE = 10;
const HEDGE = { left: 960, top: 72, width: 76 };
/** The others are down the henhouse wall: three in the corner above where the door is in any yard, and one at the foot of it, below them all. */
const WALL = { left: 1, width: 60, tops: [3, 65, 127, 656] };

/** Down the wall between those there is the henhouse door, which is not at the same height in every yard. So whoever is left over goes in the first place under the top three that is clear of it, and of the golden egg: hers in that yard. */
const LOWER = { from: 189, step: 4, door: 68, egg: 32 };

function clearOf(map: number): number {
  const doors = pathsOf(map).map((path) => path.ys[path.n - 1]);
  const egg = goldNest(map).y;
  const free = (top: number) => doors.every((y) => top + TALL + 3 < y - LOWER.door || top > y + PATH_HALF) && (top + TALL + 3 < egg - LOWER.egg || top > egg + 4);
  let top = LOWER.from;
  while (!free(top) && top < WALL.tops[3] - TALL - LOWER.step) top += LOWER.step;
  return top;
}

const KINDS = FLOCK_ORDER.filter((kind) => ABILITIES[kind]);

/** The place that is always hers in a yard. */
export function seatOf(kind: FlockId, map: number): Seat {
  const n = KINDS.indexOf(kind);
  if (n < ON_HEDGE) return { left: HEDGE.left, top: HEDGE.top + n * APART, width: HEDGE.width, height: TALL };
  return { left: WALL.left, top: WALL.tops[n - ON_HEDGE] ?? clearOf(map), width: WALL.width, height: TALL };
}
