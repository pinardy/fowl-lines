import type { Bird, Game, Raider } from "./types";
import { onBale } from "./ground";
import { YARDS } from "./yards";

// How much is left of the hay. A goat eats a bale a mouthful at a time (see goat.ts), and until the last of them whoever is
// on it has lost nothing. Once it is all gone a bird there is left on the bare boards, no better off than on the grass,
// until the yard is quiet again and somebody brings out fresh hay. `g.hay` counts the mouthfuls out of each bale, which is
// none for as long as there is nothing down for it.

/** Mouthfuls in a bale. */
export const MOUTHFULS = 5;

/** How much of a bale is left, from 1 down to 0. */
export const hayLeft = (g: Pick<Game, "hay">, i: number): number => Math.max(0, 1 - (g.hay[i] ?? 0) / MOUTHFULS);

/** The bale a bird is on, by number, or -1. */
const under = (g: Game, b: Pick<Bird, "kind" | "x" | "y">): number =>
  onBale(g.map, b) ? YARDS[g.map].bales.reduce((best, bale, i, all) => (best < 0 || Math.hypot(bale.x - b.x, bale.y - b.y) < Math.hypot(all[best].x - b.x, all[best].y - b.y) ? i : best), -1) : -1;

/** Whether a bird is up on a bale with any hay in it, which is what lets her see further. */
export const onHay = (g: Game, b: Pick<Bird, "kind" | "x" | "y">): boolean => {
  const i = under(g, b);
  return i >= 0 && hayLeft(g, i) > 0;
};

/** Sends a goat back to the path from the hay, or off without any if she had not got there. */
export function shoo(r: Raider) {
  if (r.kind === "goat" && r.goal >= 0) r.sated = true;
}
