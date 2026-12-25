import type { Bird, Game, Raider } from "./types";
import { FLOCK } from "./flock";
import { HZ } from "./rounds";
import { birdOf, heading, isOnWing } from "./state";

// The cuckoo. She flies in along the path, and the first bird she comes near who could be fooled gets her egg. She hangs in
// the air over the path while she sees to it, so there is a moment to bring her down in. Then she flies on to the henhouse
// like anybody with wings. A bird with a cuckoo's egg under her sits on it and does nothing else, until the player taps it
// off, or she thinks better of it by herself. Nothing is lost by it but her time.
//
// Whoever is put nearest the hedge will get it, so somebody cheap can be left there for her. `broody` on a bird is the tick
// she gets up again. `lamp` on a cuckoo is the bird she has picked, and `sated` that she has laid.

/** How long a bird sits on it, if nobody takes it off her. */
export const BROODS = 12 * HZ;
/** How near a bird has to be, and how long the cuckoo hangs there before there is an egg. */
export const LAYS_WITHIN = 105;
export const HANGS = Math.round(0.8 * HZ);

/** Whether a bird is sitting on a cuckoo's egg. */
export const isBroody = (g: Pick<Game, "tick">, b: Pick<Bird, "broody">): boolean => b.broody > g.tick;

/**
 * Whether a bird could be fooled. Not one on the path, who has no nest, nor a chick who is only here to go off. Not one who
 * is out, or has an egg of either sort already, or is too dizzy to notice. One who only scratches about would hardly be
 * missed, so she is passed over too.
 */
export const canFool = (g: Game, b: Bird): boolean =>
  FLOCK[b.kind].ground !== "path" && !FLOCK[b.kind].once && b.kind !== "goldie" && !b.out && !b.sits && !isBroody(g, b) && b.stunUntil <= g.tick && b.hp > 0;

const within = (r: Raider, b: Bird): boolean => Math.hypot(b.x - r.x, b.y - r.y) <= LAYS_WITHIN;

/** Whoever she would leave it with from where she is: the nearest. */
function hostFor(g: Game, r: Raider): Bird | undefined {
  let best: Bird | undefined;
  for (const b of g.towers) if (within(r, b) && canFool(g, b) && (!best || Math.hypot(b.x - r.x, b.y - r.y) < Math.hypot(best.x - r.x, best.y - r.y))) best = b;
  return best;
}

/** A cuckoo's turn. */
export function cuckoo(g: Game, r: Raider) {
  if (r.sated || heading(r) < 0) return;
  if (!isOnWing(g, r)) {
    // On the ground she has other things to think about.
    r.windup = 0;
    return;
  }
  if (r.windup > 0) {
    const host = birdOf(g, r.lamp);
    // Somebody has been too quick for her. She can try the next.
    if (!host || !canFool(g, host)) r.windup = 0;
    else if (--r.windup <= 0) {
      host.broody = g.tick + BROODS;
      r.sated = true;
      g.events.push({ t: "cuckooed", x: host.x, y: host.y });
    }
    return;
  }
  const host = hostFor(g, r);
  if (!host) return;
  r.lamp = host.id;
  r.windup = HANGS;
}

/** Takes a cuckoo's egg off a bird. That can be done at any time, and costs nothing. */
export function relieve(g: Game, id: number): boolean {
  const b = birdOf(g, id);
  if (!b || !isBroody(g, b)) return false;
  b.broody = 0;
  g.events.push({ t: "relieved", x: b.x, y: b.y });
  return true;
}

/** Nobody sits on one into the quiet between rounds. */
export function clearNests(g: Game) {
  for (const b of g.towers) b.broody = 0;
}
