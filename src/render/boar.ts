import { CREAM, INK, LEAF, STRAW } from "../palette";
import { legs, tri, type RaiderPose } from "./critters";
import { oval } from "./things";

// Tusker, the wild boar: all shoulder, with a crest of bristles down his back and an apple he has not noticed stuck on it.
// Flat ovals like the rest of the raiders, facing right with the feet on the ground line.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const COAT = "#7a5a45";
const COAT_LIT = "#92705a";
const COAT_DEEP = "#57402f";
const BRISTLE = "#2e2019";
const LEG = "#3d2b21";
const LEG_FAR = "#281b14";

/** Where the crest runs, from between his ears to his rump, and how long the bristles are there. */
const CREST: readonly [x: number, y: number, long: number][] = [
  [13, -26.4, 4],
  [9.4, -28.2, 6],
  [5.4, -29, 7],
  [1.4, -28.6, 7],
  [-2.8, -26.8, 6.4],
  [-7, -24.2, 5.4],
  [-11, -21.6, 4],
  [-14.4, -18.8, 2.4],
];

/** A row of bristles that lie back when he runs. */
function crest(ctx: Ctx, c: Tint, back: number) {
  ctx.fillStyle = c(BRISTLE);
  ctx.beginPath();
  ctx.moveTo(15, -23.4);
  CREST.forEach(([x, y, long], i) => {
    const next = CREST[i + 1] ?? [-16.4, -15.6];
    ctx.lineTo(x - long * (0.35 + back), y - long * (1 - back * 0.7));
    ctx.lineTo((x + next[0]) / 2, (y + next[1]) / 2 + 0.8);
  });
  ctx.lineTo(-16, -14);
  ctx.quadraticCurveTo(0, -24, 15, -21);
  ctx.closePath();
  ctx.fill();
}

/** One tusk, out from the jaw and up past the snout. */
function tusk(ctx: Ctx, x: number, y: number, size: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x - 2.4 * size, y + 0.4);
  ctx.quadraticCurveTo(x + 3.6 * size, y + 0.6, x + 3 * size, y - 8.4 * size);
  ctx.quadraticCurveTo(x + 0.6 * size, y - 3.4 * size, x - 2.4 * size, y - 2 * size);
  ctx.closePath();
  ctx.fill();
}

export function boar(ctx: Ctx, p: RaiderPose, c: Tint) {
  const run = Math.sin(p.stride);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  const dash = !!p.dash;
  // Head down as he makes up his mind, and one foot raking the ground.
  const low = dash ? 1 : Math.min(1, up * 5);
  const rake = up > 0 ? Math.sin(up * Math.PI * 7) : 0;
  if (dash) {
    // Flat out: two feet forward and two back, turn and turn about.
    const g = Math.sin(p.tick * 0.55);
    ctx.lineCap = "round";
    ctx.lineWidth = 4.2;
    for (const [color, s, dy] of [
      [LEG_FAR, -1, -1.4],
      [LEG, 1, 0],
    ] as const) {
      ctx.strokeStyle = c(color);
      ctx.beginPath();
      ctx.moveTo(-9, -9 + dy);
      ctx.lineTo(-13 - g * s * 7, -2.4 + dy - Math.max(0, g * s) * 2);
      ctx.moveTo(9, -9 + dy);
      ctx.lineTo(13 + g * s * 7, -2.4 + dy - Math.max(0, -g * s) * 2);
      ctx.stroke();
    }
    // Turf thrown up behind him.
    for (let i = 0; i < 4; i++) {
      const t = (p.tick * 0.07 + i / 4) % 1;
      oval(ctx, -16 - t * 13, -1.5 - Math.sin(t * Math.PI) * (4 + i), 2.6 - t * 1.6, 2.2 - t * 1.4, c(i % 2 ? "#96703f" : "#6d4a2c"));
    }
  } else if (up > 0) {
    legs(ctx, [-11, 7], -8, 8, 0.6, c(LEG), c(LEG_FAR), 4.2);
    ctx.strokeStyle = c(LEG);
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(10, -9);
    ctx.lineTo(13.4 - rake * 1.5, -5.4);
    ctx.lineTo(12 + rake * 5, -1.2 - Math.max(0, rake) * 2.4);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const t = (up * 3.5 + i / 3) % 1;
      oval(ctx, 5 - t * 13, -1 - Math.sin(t * Math.PI) * (3 + i * 1.6), 1.8 - t, 1.5 - t * 0.8, c(i % 2 ? "#96703f" : "#6d4a2c"));
    }
  } else legs(ctx, [-11, 8], -8, 8, p.stride, c(LEG), c(LEG_FAR), 4.2);
  // A thin tail with a tuft to it, straight up when he runs.
  ctx.strokeStyle = c(COAT_DEEP);
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-15.6, -17);
  const tx = dash ? -20 : -20.6 - run * 0.6;
  const ty = dash ? -25 : -10.6;
  ctx.quadraticCurveTo(-20.4, -18, tx, ty);
  ctx.stroke();
  oval(ctx, tx - 0.3, ty + (dash ? -1.4 : 1.4), 1.5, 2.6, c(BRISTLE), 0.2);
  ctx.save();
  ctx.translate(0, dash ? Math.sin(p.tick * 0.55) * 0.8 : run * 0.2);
  if (dash) ctx.scale(1.06, 0.95);
  crest(ctx, c, dash ? 0.55 : up > 0 ? -0.15 : 0.1);
  // Narrow behind and enormous in front.
  oval(ctx, -8, -13.4, 9.4, 7.6, c(COAT), 0.1);
  oval(ctx, 3.4, -16.4, 12.6, 10.4, c(COAT), -0.12);
  oval(ctx, 0.6, -20.6, 9, 4.6, c(COAT_LIT), -0.06);
  oval(ctx, 0, -8.6, 12, 3.2, c(COAT_DEEP), -0.04);
  // Old scars on the shoulder.
  ctx.strokeStyle = c(COAT_DEEP);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const dx of [0, 3]) {
    ctx.moveTo(-1.4 + dx, -17.6);
    ctx.lineTo(0.8 + dx, -13.4);
  }
  ctx.stroke();
  // The apple.
  oval(ctx, -1.6, -31.4, 3, 2.9, c("#a52c22"));
  oval(ctx, -1.9, -31.8, 2.5, 2.4, c("#dc4632"));
  oval(ctx, -2.8, -32.8, 0.9, 0.7, c("#ffd9c2"));
  oval(ctx, 0.2, -34.8, 2, 1, c(LEAF), -0.5);
  // Head: a long wedge, all of it snout.
  ctx.save();
  ctx.translate(9 + lunge * 3.4, -18 + low * 3);
  ctx.rotate(low * 0.3 + (up > 0 ? Math.sin(up * 22) * 0.03 : 0) - lunge * 0.1);
  ctx.translate(-9, 18);
  tri(ctx, c(COAT_DEEP), 12.4, -24, 15, -32.4, 17.6, -23);
  tusk(ctx, 21.2, -9.6, 0.8, c("#dccdb0"));
  ctx.fillStyle = c(COAT);
  ctx.beginPath();
  ctx.moveTo(6, -25.6);
  ctx.quadraticCurveTo(15, -28, 19.6, -20.4);
  ctx.lineTo(27, -15.6);
  ctx.quadraticCurveTo(28.4, -11, 25.6, -8.8);
  ctx.quadraticCurveTo(16, -5.4, 7.6, -7.6);
  ctx.closePath();
  ctx.fill();
  // Paler down the nose, and a beard along the jaw.
  ctx.fillStyle = c(COAT_LIT);
  ctx.beginPath();
  ctx.moveTo(17.6, -20.4);
  ctx.lineTo(27, -15.6);
  ctx.quadraticCurveTo(28, -11.6, 25.4, -10);
  ctx.quadraticCurveTo(19.4, -12, 17.6, -20.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(COAT_DEEP);
  ctx.beginPath();
  ctx.moveTo(8, -10.4);
  ctx.quadraticCurveTo(15, -7.4, 21.6, -8.2);
  ctx.lineTo(18.4, -5.6);
  ctx.lineTo(16.4, -6.6);
  ctx.lineTo(13.8, -4);
  ctx.lineTo(11.8, -6);
  ctx.lineTo(8.6, -4.2);
  ctx.closePath();
  ctx.fill();
  if (lunge > 0.2 || low > 0.4) tri(ctx, c("#7d2a22"), 17, -8.8, 24.6, -9.2, 18.4, -6.4 + lunge);
  oval(ctx, 27, -12.2, 2, 3.9, c("#c98f80"), -0.22);
  oval(ctx, 27.4, -13.8, 0.7, 0.9, INK);
  oval(ctx, 27.3, -10.8, 0.7, 0.9, INK);
  tusk(ctx, 19.6, -8.6, 1, c(CREAM));
  // A small bad-tempered eye under a heavy brow.
  oval(ctx, 16.6, -19.4, 1.9, 1.6, c(STRAW));
  oval(ctx, 17.1, -19.2, 0.9, 1.2, INK);
  ctx.strokeStyle = c(BRISTLE);
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(13.2, -22.6);
  ctx.lineTo(19.4, -20.4);
  ctx.stroke();
  // The near ear, laid back once he has made up his mind.
  ctx.save();
  ctx.translate(9.4, -24);
  ctx.rotate(-low * 0.7);
  tri(ctx, c(COAT_LIT), -3.2, 1.6, -1.6, -9.4, 4, 0.4);
  tri(ctx, c(COAT_DEEP), -1.4, 0.4, -1, -6.4, 2, -0.2);
  ctx.restore();
  if (up > 0) {
    // Snorting.
    for (let i = 0; i < 2; i++) {
      const t = (up * 3 + i / 2) % 1;
      ctx.globalAlpha *= 0.8 * (1 - t);
      oval(ctx, 30.4 + t * 6, -11.4 + i * 1.6 - t * 1.4, 1.5 + t * 2.4, 1.2 + t * 1.8, c("#fff6e3"));
      ctx.globalAlpha /= 0.8 * (1 - t);
    }
  }
  ctx.restore();
  ctx.restore();
}
