import type { Bird, Game, Raider } from "./types";
import { FLOCK } from "./flock";
import { spawn } from "./fresh";
import { carryOff } from "./raccoon";
import { RAIDERS } from "./raiders";
import { flyOff } from "./rook";
import { feetOf } from "./state";
import { pathOf } from "./yards";

// The raiders who do more than walk in and bite: the stoat who runs off with an egg, the skunk nobody can throw
// straight near, and the sow with her piglets. And the eggs, which are what it is all about.

/** The henhouse holds no more than this. */
export const MAX_EGGS = 30;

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

/** Through the hedge and away, with `gone` eggs lost by it. They have been counted already, so all that is left is to say so. A chicken has not. */
export function flee(g: Game, r: Raider, gone: number) {
  r.hp = 0;
  if (r.bird) return carryOff(g, r);
  if (r.beak) return flyOff(g, r);
  if (r.gold) g.events.push({ t: "goldGone", x: r.x, y: r.y });
  if (r.loot) g.events.push({ t: "fled", x: r.x, y: r.y, eggs: gone });
}

/** Puts back what a thief was carrying when it was seen off, as far as there is room. */
export function recover(g: Game, r: Raider) {
  if (r.loot <= 0) return;
  const back = Math.min(r.loot, Math.max(0, MAX_EGGS - g.eggs));
  g.eggs += back;
  if (back) g.events.push({ t: "saved", x: r.x, y: r.y, eggs: back });
}

/**
 * Eggs that are gone for good, or would be if no Goldie had some of her own to put in their place. Every egg lost has to
 * come through here, as a medal hangs on it. With `carried`, they had left the henhouse already, in the paws of somebody
 * who has now got away with them. Returns how many were really lost.
 */
export function loseEggs(g: Game, eggs: number, carried = false): number {
  let gone = carried ? eggs : Math.min(g.eggs, eggs);
  for (const b of g.towers) {
    const given = Math.min(gone, b.s.guard - b.used);
    if (b.kind !== "goldie" || given <= 0) continue;
    b.used += given;
    gone -= given;
    if (carried) g.eggs = Math.min(MAX_EGGS, g.eggs + given);
    g.events.push({ t: "spared", x: b.x, y: b.y, n: given });
  }
  if (!carried) g.eggs -= gone;
  g.eggsLost += gone;
  return gone;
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

/** Lets a sow's piglets out where she was seen off. Got in, she keeps them to herself, and once is enough. Only done between ticks, when nothing is going through the raiders. */
export function bringLitter(g: Game, r: Raider) {
  const { litter } = RAIDERS[r.kind];
  if (!litter || r.risen || r.gold || r.d >= pathOf(g.map, r.lane).length) return;
  for (let i = 0; i < litter.count; i++) spawn(g, { kind: litter.kind, round: r.round, lane: r.lane }, Math.max(0, r.d - i * LITTER_GAP));
  g.events.push({ t: "burst", x: r.x, y: r.y });
}

/** Raiders still to be seen off, piglets not yet met included, so that the count only goes up when a rat king has got somebody up. */
export const toGo = (g: Game): number =>
  [...g.queue, ...g.raiders].reduce((n, r) => n + 1 + ("risen" in r && (r.risen || r.gold) ? 0 : (RAIDERS[r.kind].litter?.count ?? 0)), 0);
