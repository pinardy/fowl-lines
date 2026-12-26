import type { Bird, FlockId, Point, Raider, Tree } from "./types";
import { FLOCK } from "./flock";
import { BIRD_ROOM, STEP, YARDS, pathOf, pathsOf } from "./yards";

// Trees, which stand in the way of a throw. What a bird cannot see she does not aim at, and a throw at somebody on
// foot that meets a tree stops there. All of it is worked out on the ground, from her feet to theirs.
//
// What is up in the air is above the trees, and is seen from everywhere. So is where Duke's boots go. Whatever is not
// thrown goes round them: a crow, a bang, a splash, spilt eggs, a flood of honey, bees, a lantern's light, a smell.

const treesOf = (map: number): readonly Tree[] => YARDS[map].trees ?? [];

/** Whether a tree makes any difference to this bird. It does to Olive, who cannot go for what she cannot see, and to Percy, who has to be seen himself. Mabel runs round them. */
export const needsSight = (kind: FlockId): boolean => kind === "owl" || kind === "peacock" || (FLOCK[kind].shot !== null && FLOCK[kind].shot !== "boot");

/** Whether a bird put down here would be standing in a tree. */
export const inTree = (map: number, x: number, y: number): boolean => treesOf(map).some((t) => Math.hypot(t.x - x, t.y - y) < t.r + BIRD_ROOM);

/** How far it is from a place to the first tree in one direction, which is a unit long. Infinity if there is none. */
export function treeAhead(map: number, from: Point, dx: number, dy: number): number {
  let first = Infinity;
  for (const t of treesOf(map)) {
    const along = (t.x - from.x) * dx + (t.y - from.y) * dy;
    const off = (t.x - from.x) * dy - (t.y - from.y) * dx;
    if (along > 0 && off < t.r && off > -t.r) first = Math.min(first, Math.max(0, along - Math.sqrt(t.r * t.r - off * off)));
  }
  return first;
}

/** Whether nothing stands between two places. */
export function isClear(map: number, from: Point, to: Point): boolean {
  if (!YARDS[map].trees) return true;
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  return far < 1 || treeAhead(map, from, (to.x - from.x) / far, (to.y - from.y) / far) >= far;
}

interface View extends Point {
  map: number;
  lanes: Uint8Array[];
}
/** What each bird can see of each path, a step at a time. She is asked for every raider in every tick, and only has to look
    once for as long as she stands still. It is kept here and not on her, where it would be written down with the game. */
const views = new WeakMap<Pick<Bird, "x" | "y">, View>();

function viewOf(map: number, b: Pick<Bird, "x" | "y">): Uint8Array[] {
  const had = views.get(b);
  if (had && had.x === b.x && had.y === b.y && had.map === map) return had.lanes;
  const lanes = pathsOf(map).map((path) => Uint8Array.from(path.xs, (x, i) => (isClear(map, b, { x, y: path.ys[i] }) ? 1 : 0)));
  views.set(b, { x: b.x, y: b.y, map, lanes });
  return lanes;
}

/** Whether a bird can see a raider who is on the ground. */
export function canSee(map: number, b: Pick<Bird, "kind" | "x" | "y" | "out">, r: Pick<Raider, "lane" | "d" | "x" | "y"> & Partial<Pick<Raider, "astray">>): boolean {
  if (!YARDS[map].trees || !needsSight(b.kind)) return true;
  // On the wing, Olive looks from where she has got to.
  if (b.out) return isClear(map, b.out, r);
  // Nor is a boar always on the path.
  if (r.astray) return isClear(map, b, r);
  return viewOf(map, b)[r.lane][Math.max(0, Math.min(pathOf(map, r.lane).n - 1, Math.round(r.d / STEP)))] === 1;
}

/**
 * What a shot will have left of its life when it meets a tree, or nothing if it never does. It goes off at `angle` along the
 * ground, `v` units a tick. This is worked out once, as it is thrown, so that nobody has to look for trees while it flies.
 */
export function stopAt(map: number, from: Point, angle: number, v: number, life: number): number | undefined {
  if (!YARDS[map].trees) return undefined;
  const left = life - Math.ceil(treeAhead(map, from, Math.cos(angle), Math.sin(angle)) / v);
  return left > 0 ? left : undefined;
}

/** The angles of everything there is to see from a place, and how far it is seen that way: the shape of the lit part of her ring. */
export function outlook(map: number, from: Point, range: number): Point[] {
  const angles = Array.from({ length: 120 }, (_, i) => (i / 120) * Math.PI * 2);
  // One just inside and one just outside each edge of each tree, for the shadows to have straight sides.
  for (const t of treesOf(map)) {
    const far = Math.hypot(t.x - from.x, t.y - from.y);
    if (far - t.r > range || far <= t.r) continue;
    const mid = Math.atan2(t.y - from.y, t.x - from.x);
    const half = Math.asin(t.r / far);
    for (let i = -8; i <= 8; i++) angles.push(mid + (half * i * 0.999) / 8);
    angles.push(mid - half * 1.001, mid + half * 1.001);
  }
  const whole = Math.PI * 2;
  return angles
    .map((a) => ((a % whole) + whole) % whole)
    .sort((a, b) => a - b)
    .map((a) => {
      const reach = Math.min(range, treeAhead(map, from, Math.cos(a), Math.sin(a)));
      return { x: from.x + Math.cos(a) * reach, y: from.y + Math.sin(a) * reach };
    });
}
