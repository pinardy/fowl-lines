import type { Game, Raider } from "./types";
import { type Landing, RAMP, landing, leapTo, nearestTo } from "./loft";
import { HZ } from "./rounds";
import { isAloft } from "./state";
import { YARDS, pathOf, toHenhouse } from "./yards";

// Queenie, the barn cat. She crouches, and then she springs: from the floor up on to a beam, out of reach of half the
// flock, or down again. It is always to the nearest place, which is marked while she crouches. A crow, or anything else
// that has her seeing stars, brings her down, and she lands on her feet.

/** Ticks she crouches, and is in the air. */
export const CROUCH = Math.round(1.2 * HZ);
const SPRING = Math.round(0.6 * HZ);
/** How long she stays on the floor, and up on the beams. */
const DOWN_FOR = 6 * HZ;
const UP_FOR = 5 * HZ;
/** How far she can spring up from. */
const REACH = 165;

/** Where she would spring to from here, if there is anywhere. She has no use for the ramp. */
export function springTo(g: Game, r: Raider): Landing | null {
  const { loft } = YARDS[g.map];
  if (loft === undefined) return null;
  const last = pathOf(g.map, loft).length - RAMP - 70;
  if (isAloft(g, r)) return r.d < last ? landing(g, r) : null;
  return nearestTo(g, r, loft, toHenhouse(g.map, loft, last), toHenhouse(g.map, r.lane, r.d), REACH);
}

export function queenie(g: Game, r: Raider) {
  if (r.leap) return;
  if (r.windup > 0) {
    if (--r.windup > 0) return;
    const to = springTo(g, r);
    if (!to) return;
    leapTo(g, r, to, SPRING);
    r.wait = isAloft(g, r) ? UP_FOR : DOWN_FOR;
    g.events.push({ t: "spring", x: r.x, y: r.y - r.leap!.up });
  } else if (--r.wait <= 0) {
    if (springTo(g, r)) r.windup = CROUCH;
    else r.wait = 15;
  }
}
