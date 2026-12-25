import { FLOCK } from "../game/flock";
import { CREAM, INK, STRAW } from "../palette";
import { REST, drawChicken } from "./chicken";
import { legs, tri } from "./critters";
import { oval } from "./things";

// The picture on the card for "Be the fox": a fox on tiptoe under the moon, off home with an egg, and a hen who has slept through it.

type Ctx = CanvasRenderingContext2D;

function moonlight(ctx: Ctx, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, "#1f2a55");
  sky.addColorStop(1, "#51639b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (const [x, y, r] of [[0.1, 0.1, 1.6], [0.24, 0.24, 1.1], [0.47, 0.08, 1.4], [0.6, 0.2, 1], [0.92, 0.33, 1.3], [0.07, 0.36, 1]] as const) oval(ctx, x * w, y * h, r, r, "#dfe6ff");
  oval(ctx, w * 0.27, h * 0.21, 37, 37, "rgba(251,245,220,0.16)");
  oval(ctx, w * 0.27, h * 0.21, 27, 27, "#fbf5dc");
  oval(ctx, w * 0.27 - 8, h * 0.21 - 5, 5, 5, "#e8dfbd");
  oval(ctx, w * 0.27 + 8, h * 0.21 + 8, 3.6, 3.6, "#e8dfbd");
  ctx.fillStyle = "#35567a";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.56);
  ctx.quadraticCurveTo(w * 0.3, h * 0.42, w * 0.62, h * 0.55);
  ctx.quadraticCurveTo(w * 0.85, h * 0.46, w, h * 0.53);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();
  ctx.fillStyle = "#3f7a62";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.66);
  ctx.quadraticCurveTo(w * 0.5, h * 0.56, w, h * 0.62);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();
}

/** The henhouse, with the light on and the door left open. `x` and `y` are the middle of its foot. */
function house(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  for (const at of [-38, 38]) {
    ctx.fillStyle = "#4b2c19";
    ctx.fillRect(at - 4, -14, 8, 16);
  }
  ctx.fillStyle = "#8f2f27";
  ctx.fillRect(-50, -82, 100, 70);
  ctx.fillStyle = "#7d2a22";
  for (let i = 0; i < 4; i++) ctx.fillRect(-50, -68 + i * 16, 100, 2.5);
  tri(ctx, "#4b2c19", -62, -80, 0, -124, 62, -80);
  tri(ctx, "#a43a2f", -44, -82, 0, -113, 44, -82);
  oval(ctx, 0, -94, 7, 7, "#ffe39a");
  ctx.fillStyle = CREAM;
  ctx.fillRect(-23, -62, 40, 50);
  ctx.fillStyle = "#ffd873";
  ctx.fillRect(-19, -58, 32, 46);
  ctx.fillStyle = "#e9a93f";
  ctx.fillRect(-19, -24, 32, 12);
  for (const at of [-12, -2, 7]) oval(ctx, at, -25, 4.6, 6, CREAM);
  // The ramp.
  ctx.fillStyle = "#94643a";
  ctx.beginPath();
  ctx.moveTo(-19, -12);
  ctx.lineTo(13, -12);
  ctx.lineTo(3, 14);
  ctx.lineTo(-36, 14);
  ctx.fill();
  ctx.strokeStyle = "#6a4326";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (const t of [0.25, 0.55, 0.85]) {
    ctx.moveTo(-19 - 17 * t, -12 + 26 * t);
    ctx.lineTo(13 - 10 * t, -12 + 26 * t);
  }
  ctx.stroke();
  ctx.restore();
}

/** He looks back over his shoulder, which is how you can tell he should not be there. The origin is between his feet, and he goes left to right. `scarf` is the colour of one, if he has one on. */
export function thief(ctx: Ctx, scarf?: string) {
  legs(ctx, [-9, 8], -7, 7, 0.9, "#3f2316", "#2b1a12", 2.6);
  oval(ctx, -18, -15, 10.5, 5, "#d9662a", 0.5);
  oval(ctx, -25.5, -19, 4.4, 3.6, CREAM, 0.5);
  oval(ctx, 0, -11, 13.5, 6.2, "#e2742f");
  oval(ctx, 5, -8, 6.6, 3, "#f0d9b8");
  if (scarf) {
    ctx.fillStyle = scarf;
    ctx.beginPath();
    ctx.moveTo(5, -17);
    ctx.quadraticCurveTo(-3, -23, -13, -21);
    ctx.lineTo(-11, -15.5);
    ctx.quadraticCurveTo(-2, -16, 7, -11);
    ctx.fill();
    oval(ctx, 9.6, -13, 7.6, 4.2, scarf, 0.3);
  }
  ctx.save();
  ctx.translate(12, -19);
  tri(ctx, "#e2742f", -5.6, -3, -5, -13, 0.6, -5);
  tri(ctx, "#e2742f", 0.4, -5, 5.6, -12.6, 6.2, -2.4);
  tri(ctx, "#3f2316", -4.8, -7, -5, -13, -2.2, -8.4);
  tri(ctx, "#3f2316", 3.2, -8.6, 5.6, -12.6, 5.7, -6.6);
  oval(ctx, 0, 0, 7.8, 6.6, "#e2742f");
  oval(ctx, 6, 3, 5.4, 3.2, CREAM);
  oval(ctx, 11.2, 1.6, 1.8, 1.7, INK);
  // The whites of his eyes, and where he is looking.
  oval(ctx, -1.2, -1.6, 2.5, 2.7, CREAM);
  oval(ctx, 4, -1.8, 2.3, 2.5, CREAM);
  oval(ctx, -2.3, -1.4, 1.2, 1.4, INK);
  oval(ctx, 3, -1.6, 1.1, 1.3, INK);
  // The egg, held as if it were china.
  oval(ctx, 10.4, 7.2, 4.6, 5.8, CREAM, 0.25);
  oval(ctx, 11.4, 9.4, 3, 2.6, "#e9d9b8", 0.25);
  oval(ctx, 8.8, 5, 1, 1.7, "#ffffff", 0.3);
  ctx.restore();
}

/** Drawn to fill any box, for as long as it is about as tall as it is wide. */
export function paintFoxCard(ctx: Ctx, w: number, h: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  moonlight(ctx, w, h);
  const foot = h * 0.7;
  house(ctx, w * 0.74, foot);
  // The path away from it.
  ctx.strokeStyle = "#7a6350";
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(w * 0.66, foot + 22);
  ctx.quadraticCurveTo(w * 0.55, h * 0.9, -20, h * 0.9);
  ctx.stroke();
  // She was on guard.
  ctx.save();
  ctx.translate(w * 0.86, h * 0.94);
  oval(ctx, 0, 1, 24, 6, "rgba(20,8,20,0.3)");
  ctx.scale(-0.84, 0.84);
  drawChicken(ctx, FLOCK.henrietta, { ...REST, eye: "closed", hrot: 0.35, hy: -5, by: -2 });
  ctx.restore();
  ctx.font = "700 22px Fredoka, sans-serif";
  ctx.fillStyle = STRAW;
  ctx.fillText("z", w * 0.76, h * 0.73);
  ctx.font = "700 15px Fredoka, sans-serif";
  ctx.fillText("z", w * 0.72, h * 0.77);
  ctx.save();
  ctx.translate(w * 0.37, h * 0.94);
  oval(ctx, 0, 1, 54, 7, "rgba(20,8,20,0.32)");
  // Away from the henhouse is to the left.
  ctx.scale(-3, 3);
  thief(ctx);
  ctx.restore();
}
