import type { Game, Raider } from "./types";
import { isRaining, isWading } from "./river";
import { HZ } from "./rounds";

// Brook, the beaver, who comes last at The Ford. When she gets to the river she stops and builds a dam across it, and for
// a while it is up as if it had rained: `g.dam` is the tick it breaks, and river.ts does the rest. Water is no trouble to her.

/** How long she takes to build it, how long it holds, and the wait before another. A stun only holds her up, and a pinned
    one goes straight back to work afterwards. */
export const BUILDS = Math.round(1.8 * HZ);
export const HOLDS = 18 * HZ;
const DAM_EVERY = 20 * HZ;
/** How far short of the marked bank she starts, and how far into it she will still do so. */
const SHORT = 30;
const IN = 70;

/** Whether she is somewhere she could build. */
const atRiver = (g: Game, r: Raider): boolean => isWading(g.map, { lane: r.lane, d: r.d + SHORT }) && !isWading(g.map, { lane: r.lane, d: r.d - IN });

export function beaver(g: Game, r: Raider) {
  if (r.windup > 0) {
    if (--r.windup > 0) return;
    g.dam = Math.max(g.dam, g.tick + HOLDS);
    r.wait = DAM_EVERY;
    g.events.push({ t: "dam", x: r.x, y: r.y });
  } else if (r.wait > 0) r.wait--;
  // In the rain there is no need.
  else if (atRiver(g, r) && !isRaining(g)) {
    r.windup = BUILDS;
    g.events.push({ t: "gnaw", x: r.x, y: r.y });
  }
}

/** Whether one of her is building now, so that the bank can be marked. */
export const isBuilding = (g: Game): boolean => g.raiders.some((r) => r.kind === "beaver" && r.windup > 0);
