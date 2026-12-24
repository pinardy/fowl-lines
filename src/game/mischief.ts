import type { Bird, Game, Raider } from "./types";
import { FLOCK } from "./flock";
import { carryOff } from "./raccoon";
import { RAIDERS } from "./raiders";
import { feetOf } from "./sorties";
import { pathOf } from "./yards";

// The raiders who do more than walk in and bite: the stoat who runs off with an egg, the skunk nobody can throw
// straight near, and the sow with her piglets. The engine asks these questions at the right moments.

/** Which way along the path a raider is going: 1 for the henhouse, -1 for the hedge, with an egg or a chicken. */
export const heading = (r: Raider): 1 | -1 => (r.loot > 0 || r.bird ? -1 : 1);

/**
 * How near a raider is to what it is after, for birds who aim at the first or the last: the henhouse, or the hedge for a thief.
 * It is counted back from 0 on getting there, because one path can be longer than another. A raccoon with a chicken counts as
 * twice as near as he is, since she is worth more than an egg and there is only the way back to catch him on.
 */
export const progress = (g: Game, r: Raider): number => (r.bird ? -r.d / 2 : r.loot > 0 ? -r.d : r.d - pathOf(g.map, r.lane).length);

/** Where a raider ends up when it is pushed back the way it came. For a thief, that is back towards the henhouse. */
export const pushedBack = (g: Game, r: Raider, far: number): number => Math.max(0, Math.min(pathOf(g.map, r.lane).length, r.d - far * heading(r)));

/** A thief at the henhouse takes an egg and turns round. Returns false if it is no thief, or there is nothing left to take. */
export function grab(g: Game, r: Raider): boolean {
  const def = RAIDERS[r.kind];
  if (!def.thief || g.eggs <= 0) return false;
  r.loot = Math.min(g.eggs, def.eggs);
  g.eggs -= r.loot;
  r.d = pathOf(g.map, r.lane).length;
  g.events.push({ t: "grab", x: r.x, y: r.y, eggs: r.loot });
  return true;
}

/** Through the hedge and away. The egg has been counted already, so all that is left is to say so. A chicken has not. */
export function flee(g: Game, r: Raider) {
  r.hp = 0;
  if (r.bird) return carryOff(g, r);
  g.events.push({ t: "fled", x: r.x, y: r.y, eggs: r.loot });
}

/** Puts back what a thief was carrying when it was seen off, as far as there is room. */
export function recover(g: Game, r: Raider, most: number) {
  if (r.loot <= 0) return;
  const back = Math.min(r.loot, Math.max(0, most - g.eggs));
  g.eggs += back;
  if (back) g.events.push({ t: "saved", x: r.x, y: r.y, eggs: back });
}

/** Eggs on their way to the hedge. While there are any, there is something left to play for. */
export const eggsOut = (g: Game): number => g.raiders.reduce((n, r) => n + (r.hp > 0 ? r.loot : 0), 0);

/**
 * The share of her speed a bird loses to the smell. The worst skunk near her is the one that counts, however many
 * there are. It is asked every tick and never written on her stats, which are only worked out again when the flock changes.
 */
export function reekOn(g: Game, b: Bird): number {
  if (!FLOCK[b.kind].shot && !FLOCK[b.kind].goes && b.kind !== "rusty") return 0;
  const { x, y } = feetOf(b);
  let worst = 0;
  for (const r of g.raiders) {
    const reek = RAIDERS[r.kind].reek;
    if (reek && r.hp > 0 && reek.slower > worst && Math.hypot(r.x - x, r.y - y) <= reek.reach) worst = reek.slower;
  }
  return worst;
}

/** How far apart the piglets are strung out, along the path behind where the sow stood. */
const LITTER_GAP = 16;

/** How far along the path each of a sow's piglets starts, now that she has been seen off. Got in, she keeps them to herself, and once is enough. */
export function litterOf(g: Game, r: Raider): number[] {
  const { litter } = RAIDERS[r.kind];
  if (!litter || r.risen || r.d >= pathOf(g.map, r.lane).length) return [];
  return Array.from({ length: litter.count }, (_, i) => Math.max(0, r.d - i * LITTER_GAP));
}

/** Raiders still to be seen off, piglets not yet met included, so that the count only goes up when a rat king has got somebody up. */
export const toGo = (g: Game): number =>
  [...g.queue, ...g.raiders].reduce((n, r) => n + 1 + ("risen" in r && r.risen ? 0 : (RAIDERS[r.kind].litter?.count ?? 0)), 0);
