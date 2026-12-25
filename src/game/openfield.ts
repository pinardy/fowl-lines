import type { Bird, Game, Path, Point, Yard } from "./types";
import { FLOCK } from "./flock";
import { PATH_HALF, forgetYard, isField, layPath, nearestOn, pathOf, pointAt, putYard } from "./yards";

// The open field: a meadow with no path but the one the raiders tread, which is the shortest way there is round whatever
// fences are up. What the player does with the fences is in fencing.ts.
//
// A game only keeps which fences are up, by their numbers. Everything else comes from those, and always the same: the way
// round them, and an ordinary yard with that way for its path. The yard is given a number below 0, where nobody who counts
// or lists the yards will find it, and a game's `map` is that number. So the rest of the game need not know that this yard
// is any different, except that whatever flies has a lane of its own (`air`), straight over everything.
//
// A yard never changes once it has its number: other fences are another yard, with another number. There are only so many
// numbers, and the one that has gone unused for the longest is used again. That is why a game's number is worked out again
// when it is taken up (see `lay` in fencing.ts), and what is written down for it means nothing.

/** The fences go between posts, which are this far apart. */
export const ACROSS = 126;
export const DOWN = 132;
/** Squares each way, and where the first post is. The ones round the edge are only for the others to join on to. */
export const COLS = 7;
export const ROWS = 5;
const LEFT = 71;
const TOP = 60;

/** The middle of the square a raider comes in at, and of the one the henhouse door is in. */
const GAP_Y = TOP + DOWN * 1.5;
const DOOR_Y = TOP + DOWN * 3.5;
/** Where they are through the gap, and where they make straight for the door. */
const IN = 905;
const HOME = 112;
/** The middle of their path keeps off a fence by this much, and inside of this. */
const CLEAR = 46;
const EDGE = { x0: HOME, x1: IN, y0: 100, y1: 680 };

const POND = { x: LEFT + ACROSS * 3.5, y: TOP + DOWN * 2.5, rx: 52, ry: 42 };
/** And off the pond by this. */
const DRY = 36;

/** A post, by which it is across and down. */
export type Post = readonly [col: number, row: number];
export const postAt = ([col, row]: Post): Point => ({ x: LEFT + col * ACROSS, y: TOP + row * DOWN });

// A fence's number: first the ones that go across, a row at a time, and then the ones that go down. None goes along the edge.
const FLAT = COLS * (ROWS - 1);
export const FENCES = FLAT + (COLS - 1) * ROWS;

/** The two posts a fence is between, the left or the upper one first. */
export function endsOf(id: number): readonly [Post, Post] {
  if (id < FLAT) {
    const col = id % COLS;
    const row = 1 + Math.floor(id / COLS);
    return [[col, row], [col + 1, row]];
  }
  const col = 1 + Math.floor((id - FLAT) / ROWS);
  const row = (id - FLAT) % ROWS;
  return [[col, row], [col, row + 1]];
}

/** The fence between two posts next to each other, or -1 if there can be none. */
export function fenceBetween([a, b]: Post, [c, d]: Post): number {
  const col = Math.min(a, c);
  const row = Math.min(b, d);
  if (Math.abs(a - c) + Math.abs(b - d) !== 1 || col < 0 || row < 0 || Math.max(a, c) > COLS || Math.max(b, d) > ROWS) return -1;
  if (b === d) return row < 1 || row >= ROWS ? -1 : (row - 1) * COLS + col;
  return col < 1 || col >= COLS ? -1 : FLAT + (col - 1) * ROWS + row;
}

/** The post nearest to a place. */
export const nearestPost = ({ x, y }: Point): Post => [Math.max(0, Math.min(COLS, Math.round((x - LEFT) / ACROSS))), Math.max(0, Math.min(ROWS, Math.round((y - TOP) / DOWN)))];

/** How far a place is from a fence. */
export function gapTo(id: number, { x, y }: Point): number {
  const [a, b] = endsOf(id).map(postAt);
  return Math.hypot(x - Math.max(a.x, Math.min(b.x, x)), y - Math.max(a.y, Math.min(b.y, y)));
}

/** The fence nearest to a place, up or not. */
export function nearestFence(at: Point): number {
  let best = 0;
  for (let id = 1; id < FENCES; id++) if (gapTo(id, at) < gapTo(best, at)) best = id;
  return best;
}

/** The fences out of a list that there can be, once each and in order. */
export const tidy = (fences: unknown): number[] =>
  Array.isArray(fences) ? [...new Set(fences.filter((id): id is number => Number.isInteger(id) && id >= 0 && id < FENCES))].sort((a, b) => a - b) : [];

/** Somewhere the middle of the path cannot go. */
interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** What is in the way: each straight run of fences as one block, with room round it, and the pond. */
function blocksOf(fences: readonly number[]): Block[] {
  const up = new Set(fences);
  const out: Block[] = [{ x0: POND.x - POND.rx - DRY, y0: POND.y - POND.ry - DRY, x1: POND.x + POND.rx + DRY, y1: POND.y + POND.ry + DRY }];
  for (const id of fences) {
    const [a, b] = endsOf(id);
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    if (up.has(fenceBetween([a[0] - dx, a[1] - dy], a))) continue;
    let end = b;
    for (;;) {
      const next: Post = [end[0] + dx, end[1] + dy];
      if (!up.has(fenceBetween(end, next))) break;
      end = next;
    }
    const [from, to] = [postAt(a), postAt(end)];
    out.push({ x0: from.x - CLEAR, y0: from.y - CLEAR, x1: to.x + CLEAR, y1: to.y + CLEAR });
  }
  return out;
}

/** Whether going straight from one place to another would mean going through a block. Along the edge of it is all right. */
function goesThrough({ x0, y0, x1, y1 }: Block, a: Point, b: Point): boolean {
  let from = 0;
  let to = 1;
  for (const [at, by, low, high] of [
    [a.x, b.x - a.x, x0, x1],
    [a.y, b.y - a.y, y0, y1],
  ]) {
    if (Math.abs(by) < 1e-9) {
      if (at <= low + 0.01 || at >= high - 0.01) return false;
      continue;
    }
    const s = (low + 0.01 - at) / by;
    const t = (high - 0.01 - at) / by;
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
    if (from >= to) return false;
  }
  return true;
}

/** Shorter by less than this is no shorter. Which of two ways as long as each other it is must not hang on the last decimal. */
const SAME = 1e-6;
// A square root is the same everywhere, which `hypot` need not be.
const far = (a: Point, b: Point): number => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

/**
 * The corners of the shortest way from the gap in the hedge to the henhouse, or null if there is none. Nobody who takes the
 * shortest way turns anywhere but at the corner of something, so those are the only places there are to look at.
 */
export function wayRound(fences: readonly number[]): [x: number, y: number][] | null {
  const blocks = blocksOf(fences);
  const at: Point[] = [{ x: IN, y: GAP_Y }, { x: HOME, y: DOOR_Y }];
  for (const { x0, y0, x1, y1 } of blocks)
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
      if (x < EDGE.x0 || x > EDGE.x1 || y < EDGE.y0 || y > EDGE.y1) continue;
      if (!blocks.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)) at.push({ x, y });
    }
  const long = at.map((_, i) => (i ? Infinity : 0));
  const from = at.map(() => -1);
  const done = at.map(() => false);
  for (;;) {
    let i = -1;
    for (let n = 0; n < at.length; n++) if (!done[n] && long[n] < Infinity && (i < 0 || long[n] < long[i])) i = n;
    if (i < 0) return null;
    if (i === 1) break;
    done[i] = true;
    for (let n = 1; n < at.length; n++) {
      const by = long[i] + far(at[i], at[n]);
      if (done[n] || by >= long[n] - SAME || blocks.some((b) => goesThrough(b, at[i], at[n]))) continue;
      long[n] = by;
      from[n] = i;
    }
  }
  const way: [number, number][] = [[40, DOOR_Y]];
  for (let i = 1; i >= 0; i = from[i]) way.push([at[i].x, at[i].y]);
  way.push([1070, GAP_Y]);
  return way.reverse();
}

/** The path there would be with these fences up, or null if they leave no way through. */
export function pathRound(fences: readonly number[]): Path | null {
  const way = wayRound(fences);
  return way && layPath(way);
}

/** The lane on the ground, and the one for whatever flies. */
const GROUND = 0;
const AIR = 1;

const yardWith = (way: [number, number][]): Yard => ({
  name: "Open field",
  grade: "Medium",
  time: "day",
  corn: 360,
  eggs: 20,
  blurb: "No path. Your fences make one.",
  lanes: [way, [[1070, GAP_Y], [40, DOOR_Y]]],
  air: AIR,
  ponds: [POND],
  bales: [],
  mud: [],
  scarecrow: { x: 760, y: 420 },
});

/** The most yards there are at once. Only the one on the screen is ever needed, and the one in the picture on the title. */
const MOST = 40;
/** The number each lot of fences goes by, the one used last at the end. */
const known = new Map<string, number>();
const layouts = new Map<number, readonly number[]>();

/** The number of the yard with these fences up, or null if they leave no way through. */
export function fieldWith(fences: readonly number[]): number | null {
  const all = tidy([...fences]);
  const key = all.join();
  let map = known.get(key);
  if (map === undefined) {
    const way = wayRound(all);
    if (!way) return null;
    map = -1 - known.size;
    if (known.size >= MOST) {
      const [oldest, old] = known.entries().next().value!;
      known.delete(oldest);
      forgetYard((map = old));
    }
    putYard(map, yardWith(way));
    layouts.set(map, all);
  }
  known.delete(key);
  known.set(key, map);
  return map;
}

/** The fences that are up in a yard. */
export const fencesIn = (map: number): readonly number[] => layouts.get(map) ?? [];

/** How near the middle of the path a bird on the grass can stand, how near the ends of it one who stands on it can, and how near each other those can. */
const BESIDE = PATH_HALF + 13;
const FROM_HEDGE = 150;
const FROM_DOOR = 110;
const ELBOWS = 40;

/** Where a bird would be with another path in the field: where she is, if that is clear of it, or for one who stands on it, the nearest place along it that is free. Null if there is nowhere. */
export function seatOn(path: Path, b: Pick<Bird, "kind" | "x" | "y" | "lane" | "d">, taken: readonly Point[]): Pick<Bird, "x" | "y" | "lane" | "d"> | null {
  const { ground } = FLOCK[b.kind];
  const { gap, d } = nearestOn(path, b.x, b.y);
  if (ground !== "path") return ground === "water" || gap >= BESIDE ? { x: b.x, y: b.y, lane: b.lane, d: b.d } : null;
  const last = path.length - FROM_DOOR;
  for (let off = 0; off <= path.length; off += 4)
    for (const way of off ? [-off, off] : [0]) {
      const at = Math.max(FROM_HEDGE, Math.min(last, d + way));
      const { x, y } = pointAt(path, at);
      if (!taken.some((o) => Math.hypot(o.x - x, o.y - y) < ELBOWS)) return { x, y, lane: GROUND, d: at };
    }
  return null;
}

/** Where a bird who has been sold would be if she came back now: her own place, unless the path has moved. */
export const seatNow = (g: Game, b: Bird) =>
  isField(g.map) ? seatOn(pathOf(g.map), b, g.towers.filter((t) => FLOCK[t.kind].ground === "path")) : { x: b.x, y: b.y, lane: b.lane, d: b.d };
