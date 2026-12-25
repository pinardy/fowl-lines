import type { Path, Point, Raider } from "./types";
import { forkOf } from "./fork";
import { STEP, YARDS, isAir, isLoft, pathOf, pathsOf, pointAt } from "./yards";

// The ferret's burrows: two holes beside a path, and a tunnel straight from one to the other. She runs down the path like
// anybody, goes in at the first hole, and comes up out of the second, a good way further on. What is on the path in between
// is nothing to her, and while she is down nobody can touch her. So there is a stretch before the first hole and another
// after the second to catch her on, and the holes are there to be seen before she is.
//
// Where they are is worked out from the path, and always the same for the same one, so there is nothing to save. The pair
// is the one that cuts off the most, as long as there is a fair way to go at either end. That does for every sort of path,
// and for one that was made with fences a moment ago.

/** What a pair of holes has to leave at each end of the path, and the least there may be between them along it. */
const BEFORE = 280;
const AFTER = 300;
const LEAST = 240;
/** The most a tunnel may cut off, as a share of the path and in all. */
const SHARE = 0.38;
const MOST = 760;
/** How long the tunnel itself has to be, or it is no more than a hop. */
const SHORTEST = 90;
/** How far apart the places are that are tried. */
const APART = 20;
/** How far from the middle of the path a hole is: on the edge of it, clear of any bird on the grass. */
const ASIDE = 15;
/** Over how much of the path she veers across to one. */
const VEER = 40;
/** What a hole keeps clear of: the middle of a railway, and the middle of a river with a flood on it, and the fork itself. */
const OFF_RAILS = 74;
const OFF_WATER = 26;
const PAST_FORK = 70;

/** A tunnel: its two ends, how far along the path each is, and how long it is. */
export interface Burrow {
  from: Point;
  to: Point;
  leaves: number;
  lands: number;
  long: number;
}

/** How far from a straight line a place is, with the line going on for ever. */
const offLine = ([a, b]: readonly [Point, Point], { x, y }: Point): number => Math.abs((x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y);

/** How far a place is from a line with corners in it. */
const offBends = (line: readonly (readonly [number, number])[], { x, y }: Point): number =>
  Math.min(
    ...line.slice(1).map(([bx, by], i) => {
      const [ax, ay] = line[i];
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      return Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y);
    }),
  );

/** Whether anybody could dig here: not in a river, nor on a railway. */
function isDry(map: number, at: Point): boolean {
  const { river, rails } = YARDS[map];
  if (river && offBends(river.line, at) < river.flood + OFF_WATER) return false;
  return !rails || offLine(rails, at) >= OFF_RAILS;
}

/** Whether there can be burrows in a yard at all. Nobody digs through boards, or ground that is frozen hard. */
const isSoft = (map: number): boolean => YARDS[map].loft === undefined && !YARDS[map].frost;

/**
 * How far along a path she is past being sent another way, or nothing if this is one that nobody is on for long. At a
 * crossroads that is the fork. In an open field with a gate there are three ways on the ground: the first, with the gate
 * shut, is her own from where it parts from the other. The next is hers once she is through the gate, and the last is
 * only for going back from it, and has no holes.
 */
function settledAt(map: number, lane: number): number | null {
  const ways = (YARDS[map] as { wicket?: { ways: { at: number; gate: number } | null } }).wicket?.ways;
  if (!ways) return forkOf(map)?.at ?? -PAST_FORK;
  const { air } = YARDS[map];
  const which = pathsOf(map).map((_, i) => i).filter((i) => i !== air).indexOf(lane);
  return [ways.at, ways.gate][which] ?? null;
}

/** Works out where the holes go on a path. */
function dig(map: number, lane: number): Burrow | null {
  if (!isSoft(map) || isAir(map, lane) || isLoft(map, lane)) return null;
  const path = pathOf(map, lane);
  const settled = settledAt(map, lane);
  if (settled === null) return null;
  const first = Math.max(BEFORE, settled + PAST_FORK);
  const most = Math.min(MOST, path.length * SHARE);
  const spots: { d: number; x: number; y: number }[] = [];
  for (let d = Math.ceil(first / STEP) * STEP; d <= path.length - AFTER; d += APART) {
    const at = pointAt(path, d);
    if (isDry(map, at)) spots.push({ d, x: at.x, y: at.y });
  }
  let best: [number, number] | null = null;
  let top = 0;
  for (const a of spots)
    for (const b of spots) {
      const cut = b.d - a.d;
      if (cut < LEAST || cut > most) continue;
      const long = Math.hypot(b.x - a.x, b.y - a.y);
      // What it saves her, with something for a path that has no corners to cut.
      const worth = cut - long * 0.75;
      if (long < SHORTEST || worth <= top) continue;
      top = worth;
      best = [a.d, b.d];
    }
  if (!best) return null;
  const [leaves, lands] = best;
  const [a, b] = [pointAt(path, leaves), pointAt(path, lands)];
  // Each is on the side of the path the other one is, so that it is plain that they go together.
  const beside = (p: typeof a, other: Point): Point => {
    const side = (other.x - p.x) * -p.dy + (other.y - p.y) * p.dx;
    const off = Math.abs(side) < 12 ? ASIDE : ASIDE * Math.sign(side);
    return { x: p.x - p.dy * off, y: p.y + p.dx * off };
  };
  const [from, to] = [beside(a, b), beside(b, a)];
  return { from, to, leaves, lands, long: Math.hypot(to.x - from.x, to.y - from.y) };
}

/** They go by the path itself, as an open field has the same number again for another one. */
const dug = new WeakMap<Path, Burrow | null>();
/** The burrow beside a path, or null if there is none. */
export function burrowOf(map: number, lane: number): Burrow | null {
  const path = pathOf(map, lane);
  let burrow = dug.get(path);
  if (burrow === undefined) dug.set(path, (burrow = dig(map, lane)));
  return burrow;
}

/** Whether a ferret has any reason to come here. */
export const hasBurrows = (map: number): boolean => pathsOf(map).some((_, lane) => burrowOf(map, lane));

/** How far along she counts as being when she goes in: as far from the henhouse as she then is by the tunnel. */
export const entersAt = (b: Burrow): number => b.lands - b.long;

/** Whether a raider is down a burrow, where nothing at all can be done to it. */
export const isBelow = (r: Pick<Raider, "kind" | "off">): boolean => r.kind === "ferret" && r.off > 0;

/** How far to the side of the middle of the path a ferret is so far along it, on her way to a hole or just out of one. */
export function veerOf(map: number, lane: number, d: number): Point {
  const burrow = burrowOf(map, lane);
  if (!burrow) return { x: 0, y: 0 };
  for (const [hole, at] of [[burrow.from, burrow.leaves], [burrow.to, burrow.lands]] as const) {
    const near = 1 - Math.abs(d - at) / VEER;
    if (near <= 0) continue;
    const share = near * near * (3 - 2 * near);
    const p = pointAt(pathOf(map, lane), at);
    return { x: (hole.x - p.x) * share, y: (hole.y - p.y) * share };
  }
  return { x: 0, y: 0 };
}

