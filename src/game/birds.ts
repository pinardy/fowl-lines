import type { Aim, Bird, FlockId, Game, Spot } from "./types";
import { inBed } from "./beds";
import { FLOCK, SCRATCH_EVERY, SELL_BACK, canUpgrade, statsOf } from "./flock";
import { nearGate } from "./fork";
import { NEW_BIRD } from "./fresh";
import { reunite } from "./friends";
import { warmNear } from "./frost";
import { baleNear } from "./ground";
import { isHatching } from "./hatch";
import { isFull } from "./honours";
import { birdCost, costAgain, stepCost } from "./market";
import { underSails } from "./mill";
import { seatNow } from "./openfield";
import { LOB } from "./pumpkins";
import { cornFor, cornOf, ownerOf, pay } from "./purse";
import { besideCrossing, onRails } from "./railway";
import { restat } from "./restat";
import { inFlood, inRiver, isAfloat, onBank } from "./river";
import { HZ } from "./rounds";
import { isWashed, whyNotSwim } from "./sea";
import { strawNear } from "./scarecrow";
import { birdOf, carried, everyBird, has } from "./state";
import { inTree } from "./trees";
import { hopOff, hopOn, hostOf, flyOff, nextFor, perchAt, perchSpot } from "./wren";
import { BIRD_ROOM, BOUNDS, PATH_HALF, YARDS, faceAt, isField, nearestLane, pathOf, pointAt } from "./yards";

// What the player does with the birds: puts them down, sells them, buys them rosettes, and moves them out of the wet.

/** What is in the way of a bird just here: somebody else, a place kept for somebody, the scarecrow, or a brazier. Nothing is "". Those on the path are only in each other's way. */
function inTheWay(g: Game, kind: FlockId, x: number, y: number): string {
  if (FLOCK[kind].ground === "path") return g.towers.some((b) => FLOCK[b.kind].ground === "path" && Math.hypot(b.x - x, b.y - y) < 40) ? "Somebody is there already" : "";
  const nest = carried(g).find((b) => Math.hypot(b.x - x, b.y - y) < BIRD_ROOM * 2);
  if (nest) return `That is ${FLOCK[nest.kind].name}'s place`;
  if (g.towers.some((b) => FLOCK[b.kind].ground !== "path" && Math.hypot(b.x - x, b.y - y) < BIRD_ROOM * 2)) return "Somebody is there already";
  if (strawNear(g, x, y)) return "The scarecrow is there";
  return warmNear(g, x, y) ? "Too near the brazier" : "";
}

/** Whether a bird can be put down at a place, and if not, why. A bird for the path is moved to the middle of it, and one near a bale on to that. */
export function spotFor(g: Game, kind: FlockId, x: number, y: number): Spot {
  const def = FLOCK[kind];
  const bale = def.ground === "grass" && baleNear(g.map, x, y);
  if (bale) ({ x, y } = bale);
  const yard = YARDS[g.map];
  const near = nearestLane(g.map, x, y);
  const path = pathOf(g.map, near.lane);
  const spot = { ok: false, x, y, lane: near.lane, d: 0, why: "" };
  if (isFull(g, kind)) return { ...spot, why: `Two of ${def.name} is the most` };
  if (def.ground === "back") return perchSpot(g, x, y);
  const onPond = (edge: number) => yard.ponds.some((pond) => ((x - pond.x) / (pond.rx + edge)) ** 2 + ((y - pond.y) / (pond.ry + edge * 0.8)) ** 2 <= 1);
  if (def.ground === "path") {
    if (near.gap > PATH_HALF + 26) return { ...spot, why: `${def.name} goes on the path` };
    if (near.d < 150 || near.d > path.length - 110) return { ...spot, why: "Too near the end of the path" };
    const d = besideCrossing(g.map, near.lane, near.d);
    const mid = pointAt(path, d);
    Object.assign(spot, { x: mid.x, y: mid.y, d });
    const why = nearGate(g.map, mid) ? "Too near the gate" : inTheWay(g, kind, mid.x, mid.y);
    return { ...spot, ok: !why, why };
  }
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1) return { ...spot, why: "Out of the yard" };
  if (onRails(g.map, x, y)) return { ...spot, why: "Not on the railway" };
  if (def.ground === "water") {
    if (!onPond(-16)) {
      const swim = whyNotSwim(g.map, x, y);
      if (swim) return { ...spot, why: swim };
      if (swim === null && !isAfloat(g.map, x, y)) return { ...spot, why: `${def.name} only goes on water` };
      if (near.gap < PATH_HALF + 13) return { ...spot, why: "Not on the path" };
    }
  } else {
    if (near.gap < PATH_HALF + 13) return { ...spot, why: "Not on the path" };
    if (nearGate(g.map, spot)) return { ...spot, why: "Too near the gate" };
    if (underSails(g.map, spot)) return { ...spot, why: "Under the sails" };
    if (inTree(g.map, x, y)) return { ...spot, why: "Not in a tree" };
    if (inBed(g.map, x, y)) return { ...spot, why: "Not on the vegetables" };
    if (onPond(9) || inRiver(g.map, x, y) || isWashed(g.map, x, y)) return { ...spot, why: "Only Puddles goes on water" };
  }
  if (kind === "turkey" && near.gap > LOB) return { ...spot, why: "Too far from the path" };
  const why = inTheWay(g, kind, x, y);
  return { ...spot, ok: !why, why };
}

/** Goldie, in the middle of a round, still gets half of it. */
function startLate(b: Bird) {
  b.left = 2;
  b.cd = SCRATCH_EVERY * HZ;
}

/** Puts a bird down, if she can go there and there is corn for her. */
export function place(g: Game, kind: FlockId, x: number, y: number): Bird | null {
  const def = FLOCK[kind];
  const cost = birdCost(g, kind);
  if (g.phase === "lost" || cornFor(g, kind) < cost) return null;
  const spot = spotFor(g, kind, x, y);
  if (!spot.ok) return null;
  const s = statsOf(kind, [0, 0]);
  const bird: Bird = {
    ...NEW_BIRD,
    id: g.nextId++,
    kind,
    x: spot.x,
    y: spot.y,
    lane: spot.lane,
    d: spot.d,
    up: [0, 0],
    // She looks towards the path, or up it if she stands on it.
    face: def.ground === "path" ? (pointAt(pathOf(g.map, spot.lane), spot.d).dx > 0.35 ? -1 : 1) : faceAt(g.map, spot),
    hp: s.hp || 1,
    spent: cost,
    left: def.once && has(g, "twice") ? 1 : 0,
    s,
  };
  if (kind === "goldie" && g.phase === "wave") startLate(bird);
  pay(g, kind, -cost);
  if (g.gift === kind) g.gift = null;
  const inHand = g.puzzle?.hand.indexOf(kind) ?? -1;
  if (inHand >= 0) g.puzzle!.hand.splice(inHand, 1);
  if (!g.had.includes(kind)) g.had.push(kind);
  const host = def.ground === "back" && perchAt(g, x, y);
  if (host) hopOn(g, host, bird);
  else g.towers.push(bird);
  g.peak = Math.max(g.peak, everyBird(g).length);
  if (kind === "goldie") g.goldie = true;
  restat(g);
  return bird;
}

/** What a bird sells for. A hurt one is worth less, and none of them more than another like her would cost in this game. */
export function sellPrice(b: Bird, g?: Game): number {
  if (FLOCK[b.kind].once) return 0;
  const health = b.s.hp ? Math.max(0, Math.min(1, b.hp / b.s.hp)) : 1;
  return Math.floor((g ? Math.min(b.spent * SELL_BACK, costAgain(g, b)) : b.spent * SELL_BACK) * health);
}

/** A bird who has just been sold, just as she was, and what it takes to have her back. The screen holds on to it for a little while; it is never written down. */
export interface Sold {
  bird: Bird;
  /** The corn that was paid for her, and how much of it was for the Wren on her back, if that one went too. */
  paid: number;
  back: number;
  /** The Wren who was on her back and has gone to somebody else, by number, or, if it is Wren who was sold, the bird she was on. 0 for neither. */
  other: number;
  /** The game she was in, and the last round that had been sent in it. */
  from: Game;
  sent: number;
}

/** What comes in for the Wren on a bird's back when the bird is sold, if there is nobody else for that one to go to. */
const backPrice = (g: Game, b: Bird): number => (b.rider && !nextFor(g, b) ? sellPrice(b.rider, g) : 0);
/** What comes in for a bird sold where she is, along with that. */
export const salePrice = (g: Game, b: Bird): number => sellPrice(b, g) + backPrice(g, b);

/** Pays for whoever has been sold, or takes it back again. Two players on the same side are each paid for their own. */
function settleUp(g: Game, { bird, paid, back }: Pick<Sold, "bird" | "paid" | "back">, way: 1 | -1) {
  pay(g, bird.kind, way * (paid - back));
  if (back) pay(g, bird.rider!.kind, way * back);
}

/** Whether there is corn to take it back out of. */
function canSettle(g: Game, { bird, paid, back }: Sold): boolean {
  if (!g.team || !back) return cornFor(g, bird.kind) >= paid;
  const [hers, wrens] = [ownerOf(g.team, bird.kind), ownerOf(g.team, bird.rider!.kind)];
  return hers === wrens ? cornOf(g, hers) >= paid : cornOf(g, hers) >= paid - back && cornOf(g, wrens) >= back;
}

/** Sells a bird, and says who went and for how much, in case it is to be undone. */
export function letGo(g: Game, id: number): Sold | null {
  const b = birdOf(g, id);
  if (!b || FLOCK[b.kind].once || g.rules.includes("keeps")) return null;
  const sale = { bird: b, paid: salePrice(g, b), back: backPrice(g, b) };
  settleUp(g, sale, 1);
  const other = b.rider?.id ?? hostOf(g, b)?.id ?? 0;
  if (FLOCK[b.kind].ground === "back") hopOff(g, b);
  else {
    // A Wren does not go with her unless she has to.
    flyOff(g, b);
    g.towers = g.towers.filter((t) => t !== b);
  }
  // This does not touch her, so she still says who her friend was.
  restat(g);
  return { ...sale, other, from: g, sent: g.sent };
}

export const sell = (g: Game, id: number): boolean => letGo(g, id) !== null;

/** Whether a sale can still be undone: in the same game, before the end of it, with the corn still there, and room for her both in her place and under the handicaps, and no other egg on the go if she has one. */
export const canTakeBack = (g: Game, sold: Sold): boolean => {
  const { bird, other, from } = sold;
  return (
    from === g &&
    (g.phase === "build" || g.phase === "wave") &&
    canSettle(g, sold) &&
    !birdOf(g, bird.id) &&
    !isFull(g, bird.kind) &&
    !(bird.rider && isFull(g, bird.rider.kind)) &&
    !(bird.sits > 0 && isHatching(g)) &&
    (FLOCK[bird.kind].ground === "back" ? birdOf(g, other)?.rider === null : isFree(g, bird))
  );
};

/** Whether her place is still there to come back to. In an open field, the path may be there by now. */
function isFree(g: Game, bird: Bird): boolean {
  const seat = seatNow(g, bird);
  return !!seat && !inTheWay(g, bird.kind, seat.x, seat.y);
}

/**
 * Undoes a sale. She is the very same bird, health, rest and all, for the very same corn. No time has gone by for her, so
 * being away has neither mended her nor rested her.
 */
export function takeBack(g: Game, sold: Sold): boolean {
  if (!canTakeBack(g, sold)) return false;
  const b = sold.bird;
  if (FLOCK[b.kind].ground === "back") {
    settleUp(g, sold, -1);
    hopOn(g, birdOf(g, sold.other)!, b);
    g.peak = Math.max(g.peak, everyBird(g).length);
    restat(g);
    return true;
  }
  // One who stands on the path is on it still, if it has moved.
  Object.assign(b, seatNow(g, b));
  settleUp(g, sold, -1);
  // In the order they were bought, as they always are.
  g.towers = [...g.towers, b].sort((a, c) => a.id - c.id);
  // And the Wren who had to find somebody else comes back to her, if she is still about.
  const wren = b.rider ? undefined : birdOf(g, sold.other);
  if (wren) {
    hopOff(g, wren);
    hopOn(g, b, wren);
  }
  // Somebody may have been bought since, and then there is one more than there ever was.
  g.peak = Math.max(g.peak, everyBird(g).length);
  // A round that was sent without her would find Goldie with nothing to do.
  if (b.kind === "goldie" && g.phase === "wave" && g.sent > sold.sent && b.left < 2) startLate(b);
  reunite(g, b);
  restat(g);
  return true;
}

/** Buys the next step on one of a bird's two paths. */
export function upgrade(g: Game, id: number, path: number): boolean {
  const b = birdOf(g, id);
  const paths = b && FLOCK[b.kind].paths;
  if (!b || !paths || !canUpgrade(b.up, path)) return false;
  const cost = stepCost(g, b.kind, path, b.up[path]);
  if (cornFor(g, b.kind) < cost) return false;
  pay(g, b.kind, -cost);
  b.spent += cost;
  const before = b.s.hp;
  b.up[path]++;
  restat(g);
  // More health to have is health she has.
  if (b.s.hp > before) b.hp += b.s.hp - before;
  g.events.push({ t: "up", x: b.x, y: b.y });
  return true;
}

export function setAim(g: Game, id: number, aim: Aim) {
  const b = birdOf(g, id);
  if (b) b.aim = aim;
}

/** Whether a bird can be picked up and put down somewhere else: only between rounds. Wren can always go from one to another. For the rest it is only from the bank, or anywhere in an open field, or there would be no moving the path once there were birds beside it, or with two players, who only get to see to them now and then. */
export const canMove = (g: Game, b: Bird): boolean => g.phase === "build" && (FLOCK[b.kind].ground === "back" || onBank(g.map, b) || isField(g.map) || g.way === "duel");

/** Where a bird on the bank would go if she were put down here, and why not if she cannot. */
export function moveSpot(g: Game, b: Bird, x: number, y: number): Spot {
  if (FLOCK[b.kind].ground === "back") return perchSpot(g, x, y, b);
  // She is not in her own way, nor one too many of her kind.
  const spot = spotFor({ ...g, towers: g.towers.filter((t) => t !== b) }, b.kind, x, y);
  return spot.ok && inFlood(g.map, spot.x, spot.y) ? { ...spot, ok: false, why: "That floods too" } : spot;
}

/** Moves a bird off the bank, nest and all if she has one, with everything she has, for nothing. She is not sold, so "For keeps" has nothing against it. */
export function move(g: Game, id: number, x: number, y: number): boolean {
  const b = birdOf(g, id);
  if (!b || !canMove(g, b)) return false;
  const spot = moveSpot(g, b, x, y);
  if (!spot.ok) return false;
  if (FLOCK[b.kind].ground === "back") {
    const host = perchAt(g, x, y, b)!;
    hopOff(g, b);
    hopOn(g, host, b);
    restat(g);
    return true;
  }
  Object.assign(b, { x: spot.x, y: spot.y, lane: spot.lane, d: spot.d, face: faceAt(g.map, spot), out: null });
  restat(g);
  return true;
}
