import type { Bird, Game, Raider } from "./types";
import { FLOCK } from "./flock";
import { heightOf } from "./loft";
import { isCurled } from "./hedgehog";
import { overHoney } from "./perks";
import { RAIDERS } from "./raiders";
import { inTunnel } from "./railway";
import { isFlying, isOnWing, isUnder, progress } from "./state";
import { canSee } from "./trees";
import { ringAt } from "./wind";

// Who a bird can get at, and which of them she picks.

/** Still in the hedge, or as good as in the henhouse, where nobody should go after it. */
export const isOutOfBounds = (r: Raider): boolean => r.x > 1005 || r.x < 58;

/** How high up to aim. */
export const middleOf = (g: Game, r: Raider): number => RAIDERS[r.kind].girth * 0.6 + (isOnWing(g, r) ? 30 : heightOf(g, r));

/** Whether a raider is in plain view of a bird, and is plainly a raider. What flies is seen from everywhere; anybody else may have a tree in front. */
export const inSight = (g: Game, b: Bird, r: Raider): boolean => r.hp > 0 && !r.hen && !isUnder(g, r) && !inTunnel(r) && (isFlying(g, r) || canSee(g.map, b, r));

/** Whether a raider is one this bird could do anything to, never mind whether there is a tree in the way. */
export function canHit(g: Game, b: Bird, r: Raider): boolean {
  if (r.hp <= 0 || r.hen || isUnder(g, r) || (!!FLOCK[b.kind].goes && isOutOfBounds(r))) return false;
  if (b.kind === "clover") return !overHoney(g, r);
  return !(((b.kind === "duke" && !b.s.high) || b.kind === "goose") && isFlying(g, r));
}

export const canAim = (g: Game, b: Bird, r: Raider): boolean => canHit(g, b, r) && inSight(g, b, r);

/** The raider a bird would throw at now, leaving out any in `not`. */
export function pickTarget(g: Game, b: Bird, not: Raider[] = []): Raider | null {
  let best: Raider | null = null;
  let top = -1 / 0;
  const range = b.s.range;
  const mid = ringAt(g, b, range);
  for (const r of g.raiders) {
    const dx = r.x - mid.x;
    const dy = r.y - mid.y;
    if (dx > range || dx < -range || dy > range || dy < -range || !canAim(g, b, r) || not.includes(r)) continue;
    if (Math.hypot(dx, dy) > range) continue;
    const far = progress(g, r);
    let score = b.aim === "first" ? far : b.aim === "last" ? -far : b.aim === "close" ? -Math.hypot(r.x - b.x, r.y - b.y) : (r.hp + r.bucket) * 10000 + r.d;
    // Clover would sooner have one with no honey on it yet.
    if (b.kind === "clover" && r.slowUntil - g.tick < 30) score += 1000000000;
    // Nobody throws at a ball of spines while there is somebody else about, unless a boot would knock it over.
    if (isCurled(g, r) && b.kind !== "duke") score -= 10000000000;
    if (score > top) {
      top = score;
      best = r;
    }
  }
  return best;
}

/** The raider with the smallest gap, if there is one under `most`. The gap to one who will not do is Infinity. */
export function closest(g: Game, most: number, gapTo: (r: Raider) => number): Raider | null {
  let best = most;
  let found: Raider | null = null;
  for (const r of g.raiders) {
    const gap = gapTo(r);
    if (gap >= best) continue;
    best = gap;
    found = r;
  }
  return found;
}
