import { INK, LEAF, STRAW, STRAW_DEEP } from "../palette";
import { legs, tri, type RaiderPose } from "./critters";
import { oval } from "./things";

// The hedgehog, on his feet, rolled up and belly up, and the rook, who goes off with a cob of corn in her beak.
// The same flat ovals as the rest of the raiders, facing right with the feet on the ground line.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

/** How fast a rook's wings go. */
export const ROOK_FLAP = 0.32;

const QUILL = "#5b3f2b";
const QUILL_LIT = "#7d5a3d";
const QUILL_TIP = "#e4c79c";
const FACE = "#f1dcb8";
const PAW = "#8a6143";

/** Part of a round back, all points: from one angle to another, `out` further at the tips than between them. */
function bristle(ctx: Ctx, color: string, x: number, y: number, rx: number, ry: number, from: number, to: number, n: number, out: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i <= n * 2; i++) {
    const a = from + ((to - from) * i) / (n * 2);
    const far = i % 2 ? out : 0;
    // The tips lean back a little, the way they grow.
    const lean = i % 2 ? -0.07 : 0;
    ctx.lineTo(x + Math.cos(a + lean) * (rx + far), y + Math.sin(a + lean) * (ry + far));
  }
  ctx.closePath();
  ctx.fill();
}

/** Pale tips scattered over the spines, in rows that follow the back. */
function tips(ctx: Ctx, c: Tint, x: number, y: number, rx: number, ry: number, from: number, to: number, rows: readonly (readonly [share: number, n: number])[]) {
  ctx.strokeStyle = c(QUILL_TIP);
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [share, n] of rows)
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * (i + 0.5)) / n;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      ctx.moveTo(x + cos * rx * share, y + sin * ry * share);
      ctx.lineTo(x + cos * (rx * share + 2.4), y + sin * (ry * share + 2.4));
    }
  ctx.stroke();
}

/** A ball of spines, with no more of him to be seen than the end of his nose. */
function ball(ctx: Ctx, p: RaiderPose, c: Tint) {
  const turn = Math.PI * 2;
  const breath = Math.sin(p.tick * 0.12) * 0.25;
  oval(ctx, 0, -1.2, 8, 1.6, c("#3d2a1c"));
  bristle(ctx, c(QUILL), 0, -11.6, 11.2 + breath, 10.6 + breath, 0, turn, 22, 3.6);
  oval(ctx, -1.6, -13.4, 8.4, 7.4, c(QUILL_LIT));
  tips(ctx, c, 0, -11.6, 11, 10.4, 0.2, turn + 0.2, [[0.28, 6], [0.6, 12], [0.92, 17]]);
  // Tucked in at the bottom.
  oval(ctx, 7.2, -5, 4.2, 3, c(FACE), -0.5);
  oval(ctx, 9.6, -4.2, 1.5, 1.4, INK);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(5, -6.6);
  ctx.quadraticCurveTo(6.2, -5.6, 7.4, -6.8);
  ctx.stroke();
}

/** On his back, rocking, with everything in the air. `k` is how far over he is, from 0 to 1. */
function bellyUp(ctx: Ctx, p: RaiderPose, c: Tint, k: number) {
  ctx.save();
  ctx.translate(0, -9.5 - Math.sin(k * Math.PI) * 6);
  ctx.rotate((1 - k) * -Math.PI + Math.sin(p.tick * 0.16) * 0.13 * k);
  // The back he is lying on.
  bristle(ctx, c(QUILL), 0, -0.6, 13.4, 9, -0.12, Math.PI + 0.12, 13, 3.2);
  tips(ctx, c, 0, -0.6, 13, 8.8, 0.15, Math.PI - 0.15, [[0.72, 8], [0.95, 11]]);
  oval(ctx, -0.6, -1.4, 12.4, 6, c(FACE));
  oval(ctx, -1.6, -2.8, 8.6, 3.4, c("#fff0d2"));
  // Four paws, all going at once.
  ctx.lineCap = "round";
  ctx.strokeStyle = c(PAW);
  ctx.lineWidth = 2.7;
  for (const [x, ph] of [[-8.6, 0], [-4.4, 2.2], [2.6, 1.1], [6.4, 3.4]] as const) {
    const kick = Math.sin(p.tick * 0.42 + ph) * 2.6;
    ctx.beginPath();
    ctx.moveTo(x, -5);
    ctx.lineTo(x + kick, -10.6 - Math.abs(kick) * 0.2);
    ctx.stroke();
    oval(ctx, x + kick, -11.2 - Math.abs(kick) * 0.2, 2, 1.5, c("#a97a56"));
  }
  // His head, upside down and not enjoying it.
  oval(ctx, 11, 1.6, 2.4, 2.6, c(PAW));
  oval(ctx, 13.2, -2, 5.2, 4.6, c(FACE), -0.35);
  tri(ctx, c(FACE), 14, -6, 20.4, -6.4, 17, 0.6);
  oval(ctx, 20.4, -6.6, 1.8, 1.7, INK);
  oval(ctx, 14, -2.2, 1.9, 1.9, c("#ffffff"));
  oval(ctx, 14.5, -2.8, 0.95, 0.95, INK);
  oval(ctx, 17, -7.2, 1.5, 1.1, c("#7d2a22"), -0.4);
  ctx.restore();
}

/** A hedgehog: a dome of spines on four short legs, and a long nose out in front. */
export function hedgehog(ctx: Ctx, p: RaiderPose, c: Tint) {
  if (p.over) return bellyUp(ctx, p, c, p.over);
  const k = p.curl ?? 0;
  if (k >= 1) return ball(ctx, p, c);
  const run = Math.sin(p.stride);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  // On the way into a ball or out of one, his legs go up under him and his face goes in.
  ctx.save();
  ctx.translate(0, k * 2);
  legs(ctx, [-7.4, 6], -5, 5 * (1 - k), p.stride, c(PAW), c("#5f412c"), 3);
  ctx.restore();
  const rx = 13.4 - k * 2;
  const ry = 11.6 - k * 0.8;
  const y = -9 - Math.abs(run) * 0.5 * (1 - k) - k * 2;
  oval(ctx, 0.6, y + 3.6, 12.4 - k * 3, 4.6, c("#d9b98d"));
  // The face first, so that the spines come down over his brow.
  ctx.save();
  ctx.translate(lunge * 3.2 - k * 9, lunge * 1.4 + run * 0.35);
  oval(ctx, 9.4, -8.6, 6.4, 6, c(FACE));
  ctx.fillStyle = c(FACE);
  ctx.beginPath();
  ctx.moveTo(11, -14);
  ctx.quadraticCurveTo(15.4, -11.4, 20.4, -8.8);
  ctx.quadraticCurveTo(20.6, -5.4, 11, -3);
  ctx.closePath();
  ctx.fill();
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 13, -5.4, 18.6, -6, 14, -3.4 + lunge);
  oval(ctx, 20.6, -8.2, 1.9, 1.8, INK);
  oval(ctx, 13.4, -10, 1.35, 1.45, INK);
  oval(ctx, 13.8, -10.5, 0.45, 0.45, c("#ffffff"));
  ctx.restore();
  bristle(ctx, c(QUILL), -2, y, rx, ry, Math.PI * 0.9, Math.PI * 1.92, 15, 3.4);
  oval(ctx, -3.6, y - 2.8, rx * 0.68, ry * 0.6, c(QUILL_LIT));
  tips(ctx, c, -2, y, rx, ry, Math.PI * 0.98, Math.PI * 1.86, [[0.36, 5], [0.66, 8], [0.94, 12]]);
  if (k < 0.5) {
    oval(ctx, 7.6, -14 + run * 0.35, 2.6, 2.8, c(PAW));
    oval(ctx, 7.9, -13.8 + run * 0.35, 1.4, 1.6, c("#c99a78"));
  }
}

/** One of a rook's wings: broad, and split into fingers at the end. `beat` is up at 1 and down at -1. */
function wing(ctx: Ctx, color: string, beat: number) {
  ctx.save();
  ctx.translate(0, -1);
  // The same wing all the way round its beat, only flatter, and never so flat that it cannot be seen.
  ctx.scale(1, Math.abs(beat) < 0.16 ? 0.16 : beat);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.bezierCurveTo(4, -9, -1, -17, -8, -21.5);
  for (const [x, y] of [[-10, -15.4], [-14, -20.6], [-14, -13], [-18.6, -17], [-16.6, -10], [-21, -12], [-16, -6.4]] as const) ctx.lineTo(x, y);
  ctx.quadraticCurveTo(-11, -1.6, -6, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A cob, husk and all, held crossways. */
function cob(ctx: Ctx, c: Tint) {
  ctx.save();
  ctx.translate(20.4, 2.4);
  ctx.rotate(0.34);
  tri(ctx, c(LEAF), -3.4, 1, 0, 9.4, -5.6, 8.4);
  tri(ctx, c("#79c06c"), 3.4, 1, 0, 9.4, 5.6, 8.4);
  oval(ctx, 0, 0, 4.1, 7.6, c(STRAW_DEEP));
  oval(ctx, 0, -0.4, 3.4, 6.9, c(STRAW));
  for (const y of [-4.6, -2.2, 0.2, 2.6, 5]) for (const x of [-1.7, 0.1, 1.9]) oval(ctx, x, y, 0.65, 0.65, c("#fff0b0"));
  ctx.restore();
}

/** A rook: black with a blue shine, shaggy about the legs, and a bare pale face with a beak like a pick. */
export function rook(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const hop = p.flying ? (p.bob ?? Math.sin(p.tick * 0.16) * 1.5) : -Math.abs(Math.sin(p.stride * 0.7)) * 3;
  const beat = Math.sin(p.tick * ROOK_FLAP);
  const coat = c("#25222e");
  ctx.translate(lunge * 3, (p.flying ? -28 : -10) + hop + lunge * 2);
  // Legs: tucked up behind her in the air, and under her on the ground.
  ctx.strokeStyle = c("#4a454f");
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const x of [-3, 1.6]) {
    ctx.moveTo(x, 4);
    ctx.lineTo(x + (p.flying ? -5.4 : 0), p.flying ? 7 : 10 - hop);
    if (!p.flying) ctx.lineTo(x + 3, 10 - hop);
  }
  ctx.stroke();
  if (p.flying) wing(ctx, c("#17151d"), -beat * 0.8);
  // A tail like a wedge.
  ctx.fillStyle = c("#1b1922");
  ctx.beginPath();
  ctx.moveTo(-8, -2.6);
  ctx.lineTo(-21, -3.4);
  ctx.lineTo(-24.4, 0.4);
  ctx.lineTo(-20.4, 3);
  ctx.lineTo(-8, 3);
  ctx.closePath();
  ctx.fill();
  oval(ctx, -1, 0, 11.6, 5.8, coat);
  // Trousers.
  tri(ctx, coat, -7, 3, 0, 3.4, -4.6, 8);
  tri(ctx, coat, -2, 3.4, 5, 3, 0.6, 7.6);
  oval(ctx, 1.6, 2, 7.4, 2.6, c("#35334a"));
  oval(ctx, 10, -4, 5.4, 4.9, coat);
  oval(ctx, 8.6, -6.6, 3.4, 1.6, c("#454a72"), -0.2);
  // Her beak, open when she has something to say and round a cob when she has one.
  ctx.fillStyle = c("#cfc6b8");
  ctx.beginPath();
  ctx.moveTo(12, -7);
  ctx.quadraticCurveTo(18.6, -5.8, 22.4, -1.4);
  ctx.quadraticCurveTo(16.4, -1.8, 12.2, -1.2);
  ctx.closePath();
  ctx.fill();
  tri(ctx, c("#8f877c"), 15, -2.6, 22.4, -1.4 + lunge * 2, 13, -0.8 + lunge);
  oval(ctx, 11.4, -5, 1.6, 1.6, c("#f4efe6"));
  oval(ctx, 11.8, -5, 0.85, 0.9, INK);
  if (p.loot) cob(ctx, c);
  if (p.flying) return wing(ctx, c("#3b4168"), beat);
  // Folded, on the ground.
  ctx.fillStyle = c("#3b4168");
  ctx.beginPath();
  ctx.moveTo(5.4, -2.4);
  ctx.quadraticCurveTo(-3, -7.4, -15.6, -1);
  ctx.lineTo(-11.4, -0.4);
  ctx.lineTo(-13.4, 2.4);
  ctx.quadraticCurveTo(1, 5.4, 5.4, -2.4);
  ctx.closePath();
  ctx.fill();
}
