import type { ChickenDef, Palette, Rank } from "../game/types";
import { INK } from "../palette";
import { RIGS, drawRosette, leg, mixHex, shadesOf, type Pose } from "./chicken";
import { oval } from "./things";

// Percy, on the same rig as everybody and out of the same flat shapes: a blue neck, a small crowned head, and a tail. The
// tail is a set of feathers that all come out of one place. Shut, they lie along behind him in a bundle. Open, they go all
// the way round, and there is daylight between the ends of them, so that nobody behind him is quite hidden.

type Ctx = CanvasRenderingContext2D;

const GREEN_DARK = "#17624f";
const GOLD = "#e3b04b";
const TEAL = "#35b3a6";
const EYE = "#23407f";
const BEAD = "#7ddccd";
const BAR = "#6e4f35";
const PALE = "#f7f1e2";

/** How many feathers go round the outside, and round the inside between them. */
const OUTER = 11;
const INNER = 10;
/** Where they all lie when they are shut: behind him, and a little down. */
const SHUT = Math.PI * 0.9;
/** How far past straight out to each side the lowest of them go. */
const LOW = 0.06;

/** The eye at the end of a feather, `z` from its middle to its edge, on the origin and pointing along x. */
export function drawPlumeEye(ctx: Ctx, z: number, pale: (colour: string) => string = (c) => c) {
  oval(ctx, 0, 0, z * 1.16, z, pale(GOLD));
  oval(ctx, z * 0.1, 0, z * 0.8, z * 0.7, pale(TEAL));
  oval(ctx, z * 0.2, 0, z * 0.46, z * 0.44, pale(EYE));
}

/** The feather's own shape: a quill that widens to a leaf with its end at `long`. */
function vane(ctx: Ctx, a: number, long: number, wide: number) {
  const [x, y] = [Math.cos(a), Math.sin(a)];
  const at = (along: number, off: number) => [x * along - y * off, y * along + x * off] as const;
  ctx.moveTo(0, 0);
  ctx.lineTo(...at(long * 0.72, wide * 0.7));
  ctx.quadraticCurveTo(...at(long * 0.86, wide * 1.25), ...at(long * 0.98, wide * 0.62));
  ctx.quadraticCurveTo(...at(long * 1.06, 0), ...at(long * 0.98, -wide * 0.62));
  ctx.quadraticCurveTo(...at(long * 0.86, -wide * 1.25), ...at(long * 0.72, -wide * 0.7));
  ctx.closePath();
}

/** His tail, open by `k` from 0 to 1. */
function train(ctx: Ctx, c: Palette, k: number, sway: number, pale: (colour: string) => string) {
  const ring = (n: number, i: number) => Math.PI * (1 - LOW) + (i / (n - 1)) * Math.PI * (1 + 2 * LOW);
  // They come up from the back one after another, like a hand of cards.
  const turn = (n: number, i: number) => {
    const shut = SHUT + ((i / (n - 1)) * 2 - 1) * 0.17;
    return shut + (ring(n, i) + sway * (i / (n - 1) - 0.5) - shut) * k;
  };
  const long = (n: number, i: number, shut: number, open: number) => {
    // Shut, some are further back than others, or there would be only one row of eyes to see.
    const back = shut * (0.62 + 0.38 * (((i * 7) % n) / (n - 1)));
    return back + (open - back) * k;
  };
  const rows = [
    { n: OUTER, shut: 82, open: 71, wide: 7.6, z: 6.8, fill: c.tail },
    { n: INNER, shut: 58, open: 50, wide: 6.8, z: 5.2, fill: mixHex(c.tail, GREEN_DARK, 0.55) },
  ];
  // What they lie on when they are shut, which is most of what is seen of them near his back.
  if (k < 0.6) {
    const s = 1 - k / 0.6;
    ctx.save();
    ctx.rotate(SHUT);
    oval(ctx, 26 * s, 0, 33 * s, 10.5 * s, pale(c.tail));
    ctx.restore();
  }
  for (const { n, shut, open, wide, z, fill } of rows) {
    ctx.fillStyle = pale(fill);
    ctx.beginPath();
    for (let i = 0; i < n; i++) vane(ctx, turn(n, i), long(n, i, shut, open), wide * (0.82 + 0.18 * k));
    ctx.fill();
    // Every other eye is under the next one until they are well apart.
    const less = Math.min(1, k * 2.5);
    for (let i = 0; i < n; i++) {
      if (i % 2 && !less) continue;
      const a = turn(n, i);
      const d = long(n, i, shut, open) * 0.88;
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      ctx.rotate(a);
      drawPlumeEye(ctx, i % 2 ? z * less : z, pale);
      ctx.restore();
    }
  }
  if (k < 0.15) return;
  // Where they come out: a scalloped shield of small feathers, green over gold.
  for (const [r, bump, n, fill] of [
    [27, 6.4, 10, GREEN_DARK],
    [18, 5, 8, GOLD],
  ] as const) {
    ctx.fillStyle = pale(fill);
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, Math.PI * 2);
    for (let i = 0; i < n; i++) {
      const a = ring(n, i);
      ctx.moveTo(Math.cos(a) * r * k + bump * k, Math.sin(a) * r * k);
      ctx.arc(Math.cos(a) * r * k, Math.sin(a) * r * k, bump * k, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

function eye(ctx: Ctx, kind: Pose["eye"], c: Palette) {
  ctx.strokeStyle = c.eye;
  ctx.lineWidth = 1.8;
  if (kind === "open" || kind === "angry") {
    oval(ctx, 1.8, -1.2, 2.2, 2.4, c.eye);
    oval(ctx, 2.6, -2, 0.8, 0.8, "#ffffff");
    return;
  }
  ctx.beginPath();
  if (kind === "hurt") {
    ctx.moveTo(-0.4, -3.4);
    ctx.lineTo(3.6, -1.2);
    ctx.lineTo(-0.4, 1);
  } else {
    const bow = kind === "closed" ? 2.4 : -3.4;
    ctx.moveTo(-1.2, -0.8);
    ctx.quadraticCurveTo(1.8, -0.8 + bow, 4.8, -0.8);
  }
  ctx.stroke();
}

/** A peacock on the origin, facing right. `p.fan` is how far open his tail is, and `p.back` is while he looks behind him. */
export function drawPeacock(ctx: Ctx, def: ChickenDef, p: Pose, palette?: Palette, rosette: Rank = 0) {
  const r = RIGS.peacock;
  const c = palette ?? def.colors;
  const pale = (colour: string) => (palette ? mixHex(colour, "#ffffff", 0.7) : colour);
  const fan = Math.max(0, Math.min(1, p.fan ?? 0));
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const hipY = -(r.hipY + p.by);
  const by = -r.bodyUp;
  // His tail does not lean when he does, or the end of it would be in the ground.
  ctx.save();
  ctx.translate(p.bx - 13 + fan * 9, hipY + by + 3 - fan * 3);
  ctx.rotate(p.rot * 0.4 - (p.tail ?? 0) * (1 - fan) * 0.4);
  train(ctx, c, fan, p.tail * fan, pale);
  ctx.restore();

  leg(ctx, r, shadesOf(c).leg, p.bx - r.hipDX * 0.8, hipY, -r.hipDX + p.f2x, -p.f2y);
  leg(ctx, r, c.leg, p.bx + r.hipDX * 0.8, hipY, r.hipDX + p.f1x, -p.f1y);
  ctx.translate(p.bx, hipY);
  ctx.rotate(p.rot);
  ctx.scale(p.sx, p.sy);

  const hx = r.headX + p.hx;
  const hy = by - r.headUp - p.hy;
  // A long neck out of a full breast, all the one blue.
  oval(ctx, 0, by, r.rx, r.ry, c.body, -0.16);
  oval(ctx, r.rx * 0.1, by + r.ry * 0.46, r.rx * 0.62, r.ry * 0.42, c.belly, -0.1);
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.moveTo(r.rx * 0.02, by - r.ry * 0.78);
  ctx.quadraticCurveTo(r.rx * 0.5, by - r.ry * 1.25, hx - 5.4, hy + 2);
  ctx.lineTo(hx + 5, hy + 3);
  ctx.quadraticCurveTo(r.rx * 1.04, by - r.ry * 0.9, r.rx * 0.97, by - r.ry * 0.02);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(p.back ? -1 : 1, 1);
  ctx.rotate(p.hrot);
  const R = r.headR;
  // His crown: five pins with a bead on each.
  ctx.strokeStyle = c.comb;
  ctx.lineWidth = 1.7;
  const pins = [-0.62, -0.32, 0, 0.32, 0.62].map((a) => [Math.sin(a - 0.12) * (R + 11), -Math.cos(a - 0.12) * (R + 11)] as const);
  ctx.beginPath();
  for (const [x, y] of pins) {
    ctx.moveTo(-0.6, -R * 0.6);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (const [x, y] of pins) oval(ctx, x, y, 2.7, 2.7, pale(BEAD));
  oval(ctx, 0, 0, R, R * 0.94, c.body);
  // White over his eye and under it.
  oval(ctx, 1.6, -4.4, 4.6, 1.7, pale(PALE), 0.14);
  oval(ctx, 1.8, 3, 4.8, 2.1, pale(PALE), -0.08);
  const gape = p.beak * 5;
  ctx.fillStyle = mixHex(c.beak, INK, 0.22);
  ctx.beginPath();
  ctx.moveTo(R * 0.72, 1);
  ctx.lineTo(R + 7, 2.6 + gape);
  ctx.lineTo(R * 0.6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.beak;
  ctx.beginPath();
  ctx.moveTo(R * 0.76, -2.6);
  ctx.quadraticCurveTo(R + 7, -2.2 - gape * 0.4, R + 9, 2.8 - gape * 0.4);
  ctx.lineTo(R * 0.74, 2.8);
  ctx.closePath();
  ctx.fill();
  eye(ctx, p.eye, c);
  ctx.restore();

  // The near wing, cream with dark bars, which is what is left of him that is plain.
  const len = r.wing * p.wingExt;
  ctx.save();
  ctx.translate(-r.rx * 0.02, by - r.ry * 0.08);
  ctx.rotate(p.wing);
  ctx.fillStyle = c.wing;
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.quadraticCurveTo(-len * 0.55, -13, -len * 1.04, 0);
  ctx.quadraticCurveTo(-len * 0.5, 13.5, 4, 6.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pale(BAR);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [x, half] of [
    [-0.22, 6.4],
    [-0.42, 6.2],
    [-0.62, 4.8],
    [-0.8, 2.8],
  ]) {
    ctx.moveTo(x * len, -half);
    ctx.quadraticCurveTo(x * len - 3, 0, x * len, half);
  }
  ctx.stroke();
  ctx.restore();

  if (rosette) drawRosette(ctx, r.rx * 0.56, by + 2, rosette);
  ctx.restore();
}
