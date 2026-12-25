import type { ChickenDef, Palette, Rank } from "../game/types";
import { INK } from "../palette";
import { RIGS, drawRosette, leg, mixHex, shadesOf, type Pose } from "./chicken";
import { oval } from "./things";

// Hector and Wren, on the same rig as everybody and out of the same flat shapes. A turkey is mostly tail, with a small bare
// head a long way out in front of it. A wren is a ball with another tail, straight up. And Hector's pumpkins.

type Ctx = CanvasRenderingContext2D;

/** The skin of his head, which is as blue as his neck is red. */
const SKIN = "#93bdd2";
const TIP = "#f2dcae";
const BAND = "#3a2016";

/** The feathers of his fan, by the angle each points at: from low behind him to nearly over his head. */
const FAN = Array.from({ length: 9 }, (_, i) => Math.PI * (0.94 + (i / 8) * 0.72));

/** One feather out of the fan's middle, so long and so wide at the end. */
function feather(ctx: Ctx, a: number, long: number, wide: number) {
  const [x, y] = [Math.cos(a), Math.sin(a)];
  ctx.moveTo(0, 0);
  ctx.lineTo(x * long * 0.8 - y * wide, y * long * 0.8 + x * wide);
  ctx.quadraticCurveTo(x * long * 1.12 - y * wide * 0.7, y * long * 1.12 + x * wide * 0.7, x * long * 1.12, y * long * 1.12);
  ctx.quadraticCurveTo(x * long * 1.12 + y * wide * 0.7, y * long * 1.12 - x * wide * 0.7, x * long * 0.8 + y * wide, y * long * 0.8 - x * wide);
  ctx.closePath();
}

function turkeyEye(ctx: Ctx, kind: Pose["eye"], c: Palette) {
  ctx.strokeStyle = c.eye;
  ctx.lineWidth = 1.8;
  if (kind === "open" || kind === "angry") {
    oval(ctx, 1.6, -2, 2.3, 2.5, c.eye);
    oval(ctx, 2.4, -2.8, 0.8, 0.8, "#ffffff");
    if (kind === "open") return;
    ctx.beginPath();
    ctx.moveTo(-3, -6.6);
    ctx.lineTo(5, -4.4);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  if (kind === "hurt") {
    ctx.moveTo(-0.6, -4.4);
    ctx.lineTo(3.6, -2);
    ctx.lineTo(-0.6, 0.4);
  } else {
    const bow = kind === "closed" ? 2.4 : -3.2;
    ctx.moveTo(-1.4, -1.8);
    ctx.quadraticCurveTo(1.6, -1.8 + bow, 4.6, -1.8);
  }
  ctx.stroke();
}

/** A turkey on the origin, facing right. `p.tail` opens his fan, or shuts it if it is less than nothing. */
export function drawTurkey(ctx: Ctx, def: ChickenDef, p: Pose, palette?: Palette, rosette: Rank = 0) {
  const r = RIGS.turkey;
  const c = palette ?? def.colors;
  const pale = (colour: string) => (palette ? mixHex(colour, "#ffffff", 0.7) : colour);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const hipY = -(r.hipY + p.by);
  leg(ctx, r, shadesOf(c).leg, p.bx - r.hipDX * 0.8, hipY, -r.hipDX + p.f2x, -p.f2y);
  leg(ctx, r, c.leg, p.bx + r.hipDX * 0.8, hipY, r.hipDX + p.f1x, -p.f1y);

  ctx.translate(p.bx, hipY);
  ctx.rotate(p.rot);
  ctx.scale(p.sx, p.sy);
  const by = -r.bodyUp;

  // The fan, in rings: pale tips, a dark band, and the brown of it. All the tips go first, so that they make one edge.
  ctx.save();
  ctx.translate(-r.rx * 0.36, by - r.ry * 0.05);
  const open = Math.max(0.2, 1 + p.tail);
  const mid = FAN[4];
  for (const [long, wide, fill] of [
    [53, 9.6, pale(TIP)],
    [47, 9.2, pale(BAND)],
    [41, 8.6, c.tail],
    [23, 5.4, shadesOf(c).tail],
  ] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const a of FAN) feather(ctx, mid + (a - mid) * open, long, wide);
    ctx.fill();
  }
  // And a dark line between one feather and the next.
  ctx.strokeStyle = shadesOf(c).tail;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 1; i < FAN.length; i++) {
    const a = mid + ((FAN[i] + FAN[i - 1]) / 2 - mid) * open;
    ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
    ctx.lineTo(Math.cos(a) * 41, Math.sin(a) * 41);
  }
  ctx.stroke();
  ctx.restore();

  const hx = r.headX + p.hx;
  const hy = by - r.headUp - p.hy;
  // His neck, brown at the bottom and bare from there up.
  const neck = (fill: string, wide: number, from: number) => {
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide;
    ctx.beginPath();
    const [x0, y0] = [r.rx * 0.5, by - r.ry * 0.35];
    const [cx, cy] = [r.rx * 0.98, by - r.ry * 0.7];
    const at = (t: number) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * hx, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * (hy + 3)] as const;
    ctx.moveTo(...at(from));
    for (let t = from; t <= 1.001; t += 0.125) ctx.lineTo(...at(t));
    ctx.stroke();
  };
  neck(c.body, 19, 0);
  oval(ctx, 0, by, r.rx, r.ry, c.body);
  oval(ctx, r.rx * 0.06, by + r.ry * 0.45, r.rx * 0.6, r.ry * 0.4, c.belly);
  neck(c.comb, 11.5, 0.5);

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.hrot);
  // His wattle swings with his head.
  ctx.fillStyle = c.comb;
  ctx.beginPath();
  ctx.moveTo(-3, 5);
  ctx.quadraticCurveTo(-1, 23 - p.hy * 0.2, 5, 22 - p.hy * 0.2);
  ctx.quadraticCurveTo(10.5, 18, 8.5, 4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0, 0, r.headR, r.headR * 0.94, pale(SKIN));
  oval(ctx, -2.6, -3.4, 4.4, 3, pale("#c3dde8"), -0.4);
  const gape = p.beak * 5;
  ctx.fillStyle = mixHex(c.beak, INK, 0.2);
  ctx.beginPath();
  ctx.moveTo(6.5, 1.5);
  ctx.lineTo(16, 5 + gape);
  ctx.lineTo(5.5, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.beak;
  ctx.beginPath();
  ctx.moveTo(6.5, -3);
  ctx.quadraticCurveTo(15, -2.5 - gape * 0.5, 18, 4.6 - gape * 0.4);
  ctx.lineTo(6.5, 4);
  ctx.closePath();
  ctx.fill();
  // The bit that hangs over his beak.
  ctx.strokeStyle = c.comb;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(6, -6);
  ctx.quadraticCurveTo(14, -8, 13.4, 1);
  ctx.quadraticCurveTo(13.2, 5, 13.8, 8.5 + p.beak * 2);
  ctx.stroke();
  turkeyEye(ctx, p.eye, c);
  ctx.restore();

  // The near wing, barred.
  const len = r.wing * p.wingExt;
  ctx.save();
  ctx.translate(r.rx * 0.1, by - r.ry * 0.06);
  ctx.rotate(p.wing);
  ctx.fillStyle = c.wing;
  ctx.beginPath();
  ctx.moveTo(5, -7);
  ctx.quadraticCurveTo(-len * 0.55, -17, -len * 1.04, 0);
  ctx.quadraticCurveTo(-len * 0.5, 18, 5, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pale(TIP);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (const [x, half] of [
    [-0.42, 7.2],
    [-0.62, 6],
    [-0.8, 3.8],
  ]) {
    ctx.moveTo(x * len, -half);
    ctx.quadraticCurveTo(x * len - 3.5, 0, x * len, half);
  }
  ctx.stroke();
  ctx.restore();

  if (rosette) drawRosette(ctx, r.rx * 0.56, by + 3, rosette);
  ctx.restore();
}

/** How much smaller than on anybody else a rosette is on her, or there would be nothing else to see. */
const SMALL = 0.68;

/** A wren on the origin, facing right. She is as round as an egg, and her tail stands up behind her. */
export function drawWren(ctx: Ctx, def: ChickenDef, p: Pose, palette?: Palette, rosette: Rank = 0) {
  const r = RIGS.wren;
  const c = palette ?? def.colors;
  const dark = mixHex(c.wing, INK, 0.35);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const hipY = -(r.hipY + p.by);
  leg(ctx, r, shadesOf(c).leg, p.bx - r.hipDX * 0.8, hipY, -r.hipDX + p.f2x, -p.f2y);
  leg(ctx, r, c.leg, p.bx + r.hipDX * 0.8, hipY, r.hipDX + p.f1x, -p.f1y);
  ctx.translate(p.bx, hipY);
  ctx.rotate(p.rot);
  ctx.scale(p.sx, p.sy);
  const by = -r.bodyUp;

  ctx.save();
  ctx.translate(-r.rx * 0.72, by - 3);
  ctx.rotate(-0.42 - p.tail * 1.4);
  ctx.fillStyle = c.tail;
  ctx.beginPath();
  ctx.moveTo(-4.4, 3);
  ctx.lineTo(-5.8, -21);
  ctx.quadraticCurveTo(-0.5, -24.5, 4.6, -21);
  ctx.lineTo(5, 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (const y of [-7, -12, -17]) {
    ctx.moveTo(-4.6, y);
    ctx.lineTo(4.2, y);
  }
  ctx.stroke();
  ctx.restore();

  oval(ctx, 0, by, r.rx, r.ry, c.body);
  oval(ctx, r.rx * 0.34, by + r.ry * 0.32, r.rx * 0.6, r.ry * 0.58, c.belly, -0.3);

  ctx.save();
  ctx.translate(r.headX + p.hx * 0.6, by - r.headUp - p.hy * 0.6);
  ctx.rotate(p.hrot);
  const R = r.headR;
  // A long thin beak, up a little: she has a lot to say.
  const gape = p.beak * 5;
  ctx.fillStyle = c.beak;
  ctx.beginPath();
  ctx.moveTo(R * 0.7, -2.4);
  ctx.lineTo(R + 10.5, -2.4 - gape * 0.7);
  ctx.lineTo(R * 0.7, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(R * 0.7, 0);
  ctx.lineTo(R + 8.5, -0.8 + gape * 0.6);
  ctx.lineTo(R * 0.6, 3.6);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0, 0, R, R * 0.94, c.body);
  oval(ctx, R * 0.36, R * 0.5, R * 0.62, R * 0.42, c.belly);
  // The pale stripe over her eye.
  ctx.strokeStyle = palette ? "#ffffff" : "#f6e8c9";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(R * 0.72, -R * 0.4);
  ctx.quadraticCurveTo(0, -R * 0.78, -R * 0.8, -R * 0.24);
  ctx.stroke();
  ctx.strokeStyle = c.eye;
  ctx.lineWidth = 1.7;
  if (p.eye === "open" || p.eye === "angry") {
    oval(ctx, R * 0.24, -R * 0.08, 2.3, 2.5, c.eye);
    oval(ctx, R * 0.24 + 0.8, -R * 0.08 - 0.9, 0.8, 0.8, "#ffffff");
  } else {
    const bow = p.eye === "closed" ? 2.2 : p.eye === "happy" ? -3 : 0;
    ctx.beginPath();
    ctx.moveTo(-0.6, -0.6 - (p.eye === "hurt" ? 2 : 0));
    ctx.quadraticCurveTo(R * 0.24, -0.6 + bow, R * 0.5, -0.6);
    if (p.eye === "hurt") ctx.lineTo(-0.6, 1.4);
    ctx.stroke();
  }
  ctx.restore();

  const len = r.wing * p.wingExt;
  ctx.save();
  ctx.translate(r.rx * 0.12, by - 1);
  ctx.rotate(p.wing);
  ctx.fillStyle = c.wing;
  ctx.beginPath();
  ctx.moveTo(3, -4.4);
  ctx.quadraticCurveTo(-len * 0.6, -8.4, -len, 0);
  ctx.quadraticCurveTo(-len * 0.5, 9, 3, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const [x, half] of [
    [-0.4, 4],
    [-0.62, 3],
  ]) {
    ctx.moveTo(x * len, -half);
    ctx.lineTo(x * len - 1, half);
  }
  ctx.stroke();
  ctx.restore();
  if (rosette) {
    ctx.translate(r.rx * 0.6, by + 3);
    ctx.scale(SMALL, SMALL);
    drawRosette(ctx, 0, 0, rosette);
  }
  ctx.restore();
}

const RIND = "#e8812f";
const RIND_LIT = "#f5a352";
const RIND_DARK = "#c1611f";

/**
 * A pumpkin with its middle on the origin, `z` from there to its side. `spin` is how far round it has rolled, end over end
 * towards the right: its ribs go round with it, and so does the stalk.
 */
export function drawPumpkin(ctx: Ctx, z: number, spin: number) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.rotate(spin);
  // The stalk first, so that it comes out from under the top.
  ctx.fillStyle = "#4d7a35";
  ctx.beginPath();
  ctx.moveTo(-z * 0.2, -z * 0.7);
  ctx.lineTo(-z * 0.12, -z * 1.2);
  ctx.lineTo(z * 0.2, -z * 1.26);
  ctx.lineTo(z * 0.2, -z * 0.7);
  ctx.closePath();
  ctx.fill();
  for (const s of [-1, 1]) oval(ctx, s * z * 0.56, 0, z * 0.5, z * 0.78, RIND_DARK);
  for (const s of [-1, 1]) oval(ctx, s * z * 0.34, 0, z * 0.46, z * 0.86, RIND);
  oval(ctx, 0, 0, z * 0.34, z * 0.9, RIND_LIT);
  ctx.strokeStyle = RIND_DARK;
  ctx.lineWidth = z * 0.1;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(s * z * 0.14, -z * 0.8);
    ctx.quadraticCurveTo(s * z * 0.52, 0, s * z * 0.14, z * 0.8);
  }
  ctx.stroke();
  ctx.restore();
}
/** What is left of one, for the bits that fly. */
export const PUMPKIN_BITS = [RIND, RIND_LIT, RIND_DARK, "#ffd98a"];
