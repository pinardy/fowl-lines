import type { Point } from "../game/types";
import { MILL } from "../game/mill";
import { YARDS } from "../game/yards";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, STRAW } from "../palette";
import { oval } from "./things";

// The windmill on its hill: whitewashed stone with a red cap, and four sails of cream cloth on wooden frames. The cap goes
// round to face the wind, as they do, so the sails are on the side it comes from. The hill is painted into the backdrop, and
// the rest is drawn afresh, since it never stands still.

type Ctx = CanvasRenderingContext2D;
export type Tint = (hex: string) => string;

const STONE = "#f3ead6";
const STONE_SHADE = "#d9cbab";
const STONE_DEEP = "#b9a784";
const WOOD = "#8a5f3a";
const WOOD_DEEP = "#5f3f26";

/** Everything here in the light the yard is in, which has had `wash` multiplied over it. */
export function tintFor(wash: string | null): Tint {
  if (!wash) return (hex) => hex;
  const over = [1, 3, 5].map((i) => parseInt(wash.slice(i, i + 2), 16) / 255);
  return (hex) => `rgb(${over.map((part, i) => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * part)).join()})`;
}

/** The hill it stands on, for the backdrop: a rise in the grass with a worn way up to the door. */
export function paintHill(ctx: Ctx, map: number) {
  const { mill } = YARDS[map];
  if (!mill) return;
  const { x, y } = mill;
  oval(ctx, x, y + 6, 178, 62, "#5fa457");
  oval(ctx, x, y - 1, 176, 62, "#79c06a");
  oval(ctx, x - 6, y - 8, 140, 46, "#86cb75");
  oval(ctx, x - 12, y - 13, 96, 30, "#93d381");
  // Worn earth round the door.
  oval(ctx, x + 4, y + 13, 66, 19, "#b98a5a");
  oval(ctx, x + 4, y + 12, 62, 16.5, "#cfa873");
}

/** A sack of flour, leaning a little. */
function sack(ctx: Ctx, c: Tint, x: number, y: number, z: number, lean: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.scale(z, z);
  oval(ctx, 0, -8, 8.4, 9, c("#cdb78d"));
  oval(ctx, -1.4, -9, 6.4, 7.4, c("#e4d2ab"));
  ctx.fillStyle = c("#e4d2ab");
  ctx.beginPath();
  ctx.moveTo(-2.4, -15);
  ctx.lineTo(-4.8, -20.6);
  ctx.lineTo(4.8, -20.6);
  ctx.lineTo(2.4, -15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(WOOD);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-2.6, -15.6);
  ctx.lineTo(2.6, -15.6);
  ctx.stroke();
  ctx.restore();
}

/** The tower, its foot on the origin, narrowing up to where the cap sits. */
function tower(ctx: Ctx, c: Tint) {
  const low = 50;
  const high = 31;
  const top = -104;
  const wall = (from: number, to: number, fill: string) => {
    ctx.fillStyle = c(fill);
    ctx.beginPath();
    ctx.moveTo(low * from, 6 + 8 * (1 - Math.max(from * from, to * to) * 0.6));
    ctx.lineTo(high * from, top);
    ctx.lineTo(high * to, top);
    ctx.lineTo(low * to, 6 + 8 * (1 - to * to));
    ctx.quadraticCurveTo(low * (from + to) * 0.5, 16, low * from, 6 + 8 * (1 - from * from));
    ctx.closePath();
    ctx.fill();
  };
  oval(ctx, 8, 9, 60, 14, "rgba(20,40,16,0.25)");
  wall(-1, 1, STONE);
  wall(0.34, 1, STONE_SHADE);
  wall(0.76, 1, STONE_DEEP);
  // Stones showing through the whitewash.
  for (const [x, y, w] of [
    [-34, -14, 11], [-18, -30, 9], [-30, -54, 8], [-8, -66, 9], [-22, -84, 7], [18, -22, 10], [27, -48, 8], [14, -78, 8], [-38, 0, 9], [30, -4, 11],
  ]) {
    ctx.fillStyle = c(x > 12 ? STONE_DEEP : STONE_SHADE);
    ctx.fillRect(x, y, w, 3.4);
    ctx.fillRect(x + w * 0.4, y + 4.6, w * 0.8, 3);
  }
  // The door, with a stone step, and a window above it.
  ctx.fillStyle = c(STONE_DEEP);
  ctx.fillRect(-19, 10, 34, 5);
  ctx.fillStyle = c(WOOD_DEEP);
  ctx.beginPath();
  ctx.moveTo(-15, 11);
  ctx.lineTo(-15, -14);
  ctx.arc(-2, -14, 13, Math.PI, 0);
  ctx.lineTo(11, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(BARN);
  ctx.beginPath();
  ctx.moveTo(-12, 11);
  ctx.lineTo(-12, -14);
  ctx.arc(-2, -14, 10, Math.PI, 0);
  ctx.lineTo(8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(BARN_DEEP);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const x of [-7, -2, 3]) {
    ctx.moveTo(x, -21);
    ctx.lineTo(x, 11);
  }
  ctx.stroke();
  oval(ctx, 5, -4, 1.6, 1.6, c(STRAW));
  // The gallery the miller stands on to see to the sails.
  ctx.fillStyle = c(WOOD_DEEP);
  ctx.fillRect(-52, -47, 104, 5);
  ctx.fillStyle = c(WOOD);
  ctx.fillRect(-52, -50, 104, 4.4);
  ctx.strokeStyle = c(WOOD_DEEP);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(s * 47, -44);
    ctx.lineTo(s * 40, -27);
    ctx.moveTo(s * 26, -44);
    ctx.lineTo(s * 24, -34);
  }
  ctx.stroke();
  ctx.strokeStyle = c(CREAM);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = -3; i <= 3; i++) {
    ctx.moveTo(i * 16.6, -50);
    ctx.lineTo(i * 16.6, -65);
  }
  ctx.moveTo(-51, -64);
  ctx.lineTo(51, -64);
  ctx.stroke();
  ctx.fillStyle = c(WOOD_DEEP);
  ctx.beginPath();
  ctx.arc(-3, -78, 8, Math.PI, 0);
  ctx.lineTo(5, -69);
  ctx.lineTo(-11, -69);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(CREAM);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-3, -85);
  ctx.lineTo(-3, -69);
  ctx.moveTo(-11, -76);
  ctx.lineTo(5, -76);
  ctx.stroke();
  sack(ctx, c, 31, 15, 1.05, 0.12);
  sack(ctx, c, 43, 17, 0.9, 0.34);
}

/** The cap, which is round, with a boarded skirt and a ball on the top. */
function cap(ctx: Ctx, c: Tint) {
  ctx.fillStyle = c(BARN_DEEP);
  ctx.fillRect(-36, -108, 72, 8);
  ctx.fillStyle = c(BARN);
  ctx.beginPath();
  ctx.moveTo(-36, -107);
  ctx.bezierCurveTo(-35, -134, -16, -147, 0, -148);
  ctx.bezierCurveTo(16, -147, 35, -134, 36, -107);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c("#9c3026");
  ctx.beginPath();
  ctx.moveTo(12, -107);
  ctx.bezierCurveTo(14, -130, 8, -142, 0, -148);
  ctx.bezierCurveTo(16, -147, 35, -134, 36, -107);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c("#d9604c");
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-28, -114);
  ctx.quadraticCurveTo(-24, -134, -8, -142);
  ctx.stroke();
}

/** One sail, reaching up from the hub at the origin. */
function sail(ctx: Ctx, c: Tint) {
  const long = MILL.sails;
  ctx.fillStyle = c(CREAM_DEEP);
  ctx.fillRect(1, -long + 2, 25, long - 25);
  ctx.fillStyle = c(CREAM);
  ctx.fillRect(3, -long + 4, 15, long - 29);
  ctx.strokeStyle = c("#a9825a");
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= 7; i++) {
    const y = -24 - ((long - 26) * i) / 7;
    ctx.moveTo(-7, y);
    ctx.lineTo(26, y);
  }
  for (const x of [-7, 13, 26]) {
    ctx.moveTo(x, -24);
    ctx.lineTo(x, -long + 2);
  }
  ctx.stroke();
  ctx.strokeStyle = c(WOOD_DEEP);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -long);
  ctx.stroke();
  ctx.strokeStyle = c(WOOD);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(-1, -long + 1);
  ctx.stroke();
}

/** The four of them, turned by `spin`, on a hub that points at where the wind comes from. */
function sails(ctx: Ctx, c: Tint, from: Point, spin: number) {
  ctx.save();
  ctx.translate(from.x * 33, -MILL.hub + from.y * 5);
  // Seen from the side they are narrower, and never quite edge on.
  const wide = Math.max(0.5, Math.abs(from.y));
  ctx.transform(wide, from.x * 0.1, 0, 1, 0, 0);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(spin * (from.y < 0 ? -1 : 1) + (i * Math.PI) / 2);
    sail(ctx, c);
    ctx.restore();
  }
  oval(ctx, 0, 0, 8, 8, c(WOOD_DEEP));
  oval(ctx, -1, -1, 5, 5, c(STRAW));
  oval(ctx, 0, 0, 1.8, 1.8, c(INK));
  ctx.restore();
}

/** The whole mill. `from` is where the wind comes from, a unit long. */
export function drawMill(ctx: Ctx, map: number, from: Point, spin: number, wash: string | null = null) {
  const { mill } = YARDS[map];
  if (!mill) return;
  const c = tintFor(wash);
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  ctx.translate(mill.x, mill.y);
  const behind = from.y < -0.35;
  if (behind) sails(ctx, c, from, spin);
  tower(ctx, c);
  // The pole the hub is on, sticking out of the cap.
  ctx.strokeStyle = c(WOOD_DEEP);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, -MILL.hub);
  ctx.lineTo(from.x * 33, -MILL.hub + from.y * 5);
  ctx.stroke();
  cap(ctx, c);
  if (!behind) sails(ctx, c, from, spin);
  ctx.restore();
}
