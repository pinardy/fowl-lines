import type { Game, Raider } from "./types";
import { RAIDERS } from "./raiders";
import { burrowOf, entersAt, isBelow } from "./burrows";
import { heading } from "./state";

// The ferret, who goes in at one burrow and comes up out of the other. Where those are is in burrows.ts, and where that
// puts her while she is down there is in strays.ts. `off` on her is 1 for as long as she is.

/** How fast she goes underground, in units a second, however fast she is on the path. */
export const TUNNELS = 105;

/** She is quicker with nobody in her way. */
export const ferretPace = (_: Game, r: Raider): number => (r.off ? TUNNELS / RAIDERS.ferret.speed : 1);

/** Has a ferret go down a hole if she has just come to it. `was` is how far along she was a moment ago. */
export function goDown(g: Game, r: Raider, was: number) {
  // Not with the golden egg, even if she is herded back past it.
  if (r.kind !== "ferret" || r.off || r.hp <= 0 || heading(r) < 0) return;
  const burrow = burrowOf(g.map, r.lane);
  if (!burrow || was >= burrow.leaves || r.d < burrow.leaves) return;
  r.off = 1;
  r.d = entersAt(burrow);
  r.bite = -1;
  r.x = burrow.from.x;
  r.y = burrow.from.y;
  g.events.push({ t: "burrowed", x: r.x, y: r.y });
}

/** Whether there is a ferret on its way up a path's burrow, and how much of the way it has still to go, from 1 down to 0. Nothing if there is none. */
export function risingAt(g: Game, lane: number): number | null {
  const burrow = burrowOf(g.map, lane);
  if (!burrow) return null;
  let least: number | null = null;
  for (const r of g.raiders) {
    if (r.lane !== lane || r.hp <= 0 || !isBelow(r)) continue;
    const left = Math.max(0, (burrow.lands - r.d) / burrow.long);
    if (least === null || left < least) least = left;
  }
  return least;
}
