import type { Point, Raider } from "./types";
import { alongWay, byGate } from "./twoways";
import { STEP, YARDS, pathsOf } from "./yards";

// A path that forks. A yard with a gate in it has one way in and one henhouse, and two ways between them, which are its
// two `lanes`: first the short one, then the long one. They are the same path as far as the fork, point for point, and
// again from where they meet to the henhouse. So up to the fork `d` means the same place on either, and somebody who has
// not got there yet can be put on the other without moving an inch.

export const SHORT = 0;
export const LONG = 1;

interface Fork {
  /** How far along both of them the fork is. */
  at: number;
  /** How far from the henhouse they are one path again. */
  meets: number;
}

/** Nearer together than this is the same place. Where they meet, their points do not fall in step. */
const SAME = 4;
const forks = new Map<number, Fork | null>();

/** Where a yard's path forks and where it meets again, or null if it does not fork. */
export function forkOf(map: number): Fork | null {
  let fork = forks.get(map);
  if (fork !== undefined) return fork;
  fork = null;
  if (YARDS[map].gate) {
    const [a, b] = pathsOf(map);
    let i = 0;
    while (a.xs[i + 1] === b.xs[i + 1] && a.ys[i + 1] === b.ys[i + 1]) i++;
    let k = 0;
    while (Math.hypot(a.xs[a.n - 1 - k] - b.xs[b.n - 1 - k], a.ys[a.n - 1 - k] - b.ys[b.n - 1 - k]) <= SAME) k++;
    const step = a.length / (a.n - 1);
    fork = { at: i * step, meets: (k - 1) * step };
  }
  forks.set(map, fork);
  return fork;
}

const joins = new Map<string, number>();
/** How far from the henhouse two of a yard's ways are one path, which is nothing if they never are. Beaches have a path each, and those join up one after another. */
export function meets(map: number, a: number, b: number): number {
  // What flies over an open field is never in anybody's way. And its number is used again for other fences, so nothing about it is worth remembering.
  if (YARDS[map].air !== undefined) return 0;
  const key = `${map}:${Math.min(a, b)}:${Math.max(a, b)}`;
  let far = joins.get(key);
  if (far === undefined) {
    const [p, q] = [pathsOf(map)[a], pathsOf(map)[b]];
    let k = 0;
    while (k < Math.min(p.n, q.n) && Math.hypot(p.xs[p.n - 1 - k] - q.xs[q.n - 1 - k], p.ys[p.n - 1 - k] - q.ys[q.n - 1 - k]) <= SAME) k++;
    joins.set(key, (far = Math.max(0, k - 1) * STEP));
  }
  return far;
}

/** The ways into a yard, which is not always as many as there are ways through it. */
export const waysIn = (map: number): number => (YARDS[map].gate || YARDS[map].air !== undefined ? 1 : YARDS[map].lanes.length);

type Place = Pick<Raider, "lane" | "d">;

/** How much further along the path `b` is than `a`: less than nothing if it is behind. NaN if they are on different paths just there, and so never in each other's way. */
export function between(map: number, a: Place, b: Place): number {
  if (a.lane === b.lane) return b.d - a.d;
  if (YARDS[map].wicket) return alongWay(map, a.lane, b, a.d) - a.d;
  const fork = forkOf(map);
  if (fork && a.d <= fork.at && b.d <= fork.at) return b.d - a.d;
  const one = meets(map, a.lane, b.lane);
  const left = (p: Place) => pathsOf(map)[p.lane].length - p.d;
  return one > 0 && left(a) <= one && left(b) <= one ? left(a) - left(b) : NaN;
}

/** Whether somebody is on a path, or on a stretch that it shares with theirs. */
export const isAlong = (map: number, lane: number, p: Place): boolean => {
  if (p.lane === lane) return true;
  if (YARDS[map].wicket) return !Number.isNaN(alongWay(map, lane, p, p.d));
  const fork = forkOf(map);
  const one = meets(map, lane, p.lane);
  return (!!fork && p.d <= fork.at) || (one > 0 && pathsOf(map)[p.lane].length - p.d <= one);
};

/**
 * How far everybody has to stand from the post the gate hangs on, and from its sign. The sign is there to be tapped, and a
 * bird is taller than she is wide, so there has to be more room below it than above.
 */
const POST_ROOM = 62;
const SIGN_ROOM = 82;
const BELOW = 24;
export const nearGate = (map: number, { x, y }: Point): boolean => {
  const { gate, wicket } = YARDS[map];
  if (wicket) return byGate(wicket, { x, y });
  return !!gate && (Math.hypot(gate.x - x, gate.y + BELOW - y) < SIGN_ROOM || Math.hypot(gate.x + gate.post - x, gate.y - y) < POST_ROOM);
};
