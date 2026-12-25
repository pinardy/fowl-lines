import { CREAM, INK, STRAW, STRAW_DEEP } from "../palette";
import { legs, tri, type RaiderPose } from "./critters";
import { oval } from "./things";

// The ferret, with her mask and her long pale back; the nanny goat, small and scruffy and in odd patches, who is no relation
// of Billhook's that either of them will own to; and the cuckoo, with an egg in her feet until she has found somewhere to
// leave it. The same flat ovals as the rest of the raiders, facing right with the feet on the ground line.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

/** How fast a cuckoo's wings go. */
export const CUCKOO_FLAP = 0.4;

const PALE = "#ead9b0";
const GUARD = "#a8845a";
const SOOT = "#3a2a22";

/** A ferret: all back, on short dark legs, with a bandit's mask and a pink nose. */
export function ferret(ctx: Ctx, p: RaiderPose, c: Tint) {
  // She gallops, with her back going up in the middle and flat again.
  const hump = Math.max(0, Math.sin(p.stride)) * 4;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  legs(ctx, [-11, 9], -5, 5, p.stride, c(SOOT), c("#251a15"), 2.7);
  // A dark brush of a tail.
  ctx.strokeStyle = c(SOOT);
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.quadraticCurveTo(-20, -9 - hump * 0.4, -25, -6 + hump * 0.4);
  ctx.stroke();
  // Her back, in one long bow from her rump to her neck.
  const back = (color: string, wide: number, drop: number) => {
    ctx.strokeStyle = c(color);
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(-11, -8 + drop);
    ctx.quadraticCurveTo(-1, -9 - hump * 2 + drop, 9.6, -10 + drop);
    ctx.stroke();
  };
  back(GUARD, 9.8, 0);
  back(PALE, 7, 1.5);
  // The dark hair along the top comes through in streaks.
  ctx.strokeStyle = c(GUARD);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const x of [-8, -4, 0, 4]) {
    const up = hump * (1 - (x / 11) ** 2);
    ctx.moveTo(x, -10.6 - up);
    ctx.lineTo(x - 2.6, -7.4 - up);
  }
  ctx.stroke();
  ctx.save();
  ctx.translate(lunge * 3.4, lunge * 1.2 - hump * 0.15);
  // Round ears with pale edges, a white face, and the mask across it.
  oval(ctx, 10.4, -17, 2.5, 2.6, c(SOOT));
  oval(ctx, 10.7, -16.7, 1.4, 1.5, c(PALE));
  oval(ctx, 14, -12.4, 6.4, 5.2, c("#fbf3df"));
  oval(ctx, 18.6, -10.8, 3.6, 2.7, c("#fbf3df"));
  ctx.fillStyle = c(SOOT);
  ctx.beginPath();
  ctx.moveTo(8.6, -15.8);
  ctx.quadraticCurveTo(13.4, -18, 17.4, -14.4);
  ctx.lineTo(19.6, -11.8);
  ctx.quadraticCurveTo(15.8, -9.6, 12.4, -11.4);
  ctx.quadraticCurveTo(9.4, -12, 8.6, -15.8);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 15.4, -13.5, 1.5, 1.5, c("#ffffff"));
  oval(ctx, 15.8, -13.5, 0.9, 1, INK);
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 16.4, -9, 21, -9.6, 17, -6.6 + lunge);
  oval(ctx, 21.8, -11.4, 1.5, 1.3, c("#e58a86"));
  ctx.restore();
}

/** A nanny goat: round in the middle, thin at the corners, two little horns, and hay sticking out of her mouth. */
export function nanny(ctx: Ctx, p: RaiderPose, c: Tint) {
  const run = Math.sin(p.stride) * 0.8;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const fleece = c("#f3e8d3");
  const patch = c("#8d5a38");
  // `sits` is her with her head down in a bale, chewing.
  const low = p.sits ? 1 : 0;
  const chew = Math.sin(p.tick * 0.5);
  legs(ctx, [-8, 6], -7, 7.6, low ? 0.5 : p.stride, c("#54402f"), c("#3a2c22"), 2.5);
  // A flick of a tail, and what there is for the milk.
  tri(ctx, patch, -11.6, -16, -18.4, -20.6 + run, -11.4, -11.4);
  oval(ctx, -5, -6.6, 3, 2.4, c("#eab7a8"));
  oval(ctx, -1, -12.4 + run * 0.2, 12.4, 7.4, fleece);
  // Odd patches: a saddle that has slipped, and one on her rump.
  oval(ctx, -8.6, -14 + run * 0.2, 4.4, 4.8, patch, 0.3);
  oval(ctx, 2.2, -16.4 + run * 0.2, 5, 3, c("#4a3a30"), 0.2);
  // It has never been combed.
  ctx.fillStyle = fleece;
  ctx.beginPath();
  ctx.moveTo(-9, -8.6);
  for (let i = 0; i < 6; i++) {
    ctx.lineTo(-7.6 + i * 3, -3.4 - (i % 2) * 1.6 + Math.sin(p.stride + i) * 0.5);
    ctx.lineTo(-6 + i * 3, -7);
  }
  ctx.lineTo(9.6, -10);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(9 + lunge * 2.6 + low * 1.4, -16 + run * 0.2 + low * 3);
  ctx.rotate(low * (0.62 + chew * 0.05) + lunge * 0.4);
  // Neck, with a red collar and a bell on it.
  ctx.strokeStyle = fleece;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-3, 1.6);
  ctx.lineTo(2.4, -5);
  ctx.stroke();
  ctx.strokeStyle = c("#b5392c");
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-3.2, -4.4);
  ctx.lineTo(3.8, 0.6);
  ctx.stroke();
  oval(ctx, 2.6, 3, 2.4, 2.6, c(STRAW_DEEP));
  oval(ctx, 2.2, 2.5, 1.2, 1.2, c(STRAW));
  // Horns like two thumbs, no more than that.
  ctx.strokeStyle = c("#a3937a");
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(1, -11.4);
  ctx.quadraticCurveTo(-0.4, -14.6, -2.8, -15.6);
  ctx.moveTo(4, -11.8);
  ctx.quadraticCurveTo(3.4, -15, 1.4, -16.6);
  ctx.stroke();
  // Her long face, one side of it brown, with a tuft between the horns.
  oval(ctx, 4, -8, 5, 4.8, fleece);
  oval(ctx, 9.2, -5, 4.6, 3, c("#fbf3df"), 0.42);
  oval(ctx, 3.4, -9, 3.6, 3.3, patch, 0.2);
  tri(ctx, fleece, -0.4, -11.6, 5.4, -13.8, 6.4, -9.6);
  // An ear that hangs, and an eye that looks both ways.
  ctx.save();
  ctx.translate(0.6, -9.6);
  ctx.rotate(0.5 + Math.sin(p.stride * 0.5) * 0.12);
  oval(ctx, -2.6, 2.2, 4.4, 1.8, c("#6b452c"), -0.7);
  ctx.restore();
  oval(ctx, 6.4, -8.8, 1.7, 1.6, c("#f3c95c"));
  ctx.fillStyle = INK;
  ctx.fillRect(5.2, -9.2, 2.5, 0.95);
  oval(ctx, 12.4, -4.4, 0.9, 0.8, c("#c9837c"));
  if (lunge > 0.3) tri(ctx, c("#7d2a22"), 8, -3, 13, -3, 9, -0.4 + lunge);
  // A wisp of a beard, and a wisp of something else.
  tri(ctx, fleece, 5.6, -3.4, 8.6, -2.6, 5.8, 2.6);
  ctx.strokeStyle = c(STRAW);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const [x, y] of [[4.4, 1.6], [5.6, -0.4], [2.4, 3]] as const) {
    ctx.moveTo(10.6, -2.8);
    ctx.lineTo(10.6 + x, -2.8 + y + (low ? chew : 0));
  }
  ctx.stroke();
  ctx.restore();
}

/** What a cuckoo leaves behind: sky blue, with freckles. Its middle is on the origin. `z` is how big. */
export function drawCuckooEgg(ctx: Ctx, z: number, c: Tint = (hex) => hex) {
  ctx.save();
  ctx.scale(z, z);
  oval(ctx, 0, 0, 5.4, 6.6, c("#2f7f9c"));
  oval(ctx, 0, 0, 4.7, 5.9, c("#7fd0e6"));
  oval(ctx, -1.3, -2.2, 1.6, 2, c("#c9f0f8"), 0.4);
  for (const [x, y, r] of [[1.8, -2.6, 0.75], [-2.6, 0.8, 0.8], [0.6, 0.4, 0.95], [2.7, 1.5, 0.7], [-0.9, 3.3, 0.8], [1.6, 3.7, 0.6]] as const) oval(ctx, x, y, r, r, c("#7a4a2e"));
  ctx.restore();
}

/** One of a cuckoo's wings: narrow and pointed. `beat` is up at 1 and down at -1. */
function wing(ctx: Ctx, color: string, tip: string, beat: number) {
  ctx.save();
  ctx.translate(0, -1);
  ctx.scale(1, Math.abs(beat) < 0.16 ? 0.16 : beat);
  for (const [fill, long] of [[tip, 1], [color, 0.74]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.quadraticCurveTo(3 * long, -14 * long, -15 * long, -23 * long);
    ctx.quadraticCurveTo(-12 * long, -8 * long, -6, 1.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A cuckoo: slate blue above and striped like a jersey underneath, with a long spotted tail. */
export function cuckoo(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const hop = p.flying ? (p.bob ?? Math.sin(p.tick * 0.16) * 1.5) : -Math.abs(Math.sin(p.stride * 0.7)) * 3;
  const hangs = (p.windup ?? 0) > 0;
  const beat = Math.sin(p.tick * CUCKOO_FLAP * (hangs ? 1.7 : 1));
  const slate = c("#6f86a3");
  ctx.translate(lunge * 3, (p.flying ? -28 : -10) + hop + lunge * 2);
  // Hanging in the air she stands on her tail.
  if (hangs) ctx.rotate(-0.42);
  if (p.flying) wing(ctx, c("#4c5f7a"), c("#3a4a61"), -beat * 0.8);
  ctx.fillStyle = c("#3f4d63");
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(-25, -4.6);
  ctx.quadraticCurveTo(-28, -0.6, -25, 2.6);
  ctx.lineTo(-7, 3);
  ctx.closePath();
  ctx.fill();
  for (const [x, y] of [[-24.6, -2.6], [-24.6, 0.8], [-19, -2], [-19, 0.9], [-13.6, -1.6]] as const) oval(ctx, x, y, 1.2, 0.9, c(CREAM));
  // Yellow feet, round the egg while she has one.
  ctx.strokeStyle = c("#e0a92e");
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const x of [-2.6, 2.4]) {
    ctx.moveTo(x, 4);
    ctx.lineTo(x, p.flying ? 7.6 : 10 - hop);
    if (!p.flying) ctx.lineTo(x + 3, 10 - hop);
  }
  ctx.stroke();
  if (p.loot !== false && p.flying) {
    ctx.save();
    ctx.translate(0, 11);
    drawCuckooEgg(ctx, 0.86, c);
    ctx.restore();
  }
  oval(ctx, 0, 0, 11.6, 6, slate);
  oval(ctx, 1.4, 2, 9, 3.9, c("#fbf6ea"));
  ctx.strokeStyle = c("#4a5568");
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  for (const x of [-4.6, -1.8, 1, 3.8, 6.6]) {
    ctx.moveTo(x, -0.2);
    ctx.quadraticCurveTo(x + 1.2, 2.6, x - 0.4, 5.2);
  }
  ctx.stroke();
  oval(ctx, 10.4, -4, 5.6, 5, slate);
  oval(ctx, 11.6, -1, 4, 2.2, c("#a9bccf"));
  // A little beak with a hook to it, and a yellow ring round her eye.
  ctx.fillStyle = c("#2d2a30");
  ctx.beginPath();
  ctx.moveTo(14.6, -6);
  ctx.quadraticCurveTo(19, -5.6, 20.6, -2.4);
  ctx.lineTo(14.8, -2);
  ctx.closePath();
  ctx.fill();
  tri(ctx, c("#e0a92e"), 14.6, -2.6, 19, -2.2 + lunge * 2, 14.2, -0.8 + lunge);
  oval(ctx, 12, -5.2, 2.3, 2.3, c("#f0c24f"));
  oval(ctx, 12.4, -5.2, 1.2, 1.25, INK);
  if (p.flying) return wing(ctx, c("#8ea6c2"), c("#4c5f7a"), beat);
  ctx.fillStyle = c("#4c5f7a");
  ctx.beginPath();
  ctx.moveTo(6, -2.4);
  ctx.quadraticCurveTo(-4, -7.6, -19, -2);
  ctx.quadraticCurveTo(-2, 4.4, 6, -2.4);
  ctx.closePath();
  ctx.fill();
}
