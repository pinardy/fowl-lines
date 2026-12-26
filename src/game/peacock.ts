import type { Bird, Game, Raider } from "./types";
import { inSight, isOutOfBounds } from "./aim";
import { isHuddled } from "./hedgehog";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { isOnWing, isUnder } from "./state";

// Percy, who throws nothing. Every so often he puts his tail up, and whoever comes near enough to see it while it is up
// stops to stare, and is easier for everybody else to hurt for a while.
//
// Nobody is held there by it. Once a raider has had its look it has seen that tail, and any other, and walks by them all
// for a good while without turning its head. So a second Percy beside the first has nobody left to show his to.

/** Ticks his tail stays up. */
export const FAN = Math.round(2.4 * HZ);
/** Seconds for which a raider who has looked will not look again. */
export const SEEN_IT = 15;
/** The share of its speed that something on the wing keeps while it looks down. Anybody else stops. */
const GLANCE = 0.5;
/** The same for one who walks on in a daze. */
const DAZED = 0.5;
/** The share of the extra damage that a boss takes. */
const UNMOVED = 0.5;
/** Seconds that everybody stares for at the full show, if not for longer. */
const SHOW_STARE = 3;

/** Whether his tail is up. It is for as long as his trick goes on. */
export const isFanned = (b: Pick<Bird, "act" | "power">): boolean => b.act < FAN || b.power > 0;

/** Whether a raider has its eyes on him just now. The sheepdog puts an end to that. */
export const isStaring = (g: Game, r: Raider): boolean => r.gazeUntil > g.tick && r.herd <= 0;
/** Whether it is still thinking about that tail, and easier to hurt. */
export const isAwed = (g: Game, r: Raider): boolean => r.aweUntil > g.tick;

/** What a raider's damage is multiplied by for having seen it. */
export const aweShare = (g: Game, r: Raider): number => (isAwed(g, r) ? 1 + r.awe : 1);

/** The share of its speed it keeps: none while it stares, unless it is up in the air. */
export function gazeShare(g: Game, r: Raider): number {
  if (isStaring(g, r)) return isOnWing(g, r) ? GLANCE : 0;
  return r.dazeUntil > g.tick ? DAZED : 1;
}

/** Somebody with no eyes for him: running, dizzy, rolled up, or in the middle of something. */
const isBusy = (g: Game, r: Raider): boolean => r.stunUntil > g.tick || r.dash > 0 || r.herd > 0 || !!r.leap || isHuddled(g, r) || (!RAIDERS[r.kind].boss && (r.windup > 0 || r.goal >= 0));

/** Whether a raider would look, if he put his tail up now. */
const wouldLook = (g: Game, b: Bird, r: Raider): boolean =>
  r.seenUntil <= g.tick && Math.hypot(r.x - b.x, r.y - b.y) <= b.s.range && !isOutOfBounds(r) && inSight(g, b, r) && !isBusy(g, r);
/** The same for the full show, which goes on over the tops of the trees. Each raider stops for that once, and never again. */
export const wouldStop = (g: Game, r: Raider): boolean => !r.gala && r.hp > 0 && !r.hen && !isOutOfBounds(r) && !isUnder(g, r) && !isBusy(g, r);

/** It has a look. A boss does not stop for it, but is not quite himself either. */
function gaze(g: Game, b: Bird, r: Raider, secs: number) {
  const { boss } = RAIDERS[r.kind];
  const { s } = b;
  const stops = g.tick + Math.round(secs * HZ);
  const awe = boss && !s.regal ? s.awe * UNMOVED : s.awe;
  r.awe = isAwed(g, r) ? Math.max(r.awe, awe) : awe;
  r.aweUntil = Math.max(r.aweUntil, stops + Math.round((s.linger + s.daze) * HZ));
  r.seenUntil = Math.max(r.seenUntil, g.tick + SEEN_IT * HZ);
  if (boss) return;
  r.gazeUntil = Math.max(r.gazeUntil, stops);
  r.gazeAt = b.x;
  if (s.daze) r.dazeUntil = r.gazeUntil + Math.round(s.daze * HZ);
}

/** Percy's turn. */
export function runPercy(g: Game, b: Bird, pace: number) {
  b.cd = Math.max(0, b.cd - pace);
  const was = isFanned(b);
  // Nobody who has seen it is worth the trouble.
  if (!was && (b.cd > 0 || !g.raiders.some((r) => wouldLook(g, b, r)))) return;
  if (!was) {
    b.cd = Math.round(b.s.every * HZ);
    b.act = 0;
    g.events.push({ t: "fan", x: b.x, y: b.y, r: b.s.range });
  }
  let first: Raider | null = null;
  for (const r of g.raiders) {
    const stops = b.power > 0 && wouldStop(g, r);
    if (!stops && !wouldLook(g, b, r)) continue;
    if (stops) r.gala = true;
    gaze(g, b, r, stops ? Math.max(SHOW_STARE, b.s.stare) : b.s.stare);
    first ??= r;
  }
  if (first && Math.abs(first.x - b.x) > 6) b.face = first.x > b.x ? 1 : -1;
}
