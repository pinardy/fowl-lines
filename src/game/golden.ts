import type { Game, Raider, Way } from "./types";
import { halved } from "./honours";
import { RAIDERS } from "./raiders";
import { pathOf } from "./yards";

// The golden egg. There is one in the henhouse besides the others, and it pays a little corn after every round it is still
// there. The first raider to get in has it: it takes the eggs it came for, as ever, and is off back up the path with the
// golden one, stoat or no stoat. If it is seen off on the way the golden egg is put back. Through the hedge with it, or
// down the throat of a boss, it is gone for good. In a season it comes along from yard to yard, for as long as it lasts.
//
// It is not counted with the eggs. If it were, whoever ran off with it and was caught would have cost nothing, and the
// henhouse could be broken into over and over. While Goldie has eggs enough of her own to give up, nobody gets to it.

/** Corn for each round it is still there at the end of. */
export const GOLD_PAYS = 10;
/** How many times faster than it came a raider makes off with it, and no slower than this, in units a second. */
const HASTE = 2.5;
const LEAST = 100;

/** Where there is one. A puzzle has only the one egg, and a fox's night and a duel go by how many are taken. */
const WAYS: readonly Way[] = ["yard", "field", "rush", "team"];
const hasOne = (g: Game): boolean => WAYS.includes(g.way);

/** Whoever has it and is making for the hedge. */
export const goldThief = (g: Game): Raider | undefined => (hasOne(g) ? g.raiders.find((r) => r.gold && r.hp > 0) : undefined);

export type GoldIs = "home" | "out" | "gone";
/** Where the golden egg is, or null in a game that has none to begin with. */
export const goldIs = (g: Game): GoldIs | null => (!hasOne(g) ? null : g.golden ? "home" : goldThief(g) ? "out" : "gone");

/** How many times its usual pace a raider goes with it. */
export const hasteOf = (r: Raider): number => (r.gold ? Math.max(HASTE, LEAST / RAIDERS[r.kind].speed) : 1);

/** Somebody has got in and taken `eggs` eggs. The golden one goes with them, if it is there and Goldie has none of her own left to give up first. Returns whether it is being run off with, by somebody who would have stopped where they were. */
export function takeGold(g: Game, r: Raider, eggs: number): boolean {
  if (!eggs || goldIs(g) !== "home" || g.towers.some((b) => b.kind === "goldie" && b.used < b.s.guard)) return false;
  g.golden = false;
  // The bosses do not carry anything anywhere.
  r.gold = !RAIDERS[r.kind].boss;
  // It gets its second wind, or nobody who had come through a whole flock would get far on the way back.
  if (r.gold) Object.assign(r, { d: pathOf(g.map, r.lane).length, hp: r.max });
  g.events.push({ t: r.gold ? "goldOut" : "goldGone", x: r.x, y: r.y });
  return r.gold;
}

/** Puts it back, if it was this one who had it when it was seen off. */
export function winBack(g: Game, r: Raider) {
  if (!r.gold) return;
  g.golden = true;
  g.events.push({ t: "goldBack", x: r.x, y: r.y });
}

/** What it is worth to have it there still when a round has been held. */
export function goldPay(g: Game) {
  if (goldIs(g) !== "home") return;
  const n = halved(g, GOLD_PAYS);
  g.corn += n;
  g.events.push({ t: "goldPaid", n });
}
