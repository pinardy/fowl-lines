import type { Game, Point, Raider } from "./types";
import { hurt, stun } from "./blows";
import { RAIDERS } from "./raiders";
import { inTunnel } from "./railway";
import { hasMagpie } from "./scarecrow";
import { isUnder } from "./state";
import { RING, tickStorm } from "./storm";

// Lightning, in a storm (see storm.ts). It strikes the scarecrow, who is the tallest thing in the yard and made of straw, and
// is none the worse for it. Every raider near him sees stars, whether it is on foot or on the wing. The birds have more
// sense than to touch anything, and never come to any harm. With no scarecrow it strikes the hills.

/** How long it stuns a raider for, in seconds, and the share of its health it costs. A boss gets off lightly: see `stun`. */
export const STUNS = 2.5;
export const SINGES = 0.08;
export const BOSS_SINGES = 0.01;

/** Whether a raider would feel it with the scarecrow at a place. Not underground, down a burrow, under the sea or in a tunnel. */
export const feels = (g: Game, r: Raider, him: Point): boolean =>
  r.hp > 0 && !isUnder(g, r) && !inTunnel(r) && Math.hypot(r.x - him.x, r.y - him.y) <= RING + RAIDERS[r.kind].girth * 0.5;

/** A bucket is no help, being made of tin, nor is being rolled up into a ball. The stun is first, so that nobody rolls up because of it. */
function singe(g: Game, r: Raider) {
  stun(g, r, STUNS);
  hurt(g, r, r.max * (RAIDERS[r.kind].boss ? BOSS_SINGES : SINGES), { through: true, under: true });
}

/** Moves the storm on, and brings the lightning down if it is time. */
export function runStorm(g: Game) {
  if (!tickStorm(g)) return;
  const him = g.scarecrow;
  g.events.push({ t: "bolt", x: him?.x ?? 0, y: him?.y ?? 0, hit: !!him });
  if (!him) return;
  // She is not coming back after that.
  if (hasMagpie(him)) him.flew = g.tick;
  for (const r of g.raiders) if (feels(g, r, him)) singe(g, r);
}
