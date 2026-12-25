import type { Game, Raider } from "./types";
import { HZ } from "./rounds";
import { MAKING_OFF, UNDER, WADING_IN, comesOut, isDiving, offing } from "./sea";
import { isThere } from "./strays";
import { YARDS } from "./yards";

// Barnacle, the old otter, who is the last boss at The Island. He rows himself ashore and walks up the path like anybody
// else. When he has been hurt enough he runs for the water, swims round to the next beach, and starts again from there. He
// does it twice, so he will have been up every path there is. On the Show Ground there is only a river, and he comes out of
// that where the path goes through it, to do the rest all over again.

/** What he has left of his health when he takes to the water, the first time and the second. */
export const SWIMS_AT = [2 / 3, 1 / 3] as const;
/** How long he is under for. */
export const SWIM = Math.round(3.5 * HZ);
/** How many times faster he runs for the water than he walks, and wades in. */
const RUNS = 5;
const WADES = 2;

/** How many swims he should have had by now. More than one can fall due at once, and then he has them together. */
const due = (r: Raider): number => SWIMS_AT.filter((share) => r.hp <= r.max * share).length;

export function barnacle(g: Game, r: Raider) {
  switch (r.off) {
    case MAKING_OFF:
      if (!isThere(g, r)) return;
      g.events.push({ t: "dive", x: r.x, y: r.y });
      r.lane = (r.lane + 1) % YARDS[g.map].lanes.length;
      Object.assign(r, offing(g.map, r.lane), { d: Math.min(r.d, comesOut(g.map)!), off: UNDER, wait: SWIM });
      return;
    case UNDER:
      if (--r.wait > 0) return;
      r.off = WADING_IN;
      g.events.push({ t: "dive", x: r.x, y: r.y });
      return;
    case WADING_IN:
      if (isThere(g, r)) r.off = 0;
      return;
    default: {
      const swims = due(r);
      if (swims <= r.swims || comesOut(g.map) === null) return;
      r.swims = swims;
      r.off = MAKING_OFF;
      g.events.push({ t: "dash" });
    }
  }
}

/** What his walking pace is multiplied by. */
export const barnaclePace = (_: Game, r: Raider): number => (r.off === MAKING_OFF ? RUNS : isDiving(r) ? 0 : r.off === WADING_IN ? WADES : 1);
