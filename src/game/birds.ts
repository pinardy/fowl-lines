import type { Aim, Bird, FlockId, Game, Spot } from "./types";
import { FLOCK, SCRATCH_EVERY, SELL_BACK, canUpgrade, statsOf } from "./flock";
import { NEW_BIRD } from "./fresh";
import { warmNear } from "./frost";
import { baleNear } from "./ground";
import { isFull } from "./honours";
import { birdCost, costAgain, stepCost } from "./market";
import { restat } from "./restat";
import { inFlood, inRiver, isAfloat, onBank } from "./river";
import { HZ } from "./rounds";
import { birdOf, carried, everyBird, has } from "./state";
import { inTree } from "./trees";
import { BIRD_ROOM, BOUNDS, PATH_HALF, YARDS, faceAt, nearestLane, pathOf, pointAt } from "./yards";

// What the player does with the birds: puts them down, sells them, buys them rosettes, and moves them out of the wet.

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
  const onPond = (edge: number) => yard.ponds.some((pond) => ((x - pond.x) / (pond.rx + edge)) ** 2 + ((y - pond.y) / (pond.ry + edge * 0.8)) ** 2 <= 1);
  if (def.ground === "path") {
    if (near.gap > PATH_HALF + 26) return { ...spot, why: `${def.name} goes on the path` };
    if (near.d < 150 || near.d > path.length - 110) return { ...spot, why: "Too near the end of the path" };
    const mid = pointAt(path, near.d);
    Object.assign(spot, { x: mid.x, y: mid.y, d: near.d });
    if (g.towers.some((b) => FLOCK[b.kind].ground === "path" && Math.hypot(b.x - mid.x, b.y - mid.y) < 40))
      return { ...spot, why: "Somebody is there already" };
    return { ...spot, ok: true };
  }
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1) return { ...spot, why: "Out of the yard" };
  if (def.ground === "water") {
    if (!onPond(-16)) {
      if (!isAfloat(g.map, x, y)) return { ...spot, why: `${def.name} only goes on water` };
      if (near.gap < PATH_HALF + 13) return { ...spot, why: "Not on the path" };
    }
  } else {
    if (near.gap < PATH_HALF + 13) return { ...spot, why: "Not on the path" };
    if (inTree(g.map, x, y)) return { ...spot, why: "Not in a tree" };
    if (onPond(9) || inRiver(g.map, x, y)) return { ...spot, why: "Only Puddles goes on water" };
  }
  const nest = carried(g).find((b) => Math.hypot(b.x - x, b.y - y) < BIRD_ROOM * 2);
  if (nest) return { ...spot, why: `That is ${FLOCK[nest.kind].name}'s place` };
  if (g.towers.some((b) => FLOCK[b.kind].ground !== "path" && Math.hypot(b.x - x, b.y - y) < BIRD_ROOM * 2))
    return { ...spot, why: "Somebody is there already" };
  if (warmNear(g, x, y)) return { ...spot, why: "Too near the brazier" };
  return { ...spot, ok: true };
}

/** Puts a bird down, if she can go there and there is corn for her. */
export function place(g: Game, kind: FlockId, x: number, y: number): Bird | null {
  const def = FLOCK[kind];
  const cost = birdCost(g, kind);
  if (g.phase === "lost" || g.corn < cost) return null;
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
  // Put down in the middle of a round, she still gets half of it.
  if (kind === "goldie" && g.phase === "wave") {
    bird.left = 2;
    bird.cd = SCRATCH_EVERY * HZ;
  }
  g.corn -= cost;
  if (!g.had.includes(kind)) g.had.push(kind);
  g.towers.push(bird);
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

export function sell(g: Game, id: number): boolean {
  const b = birdOf(g, id);
  if (!b || FLOCK[b.kind].once || g.rules.includes("keeps")) return false;
  g.corn += sellPrice(b, g);
  g.towers = g.towers.filter((t) => t !== b);
  restat(g);
  return true;
}

/** Buys the next step on one of a bird's two paths. */
export function upgrade(g: Game, id: number, path: number): boolean {
  const b = birdOf(g, id);
  const paths = b && FLOCK[b.kind].paths;
  if (!b || !paths || !canUpgrade(b.up, path)) return false;
  const cost = stepCost(g, b.kind, path, b.up[path]);
  if (g.corn < cost) return false;
  g.corn -= cost;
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

/** Whether a bird can be picked up and put down somewhere dry: only from the bank, and only between rounds. */
export const canMove = (g: Game, b: Bird): boolean => g.phase === "build" && onBank(g.map, b);

/** Where a bird on the bank would go if she were put down here, and why not if she cannot. */
export function moveSpot(g: Game, b: Bird, x: number, y: number): Spot {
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
  Object.assign(b, { x: spot.x, y: spot.y, lane: spot.lane, d: spot.d, face: faceAt(g.map, spot), out: null });
  restat(g);
  return true;
}
