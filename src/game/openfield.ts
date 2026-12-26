import type { Bird, Game, KitId, Laid, Mud, Path, Point, Pond, Wicket, Yard } from "./types";
import { FLOCK } from "./flock";
import { AIR, BACK_WAY, OPEN_WAY, SHUT_WAY, byGate, partWays } from "./twoways";
import { BIRD_ROOM, PATH_HALF, STEP, YARDS, forgetYard, isField, layPath, nearestOn, pathsOf, pointAt, putYard } from "./yards";

// The open field: a meadow with no path but the one the raiders tread, which is the shortest way there is round whatever
// fences are up. What the player does with the fences is in fencing.ts, and with whatever else there is to put down in kit.ts.
//
// A game only keeps which fences are up, by their numbers, and what else is there. Everything else comes from those, and always the same: the way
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

/** Every pond is as big as this, in the middle of a square. There is one that is always there. */
const WET = { rx: 52, ry: 42 };
const squareAt = (col: number, row: number): Point => ({ x: LEFT + ACROSS * (col + 0.5), y: TOP + DOWN * (row + 0.5) });
const POND: Pond = { ...squareAt(3, 2), ...WET };
/** And off the pond by this. */
const DRY = 36;

/** A post, by which it is across and down. */
export type Post = readonly [col: number, row: number];
export const postAt = ([col, row]: Post): Point => ({ x: LEFT + col * ACROSS, y: TOP + row * DOWN });

// A fence's number: first the ones that go across, a row at a time, and then the ones that go down. None goes along the edge.
const FLAT = COLS * (ROWS - 1);
export const FENCES = FLAT + (COLS - 1) * ROWS;

/** Whether a fence goes across the yard, and not down it. */
export const isFlat = (id: number): boolean => id < FLAT;

/** The two posts a fence is between, the left or the upper one first. */
export function endsOf(id: number): readonly [Post, Post] {
  if (isFlat(id)) {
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

/** Everything there is to put down besides fences, in the order they come. */
export const KIT: readonly KitId[] = ["pond", "mud", "hay", "gate"];
/** How far from the middle of a patch of mud the path is still muddy. */
export const MUDDY = 60;

/** Where something would go if it were put down here: a pond in the middle of a square, and a gate in the place of a fence. The rest go anywhere. */
export function settleOn(kind: KitId, at: Point): Laid {
  if (kind === "pond") return { kind, ...squareAt(...([Math.floor((at.x - LEFT) / ACROSS), Math.floor((at.y - TOP) / DOWN)].map((n, i) => Math.max(0, Math.min([COLS, ROWS][i] - 1, n))) as [number, number])) };
  if (kind !== "gate") return { kind, x: at.x, y: at.y };
  const [a, b] = endsOf(nearestFence(at)).map(postAt);
  return { kind, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** The place among the fences that a gate has, or -1 if there is none. */
export const gateIn = (kit: readonly Laid[]): number => {
  const gate = kit.find((k) => k.kind === "gate");
  return gate ? nearestFence(gate) : -1;
};

/** What there can be out of a list of things put down, in an order of its own, with only one gate and nothing on top of anything of its kind. */
export function tidyKit(kit: unknown): Laid[] {
  if (!Array.isArray(kit)) return [];
  const out: Laid[] = [];
  for (const k of kit) {
    if (!k || !KIT.includes(k.kind) || !Number.isFinite(k.x) || !Number.isFinite(k.y)) continue;
    const at = settleOn(k.kind, k);
    if (k.kind === "pond" && at.x === POND.x && at.y === POND.y) continue;
    if (!out.some((o) => o.kind === k.kind && (k.kind === "gate" || (o.x === at.x && o.y === at.y)))) out.push(at);
  }
  return out.sort((a, b) => KIT.indexOf(a.kind) - KIT.indexOf(b.kind) || a.x - b.x || a.y - b.y);
}

export const pondsWith = (kit: readonly Laid[]): Pond[] => [POND, ...kit.filter((k) => k.kind === "pond").map(({ x, y }) => ({ x, y, ...WET }))];

/** Somewhere the middle of the path cannot go. */
interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** What is in the way: each straight run of fences as one block, with room round it, and the ponds. */
function blocksOf(fences: readonly number[], kit: readonly Laid[]): Block[] {
  const up = new Set(fences);
  const out: Block[] = pondsWith(kit).map(({ x, y, rx, ry }) => ({ x0: x - rx - DRY, y0: y - ry - DRY, x1: x + rx + DRY, y1: y + ry + DRY }));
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
function wayRound(fences: readonly number[], kit: readonly Laid[] = []): [x: number, y: number][] | null {
  const blocks = blocksOf(fences, kit);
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

/** The path there would be with these fences up, or null if they leave no way through. A gate among the rest is no more than a gap. */
export function pathRound(fences: readonly number[], kit: readonly Laid[] = []): Path | null {
  const way = wayRound(fences, kit);
  return way && layPath(way);
}

/** The last few that were worked out, as a finger that is making up its mind asks for the same ones over and over. */
const asked = new Map<string, readonly Path[] | null>();
const keyOf = (fences: readonly number[], kit: readonly Laid[]): string => `${fences.join()}|${kit.map((k) => `${k.kind},${k.x},${k.y}`).join(";")}`;

/** The ways there would be on the ground: with the gate shut and then with it open, if there is one. Null if there is no way with it shut. */
export function pathsRound(fences: readonly number[], kit: readonly Laid[]): readonly Path[] | null {
  const walls = kit.filter((k) => k.kind === "pond" || k.kind === "gate");
  const key = keyOf(fences, walls);
  let ways = asked.get(key);
  if (ways === undefined) {
    const gate = gateIn(kit);
    const shut = pathRound(gate < 0 ? fences : [...fences, gate], kit);
    ways = shut && (gate < 0 ? [shut] : [shut, pathRound(fences, kit)!]);
    if (asked.size >= 12) asked.clear();
    asked.set(key, ways);
  }
  return ways;
}

/** The stretches of a path that go through mud. It is a patch on the ground, so there can be more than one to a patch. */
function muddyOn(path: Path, lane: number, kit: readonly Laid[]): Mud[] {
  const out: Mud[] = [];
  for (const { kind, x, y } of kit) {
    if (kind !== "mud") continue;
    let from = -1;
    for (let i = 0; i <= path.n; i++) {
      const wet = i < path.n && (path.xs[i] - x) ** 2 + (path.ys[i] - y) ** 2 <= MUDDY ** 2;
      if (wet && from < 0) from = i;
      if (wet || from < 0) continue;
      out.push({ lane, from: from * STEP, to: (i - 1) * STEP });
      from = -1;
    }
  }
  return out;
}

const OVER: [number, number][] = [[1070, GAP_Y], [40, DOOR_Y]];
/** The yard that some fences and the rest make, and its paths, or null if there is no way through. */
function yardWith(fences: readonly number[], kit: readonly Laid[]): [Yard, Path[]] | null {
  const gate = gateIn(kit);
  const way = wayRound(gate < 0 ? fences : [...fences, gate], kit);
  if (!way) return null;
  const yard: Yard = {
    name: "Open field",
    grade: "Medium",
    time: "day",
    corn: 360,
    eggs: 20,
    blurb: "No path. Your fences make one.",
    lanes: [way, OVER],
    air: AIR,
    ponds: pondsWith(kit),
    bales: kit.filter((k) => k.kind === "hay").map(({ x, y }) => ({ x, y })),
    mud: [],
    scarecrow: { x: 760, y: 420 },
  };
  const paths = [layPath(way), layPath(OVER)];
  if (gate >= 0) {
    const [a, b] = endsOf(gate).map(postAt);
    const flat = isFlat(gate);
    const short = wayRound(fences, kit)!;
    const open = layPath(short);
    const parted = partWays(paths[SHUT_WAY], open, { flat }, a, b);
    yard.wicket = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, flat, long: [paths[SHUT_WAY].length, open.length], ways: parted && parted.ways };
    if (parted) {
      // Nobody asks for the corners of these once they are laid.
      yard.lanes.push(short, short);
      paths[OPEN_WAY] = open;
      paths[BACK_WAY] = parted.back;
    }
  }
  yard.mud = paths.flatMap((path, lane) => (lane === AIR ? [] : muddyOn(path, lane, kit)));
  return [yard, paths];
}

/** The most yards there are at once. Only the one on the screen is ever needed, and the one in the picture on the title. */
const MOST = 40;
/** The number each lot of fences and the rest goes by, the one used last at the end. */
const known = new Map<string, number>();
const layouts = new Map<number, { fences: readonly number[]; kit: readonly Laid[] }>();

/** The number of the yard with these fences up and these things put down, or null if they leave no way through. */
export function fieldWith(fences: readonly number[], kit: readonly Laid[] = []): number | null {
  const laid = tidyKit([...kit]);
  const all = tidy([...fences]).filter((id) => id !== gateIn(laid));
  const key = keyOf(all, laid);
  let map = known.get(key);
  if (map === undefined) {
    const made = yardWith(all, laid);
    if (!made) return null;
    map = -1 - known.size;
    if (known.size >= MOST) {
      const [oldest, old] = known.entries().next().value!;
      known.delete(oldest);
      forgetYard((map = old));
    }
    putYard(map, ...made);
    layouts.set(map, { fences: all, kit: laid });
  }
  known.delete(key);
  known.set(key, map);
  return map;
}

/** The fences that are up in a yard, and what else has been put down in it. */
export const fencesIn = (map: number): readonly number[] => layouts.get(map)?.fences ?? [];
export const kitIn = (map: number): readonly Laid[] => layouts.get(map)?.kit ?? [];

/** How near the middle of the path a bird on the grass can stand, how near the ends of it one who stands on it can, and how near each other those can. */
const BESIDE = PATH_HALF + 13;
export const FROM_HEDGE = 150;
export const FROM_DOOR = 110;
const ELBOWS = 40;

/** What a field is made of, as far as anybody standing in it is concerned: the ways on the ground, the shut one first, and the rest of it. */
export interface Lie {
  ways: readonly Path[];
  ponds: readonly Pond[];
  bales: readonly Point[];
  gate?: Pick<Wicket, "x" | "y" | "flat">;
}

const lieOf = (map: number): Lie => {
  const { ponds, bales, wicket } = YARDS[map];
  const [shut, , open] = pathsOf(map);
  return { ways: open ? [shut, open] : [shut], ponds, bales, gate: wicket };
};
/** The same for one that nobody has laid out yet. */
export function lieWith(ways: readonly Path[], kit: readonly Laid[]): Lie {
  const id = gateIn(kit);
  return { ways, ponds: pondsWith(kit), bales: kit.filter((k) => k.kind === "hay"), gate: id < 0 ? undefined : { ...settleOn("gate", kit.find((k) => k.kind === "gate")!), flat: isFlat(id) } };
}

/** The nearest of the ways to a place, how far off it is, and how far along. */
export function nearestWay(ways: readonly Path[], { x, y }: Point) {
  return ways.map((path, i) => ({ path, lane: i ? OPEN_WAY : SHUT_WAY, ...nearestOn(path, x, y) })).reduce((a, b) => (b.gap < a.gap ? b : a));
}

/** Whether a place is in one of some ponds, or this near the edge of it. */
export const inWet = (ponds: readonly Pond[], { x, y }: Point, edge: number): boolean => ponds.some((p) => ((x - p.x) / (p.rx + edge)) ** 2 + ((y - p.y) / (p.ry + edge * 0.8)) ** 2 <= 1);

/** The nearest place along the ways, either way from where something is, that is this far from all of what is there already, and not by the gate. */
export function alongWays({ ways, gate }: Lie, at: Point, taken: readonly Point[], apart: number): Pick<Bird, "x" | "y" | "lane" | "d"> | null {
  const { path, lane, d } = nearestWay(ways, at);
  const last = path.length - FROM_DOOR;
  for (let off = 0; off <= path.length; off += 4)
    for (const way of off ? [-off, off] : [0]) {
      const to = Math.max(FROM_HEDGE, Math.min(last, d + way));
      const { x, y } = pointAt(path, to);
      if (!byGate(gate, { x, y }) && !taken.some((o) => Math.hypot(o.x - x, o.y - y) < apart)) return { x, y, lane, d: to };
    }
  return null;
}

/** Where a bird would be with the field laid out another way: where she is, if she could stand there, or for one who stands on the path, the nearest place along it that is free. Null if there is nowhere. */
export function seatOn(lie: Lie, b: Pick<Bird, "kind" | "x" | "y" | "lane" | "d">, taken: readonly Point[]): Pick<Bird, "x" | "y" | "lane" | "d"> | null {
  const { ground } = FLOCK[b.kind];
  const { ways, ponds, bales, gate } = lie;
  if (ground === "path") return alongWays(lie, b, taken, ELBOWS);
  const { gap } = nearestWay(ways, b);
  // On a bale is one thing, and half on it is another.
  const halfUp = bales.some((bale) => Math.hypot(bale.x - b.x, bale.y - b.y) < BIRD_ROOM * 2 && Math.hypot(bale.x - b.x, bale.y - b.y) > 1);
  const ok = ground === "water" ? inWet(ponds, b, -16) : gap >= BESIDE && !inWet(ponds, b, 9) && !byGate(gate, b) && !halfUp;
  return ok ? { x: b.x, y: b.y, lane: b.lane, d: b.d } : null;
}

/** Where a bird who has been sold would be if she came back now: her own place, unless the path has moved. */
export const seatNow = (g: Game, b: Bird) =>
  isField(g.map) ? seatOn(lieOf(g.map), b, g.towers.filter((t) => FLOCK[t.kind].ground === "path")) : { x: b.x, y: b.y, lane: b.lane, d: b.d };
