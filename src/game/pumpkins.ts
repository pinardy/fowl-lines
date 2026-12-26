import type { Bird, Game, Point, Pumpkin, Raider, Stats } from "./types";
import { isOutOfBounds } from "./aim";
import { hurt, shove, stun } from "./blows";
import { between } from "./fork";
import { underfoot } from "./frost";
import { tipOver } from "./hedgehog";
import { RAIDERS } from "./raiders";
import { LONG, frontOf, fromLine, lineOf } from "./railway";
import { WADE, isUp, isWading } from "./river";
import { HZ } from "./rounds";
import { isFlying, isUnder } from "./state";
import { STEP, YARDS, isAir, isLoft, nearestOn, pathOf, pathsOf, pointAt } from "./yards";

// Hector's pumpkins. One goes from where he stands on to the nearest place on the path, and then down it, away from the
// henhouse, into everybody who is coming up. It goes through the lot of them, and hits each of them once. How far depends on
// him, but a pumpkin will not turn a corner until it has been taught to: where the path has turned too far from the way the
// pumpkin set out, it is off the path and in bits. So he is worth most behind a long straight.
//
// Only somebody with their feet on the path is hit. What is in the air, up on a beam or under the ground is not, and Tom,
// the corn cart and the scarecrow are on the same side, and it goes round them.

/** The furthest from the middle of a path he can stand and still get a pumpkin on to it. */
export const LOB = 96;
/** Half a pumpkin, and half a whopper. */
const SMALL = 15;
const HUGE = 27;
/** The ticks it takes to get from him to the path. */
const ON_TO = 16;
/** How far the path can turn before a pumpkin leaves it: the cosine of 38 degrees. The way it sets out is measured over a little of the path. */
const CORNER = 0.79;
const SETS_OUT = 24;
/** How near the hedge one can get. */
const HEDGE = 6;
/** He does not waste one on somebody at the far end of the run, unless there are this many on it. */
const NEARER = 0.7;
const PLENTY = 3;
/** Pace on ice, and in mud and snow. In a flood it floats, and is held up as much as anybody. */
const SLIDES = 1.4;
const SQUELCH = 0.65;
/** Half as wide as a train is, near enough. */
const SQUASHED = 26;

/** His trick: how much harder it hits, how long they lie there, and how much faster it goes. */
export const WHOPPER = { dmg: 4, stun: 2, speed: 1.3 };

/** A stretch of a path a pumpkin would roll down: which path, where it starts, and how far it gets. */
export interface Run {
  lane: number;
  d: number;
  far: number;
}

/** How far a pumpkin gets down a path from a place on it. */
function farFrom(map: number, lane: number, d: number, range: number, bends: boolean): number {
  const path = pathOf(map, lane);
  const most = Math.max(0, Math.min(range, d - HEDGE));
  if (bends) return most;
  const from = pointAt(path, d);
  const to = pointAt(path, Math.max(0, d - SETS_OUT));
  const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const [dx, dy] = [(to.x - from.x) / long, (to.y - from.y) / long];
  for (let gone = SETS_OUT; gone < most; gone += STEP) {
    const at = pointAt(path, d - gone);
    if (-(at.dx * dx + at.dy * dy) < CORNER) return gone;
  }
  return most;
}

/** The runs there are from a place, one for each path he can get a pumpkin on to. Where two of those are one path all the way, that is only one. */
export function runsFrom(map: number, { x, y }: Point, s: Pick<Stats, "range" | "bends">): Run[] {
  const all: Run[] = [];
  pathsOf(map).forEach((path, lane) => {
    if (isLoft(map, lane) || isAir(map, lane)) return;
    const { gap, d } = nearestOn(path, x, y);
    if (gap > LOB) return;
    const run = { lane, d, far: farFrom(map, lane, d, s.range, s.bends > 0) };
    const start = pointAt(path, d);
    const end = pointAt(path, d - run.far);
    const same = (o: Run): boolean => {
      const other = pathOf(map, o.lane);
      const [a, b] = [pointAt(other, o.d), pointAt(other, o.d - o.far)];
      return Math.hypot(a.x - start.x, a.y - start.y) < STEP * 2 && Math.hypot(b.x - end.x, b.y - end.y) < STEP * 2;
    };
    if (run.far > SETS_OUT && !all.some(same)) all.push(run);
  });
  return all;
}

/** Whether a pumpkin would do anything to a raider at all. */
const isInTheWay = (g: Game, r: Raider): boolean => r.hp > 0 && !r.off && !r.leap && !isFlying(g, r) && !isUnder(g, r);

/** How far down a run each raider on it is. */
const alongRun = (g: Game, run: Run): number[] =>
  // Somebody who has gone aside, for a bale or a bed, is not on the path to be hit.
  g.raiders.filter((r) => isInTheWay(g, r) && !r.hen && r.astray < 0.5 && !isOutOfBounds(r)).flatMap((r) => {
    const back = -between(g.map, run, r);
    return back >= -SMALL && back <= run.far ? [back] : [];
  });

/** The run with the most raiders on it, if there is one worth a pumpkin. `eager` is for when anybody will do. */
export function bestRun(g: Game, b: Bird, eager: boolean = false): Run | null {
  let best: Run | null = null;
  let most = 0;
  for (const run of runsFrom(g.map, b, b.s)) {
    const them = alongRun(g, run);
    if (them.length <= most || (!eager && them.length < PLENTY && Math.min(...them) > run.far * NEARER)) continue;
    most = them.length;
    best = run;
  }
  return best;
}

/** Sets one rolling. */
export function roll(g: Game, b: Bird, run: Run, s: Stats, big: boolean) {
  const at = pointAt(pathOf(g.map, run.lane), run.d);
  g.pumpkins.push({
    id: g.nextId++,
    from: b.id,
    lane: run.lane,
    d: run.d,
    way: -1,
    left: run.far,
    came: 0,
    ox: b.x - at.x,
    oy: b.y - at.y,
    t: 0,
    spin: 0,
    big,
    hit: [],
    x: b.x,
    y: b.y,
    s: { ...s },
  });
  if (Math.abs(at.dx) > 0.35) b.face = at.dx > 0 ? -1 : 1;
  b.act = 0;
  g.events.push({ t: "roll", x: b.x, y: b.y, big });
}

/** Hector's turn. */
export function runHector(g: Game, b: Bird, pace: number) {
  if ((b.cd -= pace) > 0) return;
  b.cd = 0;
  const run = bestRun(g, b);
  if (!run) return;
  roll(g, b, run, b.s, false);
  b.cd = Math.round(b.s.every * HZ);
}

/** His trick: a huge one, which goes round every corner there is, all the way to the hedge. False if there is nobody for it to meet. */
export function whopper(g: Game, b: Bird): boolean {
  const s = { ...b.s, range: 1e5, bends: 1, again: 0, dmg: b.s.dmg * WHOPPER.dmg, stun: WHOPPER.stun, speed: b.s.speed * WHOPPER.speed };
  const run = bestRun(g, { ...b, s }, true);
  if (run) roll(g, b, run, s, true);
  return !!run;
}

/** How fast the ground lets one go. */
function paceOn(g: Game, { lane, d }: Pumpkin): number {
  const under = underfoot(g, lane, d);
  if (under === "ice") return SLIDES;
  if (under === "snow" || YARDS[g.map].mud.some((m) => m.lane === lane && d >= m.from && d <= m.to)) return SQUELCH;
  return isUp(g) && isWading(g.map, { lane, d }) ? 1 - WADE : 1;
}

/** Whether a train is going over it. */
function underTrain(g: Game, p: Point): boolean {
  const line = lineOf(g.map);
  const front = frontOf(g);
  if (!line || front === null) return false;
  const { s, off } = fromLine(line, p);
  return s <= front && s >= front - LONG && Math.abs(off) < SQUASHED;
}

function bowl(g: Game, p: Pumpkin) {
  const half = p.big ? HUGE : SMALL;
  for (const r of g.raiders) {
    if (p.hit.includes(r.id) || !isInTheWay(g, r) || Math.hypot(r.x - p.x, r.y - p.y) > half + RAIDERS[r.kind].girth * 0.5) continue;
    p.hit.push(r.id);
    tipOver(g, r);
    if (p.s.knock) shove(g, r, p.s.knock);
    stun(g, r, p.s.stun);
    hurt(g, r, p.s.dmg, { bucket: p.s.bucket, from: p.from });
    g.events.push({ t: "bowl", x: r.x, y: r.y - 10, big: p.big });
  }
}

/** Rolls every pumpkin on by a tick. */
export function rollPumpkins(g: Game) {
  if (!g.pumpkins.length) return;
  for (const p of g.pumpkins) {
    const v = Math.min(p.left, (p.s.speed / HZ) * paceOn(g, p));
    p.left -= v;
    p.came += v;
    p.d += v * p.way;
    p.t++;
    const at = pointAt(pathOf(g.map, p.lane), p.d);
    p.spin += (v / (p.big ? HUGE : SMALL)) * (at.dx * p.way < 0 ? -1 : 1);
    // It comes in from the side, and is on the path before long.
    const aside = Math.max(0, 1 - p.t / ON_TO);
    p.x = at.x + p.ox * aside;
    p.y = at.y + p.oy * aside;
    bowl(g, p);
    if (underTrain(g, p)) {
      p.left = 0;
      p.s.again = 0;
    }
    if (p.left > 0) continue;
    if (p.s.again && p.way < 0) {
      // Back the way it came, to where it started, and nobody is let off for having been hit already.
      p.way = 1;
      p.left = p.came;
      p.hit = [];
    } else g.events.push({ t: "splat", x: p.x, y: p.y, big: p.big });
  }
  g.pumpkins = g.pumpkins.filter((p) => p.left > 0);
}
