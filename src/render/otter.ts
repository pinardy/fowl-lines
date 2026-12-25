import { CREAM, INK, STRAW, STRAW_DEEP } from "../palette";
import { legs, type RaiderPose } from "./critters";
import { oval } from "./things";

// Barnacle, the old otter: on his hind legs, in a striped jersey and a yellow sou'wester with barnacles on it, and his oar
// over his shoulder. The same flat ovals as the rest, facing right with his feet on the ground line.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const FUR = "#7a5640";
const FUR_LIT = "#94694c";
const FUR_DEEP = "#573b2c";
const FACE = "#dcc3a0";
const WHISKER = "#f3ece0";
const JERSEY = "#f4ecd9";
const STRIPE = "#2f5f86";

/** The oar, from the end he holds to the blade. */
function oar(ctx: Ctx, c: Tint, x: number, y: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineCap = "round";
  ctx.strokeStyle = c("#a9743f");
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-30, 0);
  ctx.stroke();
  ctx.fillStyle = c("#c48d52");
  ctx.beginPath();
  ctx.moveTo(-25, -1.6);
  ctx.quadraticCurveTo(-30, -4.6, -40, -4);
  ctx.quadraticCurveTo(-42.6, 0, -40, 4);
  ctx.quadraticCurveTo(-30, 4.6, -25, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c("#b5392c");
  ctx.fillRect(-39.6, -4, 3.4, 8);
  ctx.restore();
}

export function barnacle(ctx: Ctx, p: RaiderPose, c: Tint) {
  const step = Math.sin(p.stride);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const run = p.dash ? 1 : 0;
  // A thick tail that goes down to a point and drags behind him.
  ctx.fillStyle = c(FUR_DEEP);
  ctx.beginPath();
  ctx.moveTo(-2, -14);
  ctx.quadraticCurveTo(-13, -8, -20, -4 - run * 5 + step * 0.8);
  ctx.quadraticCurveTo(-25, -1.6 - run * 6, -29, -2.6 - run * 8 - step);
  ctx.quadraticCurveTo(-23, 1.6, -14, 0.4 - run * 2);
  ctx.quadraticCurveTo(-5, -0.8, 2, -5);
  ctx.closePath();
  ctx.fill();
  legs(ctx, [-5, 4], -6, 6, p.stride, c(FUR), c(FUR_DEEP), 5.6);
  for (const [x, s] of [
    [-4, 1],
    [5, -1],
  ])
    oval(ctx, x + step * s * 2.8, -0.9, 4.2, 1.6, c(FUR_DEEP));
  ctx.save();
  ctx.translate(0, Math.abs(step) * 0.6 - 0.4);
  ctx.translate(0, -8);
  ctx.rotate(run * 0.3 + lunge * 0.12);
  ctx.translate(0, 8);
  oar(ctx, c, 9 + lunge * 3, -17, 0.72 + run * 0.2 - lunge * 0.9);
  // A long body, in a jersey that has got a bit short for him.
  const body = () => {
    ctx.beginPath();
    ctx.ellipse(0.4, -16.4, 10.6, 13.6, 0.12, 0, Math.PI * 2);
  };
  body();
  ctx.fillStyle = c(FUR);
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  oval(ctx, 5, -8, 7.4, 5.6, c(FACE), 0.2);
  ctx.fillStyle = c(JERSEY);
  ctx.beginPath();
  ctx.moveTo(-14, -9.6);
  ctx.quadraticCurveTo(0, -5.4, 14, -10.4);
  ctx.lineTo(14, -34);
  ctx.lineTo(-14, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(STRIPE);
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  for (let y = -12; y > -32; y -= 4.6) {
    ctx.moveTo(-14, y);
    ctx.quadraticCurveTo(0, y + 4.2, 14, y - 0.8);
  }
  ctx.stroke();
  ctx.restore();
  // His arm, up to the oar.
  ctx.strokeStyle = c(STRIPE);
  ctx.lineCap = "round";
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(1, -23);
  ctx.quadraticCurveTo(2.6, -16.6, 7 + lunge * 3, -17.4 - lunge * 2);
  ctx.stroke();
  oval(ctx, 9.4 + lunge * 3, -17.6 - lunge * 2, 3, 2.7, c(FUR_LIT));
  // Head: broad and flat, with a great many whiskers.
  ctx.save();
  ctx.translate(lunge * 3, lunge * 1.4);
  oval(ctx, 7, -30.6, 9.4, 8, c(FUR));
  oval(ctx, 1.6, -32.4, 2.3, 2.2, c(FUR_DEEP));
  oval(ctx, 11, -26, 7.2, 5, c(FACE), 0.1);
  if (lunge) oval(ctx, 13.6, -24.2, 3.4, 1 + lunge * 2, c("#7d2a22"));
  oval(ctx, 13.8, -27.4, 6, 3.6, c(FACE));
  oval(ctx, 18.6, -30, 2.9, 2.1, INK);
  oval(ctx, 18, -30.6, 0.9, 0.5, "#8d7c76");
  ctx.strokeStyle = c(WHISKER);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (const [dx, dy] of [
    [9, -1.2],
    [9.6, 1.6],
    [8.4, 4.4],
  ]) {
    ctx.moveTo(15.4, -27);
    ctx.lineTo(15.4 + dx * 0.9, -27 + dy);
    ctx.moveTo(13, -26.6);
    ctx.lineTo(13 - dx * 0.62, -26.6 + dy * 1.1);
  }
  ctx.stroke();
  oval(ctx, 11.4, -32, 1.8, 1.9, c(CREAM));
  oval(ctx, 12, -31.8, 1.15, 1.35, INK);
  ctx.strokeStyle = c(WHISKER);
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(8.8, -34.4);
  ctx.lineTo(14, -34);
  ctx.stroke();
  // The sou'wester: short in front, and long down his neck.
  ctx.fillStyle = c(STRAW_DEEP);
  ctx.beginPath();
  ctx.moveTo(18.4, -34.4);
  ctx.quadraticCurveTo(8, -38, -1.6, -34);
  ctx.quadraticCurveTo(-7.4, -30, -8, -24.6);
  ctx.quadraticCurveTo(-2, -26.4, 0.2, -31.2);
  ctx.quadraticCurveTo(8, -35.4, 18.4, -34.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(STRAW);
  ctx.beginPath();
  ctx.moveTo(18.4, -34.6);
  ctx.quadraticCurveTo(15.6, -37, 14, -37.6);
  ctx.bezierCurveTo(13, -45.4, 0, -46.4, -1.8, -36.6);
  ctx.quadraticCurveTo(-6, -33.6, -8, -25);
  ctx.quadraticCurveTo(0, -36.6, 18.4, -34.6);
  ctx.closePath();
  ctx.fill();
  for (const [x, y, r] of [
    [2.4, -40.4, 1.9],
    [5.4, -38.6, 1.4],
    [0.6, -37.6, 1.3],
  ]) {
    oval(ctx, x, y, r, r * 0.86, c("#b9b2a6"));
    oval(ctx, x + 0.1, y - 0.2, r * 0.42, r * 0.34, c("#5a534b"));
  }
  ctx.restore();
  ctx.restore();
}
