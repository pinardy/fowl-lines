import type { Game, Raider, RaiderId } from "../game/types";
import { SURPRISE } from "../game/disguise";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW, STRAW_DEEP } from "../palette";
import { tri } from "./critters";
import type { Particles } from "./particles";
import { oval } from "./things";

// A raider dressed as a hen, and the same one a moment later. He is about as big as Henrietta and the same colours, so that
// he will pass for her at a glance. But he has big dark feet and a roll to his walk, his tail hangs out behind, his nose is
// under the beak, one ear has come through the hood, and it is all held on with string.

type Ctx = CanvasRenderingContext2D;

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

interface Fur {
  coat: string;
  dark: string;
  pale: string;
  /** The end of his tail, how long and how thick it is, and how big he is. */
  tip: string;
  long: number;
  thick: number;
  size: number;
}

const FUR: Partial<Record<RaiderId, Fur>> = {
  weasel: { coat: "#9a6a3c", dark: "#4a2f1b", pale: "#f0dfc0", tip: "#3f2316", long: 34, thick: 4.5, size: 0.9 },
  badger: { coat: "#77706a", dark: "#2b2622", pale: "#f4efe6", tip: "#8d8680", long: 17, thick: 9, size: 1.1 },
  wolf: { coat: "#5c6472", dark: "#2a2f38", pale: "#c9ccd2", tip: "#2a2f38", long: 34, thick: 9.5, size: 1.16 },
};
const FOX: Fur = { coat: "#e2742f", dark: "#3f2316", pale: CREAM, tip: CREAM, long: 34, thick: 10, size: 1 };
const furOf = (kind: RaiderId): Fur => FUR[kind] ?? FOX;

/** The yard's units to one of these, for the size of a hen. */
const SCALE = 0.6;
/** How much taller he stands with it on than he does without, for whatever goes over his head. */
export const TALLER = 24;

const line = (ctx: Ctx, color: string, width: number, ...at: [x: number, y: number][]) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  at.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
};

/** His own tail, from a place on his back. `up` turns it. */
function brush(ctx: Ctx, f: Fur, x: number, y: number, up: number, fat: number = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(up);
  const t = f.thick * fat;
  ctx.fillStyle = f.coat;
  ctx.beginPath();
  ctx.moveTo(4, -3);
  ctx.quadraticCurveTo(-f.long * 0.5, -t * 1.5, -f.long, -t * 0.3);
  ctx.quadraticCurveTo(-f.long * 1.12, t * 0.3, -f.long, t * 0.6);
  ctx.quadraticCurveTo(-f.long * 0.45, t * 1.4, 4, 4);
  ctx.closePath();
  ctx.fill();
  // The end of it, with a ragged edge where the colours meet.
  ctx.fillStyle = f.tip;
  ctx.beginPath();
  ctx.moveTo(-f.long * 0.7, -t * 0.88);
  ctx.quadraticCurveTo(-f.long * 0.98, -t * 0.6, -f.long * 1.06, t * 0.16);
  ctx.quadraticCurveTo(-f.long * 0.96, t * 0.85, -f.long * 0.68, t * 0.98);
  ctx.lineTo(-f.long * 0.8, t * 0.45);
  ctx.lineTo(-f.long * 0.66, t * 0.05);
  ctx.lineTo(-f.long * 0.8, -t * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A leg of his own, in no way a hen's, and the big foot on the end of it. */
function paw(ctx: Ctx, f: Fur, x: number, y: number, toX: number, toY: number, far: boolean) {
  const shade = far ? INK : f.dark;
  line(ctx, shade, 6.4, [x, y], [toX, toY - 4]);
  oval(ctx, toX + 4.5, toY - 3.4, 9.4, 4.6, shade);
  if (far) return;
  line(ctx, f.coat, 1.3, [toX + 8, toY - 5], [toX + 9.2, toY - 2]);
  line(ctx, f.coat, 1.3, [toX + 4, toY - 5.4], [toX + 5, toY - 2.4]);
}

function ear(ctx: Ctx, f: Fur, x: number, y: number, turn: number, tall: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  if (f === FUR.badger || f === FUR.weasel) {
    oval(ctx, 0, -tall * 0.35, 5, 5.4, f.dark);
    oval(ctx, 0.4, -tall * 0.35, 2.6, 3, f.pale);
  } else {
    tri(ctx, f.coat, -6, 2, 0, -tall, 6, 2);
    tri(ctx, f.dark, -2.6, -tall * 0.5, 0, -tall, 2.6, -tall * 0.5);
  }
  ctx.restore();
}

/** The comb: a strip of red felt, cut out by somebody in a hurry. */
function comb(ctx: Ctx) {
  ctx.fillStyle = BARN;
  ctx.beginPath();
  ctx.moveTo(-11, 1);
  ctx.quadraticCurveTo(-9, -13, -4, -4);
  ctx.quadraticCurveTo(0, -17, 4.5, -4.5);
  ctx.quadraticCurveTo(9, -13, 12, 2);
  ctx.closePath();
  ctx.fill();
}

/** The beak: a yellow cone, on a string. */
function cone(ctx: Ctx, x: number, y: number, turn: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  tri(ctx, STRAW, 0, -6.6, 15, 0.6, 0, 6.8);
  tri(ctx, STRAW_DEEP, 0, 2.4, 15, 0.6, 0, 6.8);
  ctx.restore();
}

/** In his costume, standing on the origin and facing right. `stride` is how far he has walked. */
function drawDressed(ctx: Ctx, kind: RaiderId, stride: number) {
  const f = furOf(kind);
  const step = Math.sin(stride);
  const lift = Math.cos(stride);
  // He rolls from side to side as he goes. It is not easy to walk like a hen.
  const roll = step * 0.1;
  const bob = Math.abs(lift) * 2.4;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  paw(ctx, f, -8, -22, -9 - step * 9, -Math.max(0, -lift) * 5, true);
  paw(ctx, f, 7, -22, 5 + step * 9, -Math.max(0, lift) * 5, false);
  ctx.translate(0, -bob);
  ctx.rotate(roll);
  brush(ctx, f, -20, -30, -0.42 - step * 0.16);
  // The tail that is part of it: three feathers in a bunch.
  for (const [x, y, color] of [
    [-37, -54, "#d9c69f"],
    [-37, -63, CREAM_DEEP],
    [-29, -70, CREAM_DEEP],
  ] as const)
    line(ctx, color, 8.4, [-20, -50], [x, y]);
  oval(ctx, 0, -43, 30, 27, CREAM);
  oval(ctx, 2, -31, 17, 11, CREAM_DEEP);
  // The hem has come up short, and there is some of him to be seen under it.
  ctx.fillStyle = f.coat;
  ctx.beginPath();
  ctx.moveTo(-15, -20.4);
  ctx.quadraticCurveTo(1, -9.4, 17, -21);
  ctx.quadraticCurveTo(12, -23, 9, -20);
  ctx.quadraticCurveTo(5, -24, 0, -20);
  ctx.quadraticCurveTo(-5, -24, -8, -20);
  ctx.quadraticCurveTo(-11, -23, -15, -20.4);
  ctx.fill();
  // The seam down the front, in big stitches, and a patch.
  line(ctx, "#b08a55", 1.7, [23, -52], [26, -42], [24, -32]);
  for (const [x, y] of [
    [24, -49],
    [26, -42.5],
    [25, -36],
  ])
    line(ctx, "#b08a55", 1.7, [x - 3.4, y - 0.6], [x + 3.2, y + 1]);
  // The hood, and what is in it.
  ctx.save();
  ctx.translate(9, -73 - step * 0.8);
  ctx.rotate(-roll * 0.6 + 0.04);
  line(ctx, CREAM, 20, [-3, 16], [0, 2]);
  ear(ctx, f, -10, -9, -0.42, 15);
  oval(ctx, 0, 0, 15, 14.5, CREAM);
  ctx.save();
  ctx.translate(2, -11.5);
  ctx.rotate(0.12);
  comb(ctx);
  ctx.restore();
  // His face, in the hole that was cut for it: a snout, with the beak tied over the top half of it.
  oval(ctx, 7, 1.6, 9.4, 8.4, f.coat);
  oval(ctx, 12.5, 5.6, 9, 5, f.pale);
  line(ctx, "#8a6a3c", 1.4, [13, -0.5], [2, -2.6], [-14.4, 1.4]);
  cone(ctx, 12.6, 1.4, 0.05);
  oval(ctx, 21.4, 5.6, 2.9, 2.5, INK);
  // Eyes to the side, to see who is looking.
  oval(ctx, 6.4, -2.6, 3.7, 3.9, "#ffffff");
  oval(ctx, 5 + (Math.sin(stride * 0.23) > 0 ? 2.6 : 0), -2, 1.9, 2.2, INK);
  line(ctx, f.dark, 2, [2.4, -7.6], [10.4, -5.8]);
  tri(ctx, BARN, 8.6, 9.4, 13.4, 9.6, 10.4, 18);
  ctx.restore();
  // A wing that is only sewn on at the one end, and flaps.
  ctx.save();
  ctx.translate(3, -49);
  ctx.rotate(-0.34 + step * 0.13);
  ctx.fillStyle = "#e6d3aa";
  ctx.beginPath();
  ctx.moveTo(3, -8);
  ctx.quadraticCurveTo(-18, -13, -28, 0);
  ctx.quadraticCurveTo(-24, 3.4, -20, 2.6);
  ctx.quadraticCurveTo(-19, 8, -11, 7);
  ctx.quadraticCurveTo(-7, 12, 3, 8);
  ctx.closePath();
  ctx.fill();
  line(ctx, "#b08a55", 1.6, [0, -5.4], [3.6, -3.4]);
  line(ctx, "#b08a55", 1.6, [0, 0], [4, 0.6]);
  line(ctx, "#b08a55", 1.6, [0, 5.4], [3.6, 4]);
  ctx.restore();
  ctx.restore();
}

/** Found out: up on his toes with his paws in the air, the beak round his neck and the rest of it about his feet. `part` goes from 0 to 1. */
function drawCaught(ctx: Ctx, kind: RaiderId, part: number) {
  const f = furOf(kind);
  const still = calm.matches;
  // Up off the ground with the shock of it, and then a shiver.
  const hop = still ? 0 : Math.sin(Math.min(1, part * 4.5) * Math.PI) * 13;
  const shiver = still || part < 0.24 ? 0 : Math.sin(part * 120) * 0.9;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // What was the hen.
  oval(ctx, -4, -3, 27, 6.6, CREAM_DEEP);
  oval(ctx, -10, -6, 16, 6.4, CREAM);
  oval(ctx, 12, -5, 11, 5.4, CREAM);
  ctx.save();
  ctx.translate(-20, -10);
  ctx.rotate(-0.5);
  comb(ctx);
  ctx.restore();
  ctx.translate(shiver, -hop);
  brush(ctx, f, -9, -24, 0.72, 1.35);
  paw(ctx, f, -5, -22, -9, -3, true);
  paw(ctx, f, 6, -22, 6, -2, false);
  // The far arm, the body, and the near arm over it.
  const arm = (x: number, toX: number, toY: number, color: string) => {
    line(ctx, color, 6, [x, -50], [toX * 0.8, -52], [toX, toY]);
    oval(ctx, toX, toY - 2, 4.8, 5, f.dark);
  };
  arm(5, 25, -72, f.dark);
  oval(ctx, 0, -38, 14, 21, f.coat);
  oval(ctx, 5, -35, 8, 15, f.pale);
  arm(-7, -23, -72, f.coat);
  ctx.save();
  ctx.translate(2, -66);
  ctx.rotate(-0.06);
  ear(ctx, f, -9, -10, -0.5, 17);
  ear(ctx, f, 8, -11, 0.34, 17);
  oval(ctx, 0, 0, 15.5, 13.5, f.coat);
  if (kind === "badger") {
    oval(ctx, 1, 0, 14, 12, f.pale);
    line(ctx, f.dark, 7, [-7, -7.6], [-4.4, 1]);
    line(ctx, f.dark, 7, [7.4, -8.6], [8, 1]);
  }
  oval(ctx, 8, 6, 10.4, 6.6, f.pale);
  oval(ctx, 17, 3.4, 3.2, 2.7, INK);
  // Oh.
  oval(ctx, 9.4, 9, 3.4, 3.8, BARN_DEEP);
  for (const x of [-3.4, 7.6]) {
    oval(ctx, x, -3.6, 5, 5.6, "#ffffff");
    oval(ctx, x + 0.8, -3.2, 1.7, 1.9, INK);
  }
  // A feather that will not come off.
  ctx.save();
  ctx.translate(-2, -13);
  ctx.rotate(-0.35);
  oval(ctx, 0, -7, 3, 8.4, CREAM);
  line(ctx, "#d9c69f", 1.2, [0, 1], [0, -12]);
  ctx.restore();
  ctx.restore();
  // The beak has gone down round his neck.
  line(ctx, "#8a6a3c", 1.6, [-9, -55], [3, -49], [13, -54]);
  cone(ctx, 2, -48, 1.2);
  ctx.restore();
}

/** Whether he has to be drawn from here and not with the rest. */
export const inCostume = (g: Game, r: Raider): boolean => r.hen || r.caught > g.tick;

/** Him in the yard, with the origin between his feet. He faces the way he is going. */
export function drawInCostume(ctx: Ctx, g: Game, r: Raider) {
  const z = SCALE * furOf(r.kind).size;
  ctx.save();
  ctx.scale(r.face * z, z);
  if (r.hen) drawDressed(ctx, r.kind, r.stride * 0.62);
  else drawCaught(ctx, r.kind, 1 - (r.caught - g.tick) / SURPRISE);
  ctx.restore();
}

/** His picture for a card, `w` by `h`: all of him, with the tail well in view. */
export function drawHenPicture(ctx: Ctx, kind: RaiderId, w: number, h: number) {
  const z = Math.min(w / 100, (h - 6) / 100);
  ctx.save();
  ctx.translate(w / 2 + 9 * z, h - 4);
  ctx.scale(z, z);
  drawDressed(ctx, kind, 0.7);
  ctx.restore();
}

/** The costume coming off: a puff of feathers, and what there is to be had for it. */
export function showUnmasked(p: Particles, { x, y, n }: { x: number; y: number; n: number }) {
  p.dust(x, y - 14, CREAM, 8);
  p.feathers(x, y - 26, CREAM, 12, 3);
  p.feathers(x, y - 20, CREAM_DEEP, 5, 2.2);
  if (n) p.word(x, y - 66, `+${n}`, STRAW, 20);
}
