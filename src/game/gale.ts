import type { Game, Raider } from "./types";
import { HZ } from "./rounds";
import { isOnWing } from "./state";
import { windBehind } from "./wind";

// Gale the red kite, who comes last on Windmill Hill. She is too big to fly unless the wind is behind her. Where the path
// goes the way it blows she spreads her wings, and then she is up and off, low and fast. Everywhere else she has to walk,
// and into the wind she can hardly do that. On her feet anybody can get at her, and a crow puts her there.

/** How long she stands with her wings out before she is off. */
export const SPREADS = Math.round(0.8 * HZ);
/** How much of the wind has to be behind her. */
const ENOUGH = 0.7;
/** How many times faster she flies than she walks, and the share of her pace that is left with the wind in her face. */
const FLIES = 3.4;
const LABOURS = 0.65;

/** Whether she could fly here. */
export const hasLift = (g: Game, r: Pick<Raider, "lane" | "d" | "loot" | "bird" | "beak">): boolean => windBehind(g, r) > ENOUGH;

export function gale(g: Game, r: Raider) {
  // Knocked down, or round a corner and out of the wind.
  if (r.shownUntil > g.tick || !hasLift(g, r)) {
    r.soars = false;
    r.windup = 0;
  } else if (!r.soars) {
    if (r.windup <= 0) r.windup = SPREADS;
    else if (--r.windup <= 0) {
      r.soars = true;
      g.events.push({ t: "flit", x: r.x, y: r.y });
    }
  }
}

/** What her walking pace is multiplied by. */
export const galePace = (g: Game, r: Raider): number => (isOnWing(g, r) ? FLIES : windBehind(g, r) < -ENOUGH ? LABOURS : 1);
