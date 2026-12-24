import { CREAM, INK, STRAW } from "../palette";
import { legs, tri, type RaiderPose } from "./critters";
import { oval } from "./things";

// A lynx, one of two: long legs, big feet, hardly any tail, and a brush on the tip of each ear. Drawn like the rest of the
// raiders, facing right with her feet on the ground line.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const COAT = "#c2946a";
const COAT_LIT = "#d6b08a";
const COAT_DARK = "#8f6545";
const SPOT = "#5f4231";
const BIB = "#f6ead6";
const BLACK = "#2a2023";

/** An ear: dark at the back, with a tuft standing up off it. `flat` is how far back she has it. */
function ear(ctx: Ctx, c: Tint, x: number, y: number, lean: number, flat: number, near: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean - flat * 1.15);
  tri(ctx, c(near ? COAT : COAT_DARK), -4.8, 2.4, -0.4, -9.4, 4.6, 2.4);
  tri(ctx, c(BLACK), -2.4, -4, -1.6, -13.4, 1.8, -4);
  if (near) tri(ctx, c("#eac4a6"), -2, 1.8, 0, -4, 2.4, 1.8);
  ctx.restore();
}

export function lynx(ctx: Ctx, p: RaiderPose, c: Tint) {
  const wild = !!p.wild;
  const run = Math.sin(p.stride) * (wild ? 1.7 : 0.9);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  // Howling: front down, head back, mouth open.
  const howl = p.windup ? Math.min(1, p.windup * 5) * Math.min(1, (1 - p.windup) * 6) : 0;
  const shake = howl ? Math.sin(p.tick * 1.4) * 0.5 : 0;
  legs(ctx, [-9.4, 8], -11, 11, p.stride, c(COAT), c(COAT_DARK), 3.9);
  // Feet like snowshoes.
  for (const [color, dx, ph] of [
    [COAT_DARK, 2.2, Math.PI],
    [COAT_LIT, 0, 0],
  ] as const)
    [-9.4, 8].forEach((x, i) => {
      const swing = Math.sin(p.stride + ph + i * Math.PI) * 5.5;
      const lift = Math.max(0, Math.cos(p.stride + ph + i * Math.PI)) * 2.4;
      oval(ctx, x + dx + swing + 1.4, -1.6 - lift, 3.6, 2, c(color));
    });
  // A stump of a tail, up when she is cross, and black at the end.
  ctx.save();
  ctx.translate(-14, -19 + run * 0.2);
  ctx.rotate(wild ? 0.9 + run * 0.06 : 0.1 + run * 0.08);
  oval(ctx, -3.4, 0, 5, 2.6, c(COAT));
  oval(ctx, -7, 0, 2.7, 2.7, c(BLACK));
  ctx.restore();
  ctx.save();
  ctx.translate(shake, run * 0.25);
  // High behind and lean in the middle.
  oval(ctx, -8.6, -17.6, 8, 7.4, c(COAT));
  oval(ctx, 0.6, -17, 13, 6.4, c(COAT));
  oval(ctx, 1, -12.6, 10, 2.8, c(BIB));
  oval(ctx, -2, -21.4, 11, 2.8, c(COAT_DARK));
  if (wild) {
    // Every hair on her back on end.
    ctx.fillStyle = c(COAT_DARK);
    ctx.beginPath();
    ctx.moveTo(-15, -20);
    for (let i = 0; i < 7; i++) {
      ctx.lineTo(-15 + i * 3.4, -26.6 - (i % 2) * 1.6 + Math.sin(p.tick * 0.5 + i) * 0.5);
      ctx.lineTo(-12.6 + i * 3.4, -22);
    }
    ctx.lineTo(8, -20);
    ctx.closePath();
    ctx.fill();
  }
  for (const [x, y, r] of [
    [-12, -18.6, 1.3],
    [-9, -15, 1.4],
    [-6.4, -19, 1.4],
    [-2.8, -16.2, 1.3],
    [0.4, -19.2, 1.2],
    [3, -15.8, 1.1],
  ])
    oval(ctx, x, y, r * 1.25, r, c(SPOT), 0.3);
  // Head. The ruff goes on under it: two points of beard, grey and white, barred with black.
  ctx.save();
  ctx.translate(12 + lunge * 4 - howl * 2, -22 + lunge * 2 + (wild && !howl ? 2.4 : 0));
  ctx.rotate(-howl * 0.62 + lunge * 0.1);
  const flat = wild ? 1 : lunge * 0.6;
  ear(ctx, c, 5.4, -6.6, 0.4, flat, false);
  oval(ctx, -3.6, 1.6, 6, 7.6, c(COAT), 0.3);
  oval(ctx, 1.4, -1.6, 8.4, 7.4, c(COAT));
  ctx.fillStyle = c(BIB);
  ctx.beginPath();
  ctx.moveTo(6, 1.4);
  ctx.lineTo(4.4, 10.6);
  ctx.lineTo(1.6, 6.4);
  ctx.lineTo(-1.8, 12);
  ctx.lineTo(-3.2, 6.6);
  ctx.lineTo(-8.4, 8.8);
  ctx.quadraticCurveTo(-7, 0.6, -2, -1.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(BLACK);
  ctx.lineWidth = 1.3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2.4, 0.4);
  ctx.quadraticCurveTo(-4.4, 3.4, -6, 6.4);
  ctx.moveTo(0.8, 1.6);
  ctx.quadraticCurveTo(-0.6, 5, -1.4, 8.6);
  ctx.stroke();
  // A short muzzle, and cheeks.
  oval(ctx, 7.4, 1.2, 4.6, 3.4, c(BIB));
  const open = Math.max(howl, lunge, wild ? 0.35 : 0);
  if (open > 0.2) {
    tri(ctx, c("#7d2a22"), 4.4, 3, 12, 2.6, 6, 4.4 + open * 5);
    tri(ctx, c(CREAM), 9, 2.6, 11, 2.6, 10.2, 5);
    tri(ctx, c(CREAM), 6.6, 2.8, 8, 2.8, 7.4, 4.4);
  }
  oval(ctx, 11.4, -0.6, 1.7, 1.4, c("#a3564e"));
  // A slanting eye, with a black line from the corner of it.
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(2.6, -2.6);
  ctx.lineTo(-1.6, -0.8);
  ctx.moveTo(3, -5.2);
  ctx.lineTo(7.4, wild ? -3 : -4.2);
  ctx.stroke();
  oval(ctx, 4.6, -2.7, 2.1, 1.6, c(wild ? "#ff8a3c" : STRAW), 0.2);
  oval(ctx, 5, -2.7, wild ? 0.5 : 0.8, 1.3, INK);
  ear(ctx, c, -2, -7, -0.16, flat, true);
  ctx.restore();
  ctx.restore();
}
