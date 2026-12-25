import type { Game, Raider } from "../game/types";
import { ownRound } from "../game/legs";
import { latestRound } from "../game/overlap";
import { kindsIn } from "../game/rounds";
import { isWadingIn } from "../game/sea";
import { type Crossing, crossingOf, inPond } from "../game/strays";
import { CREAM, INK, STRAW, STRAW_DEEP } from "../palette";
import type { RaiderPose } from "./critters";
import { oval } from "./things";

// Stilts the heron: mostly legs, then mostly neck. Drawn like the rest of the raiders, facing right with his feet on the
// ground line. And the way he means to go, over the water.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const COAT = "#8795a8";
const COAT_LIT = "#a9b5c4";
const COAT_DARK = "#4c586b";
const BLACK = "#232a38";
const WHITE = "#f1f1ea";
const SHANK = "#b9a05a";
const SHANK_FAR = "#84713f";

/** One long leg with the knee that bends the wrong way, from the hip down to its toes. */
function shank(ctx: Ctx, c: Tint, color: string, hip: number, top: number, foot: number, lift: number) {
  const knee = { x: (hip + foot) / 2 - 1.6 - lift * 0.35, y: top * 0.5 - lift * 0.5 };
  ctx.strokeStyle = c(color);
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(hip, top);
  ctx.lineTo(knee.x, knee.y);
  ctx.lineTo(foot, -0.8 - lift);
  ctx.lineTo(foot + 4, -0.6 - lift * 0.6);
  ctx.moveTo(foot, -0.8 - lift);
  ctx.lineTo(foot - 2.4, -0.6 - lift);
  ctx.stroke();
  oval(ctx, knee.x, knee.y, 1.4, 1.4, c(color));
}

export function heron(ctx: Ctx, p: RaiderPose, c: Tint) {
  const step = Math.sin(p.stride * 0.6);
  const up = p.windup ?? 0;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  // Standing still he pulls his neck in, further and further, and at the very end it goes out like a spring.
  const coil = Math.min(1, up * 5);
  const jab = up > 0.9 ? (up - 0.9) / 0.1 : 0;
  const bob = up ? 0 : Math.abs(step) * 0.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (up > 0) {
    // On one leg, with the other tucked up under him.
    ctx.strokeStyle = c(SHANK_FAR);
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-1, -15);
    ctx.lineTo(4.4, -11.4);
    ctx.lineTo(-1.6, -9.4);
    ctx.stroke();
    shank(ctx, c, SHANK, -2, -16, 0, 0);
  } else {
    const swing = (ph: number): [number, number] => [Math.sin(p.stride * 0.6 + ph) * 6.4, Math.max(0, Math.cos(p.stride * 0.6 + ph)) * 5];
    const [far, farLift] = swing(Math.PI);
    const [near, nearLift] = swing(0);
    shank(ctx, c, SHANK_FAR, -0.6, -16, far + 1, farLift);
    shank(ctx, c, SHANK, -2.6, -16, near - 1, nearLift);
  }
  ctx.save();
  ctx.translate(0, -bob);
  // Tail, and a body like a half-shut umbrella, longer behind than in front.
  ctx.fillStyle = c(COAT_DARK);
  ctx.beginPath();
  ctx.moveTo(-9, -21);
  ctx.lineTo(-20.5, -12.6);
  ctx.lineTo(-17.4, -11.6);
  ctx.lineTo(-18, -9.4);
  ctx.lineTo(-6, -14.6);
  ctx.closePath();
  ctx.fill();
  oval(ctx, -2.4, -19, 11.6, 6.6, c(COAT), -0.34);
  oval(ctx, 3.4, -19, 5.4, 5, c(WHITE), -0.5);
  // The neck: an S, thick at the bottom. `hx`, `hy` is where his head is.
  const hx = 11.6 - coil * 5 + jab * 14 + lunge * 7;
  const hy = -39.6 + coil * 5 + jab * 17 + lunge * 8 + step * 0.5;
  const neck = (color: string, wide: number, dx: number) => {
    ctx.strokeStyle = c(color);
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(5 + dx, -21.6);
    ctx.bezierCurveTo(14.6 + dx - jab * 4, -25 + jab * 2, 1.4 + dx - coil * 4 + jab * 12 + lunge * 6, -32 + jab * 9 + lunge * 3, hx - 0.6 + dx, hy + 1);
    ctx.stroke();
  };
  neck(COAT_LIT, 5, 0);
  neck(WHITE, 2.6, 1.2);
  // Long loose feathers off his chest.
  ctx.strokeStyle = c(WHITE);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (const [x, y] of [
    [6, -12.6],
    [8.6, -14],
    [10.4, -16],
  ]) {
    ctx.moveTo(6.4, -21);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  // The wing over it all, dark along the bottom.
  ctx.save();
  ctx.translate(2, -22);
  ctx.rotate(-0.36);
  ctx.fillStyle = c(COAT_DARK);
  ctx.beginPath();
  ctx.moveTo(1, 1);
  ctx.quadraticCurveTo(-6, 9.6, -20, 6.6);
  ctx.quadraticCurveTo(-13, 1, -11, -2.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(COAT_LIT);
  ctx.beginPath();
  ctx.moveTo(1.6, 0);
  ctx.quadraticCurveTo(-5, 5.4, -15.6, 3.4);
  ctx.quadraticCurveTo(-10, -4.6, -2, -3.8);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0.4, -0.8, 2.6, 2.4, c(BLACK), 0.4);
  ctx.restore();
  // Head: a black brow that runs out behind into two long plumes, and a beak like a pair of shears.
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(jab * 0.62 + lunge * 0.4 - coil * 0.06 * (1 - jab));
  ctx.strokeStyle = c(BLACK);
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-1.6, -1.4);
  ctx.quadraticCurveTo(-7, -2.4, -11.6, 1.6 + step * 0.6);
  ctx.moveTo(-1.6, -0.8);
  ctx.quadraticCurveTo(-6, -0.6, -9, 3.8 + step * 0.6);
  ctx.stroke();
  const open = lunge > 0.3 || (up > 0.5 && !jab) ? 0.09 : 0;
  ctx.fillStyle = c(STRAW_DEEP);
  ctx.beginPath();
  ctx.moveTo(2.6, 0.2);
  ctx.lineTo(16.6, 2.6 + open * 16);
  ctx.lineTo(2.4, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(STRAW);
  ctx.beginPath();
  ctx.moveTo(2.4, -2);
  ctx.lineTo(17, 1.6 - open * 4);
  ctx.lineTo(2.6, 1.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0, 0, 5, 3.8, c(WHITE), 0.1);
  ctx.fillStyle = c(BLACK);
  ctx.beginPath();
  ctx.moveTo(4.6, -1.8);
  ctx.quadraticCurveTo(0, -6.2, -5, -1.4);
  ctx.quadraticCurveTo(0, -2.6, 4.6, -1.8);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 1.8, -0.5, 1.5, 1.4, c(STRAW));
  oval(ctx, 2.2, -0.5, 0.7, 0.9, INK);
  ctx.restore();
  ctx.restore();
}

/** Whether he is up to his knees. */
export const isWet = (g: Game, r: Raider): boolean => (r.kind === "heron" && r.off > 0 && inPond(g.map, r)) || isWadingIn(r);

/** The water round him, over the bottom of his legs, and rings going out from it. */
export function drawPaddling(ctx: Ctx, r: Raider, tick: number) {
  for (let i = 0; i < 2; i++) {
    const k = (((tick + r.id * 13) / 70 + i * 0.5) % 1 + 1) % 1;
    ctx.strokeStyle = `rgba(230,245,251,${0.75 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 14 + k * 26, 4.5 + k * 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** The round he next comes in is only looked for when another round has been sent. */
let looked = { key: "", comes: false };
/** What is left of the way he will take, if he is in the yard and has yet to get across, or comes next. */
function routeFor(g: Game): (Crossing & { done: number }) | null {
  if (g.phase === "won" || g.phase === "lost") return null;
  const on = (lane: number, done = 0) => {
    const way = crossingOf(g.map, lane);
    return way && { ...way, done };
  };
  for (const r of g.raiders) {
    if (r.kind !== "heron") continue;
    const way = on(r.lane, r.off ? Math.abs(r.x - (crossingOf(g.map, r.lane)?.from.x ?? r.x)) : 0);
    if (way && (r.off || r.d < way.leaves)) return way;
  }
  const waiting = g.queue.find((c) => c.kind === "heron");
  if (waiting) return on(waiting.lane);
  if (g.phase === "wave" || g.way === "fox" || g.way === "duel") return null;
  const next = ownRound(g, latestRound(g) + 1);
  const key = `${g.map}:${next}`;
  if (looked.key !== key) looked = { key, comes: kindsIn(g.map, next).includes("heron") };
  return looked.comes ? on(0) : null;
}

/** A line of arrowheads across the pond, for whoever is wondering which way he will go. */
export function drawRoute(ctx: Ctx, g: Game) {
  const way = routeFor(g);
  if (!way) return;
  const { from, to, long, done } = way;
  const dir = Math.sign(to.x - from.x);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let d = 44; d < long - 30; d += 30) {
    if (d < done + 60 && done) continue;
    const x = from.x + dir * d;
    ctx.moveTo(x - dir * 6, from.y - 8);
    ctx.lineTo(x + dir * 3, from.y);
    ctx.lineTo(x - dir * 6, from.y + 8);
  }
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.strokeStyle = CREAM;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
