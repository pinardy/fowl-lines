import { CREAM, INK, LEAF } from "../palette";
import { legs, type RaiderPose } from "./critters";
import { oval } from "./things";

// Brook, the beaver: as big as a cart, in a spotted headscarf, with a log under one arm. The same flat ovals as the rest,
// facing right with the feet on the ground line.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const FUR = "#8d5a33";
const FUR_LIT = "#a87245";
const FUR_DEEP = "#6b4226";
const FACE = "#d3a675";
const TAIL = "#54433f";
const TAIL_LIT = "#7c6761";
const SCARF = "#c5392f";
const SCARF_DEEP = "#992a24";

/** The tail: flat as a paddle, and marked like a waffle. `lift` is how far she has it off the ground. */
function paddle(ctx: Ctx, c: Tint, lift: number) {
  ctx.save();
  ctx.translate(-9.6, -6);
  ctx.rotate(lift);
  ctx.scale(0.88, 0.94);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(4, -3);
    ctx.bezierCurveTo(-4, -4, -6, -7.4, -13, -7);
    ctx.bezierCurveTo(-21.4, -6.4, -22, 5, -13.6, 5.4);
    ctx.bezierCurveTo(-6, 5.6, -4, 3.4, 4, 3.6);
    ctx.closePath();
  };
  shape();
  ctx.fillStyle = c(TAIL);
  ctx.fill();
  ctx.save();
  shape();
  ctx.clip();
  ctx.strokeStyle = c(TAIL_LIT);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let x = -26; x < 6; x += 4) {
    ctx.moveTo(x, -8);
    ctx.lineTo(x + 9, 7);
    ctx.moveTo(x + 9, -8);
    ctx.lineTo(x, 7);
  }
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** A log with the bark on, from one end to the other. */
export function log(ctx: Ctx, x: number, y: number, long: number, wide: number, rot: number, c: Tint = (hex) => hex) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineCap = "butt";
  ctx.strokeStyle = c("#6a4a30");
  ctx.lineWidth = wide;
  ctx.beginPath();
  ctx.moveTo(-long / 2, 0);
  ctx.lineTo(long / 2, 0);
  ctx.stroke();
  ctx.strokeStyle = c("#8b6644");
  ctx.lineWidth = wide * 0.34;
  ctx.beginPath();
  ctx.moveTo(-long / 2, -wide * 0.2);
  ctx.lineTo(long / 2, -wide * 0.2);
  ctx.stroke();
  // Gnawed to a point behind, and cut across in front, where the rings show.
  ctx.fillStyle = c("#e0bd86");
  ctx.beginPath();
  ctx.moveTo(-long / 2 + 0.2, -wide / 2);
  ctx.lineTo(-long / 2 - wide * 0.5, -wide * 0.16);
  ctx.lineTo(-long / 2 - wide * 0.42, wide * 0.2);
  ctx.lineTo(-long / 2 + 0.2, wide / 2);
  ctx.closePath();
  ctx.fill();
  oval(ctx, long / 2, 0, wide * 0.3, wide / 2, c("#e0bd86"));
  oval(ctx, long / 2, 0, wide * 0.14, wide * 0.24, c("#b98a54"));
  ctx.restore();
}

export function beaver(ctx: Ctx, p: RaiderPose, c: Tint) {
  const run = Math.sin(p.stride);
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  // Building: up on her hind legs, both arms going, and the tail slapping it all down flat.
  const busy = Math.min(1, up * 6);
  const beat = up > 0 ? Math.sin(up * Math.PI * 11) : 0;
  paddle(ctx, c, busy ? 0.25 + beat * 0.4 : 0.1 + run * 0.05);
  legs(ctx, [-6, 6.4], -5, 5, busy ? 0.6 : p.stride, c(FUR_DEEP), c("#4d2f1b"), 5);
  ctx.save();
  ctx.translate(0, run * 0.25);
  ctx.translate(-8, -5);
  ctx.rotate(-busy * 0.16);
  ctx.translate(8, 5);
  // A pear of a body, sitting low, and a paler front.
  oval(ctx, -4, -13.4, 13.6, 11, c(FUR));
  oval(ctx, 4.6, -15.4, 9.8, 10, c(FUR), 0.2);
  oval(ctx, -5.4, -20, 8.4, 3.8, c(FUR_LIT), -0.12);
  oval(ctx, 6.4, -9, 8, 5.4, c(FACE), 0.1);
  oval(ctx, -3, -5.6, 10.6, 3, c(FUR_DEEP));
  // The log, under her arm until it is wanted.
  if (busy) {
    ctx.save();
    ctx.translate(0, beat * 2.2);
    log(ctx, 14, -9.6, 17, 4.6, -0.5, c);
    ctx.restore();
  } else {
    log(ctx, 5.4, -10.6, 27, 5, -0.16, c);
    oval(ctx, -4.4, -13.4, 3.4, 1.7, c(LEAF), -0.7);
    oval(ctx, -6.6, -11.8, 2.8, 1.4, c("#3f8a4d"), 0.5);
  }
  ctx.strokeStyle = c(FUR_DEEP);
  ctx.lineWidth = 4.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(3.4, -17.4);
  if (busy) ctx.quadraticCurveTo(7, -11, 13, -11.4 + beat * 2.4);
  else ctx.quadraticCurveTo(-0.6, -10.6, 5, -8.6);
  ctx.stroke();
  // Head, turned down to look at what she is at.
  ctx.save();
  ctx.translate(10 + lunge * 3.4, -22 + lunge * 1.6 - busy * 0.8);
  ctx.rotate(busy * (0.16 + beat * 0.05));
  ctx.translate(-10, 22);
  oval(ctx, 11.4, -21.6, 8.8, 8, c(FUR));
  oval(ctx, 16.8, -18.4, 6.2, 5, c(FACE));
  // Two teeth that go in front of everything.
  const drop = lunge * 1.8;
  ctx.fillStyle = c("#7d2a22");
  ctx.fillRect(16.6, -15.4, 6, 1.6 + drop);
  for (const dx of [0, 2.7]) {
    ctx.fillStyle = c("#c98f35");
    ctx.fillRect(16.8 + dx, -15.6, 2.6, 6.2);
    ctx.fillStyle = c("#ffe2a1");
    ctx.fillRect(16.8 + dx, -15.6, 2.1, 5.7);
  }
  oval(ctx, 16.8, -17.6, 5.6, 2.8, c(FACE));
  oval(ctx, 21.8, -21, 2.5, 1.9, INK);
  oval(ctx, 21.2, -21.6, 0.8, 0.5, c("#8d7c76"));
  oval(ctx, 14.4, -22.8, 1.7, 1.8, c(CREAM));
  oval(ctx, 14.9, -22.6, 1.1, 1.3, INK);
  ctx.strokeStyle = c(FUR_DEEP);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12, -26);
  ctx.lineTo(16.8, -24.8);
  ctx.stroke();
  // The headscarf: over the top, down behind one ear, and knotted under her chin.
  ctx.fillStyle = c(SCARF_DEEP);
  ctx.beginPath();
  ctx.moveTo(4.4, -22);
  ctx.quadraticCurveTo(-0.6, -19 - run * 0.4, -3.6, -13.6 - run * 0.6);
  ctx.quadraticCurveTo(2.6, -13.4, 7, -15.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(SCARF);
  ctx.beginPath();
  ctx.moveTo(16.4, -27.8);
  ctx.quadraticCurveTo(11.6, -32.6, 5.8, -29.6);
  ctx.quadraticCurveTo(0.6, -25.6, 2.6, -18);
  ctx.quadraticCurveTo(5.4, -13.8, 10.6, -13);
  ctx.quadraticCurveTo(7.4, -18, 9, -22.4);
  ctx.quadraticCurveTo(11.4, -26.6, 16.4, -27.8);
  ctx.closePath();
  ctx.fill();
  for (const [x, y] of [
    [6.4, -27.4],
    [11.6, -29.2],
    [4.4, -22.4],
    [6, -17.6],
    [8.6, -24.8],
  ])
    oval(ctx, x, y, 1.05, 1.05, c(CREAM));
  oval(ctx, 11.4, -13, 1.9, 1.5, c(SCARF));
  oval(ctx, 9.6, -10.8, 1.3, 2.6, c(SCARF_DEEP), 0.5);
  oval(ctx, 12.4, -10.6, 1.3, 2.6, c(SCARF), -0.3);
  // One round ear, out through a hole cut for it.
  oval(ctx, 6.4, -30, 2.9, 2.8, c(FUR_DEEP));
  oval(ctx, 6.7, -29.7, 1.6, 1.6, c(FACE));
  ctx.restore();
  ctx.restore();
}
