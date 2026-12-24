import { CREAM, INK, STRAW } from "../palette";
import { legs, tri, type RaiderPose } from "./critters";
import { oval } from "./things";

// Billhook, the old billy goat: a dirty white fleece down to his knees, a dark cape, two great ridged horns, and round
// his neck the latch off the last gate that was shut on him. Facing right with his feet on the ground line, as they all are.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const FLEECE = "#d9cfbd";
const SHADE = "#b3a690";
const CAPE = "#54402f";
const HORN = "#8c7a5e";
const RIDGE = "#5f503b";

/** A horn, up from the brow and back over his neck in one long curve, with ridges across it. */
function horn(ctx: Ctx, c: Tint, x: number, y: number, z: number, far: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  ctx.fillStyle = c(far ? "#6d5e47" : HORN);
  ctx.beginPath();
  ctx.moveTo(3.2, 1);
  ctx.bezierCurveTo(3.4, -9, -5, -16.4, -14.6, -13.4);
  ctx.bezierCurveTo(-18.6, -12, -20.4, -8, -20, -4.4);
  ctx.bezierCurveTo(-17.6, -8.6, -13.6, -9.8, -9.8, -8.4);
  ctx.bezierCurveTo(-5.4, -6.8, -3, -3.4, -2.8, 1.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(RIDGE);
  ctx.lineWidth = 0.9;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [ax, ay, bx, by] of [
    [2.8, -3.4, -2.6, -1.4],
    [1.2, -7.4, -3.8, -4.4],
    [-1.6, -10.6, -6, -6.6],
    [-5.4, -12.8, -8.8, -8.2],
    [-9.8, -13.6, -12, -9],
    [-14, -13.2, -15, -9],
  ]) {
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
  ctx.stroke();
  ctx.restore();
}

export function billhook(ctx: Ctx, p: RaiderPose, c: Tint) {
  const run = Math.sin(p.stride) * 0.8;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  const dash = !!p.dash;
  // His head goes down as he makes up his mind, and stays there until he has hit something.
  const low = dash ? 1 : Math.min(1, up * 2.4);
  const paw = up > 0 ? Math.sin(p.tick * 0.42) : 0;
  const hoof = c("#2b211b");
  if (dash) {
    ctx.save();
    // Flat out, so every step is a leap.
    legs(ctx, [-11, 8], -9, 10.5, p.stride * 1.6, c("#6b5a48"), c("#463a2f"), 3.6);
    ctx.restore();
  } else {
    legs(ctx, up > 0 ? [-11, 5] : [-11, 8], -8, 8.4, up > 0 ? 0.5 : p.stride, c("#6b5a48"), c("#463a2f"), 3.6);
    if (up > 0) {
      // One front hoof raking the ground.
      ctx.strokeStyle = c("#6b5a48");
      ctx.lineWidth = 3.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(10, -9);
      ctx.lineTo(14 + paw * 2, -6.4);
      ctx.lineTo(12.4 + paw * 5, -1.6 - Math.max(0, paw) * 2.4);
      ctx.stroke();
      oval(ctx, 12.8 + paw * 5, -1 - Math.max(0, paw) * 2.4, 2.4, 1.5, hoof);
    }
  }
  ctx.save();
  ctx.translate(0, run * 0.25);
  ctx.rotate(low * 0.07);
  // A short tail, stuck up.
  ctx.fillStyle = c(CAPE);
  ctx.beginPath();
  ctx.moveTo(-13, -20);
  ctx.quadraticCurveTo(-20, -23, -20.6, -29 - low * 1.5 + run * 0.4);
  ctx.quadraticCurveTo(-16, -28, -11, -22.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0, -16.6, 16, 9.4, c(FLEECE));
  // The fleece hangs in points, further down than is decent.
  ctx.fillStyle = c(SHADE);
  ctx.beginPath();
  ctx.moveTo(-15.4, -14);
  for (let i = 0; i <= 7; i++) {
    const x = -14.6 + i * 4.1;
    const sway = Math.sin(p.stride + i * 0.9) * 0.7;
    ctx.lineTo(x + sway, -3.6 - (i % 2) * 2 - (i === 0 || i === 7 ? 3 : 0));
    ctx.lineTo(x + 2.1, -8.2);
  }
  ctx.lineTo(15.6, -14);
  ctx.closePath();
  ctx.fill();
  oval(ctx, -1, -15.6, 14, 6.6, c(FLEECE));
  // Locks of it on his side.
  ctx.strokeStyle = c(SHADE);
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [x, y] of [
    [-10, -14],
    [-5.6, -11.6],
    [-1, -13.6],
    [3.4, -11],
  ]) {
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 1.6, y + 2, x - 0.4, y + 3.6);
  }
  ctx.stroke();
  // The cape: a dark ridge from his rump to his shoulders.
  ctx.fillStyle = c(CAPE);
  ctx.beginPath();
  ctx.moveTo(-15, -20.4);
  ctx.quadraticCurveTo(-6, -28.4, 9.6, -26.6);
  ctx.quadraticCurveTo(14.6, -22, 12, -14.6);
  ctx.lineTo(8.6, -18.4);
  ctx.lineTo(6.4, -14.6);
  ctx.lineTo(3, -19.6);
  ctx.lineTo(-1, -17.4);
  ctx.lineTo(-4.4, -21);
  ctx.lineTo(-9, -18.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Neck, head and all go down together.
  ctx.save();
  ctx.translate(9 + low * 2.4, -20.6 + run * 0.2 + low * 5.4);
  ctx.rotate(low * 0.86 + lunge * 0.42 + Math.sin(p.stride * 0.5) * 0.03);
  ctx.fillStyle = c(FLEECE);
  ctx.beginPath();
  ctx.moveTo(-6.4, -5);
  ctx.quadraticCurveTo(0, -12, 5, -14.4);
  ctx.lineTo(11, -7);
  ctx.quadraticCurveTo(6, 0, 4.4, 7);
  ctx.quadraticCurveTo(-2, 8, -6.4, -5);
  ctx.closePath();
  ctx.fill();
  // The latch he wears, on a bit of old rope.
  ctx.strokeStyle = c("#8a5f3a");
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-3.2, -7.6);
  ctx.quadraticCurveTo(2, -1.4, 7, -2.6);
  ctx.stroke();
  ctx.save();
  ctx.translate(3.2, -1.8);
  ctx.rotate(-low * 0.8 + run * 0.12);
  ctx.strokeStyle = c("#7e8890");
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 2.4, 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = c("#9aa3ab");
  ctx.fillRect(-1.4, 4.2, 2.8, 5.4);
  oval(ctx, 0, 8, 0.7, 0.7, INK);
  ctx.restore();
  horn(ctx, c, 10.6, -17, 1.02, true);
  // His face: long and dark, with a pale blaze, and a beard.
  tri(ctx, c("#8f8069"), 13.4, -5.6, 17.8, -6.2, 14.6 - low * 2 + run * 0.6, 5.4);
  tri(ctx, c(FLEECE), 12, -6, 16.4, -6.4, 12.6 - low * 2 + run * 0.6, 3);
  oval(ctx, 8.4, -13.6, 6, 5.6, c(CAPE), 0.3);
  oval(ctx, 13.6, -10, 6, 3.8, c(CAPE), 0.52);
  oval(ctx, 17.2, -7.6, 3.2, 2.7, c("#a8937a"), 0.5);
  ctx.strokeStyle = c(CREAM);
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(10.4, -17);
  ctx.quadraticCurveTo(14, -14.6, 17.2, -10.4);
  ctx.stroke();
  oval(ctx, 18.8, -8.2, 1, 0.8, INK);
  if (lunge > 0.25) tri(ctx, c("#7d2a22"), 14.6, -5.8, 19.6, -5.8, 15.4, -3.6);
  else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(18.6, -5.6);
    ctx.quadraticCurveTo(16, -5, 14, -6.6);
    ctx.stroke();
  }
  // An ear out to the side, and a yellow eye with a slot in it.
  ctx.save();
  ctx.translate(4.6, -13);
  ctx.rotate(0.5 - low * 0.5 + run * 0.06);
  oval(ctx, -4, 0, 5, 2, c(SHADE));
  oval(ctx, -3.8, 0.3, 3.2, 1, c("#d8a59a"));
  ctx.restore();
  oval(ctx, 10.4, -12.8, 2, 1.7, c(STRAW));
  oval(ctx, 10.6, -12.8, 1.4, 0.6, INK);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(8, -15.6);
  ctx.lineTo(12.4, -14.4);
  ctx.stroke();
  horn(ctx, c, 8.4, -16.6, 1.08, false);
  ctx.restore();
}
