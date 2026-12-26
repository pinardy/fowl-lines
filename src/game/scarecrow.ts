import type { Game, PathPoint, Point, Raider, Scarecrow } from "./types";
import { inBed } from "./beds";
import { veerOf } from "./burrows";
import { nearGate } from "./fork";
import { isSliding } from "./frost";
import { baleNear } from "./ground";
import { underSails } from "./mill";
import { RAIDERS } from "./raiders";
import { onRails } from "./railway";
import { inFlood, inRiver } from "./river";
import { HZ } from "./rounds";
import { isWashed } from "./sea";
import { onFoot } from "./state";
import { strayIn } from "./strays";
import { inTree } from "./trees";
import { BIRD_ROOM, BOUNDS, PATH_HALF, YARDS, isAir, isLoft, nearestLane, pathOf, pathsOf, pointAt } from "./yards";

// The scarecrow: where he stands to begin with, and what everybody makes of him. Whoever is on foot stops short, once
// each, the first time they come near him. Whoever has wings goes round. A boss has seen a scarecrow before. The player
// can move him between rounds (see moving.ts), and has a reason to: after a few rounds in one place a magpie comes and
// sits on his arm, and then everybody can see there is not much to him.

/** How far off he is noticed. */
export const NOTICED = 95;
/** How many seconds a raider stops for. */
export const STOP = 1.5;
/** The most that whatever flies is pushed out of its way. With this it goes round just inside the edge of his ring, however near him the path is. */
const SWING = 72;
/** The share of its speed that whatever flies loses while it goes round him, keeping an eye on him. */
const WARY = 0.3;
/** How many rounds he can stand in a place before there is a magpie on his arm, and the share of all this that is left of him then. */
export const USED_TO = 5;
const TAME = 0.5;

/** Whether there would be a magpie on his arm if he stood here: he has been about here too long. She does not follow him out of his old ring. */
export const hasMagpie = (him: Scarecrow, { x, y }: Point = him): boolean => !him.flew && him.rounds >= USED_TO && Math.hypot(x - him.wasX, y - him.wasY) < NOTICED;

/** A round has been held with him where he is. */
export function getUsedToHim({ scarecrow: him }: Game) {
  if (!him) return;
  const moved = Math.hypot(him.x - him.wasX, him.y - him.wasY) >= NOTICED;
  Object.assign(him, { wasX: him.x, wasY: him.y, rounds: moved ? 1 : him.rounds + 1 });
}

const heeds = (r: Pick<Raider, "kind">): boolean => !RAIDERS[r.kind].boss;

/**
 * Where a raider is when it is so far along its path. That is the middle of it for everybody but a flyer near the
 * scarecrow, who is off to the side away from him. Up or brought down, it keeps to its own way round, so that it never jumps.
 */
export function placeOf(g: Game, r: Pick<Raider, "kind" | "lane">, d: number): PathPoint {
  const at = pointAt(pathOf(g.map, r.lane), d);
  if (r.kind === "ferret") {
    // She makes for her hole, which is at the side.
    const by = veerOf(g.map, r.lane, d);
    return { ...at, x: at.x + by.x, y: at.y + by.y };
  }
  const him = g.scarecrow;
  if (!him || !RAIDERS[r.kind].flies || !heeds(r)) return at;
  const dx = at.x - him.x;
  const dy = at.y - him.y;
  const gap = Math.hypot(dx, dy);
  if (gap >= NOTICED || gap < 1) return at;
  const near = 1 - gap / NOTICED;
  const out = (SWING * (hasMagpie(him) ? TAME : 1) * near * near * (3 - 2 * near)) / gap;
  return { ...at, x: at.x + dx * out, y: at.y + dy * out };
}

/** Where a raider will be in so many ticks, if nothing stops it, or was so many ago. */
export function placeIn(g: Game, r: Raider, ticks: number): Point {
  // A boar who is on his way to a tree is as well thrown at where he is.
  if (r.astray) return { x: r.x, y: r.y };
  return r.off ? strayIn(g, r, ticks) : placeOf(g, r, Math.max(0, r.d + r.v * ticks));
}

/** How far it looks along the path to see how much further round it is. */
const AHEAD = 4;

/** What becomes of a raider's pace, `v`, with him about. A flyer takes its time over the long way round, and somebody on foot may stop dead. */
export function mindHim(g: Game, r: Raider, v: number): number {
  const him = g.scarecrow;
  if (r.balk > g.tick) return 0;
  if (!him || v <= 0 || !heeds(r) || Math.hypot(r.x - him.x, r.y - him.y) > NOTICED) return v;
  if (RAIDERS[r.kind].flies) {
    const from = placeOf(g, r, r.d);
    const to = placeOf(g, r, r.d + AHEAD);
    return (v * (1 - WARY * (hasMagpie(him) ? TAME : 1))) / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y) / AHEAD);
  }
  // Nobody can stop on ice, nor at a run. They do it as soon as they can, if he is still near.
  if (r.balk || !onFoot(g, r) || isSliding(g, r)) return v;
  r.balk = g.tick + Math.round(STOP * (hasMagpie(him) ? TAME : 1) * HZ);
  return 0;
}

/** Where on each path everybody on foot would stop, with him at a place. There is none on a path that he is too far from, or that is all ice near him, or up on the beams. */
export function stopsBy(g: Game, him: Point): Point[] {
  return pathsOf(g.map).flatMap((path, lane) => {
    if (isLoft(g.map, lane) || isAir(g.map, lane)) return [];
    for (let d = 0; d <= path.length; d += 4) {
      const at = pointAt(path, d);
      if (Math.hypot(at.x - him.x, at.y - him.y) <= NOTICED && !isSliding(g, { lane, d } as Raider)) return [{ x: at.x, y: at.y }];
    }
    return [];
  });
}

/** Whether he is in the way of a bird here. He takes up as much room as she does. */
export const strawNear = (g: Game, x: number, y: number): boolean => !!g.scarecrow && Math.hypot(g.scarecrow.x - x, g.scarecrow.y - y) < BIRD_ROOM * 2;

/** Whether he can stand here in an empty yard: on grass, off the hay, and out of the wet. */
export function isGrass(map: number, { x, y }: Point): boolean {
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1) return false;
  if (YARDS[map].ponds.some((pond) => ((x - pond.x) / (pond.rx + 9)) ** 2 + ((y - pond.y) / (pond.ry + 9)) ** 2 <= 1)) return false;
  if (nearestLane(map, x, y).gap < PATH_HALF + 13) return false;
  const taken = baleNear(map, x, y) || nearGate(map, { x, y }) || onRails(map, x, y) || inTree(map, x, y) || inBed(map, x, y) || underSails(map, { x, y });
  const wet = inRiver(map, x, y) || inFlood(map, x, y) || isWashed(map, x, y);
  return !taken && !wet;
}

/** How far from the middle of the path a place is looked for, and how far along it that begins: not far in, where there are few birds to make use of him. */
const BESIDE = 66;
const FROM = 220;

/** Where he starts in a yard: where the yard says, or else the first place beside a path that will do, or anywhere at all. */
export function startOf(map: number): Point | null {
  const { scarecrow } = YARDS[map];
  if (scarecrow) return scarecrow;
  for (const path of pathsOf(map))
    for (let d = Math.min(FROM, path.length / 2); d < path.length; d += 20) {
      const { x, y, dx, dy } = pointAt(path, d);
      for (const side of [BESIDE, -BESIDE]) {
        const at = { x: Math.round(x - dy * side), y: Math.round(y + dx * side) };
        if (isGrass(map, at)) return at;
      }
    }
  for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 12) for (let x = BOUNDS.x1; x >= BOUNDS.x0; x -= 12) if (isGrass(map, { x, y })) return { x, y };
  return null;
}

export const standing = ({ x, y }: Point): Scarecrow => ({ x, y, wasX: x, wasY: y, rounds: 0 });

export function newScarecrow(map: number): Scarecrow | null {
  const at = startOf(map);
  return at && standing(at);
}
