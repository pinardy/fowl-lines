import type { Cart, Game, Point, Raider } from "./types";
import { puzzleOf } from "./puzzles";
import { HZ } from "./rounds";
import { STEP, YARDS, pathsOf } from "./yards";

// The railway: where the line runs, where it crosses a path, and the timetable. The line is as straight as a ruler, out of
// a tunnel at the top of the yard and away at the bottom. Places on it go by how far they are from the tunnel's mouth.
//
// All there is to save is `g.train`, which is how far round the timetable it is. That goes round by itself while there is a
// round out, however many that is, so sending another one early makes no odds to the train. What it does to raiders is in train.ts.

/** How fast it goes, in units a second, and how long it is from one end to the other. */
export const PACE = 290;
export const LONG = 292;
/** The time from one train to the next, and from the start of a round until the first is out of its tunnel. */
export const EVERY = 15 * HZ;
export const DUE = Math.round(10.6 * HZ);
/** How long before it gets to a crossing the first of the lamps there comes on, and the gates come down. It whistles with the first. */
export const LAMPS = 4.5 * HZ;
export const GATES = 3 * HZ;
/** How near the middle of the line nobody can stand, for half a train and half a bird. */
const CLEAR = 38;
/** The same round the mouth of the tunnel, for the bank it goes into. */
const BANK = 66;

/** The line: where it begins, which way it goes, and how far. */
export interface Line extends Point {
  dx: number;
  dy: number;
  long: number;
}

const lines = new Map<number, Line | null>();
export function lineOf(map: number): Line | null {
  let line = lines.get(map);
  if (line !== undefined) return line;
  const { rails } = YARDS[map];
  if (rails) {
    const [a, b] = rails;
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    line = { x: a.x, y: a.y, dx: (b.x - a.x) / long, dy: (b.y - a.y) / long, long };
  } else line = null;
  lines.set(map, line);
  return line;
}

/** The place so far along a line. */
export const alongLine = (line: Line, s: number): Point => ({ x: line.x + line.dx * s, y: line.y + line.dy * s });
/** How far along a line a place is, and how far to the side of it. */
export const fromLine = (line: Line, { x, y }: Point): { s: number; off: number } => ({
  s: (x - line.x) * line.dx + (y - line.y) * line.dy,
  off: (x - line.x) * line.dy - (y - line.y) * line.dx,
});

/** Where a path goes over the line: how far along both of them that is. */
export interface Crossing extends Point {
  lane: number;
  d: number;
  s: number;
}

const crossings = new Map<number, readonly Crossing[]>();
/** The level crossings, from the tunnel down. */
export function crossingsOf(map: number): readonly Crossing[] {
  let all = crossings.get(map);
  if (all) return all;
  const line = lineOf(map);
  const found: Crossing[] = [];
  if (line)
    pathsOf(map).forEach(({ xs, ys, n }, lane) => {
      for (let i = 1; i < n; i++) {
        const a = fromLine(line, { x: xs[i - 1], y: ys[i - 1] });
        const b = fromLine(line, { x: xs[i], y: ys[i] });
        if (a.off < 0 === b.off < 0 || a.s < 0 || a.s > line.long) continue;
        const part = a.off / (a.off - b.off);
        const s = a.s + (b.s - a.s) * part;
        found.push({ lane, d: (i - 1 + part) * STEP, s, ...alongLine(line, s) });
      }
    });
  crossings.set(map, (all = found.sort((a, b) => a.s - b.s)));
  return all;
}

/** Whether a place is too near the line to stand, or on the bank the tunnel goes into. */
export function onRails(map: number, x: number, y: number): boolean {
  const line = lineOf(map);
  if (!line) return false;
  const { s, off } = fromLine(line, { x, y });
  return Math.abs(off) < CLEAR || (s < 0 ? Math.abs(off) < BANK * 1.4 : Math.hypot(x - line.x, y - line.y) < BANK);
}

/** How near a crossing a bird on the path is put right beside it, and how far from the middle of it that is. Whoever is stopped by a Tom there is stopped on the line. */
const NEARLY = 72;
const BESIDE = 50;
/** Where on a path a bird for the path ends up: where she was put, unless that was on a crossing or as good as. Then it is just past it, or just short of it. */
export function besideCrossing(map: number, lane: number, d: number): number {
  const at = crossingsOf(map).find((c) => c.lane === lane && Math.abs(c.d - d) < NEARLY);
  return at ? at.d + (d < at.d - 8 ? -BESIDE : BESIDE) : d;
}

/** Ticks it takes a train to go so far. */
const ticksFor = (far: number): number => (far / PACE) * HZ;
/** Ticks from when it gets somewhere until the last of it is well by. */
export const BY = ticksFor(LONG + 20);
/** The tick of the timetable at which the last of it is out of the yard. */
export const goneAt = (line: Line): number => DUE + ticksFor(line.long + LONG);

/** How far along the line the front of the train is, or null if there is none in the yard. */
export function frontOf(g: Pick<Game, "map" | "train">): number | null {
  const line = lineOf(g.map);
  return line && g.train >= DUE && g.train <= goneAt(line) ? ((g.train - DUE) / HZ) * PACE : null;
}

/** Ticks until the front of a train is so far along the line. Less than nothing while the rest of it goes by, and after that it is the next train's. */
export function dueAt(g: Pick<Game, "train">, s: number): number {
  const left = DUE + ticksFor(s) - g.train;
  return left < -BY ? left + EVERY : left;
}

/** Moves the timetable on. Between rounds nobody sends a train out, but one that has whistled already goes through. In a puzzle they may never stop. */
export function tickTimetable(g: Game) {
  const line = lineOf(g.map);
  if (!line) return;
  const idle = g.phase !== "wave" && !puzzleOf(g)?.trains && (g.train < DUE + ticksFor(crossingsOf(g.map)[0]?.s ?? 0) - LAMPS || g.train > goneAt(line) + 40);
  g.train = idle || g.train + 1 >= EVERY ? 0 : g.train + 1;
}

/** How far short of a crossing the corn cart pulls up, and how long before a train. It is slow, and slower with somebody hanging off it. */
const PULLS_UP = 60;
const CAREFUL = 7 * HZ;
/** Whether the corn cart is stopped at a crossing until the train has gone by. */
export const waitsForTrain = (g: Game, cart: Pick<Cart, "lane" | "d">): boolean =>
  crossingsOf(g.map).some((c) => c.lane === cart.lane && c.d - cart.d <= PULLS_UP && c.d - cart.d > PULLS_UP - 8 && dueAt(g, c.s) < CAREFUL);

/** What `off` says of Stoker while he waits in the tunnel for the line to be clear, where nobody can get at him (see stoker.ts). */
export const WAITING = 1;
export const inTunnel = (r: Pick<Raider, "kind" | "off">): boolean => r.kind === "stoker" && r.off === WAITING;
