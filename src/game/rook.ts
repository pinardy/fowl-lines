import type { Game, Raider } from "./types";
import { ownRound } from "./legs";
import { RAIDERS } from "./raiders";
import { pathOf } from "./yards";

// The rook, who is to the corn what the stoat is to the eggs. She flies in, takes a beakful from the store, and flies back
// the way she came. She never touches an egg. (Not to be mixed up with a crow, which in here is the noise Rusty makes.)

/** A beakful is this share of what there is, but never less than the one or more than the other, which goes up with the rounds. */
const SHARE = 0.2;
const LEAST = 5;
export const mostIn = (round: number): number => 10 + round * 2;

/** What she would take now. It is never more than there is. */
export const beakful = (g: Game, r: Raider): number => Math.floor(Math.min(g.corn, mostIn(ownRound(g, r.round)), Math.max(LEAST, g.corn * SHARE)));

/** At the store, she helps herself and turns round. Returns false if she is no rook, or it is bare. */
export function pinch(g: Game, r: Raider): boolean {
  if (!RAIDERS[r.kind].robs) return false;
  const n = beakful(g, r);
  if (n <= 0) return false;
  g.corn -= n;
  r.beak = n;
  r.d = pathOf(g.map, r.lane).length;
  g.events.push({ t: "pinched", x: r.x, y: r.y, n });
  return true;
}

/** Puts back what she had when she was seen off. */
export function repay(g: Game, r: Raider) {
  if (r.beak <= 0) return;
  g.corn += r.beak;
  g.events.push({ t: "repaid", x: r.x, y: r.y, n: r.beak });
}

/** Over the hedge with it. */
export const flyOff = (g: Game, r: Raider) => g.events.push({ t: "flown", x: r.x, y: r.y, n: r.beak });
