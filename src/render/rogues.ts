import { FLOCK } from "../game/flock";
import { CREAM, INK, STRAW, STRAW_DEEP } from "../palette";
import { REST, drawChicken } from "./chicken";
import { legs, tri, type RaiderPose } from "./critters";
import { oval } from "./things";

// The two rogues who go on their hind legs when it suits them: the raccoon with a chicken, and the rat king always.
// The same flat ovals as the rest of the raiders, facing right with the feet on the ground line.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const FUR = "#8c8f98";
const FUR_LIT = "#a9acb4";
const DARK = "#2a2830";

/** A tail in rings, dark and light in turn, out along a curve. */
function rings(ctx: Ctx, c: Tint, x: number, y: number, sway: number) {
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    oval(ctx, x - t * 17, y - Math.sin(t * 1.9) * (9 + sway), 4.1, 4.5 - Math.abs(t - 0.45) * 2.2, c(i % 2 ? DARK : FUR_LIT), 0.5);
  }
}

/** Two legs, one before the other, for somebody upright. */
function pair(ctx: Ctx, stride: number, x: number, top: number, color: string, far: string, width: number) {
  ctx.lineCap = "round";
  ctx.lineWidth = width;
  for (const [tint, ph] of [
    [far, Math.PI],
    [color, 0],
  ] as const) {
    const swing = Math.sin(stride + ph) * 4.6;
    const lift = Math.max(0, Math.cos(stride + ph)) * 2;
    ctx.strokeStyle = tint;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + swing, -1 - lift);
    ctx.lineTo(x + swing + 2.6, -1 - lift);
    ctx.stroke();
  }
}

/** The face everybody knows: a pale brow, and a black mask from cheek to cheek. */
function mask(ctx: Ctx, c: Tint, lunge: number) {
  oval(ctx, -4, -6.4, 2.8, 3, c(DARK));
  oval(ctx, -3.8, -6, 1.5, 1.7, c(FUR_LIT));
  oval(ctx, 3.6, -6.8, 2.5, 2.8, c(DARK));
  oval(ctx, 3.6, -6.3, 1.3, 1.5, c(FUR_LIT));
  oval(ctx, 0, 0, 7.4, 6.2, c(FUR));
  oval(ctx, 1.4, -2.4, 5.8, 2.7, c("#f4efe6"), 0.12);
  oval(ctx, 6, 2, 4.4, 2.7, c("#f4efe6"), 0.12);
  // The mask, down over the cheek.
  ctx.fillStyle = c(DARK);
  ctx.beginPath();
  ctx.moveTo(8, -1.4);
  ctx.quadraticCurveTo(3, -3.8, -2, -1.2);
  ctx.quadraticCurveTo(-6.4, 1.6, -5.4, 5);
  ctx.quadraticCurveTo(-1, 4.6, 2.6, 2.2);
  ctx.quadraticCurveTo(6, 1.4, 8.6, 0.8);
  ctx.closePath();
  ctx.fill();
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 4, 3.6, 9.6, 3.2, 5, 5.6 + lunge);
  oval(ctx, 10, 0.9, 1.6, 1.4, INK);
  oval(ctx, 3.4, -0.6, 1.6, 1.6, c(STRAW));
  oval(ctx, 3.8, -0.6, 0.8, 1, INK);
}

/** A raccoon: a mask, a ringed tail, and hands. With a chicken he runs on his hind legs and has her under his arm. */
export function raccoon(ctx: Ctx, p: RaiderPose, c: Tint) {
  const run = Math.sin(p.stride);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  if (!p.bird) {
    rings(ctx, c, -10, -10, run);
    legs(ctx, [-7, 7], -6, 6, p.stride, c(DARK), c("#1b1a20"), 3);
    oval(ctx, -1, -11 + run * 0.2, 12.6, 7.4, c(FUR));
    oval(ctx, -3, -14.6 + run * 0.2, 8.6, 3.2, c("#74767f"));
    oval(ctx, 1, -6.6 + run * 0.2, 8.6, 2.6, c(FUR_LIT));
    ctx.save();
    ctx.translate(11.4 + lunge * 3.2, -15 + run * 0.3 + lunge * 1.6);
    mask(ctx, c, lunge);
    ctx.restore();
    return;
  }
  const bob = Math.abs(run) * 1.2;
  rings(ctx, c, -6, -8 - bob, run);
  pair(ctx, p.stride, -1, -9, c(DARK), c("#1b1a20"), 3.2);
  ctx.save();
  ctx.translate(0, -bob);
  // The far arm, going.
  ctx.strokeStyle = c("#74767f");
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(3, -21);
  ctx.lineTo(10 + run * 2, -24 - run * 3);
  ctx.stroke();
  oval(ctx, 11 + run * 2, -25 - run * 3, 2, 2, c(DARK));
  oval(ctx, 0, -16, 8, 10, c(FUR), 0.16);
  oval(ctx, 2.4, -14, 4.8, 7.4, c(FUR_LIT), 0.16);
  ctx.save();
  ctx.translate(5.6 + lunge * 2, -28 + lunge);
  mask(ctx, c, Math.max(lunge, 0.4));
  ctx.restore();
  // Her, head first and not at all pleased, with her feet going behind.
  const def = FLOCK[p.bird];
  ctx.save();
  ctx.translate(-10, -11);
  ctx.rotate(0.95 + run * 0.08);
  const z = def.breed === "rooster" ? 0.24 : def.breed === "chick" ? 0.36 : 0.27;
  ctx.scale(z, z);
  const kick = Math.sin(p.stride * 2) * 7;
  drawChicken(ctx, def, { ...REST, beak: 0.8, wing: 1 + run * 0.7, wingExt: 1.2, f1x: kick, f2x: -kick, eye: "hurt" });
  ctx.restore();
  // The arm that has her.
  ctx.strokeStyle = c("#74767f");
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-3, -21);
  ctx.quadraticCurveTo(-9, -17, -2.4, -11.6);
  ctx.stroke();
  oval(ctx, -1.8, -11.4, 2.4, 2, c(DARK));
  ctx.restore();
}

/** The rat king: upright, in a cloak made of a feed sack and a crown cut out of a tin, with a dustbin lid to bang. */
export function ratking(ctx: Ctx, p: RaiderPose, c: Tint) {
  const run = Math.sin(p.stride);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  const skin = "#e0a19b";
  // A bare pink tail, trailing out from under the hem.
  ctx.strokeStyle = c(skin);
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-8, -3);
  ctx.bezierCurveTo(-15, -1, -16, -8 + run, -23, -5 - run * 1.6);
  ctx.stroke();
  pair(ctx, p.stride, 1, -7, c(skin), c("#b97a78"), 2.6);
  ctx.save();
  ctx.translate(0, -Math.abs(run) * 0.7);
  oval(ctx, 1, -15, 8.6, 10.6, c("#6d6470"));
  oval(ctx, 4.6, -13.6, 4.8, 7.6, c("#a59aa4"));
  // The cloak, red with a pale trim, down his back and swinging with his step.
  ctx.fillStyle = c("#a8322f");
  ctx.beginPath();
  ctx.moveTo(5, -25);
  ctx.quadraticCurveTo(-8, -26, -12, -12);
  ctx.lineTo(-14 - run, -2.4);
  ctx.quadraticCurveTo(-6, 0, 0.6, -2.2);
  ctx.quadraticCurveTo(-1, -14, 5, -25);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c("#f4ead6");
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-13.6 - run, -2.6);
  ctx.quadraticCurveTo(-6, 0, 0.4, -2.4);
  ctx.stroke();
  oval(ctx, 2.4, -24.6, 6.4, 2.8, c("#f4ead6"), 0.1);
  // Head: a long nose, a round ear, two teeth.
  ctx.save();
  ctx.translate(lunge * 3, lunge * 1.4);
  oval(ctx, 5.4, -30, 7, 6, c("#6d6470"));
  ctx.fillStyle = c("#6d6470");
  ctx.beginPath();
  ctx.moveTo(8, -35);
  ctx.quadraticCurveTo(15, -31, 18.6, -27);
  ctx.quadraticCurveTo(14, -24.4, 7, -24.8);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0.4, -33.4, 4, 4.2, c("#554d58"));
  oval(ctx, 0.6, -33, 2.5, 2.8, c(skin));
  ctx.fillStyle = c(CREAM);
  ctx.fillRect(13, -25.6, 2.2, 3 + lunge);
  oval(ctx, 18.4, -27, 1.7, 1.5, c(skin));
  oval(ctx, 9.4, -30.6, 1.5, 1.5, c(STRAW));
  oval(ctx, 9.8, -30.6, 0.7, 0.9, INK);
  // The crown, bent out of a tin, a size too small and well over one ear.
  ctx.translate(5.4, -35.4);
  ctx.rotate(0.14);
  ctx.fillStyle = c(STRAW);
  ctx.beginPath();
  ctx.moveTo(-6, 1);
  ctx.lineTo(-7, -8.4);
  ctx.lineTo(-3.4, -4.4);
  ctx.lineTo(0, -10);
  ctx.lineTo(3.4, -4.4);
  ctx.lineTo(7, -8.4);
  ctx.lineTo(6, 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(STRAW_DEEP);
  ctx.fillRect(-6, -0.8, 12, 1.9);
  ctx.restore();
  // The lid, held out in front like a drum, and the spoon: up as he winds up, down on it at the end.
  ctx.save();
  ctx.translate(12, -14);
  oval(ctx, 0, 0, 4.4, 8, c("#7a848c"), 0.12);
  oval(ctx, 0.8, 0, 3.4, 6.8, c("#c3cad0"), 0.12);
  oval(ctx, 1.4, 0, 1.4, 2.2, c("#7a848c"), 0.12);
  ctx.restore();
  // `k` is how far back over his shoulder the spoon is.
  const k = Math.min(1, up * 1.8) * (up > 0.88 ? (1 - up) / 0.12 : 1);
  const arm = 7 + 5 * k;
  const turn = 0.62 - 2.5 * k;
  const hx = 3 - 5 * k + Math.cos(turn) * arm;
  const hy = -20 + Math.sin(turn) * arm;
  ctx.strokeStyle = c("#554d58");
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(3 - 5 * k, -20);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(0.35 - 0.8 * k);
  ctx.strokeStyle = c("#b08a5a");
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -8);
  ctx.stroke();
  oval(ctx, 0, -10.4, 2.8, 3.8, c("#b08a5a"));
  oval(ctx, 0, 0, 2.1, 2.1, c(skin));
  ctx.restore();
  ctx.restore();
}
