import type { Bird, Game, Raider, Stats } from "./types";
import { closest } from "./aim";
import { isBelow } from "./burrows";
import { curlUp, prickly, tipOver } from "./hedgehog";
import { STARS, starsOf } from "./hands";
import { halved } from "./honours";
import { winBack } from "./golden";
import { shoo } from "./hay";
import { recover } from "./mischief";
import { enrage } from "./lynx";
import { heightOf, knockOff } from "./loft";
import { unmask } from "./disguise";
import { aweShare } from "./peacock";
import { doorShare, litShare, overHoney } from "./perks";
import { ownerOf } from "./purse";
import { RAIDERS } from "./raiders";
import { sitDown } from "./ratking";
import { repay } from "./rook";
import { paysAs } from "./rush";
import { HZ } from "./rounds";
import { everyBird, isFlying, isUnder, isWinged, pushedBack } from "./state";
import { blowBack, dropCarrot } from "./trophies";

// Everything that can be done to a raider: hurting it, pushing it back, holding it up, and showing it to the birds.

/** How far a raider can be pushed back in all before each push does less than the last. */
const HEELS = 500;
/** How far bees go to find somebody else, and for how long the honey holds them. */
const SWARM_REACH = 140;
const SWARM_FOR = 5;
/** What a spooked raider's damage is multiplied by. */
const SPOOKED = 1.5;

interface Blow {
  /** Goes past a bucket as if it were not there. */
  through?: boolean;
  /** Gets in under a hedgehog's spines: bees, and fire. */
  under?: boolean;
  /** Damage to a bucket is multiplied by this. */
  bucket?: number;
  /** The bird who gets the credit. */
  from?: number;
}

/** The corn for seeing a raider off where it is now. Double, while a Goldie has the harvest in. Nobody is paid for twice. */
export const pays = (g: Game, r: Raider): number =>
  r.risen ? 0 : halved(g, RAIDERS[r.kind].corn * (g.towers.some((b) => b.kind === "goldie" && b.power > 0) ? 2 : 1) * doorShare(g, r) * paysAs(g, r));

export function hurt(g: Game, r: Raider, dmg: number, how: Blow = {}) {
  if (r.hp <= 0 || dmg <= 0 || isBelow(r)) return;
  unmask(g, r);
  // Out of its wits either way: a fright and a stare do not add up.
  dmg *= Math.max(r.spookUntil > g.tick ? SPOOKED : 1, aweShare(g, r));
  dmg *= litShare(g, r) * prickly(g, r, how.under);
  blowBack(g, r);
  if (r.bucket > 0 && !how.through) {
    r.bucket = Math.max(0, r.bucket - dmg * (how.bucket ?? 1));
    r.flash = 3;
    g.events.push({ t: "clang", x: r.x, y: r.y - 26 });
    return;
  }
  r.hp -= dmg;
  r.flash = 5;
  if (r.hp <= 0) {
    const corn = pays(g, r);
    g.corn += corn;
    if (!r.risen) {
      g.seenOff++;
      dropCarrot(g, r);
    }
    // She gets it even from under a raccoon's arm.
    const by = how.from ? everyBird(g).find((b) => b.id === how.from) : undefined;
    if (by && ++by.tally && STARS.includes(by.tally)) g.events.push({ t: "star", x: by.x, y: by.y, n: starsOf(by) });
    if (by && g.team) g.team.off[ownerOf(g.team, by.kind)]++;
    recover(g, r);
    winBack(g, r);
    repay(g, r);
    sitDown(g, r);
    enrage(g, r);
    g.events.push({ t: "off", x: r.x, y: r.y - heightOf(g, r), kind: r.kind, corn });
    if (r.swarm && r.slowUntil > g.tick) swarmOn(g, r);
  } else curlUp(g, r);
}

/** The bees on a raider that has gone move to the nearest one that has none. */
function swarmOn(g: Game, from: Raider) {
  const next = closest(g, SWARM_REACH, (r) =>
    r.hp <= 0 || r.hen || overHoney(g, r) || isUnder(g, r) || (r.swarm && r.slowUntil > g.tick) ? Infinity : Math.hypot(r.x - from.x, r.y - from.y),
  );
  if (next) stick(g, next, { slow: from.slow, slowFor: SWARM_FOR, sting: from.sting, swarm: 1 });
}

/** How much of a push or a crow a raider still minds. Past a certain point it digs its heels in, or a yard full of Rustys could keep it there for ever. */
const heels = (r: Raider): number => Math.min(1, HEELS / Math.max(1, r.shoved));

/** Pushes a raider back the way it came. A boss hardly notices, and one who is running not at all. */
export function shove(g: Game, r: Raider, by: number) {
  if (isBelow(r)) return;
  unmask(g, r);
  tipOver(g, r);
  shoo(r);
  if (r.dash > 0) return;
  by *= (RAIDERS[r.kind].boss ? 0.25 : 1) * heels(r);
  r.d = pushedBack(g, r, by);
  r.shoved += by;
}

/** Keeps a raider in view, or on the ground, for so many seconds. */
export function show(g: Game, r: Raider, secs: number) {
  r.shownUntil = Math.max(r.shownUntil, g.tick + Math.round(secs * HZ));
}

export function stun(g: Game, r: Raider, secs: number) {
  if (secs <= 0 || isBelow(r)) return;
  unmask(g, r);
  const share = RAIDERS[r.kind].boss ? 0.4 : 1;
  r.stunUntil = Math.max(r.stunUntil, g.tick + Math.round(secs * share * HZ));
}

/** Honey on its feet. A boss is slowed half as much, and not at all while he is running. */
export function stick(g: Game, r: Raider, s: Pick<Stats, "slow" | "slowFor" | "sting" | "swarm">) {
  if (r.dash > 0 || overHoney(g, r) || isBelow(r)) return;
  unmask(g, r);
  r.slow = Math.max(r.slowUntil > g.tick ? r.slow : 0, RAIDERS[r.kind].boss ? s.slow * 0.5 : s.slow);
  r.slowUntil = g.tick + Math.round(s.slowFor * HZ);
  r.sting = Math.max(r.sting, s.sting);
  r.swarm = Math.max(r.swarm, s.swarm);
}

/** Honey landing on a raider, which stops it dead if there was none on it and Clover knows how. */
export function honey(g: Game, r: Raider, s: Stats) {
  if (s.stun && r.slowUntil <= g.tick && r.dash <= 0 && !overHoney(g, r)) stun(g, r, s.stun);
  stick(g, r, s);
}

/** Hurts everything near a place. */
export function blast(g: Game, x: number, y: number, radius: number, dmg: number, how: Blow & { air: boolean; under: boolean; stun?: number; ground?: number; honey?: Stats }) {
  for (const r of g.raiders) {
    if (r.hp <= 0 || (!how.air && isFlying(g, r)) || (!how.under && isUnder(g, r)) || Math.hypot(r.x - x, r.y - y) > radius + RAIDERS[r.kind].girth * 0.5)
      continue;
    tipOver(g, r);
    hurt(g, r, dmg, { bucket: how.bucket, from: how.from });
    if (how.stun) stun(g, r, how.stun);
    if (how.honey?.slow) honey(g, r, how.honey);
    if (how.ground && isWinged(r)) show(g, r, how.ground);
    if (how.ground) knockOff(g, r);
  }
}

/** Rusty lets everything within `range` have it. Returns whether anything was there to hear him. */
export function crow(g: Game, b: Bird, range: number, knock: number): boolean {
  const near = g.raiders.filter((r) => r.hp > 0 && !isBelow(r) && Math.hypot(r.x - b.x, r.y - b.y) <= range);
  // He would not crow at a hen.
  if (near.every((r) => r.hen)) return false;
  for (const r of near) {
    shove(g, r, knock);
    stun(g, r, b.s.stun * heels(r));
    show(g, r, b.s.ground);
    knockOff(g, r);
    if (b.s.dmg) hurt(g, r, b.s.dmg, { through: true, from: b.id });
    if (b.s.spook) r.spookUntil = g.tick + Math.round(b.s.spook * HZ);
  }
  return true;
}
