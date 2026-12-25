import type { Path, Point, Raider } from "./types";
import { isShowGround } from "./rush";
import { PATH_HALF, STEP as GAP, YARDS, layPath, nearestOn, pathOf, pathsOf, pointAt } from "./yards";

// The sea round an island. The land is one closed line, the shore, and everything outside it is water. Raiders come over it
// by boat and get out on one of the beaches, where the yard's `lanes` begin: a different one each round, and later on two at
// once. Which it will be is written down with the yard, so it is the same every time.

/** How far out Puddles can stand: her feet want something under them. Nearer in than `EDGE` she would be on the sand. */
export const SHALLOWS = 66;
/** And how far to the right, or she would be behind the trick buttons. */
const RIGHT = 920;
const EDGE = 14;
/** How far everybody else keeps back from the water. */
const DRY = 9;
/** How far out a boat's way in is kept clear, and how far to either side of it. */
const WAY_IN = 130;
const CLEAR = 46;
/** Gap between the points of the shore, once it has been smoothed. */
const STEP = 6;

export interface Shore {
  xs: Float32Array;
  ys: Float32Array;
  n: number;
}

const shores = new Map<number, Shore | null>();
/** The shore of a yard, rounded off, with its points an even step apart and the first one not said twice. Null inland. */
export function shoreOf(map: number): Shore | null {
  let shore = shores.get(map);
  if (shore !== undefined) return shore;
  const at = YARDS[map].sea?.shore;
  shore = null;
  if (at) {
    const xs: number[] = [];
    const ys: number[] = [];
    const all = at.length;
    for (let i = 0; i < all; i++) {
      const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = [-1, 0, 1, 2].map((k) => at[(i + k + all) % all]);
      const parts = Math.max(1, Math.round(Math.hypot(cx - bx, cy - by) / STEP));
      const bend = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      for (let k = 0; k < parts; k++) {
        xs.push(bend(ax, bx, cx, dx, k / parts));
        ys.push(bend(ay, by, cy, dy, k / parts));
      }
    }
    shore = { xs: Float32Array.from(xs), ys: Float32Array.from(ys), n: xs.length };
  }
  shores.set(map, shore);
  return shore;
}

/** Whether a place is out in the sea. */
export function inSea(map: number, x: number, y: number): boolean {
  const shore = shoreOf(map);
  if (!shore) return false;
  const { xs, ys, n } = shore;
  let dry = false;
  for (let i = 0, j = n - 1; i < n; j = i++) if (ys[i] > y !== ys[j] > y && x < ((xs[j] - xs[i]) * (y - ys[i])) / (ys[j] - ys[i]) + xs[i]) dry = !dry;
  return !dry;
}

/** The nearest place on the shore, and how far off that is. */
function shoreBy(shore: Shore, x: number, y: number): Point & { gap: number } {
  let best = Infinity;
  let at = 0;
  for (let i = 0; i < shore.n; i++) {
    const gap = (shore.xs[i] - x) ** 2 + (shore.ys[i] - y) ** 2;
    if (gap < best) {
      best = gap;
      at = i;
    }
  }
  return { x: shore.xs[at], y: shore.ys[at], gap: Math.sqrt(best) };
}

/** The way out from a beach: where the path begins, at the water's edge, and which way the open sea is from there. */
export function beachOf(map: number, lane: number): Point & { dx: number; dy: number } {
  const { x, y, dx, dy } = pointAt(pathOf(map, lane), 0);
  return { x, y, dx: -dx, dy: -dy };
}

/** Whether a place is where the boats come in. */
const isWayIn = (map: number, x: number, y: number): boolean =>
  pathsOf(map).some((_, lane) => {
    const b = beachOf(map, lane);
    const out = (x - b.x) * b.dx + (y - b.y) * b.dy;
    return out > -PATH_HALF && out < WAY_IN && Math.abs((x - b.x) * b.dy - (y - b.y) * b.dx) < CLEAR;
  });

/** What is wrong with the shallows here for somebody who swims, or "" if nothing is. */
export function whyNotSwim(map: number, x: number, y: number): string | null {
  const shore = shoreOf(map);
  if (!shore || !inSea(map, x, y)) return null;
  const { gap } = shoreBy(shore, x, y);
  if (gap < EDGE) return null;
  if (gap > SHALLOWS || x > RIGHT) return "Too deep out there";
  return isWayIn(map, x, y) ? "The boats land there" : "";
}

/** Whether it is too wet here for anybody who does not swim. */
export function isWashed(map: number, x: number, y: number): boolean {
  const shore = shoreOf(map);
  return !!shore && (inSea(map, x, y) || shoreBy(shore, x, y).gap < DRY);
}

/** The river Barnacle makes do with on the Show Ground, which has no sea, and how far along the path it is that the path goes through it. */
interface Brook {
  course: Path;
  ford: number;
}
const brooks = new Map<number, Brook | null>();
function brookOf(map: number): Brook | null {
  let brook = brooks.get(map);
  if (brook !== undefined) return brook;
  brook = null;
  const { river } = YARDS[map];
  if (river && isShowGround(map)) {
    const course = layPath(river.line);
    const path = pathOf(map);
    const gaps = Array.from(path.xs, (x, i) => nearestOn(course, x, path.ys[i]).gap);
    brook = { course, ford: gaps.indexOf(Math.min(...gaps)) * GAP };
  }
  brooks.set(map, brook);
  return brook;
}
/** As far up and down it as he can be seen in it, and how far above the ford he comes up. */
const SEEN = { from: 110, to: 690 };
const ABOVE = 62;

/** How far along the path he starts again from when he has been in the water: from the beach, or from the ford. Null where there is nowhere to swim. */
export const comesOut = (map: number): number | null => (YARDS[map].sea ? 0 : (brookOf(map)?.ford ?? null));

/** The nearest place in the water to somebody on land, far enough out to go under. Not in behind the henhouse. */
const DEEP = 24;
const WALL = 96;
export function nearestWater(map: number, { x, y }: Point): Point {
  const brook = brookOf(map);
  if (brook) return pointAt(brook.course, nearestOn(brook.course, x, Math.max(SEEN.from, Math.min(SEEN.to, y))).d);
  const { xs, ys, n } = shoreOf(map)!;
  let best = Infinity;
  let to = { x, y };
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i + n - 2) % n, (i + 2) % n];
    const long = Math.hypot(xs[b] - xs[a], ys[b] - ys[a]) || 1;
    const gap = (xs[i] - x) ** 2 + (ys[i] - y) ** 2;
    if (gap >= best || xs[i] < WALL) continue;
    // Straight out from the shore there, whichever side of it that is.
    const [ox, oy] = [((ys[b] - ys[a]) / long) * DEEP, ((xs[a] - xs[b]) / long) * DEEP];
    const side = inSea(map, xs[i] + ox, ys[i] + oy) ? 1 : -1;
    best = gap;
    to = { x: xs[i] + ox * side, y: ys[i] + oy * side };
  }
  return to;
}

/** The ways into a yard that somebody comes by in a round of it. Inland that is all of them, every time. `round` is the yard's own. */
export function waysOpen(map: number, round: number, all: number): readonly number[] {
  const lands = YARDS[map].sea?.lands;
  if (!lands) return Array.from({ length: all }, (_, i) => i);
  if (round <= lands.length) return lands[round - 1];
  // Once the last round is behind you: two at a time, turn about, and now and then every beach at once.
  const past = round - lands.length;
  return past % 4 === 3 ? Array.from({ length: all }, (_, i) => i) : [past % all, (past + 1) % all];
}

// Barnacle swims, and so has to be found in the sea as well (see barnacle.ts and strays.ts). `off` on him is one of these
// while he is not on the path.

/** On his way down to the water, under it, and wading in again somewhere else. */
export const MAKING_OFF = 1;
export const UNDER = 2;
export const WADING_IN = 3;
/** How far off the beach he comes up. */
export const COMES_UP = 58;

/** Whether somebody is under the sea, where nobody can see him. */
export const isDiving = (r: Pick<Raider, "kind" | "off">): boolean => r.kind === "barnacle" && r.off === UNDER;
/** Whether he is up to his waist in it, on his way out. */
export const isWadingIn = (r: Pick<Raider, "kind" | "off">): boolean => r.kind === "barnacle" && r.off === WADING_IN;

/** Where he comes up off a beach. */
export function offing(map: number, lane: number): Point {
  const brook = brookOf(map);
  if (brook) {
    const { x, y } = pointAt(pathOf(map, lane), brook.ford);
    return pointAt(brook.course, nearestOn(brook.course, x, y).d - ABOVE);
  }
  const b = beachOf(map, lane);
  return { x: b.x + b.dx * COMES_UP, y: b.y + b.dy * COMES_UP };
}

/** Where he is making for, while he is off the path. */
export const swimsTo = (map: number, r: Pick<Raider, "lane" | "off" | "d" | "x" | "y">): Point =>
  r.off === MAKING_OFF ? nearestWater(map, pointAt(pathOf(map, r.lane), r.d)) : r.off === UNDER ? { x: r.x, y: r.y } : pointAt(pathOf(map, r.lane), r.d);
