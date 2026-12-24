import { CREAM, INK } from "../palette";
import { legs, tri, type RaiderPose } from "./critters";
import { oval } from "./things";

// Rime, the white wolf: half as big again as the others, with a ruff like a snowdrift and icicles hanging off him. The same
// flat ovals as the rest, facing right with the feet on the ground line. He is shaded in blue, or he would be lost on a pale card.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const COAT = "#e9f1f7";
const LIT = "#ffffff";
const SHADE = "#bccfe1";
const DEEP = "#7f9cba";
const EDGE = "#93adc7";
const FROST = "#a5e2f0";

/** Fur that ends in points, all along one edge: from one place to another, bulging by `out`. */
function shag(ctx: Ctx, fill: string, points: readonly (readonly [number, number])[]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

const icicle = (ctx: Ctx, c: Tint, x: number, y: number, long: number) => {
  tri(ctx, c("#6bb7d2"), x - 1.2, y, x + 1.2, y, x + 0.1, y + long);
  tri(ctx, c("#d6f3fb"), x - 0.9, y, x + 0.4, y, x - 0.1, y + long * 0.8);
};

export function whitewolf(ctx: Ctx, p: RaiderPose, c: Tint) {
  const run = Math.sin(p.stride);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  // Head back and mouth to the sky while he howls, and down again at the end of it.
  const howl = up > 0 ? Math.min(1, up * 5, (1 - up) * 8 + 0.2) : 0;
  legs(ctx, [-10, 8.6], -10, 10.4, howl ? 0.5 : p.stride, c(SHADE), c(DEEP), 4);
  for (const [x, ph] of [
    [-10, 0],
    [8.6, Math.PI],
  ]) {
    // Paws, on the near side.
    const at = (howl ? 0.5 : p.stride) + ph;
    oval(ctx, x + Math.sin(at) * 5.2 + 0.9, -0.6 - Math.max(0, Math.cos(at)) * 2.2, 2.6, 1.6, c(COAT));
  }
  // The brush, thick and hanging.
  ctx.save();
  ctx.translate(-13, -17);
  ctx.rotate(run * 0.05 - howl * 0.12);
  shag(ctx, c(EDGE), [[4, -3.6], [-6, -4.6], [-13, 1], [-16.8, 9.6], [-11.6, 8.4], [-10.6, 11.4], [-6.4, 6.6], [-3, 7], [3, 3.4]]);
  shag(ctx, c(COAT), [[4, -2.8], [-5.6, -3.7], [-12, 1.4], [-15.4, 8.2], [-11, 7], [-10, 9.6], [-6, 5.4], [-2.6, 5.8], [3, 2.4]]);
  shag(ctx, c(SHADE), [[-8, 2.4], [-12.4, 3.6], [-15.4, 8.2], [-11, 7], [-10, 9.6], [-6, 5.4]]);
  ctx.restore();
  ctx.save();
  ctx.translate(0, run * 0.25);
  // Body: deep in the chest and tucked up behind.
  oval(ctx, -1.6, -16.6, 15.6, 9, c(EDGE));
  oval(ctx, -1.4, -17.2, 15.2, 8.4, c(COAT));
  oval(ctx, 0.4, -11.8, 12.8, 3.9, c(SHADE));
  oval(ctx, -4.4, -22, 10, 3, c(LIT), -0.03);
  for (const [x, long] of [
    [-7, 3.4],
    [-3.6, 5],
    [0, 3.8],
    [3.2, 5.4],
  ])
    icicle(ctx, c, x, -8.8, long);
  // The ruff, out all round his neck in points.
  ctx.save();
  ctx.translate(9.4, -18.4);
  ctx.rotate(-howl * 0.3);
  const ruff = (r: number) =>
    Array.from({ length: 22 }, (_, i): [number, number] => {
      const a = (i / 22) * Math.PI * 2 + 0.2;
      const out = i % 2 ? r : r * 0.8;
      return [Math.cos(a) * out * 0.92, Math.sin(a) * out * 1.12];
    });
  shag(ctx, c(EDGE), ruff(11.6));
  shag(ctx, c(LIT), ruff(10.8));
  shag(ctx, c(SHADE), [[-6, 5], [-2, 4], [2, 5.6], [5, 3.6], [6.4, 6.4], [3.6, 7], [2.4, 10], [-0.4, 7.4], [-3.4, 9]]);
  ctx.restore();
  // Head.
  ctx.save();
  ctx.translate(12 + lunge * 4.4, -23 + lunge * 2);
  ctx.rotate(-howl * 0.92);
  ctx.translate(-12, 23);
  tri(ctx, c(EDGE), 8.2, -26.6, 8, -37, 13.8, -28);
  tri(ctx, c(SHADE), 9.2, -27, 8.9, -34.8, 13, -28);
  oval(ctx, 13.6, -23, 8, 7, c(EDGE));
  oval(ctx, 14, -23.4, 7.6, 6.6, c(COAT));
  tri(ctx, c(EDGE), 12.4, -27.6, 16, -37, 19.4, -26.4);
  tri(ctx, c(COAT), 13.2, -27.4, 16, -35, 18.6, -26.6);
  tri(ctx, c("#8fb8d6"), 14.8, -28.4, 16.1, -33, 17.6, -27.8);
  // Muzzle, and the jaw under it: open to howl or to bite.
  const gape = Math.max(howl * 0.5, lunge * 0.42);
  ctx.save();
  ctx.translate(16.6, -19.4);
  ctx.rotate(gape);
  if (gape > 0.1) tri(ctx, c("#7d2a22"), -1, -2.6, 9, -1.4, 0, 1.6);
  oval(ctx, 3.8, 0.4, 5, 1.7, c(SHADE));
  if (gape > 0.1) for (const x of [4, 6.4]) tri(ctx, c(CREAM), x, -0.8, x + 1.4, -0.8, x + 0.9, -2.8);
  // A beard of ice.
  icicle(ctx, c, 1.4, 1.2, 3.6);
  icicle(ctx, c, 4.2, 1.6, 5);
  ctx.restore();
  ctx.fillStyle = c(EDGE);
  ctx.beginPath();
  ctx.moveTo(14, -24);
  ctx.quadraticCurveTo(21, -23.4, 27.8, -20.4);
  ctx.quadraticCurveTo(28.4, -17.8, 24, -17.9);
  ctx.lineTo(14, -17.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(COAT);
  ctx.beginPath();
  ctx.moveTo(13, -25);
  ctx.quadraticCurveTo(21, -24.2, 27.4, -20.9);
  ctx.quadraticCurveTo(27.6, -18.6, 24, -18.6);
  ctx.lineTo(13, -18.4);
  ctx.closePath();
  ctx.fill();
  if (gape > 0.1) tri(ctx, c(CREAM), 22.6, -18.8, 24.6, -18.8, 23.8, -16.2);
  oval(ctx, 27.4, -21.2, 2, 1.7, INK);
  // Grey over the brow, and an eye as cold as the rest of him, or shut to howl.
  tri(ctx, c(DEEP), 10.6, -26.6, 20.4, -24.2, 13, -28.6);
  if (howl > 0.5) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(16.4, -23.6, 1.9, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  } else {
    oval(ctx, 16.6, -23, 2.1, 1.7, c("#2f7fb8"));
    oval(ctx, 16.8, -23, 1.6, 1.3, c("#8fe0ff"));
    oval(ctx, 17.1, -23, 0.7, 1.2, INK);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(13.6, -26.2);
    ctx.lineTo(19.2, -24.3);
    ctx.stroke();
  }
  if (howl > 0.3)
    // His breath, freezing as it goes up.
    for (let i = 0; i < 3; i++) {
      const t = (up * 2.4 + i / 3) % 1;
      const had = ctx.globalAlpha;
      ctx.globalAlpha = had * 0.85 * (1 - t);
      oval(ctx, 29 + t * 11, -19.6 + (i - 1) * t * 4, 1.6 + t * 2.6, 1.3 + t * 2, c(i % 2 ? FROST : LIT));
      ctx.globalAlpha = had;
    }
  ctx.restore();
  ctx.restore();
}
