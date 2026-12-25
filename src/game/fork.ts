import type { Point, Raider } from "./types";
import { YARDS, pathsOf } from "./yards";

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

/** The ways into a yard, which is not always as many as there are ways through it. */
export const waysIn = (map: number): number => (YARDS[map].gate || YARDS[map].air !== undefined ? 1 : YARDS[map].lanes.length);

type Place = Pick<Raider, "lane" | "d">;

/** How much further along the path `b` is than `a`: less than nothing if it is behind. NaN if they are on different paths just there, and so never in each other's way. */
export function between(map: number, a: Place, b: Place): number {
  if (a.lane === b.lane) return b.d - a.d;
  const fork = forkOf(map);
  if (!fork) return NaN;
  if (a.d <= fork.at && b.d <= fork.at) return b.d - a.d;
  const left = (p: Place) => pathsOf(map)[p.lane].length - p.d;
  return left(a) <= fork.meets && left(b) <= fork.meets ? left(a) - left(b) : NaN;
}

/** Whether somebody is on a path, or on a stretch that it shares with theirs. */
export const isAlong = (map: number, lane: number, p: Place): boolean => {
  const fork = forkOf(map);
  return p.lane === lane || (!!fork && (p.d <= fork.at || pathsOf(map)[p.lane].length - p.d <= fork.meets));
};

/**
 * How far everybody has to stand from the post the gate hangs on, and from its sign. The sign is there to be tapped, and a
 * bird is taller than she is wide, so there has to be more room below it than above.
 */
const POST_ROOM = 62;
const SIGN_ROOM = 82;
const BELOW = 24;
export const nearGate = (map: number, { x, y }: Point): boolean => {
  const { gate } = YARDS[map];
  return !!gate && (Math.hypot(gate.x - x, gate.y + BELOW - y) < SIGN_ROOM || Math.hypot(gate.x + gate.post - x, gate.y - y) < POST_ROOM);
};
