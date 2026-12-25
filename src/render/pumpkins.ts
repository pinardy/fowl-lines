import type { Bird, FlockId, Game, Point, Stats } from "../game/types";
import { FLOCK } from "../game/flock";
import { runsFrom, type Run } from "../game/pumpkins";
import { liftOf } from "../game/ground";
import { statsAt, statsWith } from "../game/restat";
import { HZ } from "../game/rounds";
import { STEP, pathOf, pointAt } from "../game/yards";
import { CREAM } from "../palette";
import { calm } from "./calm";
import type { Pose } from "./chicken";
import { oval } from "./things";
import { drawPumpkin } from "./turkey-wren";

// What there is to see of Hector's work: the pumpkin he has ready, those that are rolling, and the stretch of the path they
// go down, which he has instead of a ring.

type Ctx = CanvasRenderingContext2D;

/** How big they are drawn: from the middle to the side. */
const SMALL = 13;
const BIG = 25;
/** Ticks he takes over a shove. */
export const HEAVE = 30;
/** Half the width of the band on the path. */
const BAND = 19;

/** The way he sends one off: down on his haunches, and then all of him behind it, with his fan thrown wide. */
export function heavePose(base: Pose, act: number): Pose {
  const t = act / HEAVE;
  const push = Math.sin(Math.min(1, t * 1.6) * Math.PI);
  const back = Math.max(0, t - 0.55) / 0.45;
  return { ...base, rot: 0.34 * push - 0.07 * Math.sin(back * Math.PI), bx: 7 * push, by: base.by - 5 * push, hx: 2 + 9 * push, hy: -10 * push, hrot: 0.15 * push, f2x: -8 * push, wing: -0.4 - 1.2 * push, wingExt: 1 + 0.15 * push, tail: 0.18 * push, beak: push, eye: "angry" };
}

/** Before a round's first raiders, and between shoves, he stands with his chest out and his fan up. */
export const strut = (base: Pose, tick: number, id: number): Pose => ({ ...base, tail: calm.matches ? 0 : Math.sin(tick * 0.045 + id) * 0.07 });

/** The next one, on the ground in front of him, as soon as he has got it there. */
export function drawReady(ctx: Ctx, g: Game, b: Bird) {
  const wait = b.s.every * HZ;
  const got = b.cd <= 0 ? 1 : Math.min(1, Math.max(0, 1 - b.cd / wait) * 2.2 - 1.1);
  if (got <= 0) return;
  const z = SMALL * 0.92 * got;
  const x = b.x + b.face * 25;
  const y = b.y - liftOf(g.map, b) + 5;
  oval(ctx, x, y + 1, z * 1.05, z * 0.36, "rgba(20,8,2,0.24)");
  ctx.save();
  ctx.translate(x, y - z * 0.78);
  drawPumpkin(ctx, z, b.face * 0.12);
  ctx.restore();
}

/** Everything that is rolling, to be drawn among whoever is about. */
export const pumpkinThings = (ctx: Ctx, g: Game): { y: number; draw(): void }[] =>
  g.pumpkins.map((p) => ({
    y: p.y + 4,
    draw() {
      const z = p.big ? BIG : SMALL;
      const bounce = Math.abs(Math.sin(p.spin * 1.5)) * z * 0.22;
      oval(ctx, p.x, p.y + z * 0.34, z * 1.05, z * 0.38, "rgba(20,8,2,0.26)");
      ctx.save();
      ctx.translate(p.x, p.y - z * 0.4 - bounce);
      drawPumpkin(ctx, z, p.spin);
      ctx.restore();
    },
  }));

/** The two sides of a stretch of path and the middle of its far end, from `from` to `to` along a run. */
function edges(map: number, run: Run, from: number, to: number): Point[][] {
  const path = pathOf(map, run.lane);
  const sides: Point[][] = [[], []];
  for (let gone = from; ; gone = Math.min(to, gone + STEP * 2)) {
    const at = pointAt(path, run.d - gone);
    sides.forEach((side, i) => {
      const s = i ? BAND : -BAND;
      side.push({ x: at.x - at.dy * s, y: at.y + at.dx * s });
    });
    if (gone >= to) return sides;
  }
}

/** One band down the path, from one place along a run to another, with arrowheads going the way the pumpkin does. */
function drawBand(ctx: Ctx, map: number, run: Run, from: number, tick: number, fill: string, line: string) {
  if (run.far - from < STEP) return;
  const [a, b] = edges(map, run, from, run.far);
  const path = pathOf(map, run.lane);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  a.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  // Round at the far end.
  const end = pointAt(path, run.d - run.far);
  const tip = { x: end.x - end.dx * BAND * 1.1, y: end.y - end.dy * BAND * 1.1 };
  const last = b[b.length - 1];
  ctx.quadraticCurveTo(a[a.length - 1].x - end.dx * BAND, a[a.length - 1].y - end.dy * BAND, tip.x, tip.y);
  ctx.quadraticCurveTo(last.x - end.dx * BAND, last.y - end.dy * BAND, last.x, last.y);
  for (const p of [...b].reverse()) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = calm.matches ? 0 : -tick * 0.25;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let gone = from + 26 + (calm.matches ? 0 : (tick * 0.3) % 44); gone < run.far - 6; gone += 44) {
    const at = pointAt(path, run.d - gone);
    for (const s of [-1, 1]) {
      ctx.moveTo(at.x - at.dx * 6, at.y - at.dy * 6);
      ctx.lineTo(at.x + at.dx * 3 - at.dy * s * 9, at.y + at.dy * 3 + at.dx * s * 9);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** Where his pumpkins go, from a place, with these numbers. */
export function drawRuns(ctx: Ctx, map: number, at: Point, s: Pick<Stats, "range" | "bends">, tick: number) {
  for (const run of runsFrom(map, at, s)) drawBand(ctx, map, run, 0, tick, "rgba(255,246,227,0.2)", CREAM);
}

/** The same while he is in hand, and may be too far from any path to send one down it. */
export function drawWouldRoll(ctx: Ctx, g: Game, kind: FlockId, at: Point, tick: number, moving?: Bird) {
  drawRuns(ctx, g.map, at, statsAt(moving ? { ...g, towers: g.towers.filter((b) => b !== moving) } : g, kind, at, moving?.up).s, tick);
}

/** How much further they would go with a step that is being thought about, his or that of the Wren on his back. */
export function drawFurther(ctx: Ctx, g: Game, her: Bird, b: Bird, path: number, line: string, fill: string) {
  const s = statsWith(g, her, path);
  if (!s) return;
  const now = runsFrom(g.map, b, b.s);
  for (const run of runsFrom(g.map, b, s)) drawBand(ctx, g.map, run, now.find((o) => o.lane === run.lane)?.far ?? 0, 0, fill, line);
}

export const isHector = (kind: FlockId): boolean => FLOCK[kind].breed === "turkey";
