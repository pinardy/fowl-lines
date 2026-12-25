import type { Bird, Game, Point, Pond, Raider } from "./types";
import { isShowGround } from "./rush";
import { burrowOf } from "./burrows";
import { swimsTo } from "./sea";
import { STEP, YARDS, pathOf, pointAt } from "./yards";

// The two bosses who leave the path: the heron, who wades straight over a pond, and the moth, who flies at lanterns. What
// they are up to is in heron.ts and moth.ts. This is only where that puts them, for whoever has to find them there. A ferret
// down a burrow (ferret.ts) goes straight from one end to the other, the way the heron does.
//
// While one is off the path, `off` on it is not 0 and nothing on the path matters to it: no mud, no Tom, no Shelly. Its
// `d` still says how far it has come, so everybody who goes by that (who is in front, being pushed back) can go on doing so.

/** The heron: in the pond, or on the grass either side of it. */
export const WADING = 1;
/** The moth: on her way to a lantern, at it, and on her way back to where she left the path. */
export const TO_LAMP = 1;
export const AT_LAMP = 2;
export const GOING_BACK = 3;

/** The straight way over a pond. */
export interface Crossing {
  pond: Pond;
  from: Point;
  to: Point;
  /** How far along the path he leaves it, and how far along he is back on it. */
  leaves: number;
  lands: number;
  /** How far it is across. */
  long: number;
}

/** He does not get his feet wet to save less than this. */
const WORTH_IT = 200;
const crossings = new Map<string, Crossing | null>();

/** The way over a pond that cuts off the most of a path, straight across the middle of it, or null if there is none to speak of. */
export function crossingOf(map: number, lane: number): Crossing | null {
  const key = `${map}:${lane}`;
  const had = crossings.get(key);
  if (had !== undefined) return had;
  const { xs, ys, n } = pathOf(map, lane);
  let best: Crossing | null = null;
  let most = WORTH_IT;
  for (const pond of YARDS[map].ponds) {
    // Wherever the path goes by level with the middle of it.
    const level: number[] = [];
    for (let i = 1; i < n; i++) if (ys[i - 1] < pond.y !== ys[i] < pond.y) level.push(i);
    for (const a of level)
      for (const b of level) {
        const long = Math.abs(xs[b] - xs[a]);
        if (b <= a || (xs[a] - pond.x) * (xs[b] - pond.x) >= 0 || (b - a) * STEP - long <= most) continue;
        // On the Show Ground, not from so far off that there is another bit of path to go over first.
        if (isShowGround(map) && level.some((i) => (xs[i] - xs[a]) * (xs[i] - xs[b]) < 0)) continue;
        most = (b - a) * STEP - long;
        best = { pond, from: { x: xs[a], y: ys[a] }, to: { x: xs[b], y: ys[b] }, leaves: a * STEP, lands: b * STEP, long };
      }
  }
  crossings.set(key, best);
  return best;
}

/** How far along he counts as being when he steps off the path: as far from the henhouse as he then is, so the short way is a jump forward. */
export const startOf = (c: Pick<Crossing, "lands" | "long">): number => c.lands - c.long;

/** Where on the way across he is, given how far along he counts as being. */
function onCrossing(c: Omit<Crossing, "pond">, d: number): Point {
  const t = Math.max(0, Math.min(1, (d - startOf(c)) / c.long));
  return { x: c.from.x + (c.to.x - c.from.x) * t, y: c.from.y + (c.to.y - c.from.y) * t };
}

/** The straight way that somebody who is off the path is taking, if it is one of those. */
const shortWay = (g: Game, r: Raider): Omit<Crossing, "pond"> | false | null => (r.kind === "heron" ? crossingOf(g.map, r.lane) : r.kind === "ferret" && burrowOf(g.map, r.lane));

/** Whether somebody is up in the air who does not live there. */
export const hasTakenOff = (r: Raider): boolean => (r.kind === "moth" && r.off > 0) || r.soars;

/** The lantern the moth has her eye on, if it is still there. */
export const lampOf = (g: Game, r: Raider): Bird | undefined => g.towers.find((b) => b.id === r.lamp);

/** Where the moth is flying to, or Barnacle making for. */
function goalOf(g: Game, r: Raider): Point {
  if (r.kind === "barnacle") return swimsTo(g.map, r);
  const lamp = r.off === GOING_BACK ? undefined : lampOf(g, r);
  return lamp ? { x: lamp.x, y: lamp.y } : pointAt(pathOf(g.map, r.lane), r.d);
}

/** Where somebody who is off the path will be in so many ticks, or was so many ago. For anybody at all, ask `placeIn` in scarecrow.ts. */
export function strayIn(g: Game, r: Raider, ticks: number): Point {
  const far = r.v * ticks;
  const over = shortWay(g, r);
  if (over) return onCrossing(over, r.d + far);
  const to = goalOf(g, r);
  const left = Math.hypot(to.x - r.x, to.y - r.y);
  if (left <= Math.max(far, 0.01)) return to;
  return { x: r.x + ((to.x - r.x) / left) * far, y: r.y + ((to.y - r.y) / left) * far };
}

/** Moves somebody who is off the path. The heron is no further back than where he stepped off it, however he is pushed. */
export function stray(g: Game, r: Raider, v: number) {
  const over = shortWay(g, r);
  r.v = v;
  r.stride += v * 0.3;
  const { x } = r;
  const to = strayIn(g, r, 1);
  if (over) r.d = Math.max(startOf(over), r.d + v);
  r.x = to.x;
  r.y = to.y;
  if (Math.abs(r.x - x) > 0.1) r.face = r.x > x ? 1 : -1;
  if (!over || r.d < over.lands) return;
  r.off = 0;
  if (r.kind === "ferret") g.events.push({ t: "surfaced", x: r.x, y: r.y });
}

/** Whether the moth has got to where she was flying to, or Barnacle to where he was going. */
export function isThere(g: Game, r: Raider): boolean {
  const to = goalOf(g, r);
  return Math.hypot(to.x - r.x, to.y - r.y) < 0.5;
}

/** Whether a place is in a pond, far enough out to be up to somebody's knees. */
export const inPond = (map: number, { x, y }: Point): boolean => YARDS[map].ponds.some((p) => ((x - p.x) / (p.rx - 10)) ** 2 + ((y - p.y) / (p.ry - 8)) ** 2 < 1);
