import type { Game, Raider } from "./types";
import { FLOCK } from "./flock";
import { HZ } from "./rounds";
import { WADING, crossingOf, startOf } from "./strays";

// Stilts the heron, who comes last at Mill Pond. He does not go round by the path like everybody else, but straight over
// the water. Every so often he stops and stands on one leg, looking for fish: that is the time to hit him. Then he jabs, and
// any Puddles in reach gets a ducking.

/** How long he stands still for, the wait between, and how far he has gone from the path before the first. */
const STAND = Math.round(2.2 * HZ);
const STAND_EVERY = 5 * HZ;
const FIRST_STAND = 6 * HZ;
/** How far his beak reaches, and how long somebody is under for. */
export const JAB_REACH = 80;
export const DUCKING = 5 * HZ;
/** How far past the place he will still leave the path. */
const NEARLY = 24;

export function heron(g: Game, r: Raider) {
  if (!r.off) {
    const over = crossingOf(g.map, r.lane);
    if (!over || r.d < over.leaves || r.d >= over.leaves + NEARLY) return;
    r.off = WADING;
    r.d = startOf(over);
    r.wait = FIRST_STAND;
    r.windup = 0;
  } else if (r.windup > 0) {
    if (--r.windup > 0) return;
    g.events.push({ t: "jab", x: r.x, y: r.y });
    for (const b of g.towers) {
      if (FLOCK[b.kind].ground !== "water" || Math.hypot(b.x - r.x, b.y - r.y) > JAB_REACH) continue;
      b.stunUntil = Math.max(b.stunUntil, g.tick + DUCKING);
      g.events.push({ t: "dunk", x: b.x, y: b.y });
    }
  } else if (--r.wait <= 0) {
    r.windup = STAND;
    r.wait = STAND_EVERY;
  }
}
