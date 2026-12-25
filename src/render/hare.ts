import { CREAM, INK, LEAF } from "../palette";
import type { RaiderPose } from "./critters";
import { oval } from "./things";

// Burdock, the enormous hare: long in the ear and the leg, with a torn ear, a good deal of white round the eye, and his
// winter coat stuck all over with burrs. Facing right with his feet on the ground line, as they all are.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const COAT = "#a8794c";
const DARK = "#7d5633";
const PALE = "#c99c69";
const BELLY = "#efe0c4";
const PINK = "#dba190";
const BLACK = "#33231a";
const BURR = "#8a6f96";
const HOOKS = "#5e4a6b";

/** A burr, hooks and all. */
function burr(ctx: Ctx, c: Tint, x: number, y: number, r: number) {
  ctx.strokeStyle = c(HOOKS);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + x;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6);
  }
  ctx.stroke();
  oval(ctx, x, y, r, r, c(BURR));
  oval(ctx, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.35, c("#b79cc0"));
}

/** An ear, up from the origin, as long as his face. The near one has had a bite taken out of it. */
function ear(ctx: Ctx, c: Tint, x: number, y: number, turn: number, far: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = c(far ? DARK : COAT);
  ctx.beginPath();
  ctx.moveTo(-2, 1);
  ctx.bezierCurveTo(-5.6, -7, -4.4, -17, 0.2, -22);
  if (far) ctx.bezierCurveTo(4.6, -16, 4.4, -7, 2.2, 1);
  else {
    ctx.quadraticCurveTo(3, -18.6, 3.5, -14.4);
    ctx.lineTo(1.2, -12.8);
    ctx.lineTo(3.8, -11.2);
    ctx.quadraticCurveTo(3.8, -4.6, 2.2, 1);
  }
  ctx.closePath();
  ctx.fill();
  // The tip is black, as a hare's is.
  ctx.fillStyle = c(BLACK);
  ctx.beginPath();
  ctx.moveTo(-3.1, -15.6);
  ctx.quadraticCurveTo(-1.8, -20.2, 0.2, -22);
  ctx.quadraticCurveTo(2.6, -19.6, 3.1, -16.4);
  ctx.quadraticCurveTo(0, -14.4, -3.1, -15.6);
  ctx.fill();
  if (!far) {
    ctx.fillStyle = c(PINK);
    ctx.beginPath();
    ctx.moveTo(-0.8, -1);
    ctx.bezierCurveTo(-2.8, -6, -2.2, -11, -0.4, -13.6);
    ctx.bezierCurveTo(0.6, -10.6, 1.4, -6, 1, -1);
    ctx.fill();
  }
  ctx.restore();
}

/** A leg in two pieces, from the hip to the knee to the foot, and the long foot itself. */
function leg(ctx: Ctx, fill: string, wide: number, at: readonly [number, number, number, number, number, number], foot: number, turn: number = 0) {
  const [hx, hy, kx, ky, fx, fy] = at;
  ctx.strokeStyle = fill;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = wide;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(kx, ky);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  if (foot) oval(ctx, fx + Math.cos(turn) * foot * 0.6, fy + Math.sin(turn) * foot * 0.6 + 0.2, foot, 1.9, fill, turn);
}

export function burdock(ctx: Ctx, p: RaiderPose, c: Tint) {
  const up = p.windup ?? 0;
  const flat = !!p.dash;
  const eats = p.bite >= 0;
  const chew = eats ? Math.sin(p.bite * Math.PI * 2) : 0;
  // He goes in long slow hops: gathered up, and then stretched out.
  const step = Math.sin(p.stride * 0.6);
  const hop = flat || eats || up > 0 ? 0 : Math.max(0, step) * 3;
  const reach = flat ? 1 : eats || up > 0 ? 0 : step * 0.55;
  const low = up > 0 ? Math.min(1, up * 2.2) : 0;
  const wiggle = up > 0.3 ? Math.sin(p.tick * 0.7) * 0.7 : 0;
  const far = c(DARK);
  const near = c(COAT);
  ctx.save();
  ctx.translate(0, -hop);
  // The far legs.
  if (flat) {
    leg(ctx, far, 4.4, [-8, -13, -17, -9, -24, -6], 5, 2.7);
    leg(ctx, far, 3.4, [10, -14, 18, -13, 25, -11], 2.6);
  } else {
    leg(ctx, far, 4.4, [-7, -11, -2.6 + reach * 3, -6 + low, -7 + reach * 7, -1.6 + hop * 0.6], 5.6);
    leg(ctx, far, 3.4, [11, -13 + low * 3, 13 + reach * 5, -7 + low, 13 + reach * 9, -1.2 + hop * 0.4], 2.6);
  }
  ctx.save();
  ctx.translate(-4, -12);
  ctx.rotate(flat ? -0.14 : eats ? -0.2 : -reach * 0.1 + low * 0.1);
  ctx.translate(4, 12 + low * 2.4);
  // A tail that is black on top and white underneath.
  oval(ctx, -19 + wiggle, -17.6, 4.6, 3.6, c(CREAM), -0.5);
  oval(ctx, -18.4 + wiggle, -19.2, 4.2, 2.2, c(BLACK), -0.5);
  // The whole long back of him, over the haunch and down to the shoulder.
  ctx.fillStyle = near;
  ctx.beginPath();
  ctx.moveTo(-18 + wiggle, -13);
  ctx.bezierCurveTo(-19 + wiggle, -25 - low * 2, -8, -28.4 - low * 1.4, 0, -24.6 + low * 1.6);
  ctx.bezierCurveTo(6, -23.4 + low * 3, 11, -26 + low * 5, 15, -23 + low * 5);
  ctx.bezierCurveTo(18, -16, 14, -8.6, 7, -7.6);
  ctx.bezierCurveTo(-2, -6, -15, -5.4, -18 + wiggle, -13);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 1.6, -9, 12, 3.6, c(BELLY), -0.05);
  oval(ctx, 12.6, -14.4 + low * 2, 4.6, 5.6, c(BELLY), 0.35);
  // Darker down his back, in ticks.
  ctx.strokeStyle = c(DARK);
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [x, y] of [
    [-13, -22],
    [-8.6, -24.2],
    [-4, -23.6],
    [0.4, -21.8],
    [5, -21.4],
    [-1.6, -18.6],
  ]) {
    ctx.moveTo(x + 1.6, y - 0.4 + low);
    ctx.lineTo(x - 1.4, y + 0.8 + low);
  }
  ctx.stroke();
  // The near haunch, which is where the leaping is kept.
  oval(ctx, -9.4 + wiggle, -14, 9, 8.6, c(PALE), -0.3);
  oval(ctx, -9.8 + wiggle, -13.4, 7.6, 7.2, near, -0.3);
  burr(ctx, c, -13.6, -19.4, 1.9);
  burr(ctx, c, -3.4, -14.6, 1.6);
  burr(ctx, c, 4.6, -20 + low * 2, 1.9);
  ctx.restore();
  // The near legs.
  if (flat) {
    leg(ctx, near, 5.4, [-9, -11, -18, -6, -26, -4], 6, 2.8);
    leg(ctx, near, 3.8, [11, -12, 20, -10, 27, -8], 2.8);
  } else {
    leg(ctx, near, 5.4, [-11, -9.6, -4.6 + reach * 3, -6.4 + low, -11.6 + reach * 8, -1.4 + hop * 0.6], 6.6);
    if (eats) leg(ctx, near, 3.8, [12, -13, 15.4, -12, 17 + chew * 0.6, -15.4 + chew], 0);
    else leg(ctx, near, 3.8, [12, -12 + low * 3, 13.4 + reach * 5, -6 + low, 14 + reach * 10, -1 + hop * 0.4], 2.8);
  }
  // His head, held up when he has something to eat, and down along the ground when he means to leap.
  ctx.save();
  ctx.translate(15.4 + (flat ? 3 : 0) + low * 2, -25 + low * 8 + (flat ? 5 : 0) - (eats ? 2 : 0));
  ctx.rotate(flat ? 0.12 : low * 0.16 + chew * 0.03 + Math.sin(p.stride * 0.6) * 0.03);
  const back = flat ? 1.05 : low * 0.75;
  ear(ctx, c, 0.6, -4.6, -0.02 - back - reach * 0.12, true);
  ear(ctx, c, -3, -4.4, -0.42 - back * 0.8 - reach * 0.16 + (eats ? chew * 0.08 : 0), false);
  oval(ctx, -3.6, 3, 5.6, 6.4, near, 0.7);
  oval(ctx, 0.4, 0, 7.4, 6.2, near, 0.2);
  oval(ctx, 6, 2.2, 5.2, 4, c(PALE), 0.25);
  // Cheeks, which are full more often than not.
  oval(ctx, 2.6, 3.6, eats ? 4.6 + Math.abs(chew) * 0.8 : 3.6, eats ? 3.6 : 2.8, c(BELLY));
  oval(ctx, 10.4, 0.8, 1.4, 1.1, c(BLACK));
  // Two teeth, and whiskers.
  ctx.fillStyle = c("#fffdf4");
  ctx.fillRect(8.2, 4.4, 1.5, 2.6);
  ctx.fillRect(6.5, 4.6, 1.5, 2.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(10, 2);
  ctx.quadraticCurveTo(9, 4.6, 5, 4.4);
  ctx.stroke();
  ctx.strokeStyle = c(CREAM);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (const [dx, dy] of [
    [-6, -1.6],
    [-6.6, 0.6],
    [-5.6, 2.8],
  ]) {
    ctx.moveTo(7, 2.6);
    ctx.lineTo(7 + dx, 2.8 + dy);
  }
  ctx.stroke();
  if (eats) {
    // Something green on its way in.
    oval(ctx, 11.6, 5.2 + chew * 0.8, 4.4, 2, c(LEAF), 0.6 + chew * 0.2);
    oval(ctx, 11, 4.4 + chew * 0.8, 3, 1, c("#6fbf73"), 0.6 + chew * 0.2);
  }
  oval(ctx, 2.6, -1.8, 3, 2.9, c(CREAM));
  oval(ctx, 3, -1.8, 2.2, 2.3, c("#d98f2b"));
  oval(ctx, 3.4, -1.8, 1.3, 1.6, INK);
  oval(ctx, 3, -2.5, 0.5, 0.5, CREAM);
  ctx.strokeStyle = c(DARK);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-0.6, -5 + low * 0.6);
  ctx.lineTo(5.4, -4 + low * 0.8);
  ctx.stroke();
  burr(ctx, c, -5.4, 0.2, 1.5);
  ctx.restore();
  ctx.restore();
}
