import type { Game, Point, Raider } from "../game/types";
import { isWinter } from "../game/frost";
import { strawSpot } from "../game/moving";
import { hasMagpie, stopsBy } from "../game/scarecrow";
import { CREAM, INK, STRAW, STRAW_DEEP } from "../palette";
import { oval } from "./things";
import { text } from "./text";

// The scarecrow: straw in a patched coat, on a post, with a stick across his shoulders for arms. He sways a little in
// the wind. Once everybody is used to him there is a magpie on his arm.

type Ctx = CanvasRenderingContext2D;

/** What he goes by where a bird or a raider would have a number. Nobody else has one below 0. */
export const HIM = -1;

/** His coat, and where it is in shadow. In the winter yard he has another, or he would be lost against the snow. */
const COATS = { summer: ["#5f6f9a", "#48557b"], winter: ["#8a5670", "#6b3f57"] } as const;
const SACK = "#e2c48f";
const FELT = "#6b4a33";

const calm = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

function shape(ctx: Ctx, fill: string, ...at: [x: number, y: number][]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of at) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function line(ctx: Ctx, stroke: string, wide: number, x0: number, y0: number, x1: number, y1: number) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = wide;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

/** A tuft of straw sticking out from a place, `a` being which way. */
function tuft(ctx: Ctx, x: number, y: number, a: number, long: number) {
  for (let i = -2; i <= 2; i++) line(ctx, i % 2 ? STRAW_DEEP : STRAW, 2, x, y, x + Math.cos(a + i * 0.26) * long * (1 - Math.abs(i) * 0.1), y + Math.sin(a + i * 0.26) * long * (1 - Math.abs(i) * 0.1));
}

/** A small square of something else, sewn on. */
function patch(ctx: Ctx, x: number, y: number, z: number, turn: number, fill: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = fill;
  ctx.fillRect(-z / 2, -z / 2, z, z);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 0.9;
  ctx.setLineDash([1.6, 1.8]);
  ctx.strokeRect(-z / 2, -z / 2, z, z);
  ctx.restore();
}

/** A magpie sitting quite at home, facing left, with her feet on the origin. */
function perched(ctx: Ctx, tick: number) {
  // Every so often she dips her tail, or looks the other way.
  const dip = Math.max(0, Math.sin(tick * 0.045) - 0.8) * 1.6;
  const look = Math.sin(tick * 0.017) > 0.55 ? -1 : 1;
  line(ctx, INK, 1.3, -1.4, 1, -1.4, -3);
  line(ctx, INK, 1.3, 1.4, 1, 1.4, -3);
  ctx.save();
  ctx.translate(0, -9);
  ctx.rotate(0.35 + dip * 0.3);
  shape(ctx, "#1f4f4a", [4, -2.6], [22, -0.6], [22, 2.6], [4, 3]);
  oval(ctx, 0, 0, 9, 6.4, "#1d1b22");
  oval(ctx, -3.6, 2.4, 5.4, 3.8, "#f4efe6");
  oval(ctx, 3.6, -0.8, 6.4, 3.2, "#24384f", 0.12);
  oval(ctx, 0, -2.6, 3.4, 1.7, "#f4efe6", 0.2);
  ctx.restore();
  ctx.save();
  ctx.translate(-7, -16.5);
  ctx.scale(look, 1);
  shape(ctx, "#3a3036", [-3.6, -1.8], [-10, 0.6], [-3.6, 2.2]);
  oval(ctx, 0, 0, 5, 4.7, "#1d1b22");
  oval(ctx, -1.6, -1, 1.5, 1.5, "#f4efe6");
  oval(ctx, -1.9, -1, 0.8, 0.8, INK);
  ctx.restore();
}

/** Him, with his foot on the origin. */
export function drawStraw(ctx: Ctx, tick: number, winter: boolean, magpie: boolean) {
  const t = calm?.matches ? 0 : tick;
  const [coat, deep] = COATS[winter ? "winter" : "summer"];
  const wind = Math.sin(t * 0.035) * 0.6 + Math.sin(t * 0.083 + 1) * 0.4;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  oval(ctx, 0, 1, 17, 5.5, "rgba(20,8,2,0.26)");
  oval(ctx, 0, 0, 7, 3, "#7a5233");
  ctx.rotate(wind * 0.03);
  line(ctx, "#7a5233", 5, 0, 0, 0, -50);
  line(ctx, "#96703f", 1.6, -1.2, -2, -1.2, -16);
  // The stick, and what his hands are made of.
  line(ctx, "#7a5233", 4, -30, -43, 30, -45);
  tuft(ctx, -26, -43, Math.PI - 0.15, 11);
  tuft(ctx, 26, -45, 0.05, 11);
  // Straw out of the bottom of the coat, and the coat, blown about at the hem.
  for (const x of [-8, 0, 8]) tuft(ctx, x, -14, Math.PI / 2 + wind * 0.12, 9);
  const hem = wind * 1.8;
  shape(ctx, deep, [-9, -49], [9, -49], [13 + hem, -11], [5 + hem, -13], [hem, -10], [-6 + hem, -13], [-13 + hem, -11]);
  // The sleeves, hanging from the stick.
  shape(ctx, coat, [-6, -50], [-27, -47.5], [-28 + hem * 0.5, -35], [-9, -37]);
  shape(ctx, coat, [6, -50], [27, -49.5], [28 + hem * 0.5, -37], [9, -37]);
  shape(ctx, coat, [-9, -50], [9, -50], [11 + hem * 0.8, -14], [3 + hem, -16], [-3 + hem, -14], [-11 + hem * 0.8, -16]);
  line(ctx, deep, 1.4, 0, -44, hem * 0.8, -16);
  patch(ctx, -5.5, -22, 7, 0.15, "#c8553d");
  patch(ctx, 6.4, -37.5, 6, -0.2, "#7da05a");
  patch(ctx, 20, -43.5, 6, 0.1, STRAW);
  // Tied round the middle with string.
  line(ctx, SACK, 2.4, -9.6, -29, 10, -29);
  line(ctx, SACK, 1.8, 3, -29, 5 + wind, -22);
  line(ctx, SACK, 1.8, 3, -29, 0.5 + wind, -23);
  // His head: a sack, tied at the neck.
  tuft(ctx, -3, -50, Math.PI - 0.5, 9);
  tuft(ctx, 3, -50, 0.5, 9);
  ctx.translate(0, -50);
  ctx.rotate(wind * 0.04 - 0.05);
  oval(ctx, 0, -9, 10.4, 10.6, "#c9a66d");
  oval(ctx, -0.8, -9.8, 9.6, 9.8, SACK);
  for (const [x, y, r] of [
    [-4.4, -10, 2.1],
    [3.6, -10.4, 1.7],
  ]) {
    oval(ctx, x, y, r, r, INK);
    oval(ctx, x - 0.6, y - 0.6, 0.6, 0.6, CREAM);
  }
  shape(ctx, "#ee8f3b", [-1.6, -8], [1.4, -8.2], [-0.4, -4.6]);
  ctx.strokeStyle = "#7d5a3f";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-5.6, -4.6);
  ctx.quadraticCurveTo(-0.4, -0.6, 5, -5);
  for (const [x, y] of [
    [-3, -3],
    [0, -2.4],
    [2.8, -3.2],
  ]) {
    ctx.moveTo(x, y - 1.5);
    ctx.lineTo(x, y + 1.5);
  }
  ctx.stroke();
  if (winter) {
    // One end of it gets the wind.
    ctx.strokeStyle = "#b5392c";
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(6, 2.6);
    ctx.quadraticCurveTo(14, 2 - wind * 2, 21, 6 - wind * 4);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-7.4, 1);
    ctx.quadraticCurveTo(0, 5.4, 7.4, 0.8);
    ctx.stroke();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (const [x, y] of [
      [-3.4, 3],
      [3, 3],
      [16, 3.4 - wind * 2.6],
    ]) {
      ctx.moveTo(x, y - 2.3);
      ctx.lineTo(x, y + 2.3);
    }
    ctx.stroke();
  }
  // The hat has seen better days.
  ctx.translate(-0.5, -16.4);
  ctx.rotate(-0.1);
  tuft(ctx, -8, 1, Math.PI - 0.8, 6);
  tuft(ctx, 8, 1, 0.8, 6);
  oval(ctx, 0, 0, 16.5, 4.2, "#523725");
  oval(ctx, 0, -1, 16, 3.6, FELT);
  shape(ctx, FELT, [-8.6, -1], [-6.6, -12.4], [-1, -10.8], [5.8, -13.4], [8.6, -1]);
  shape(ctx, STRAW, [-8.6, -1.2], [-8, -4.6], [8, -4.6], [8.6, -1.2]);
  if (winter) {
    oval(ctx, -0.4, -12.6, 7, 2.6, "#f1f7fb");
    oval(ctx, -11.4, -1.8, 4.4, 1.7, "#f1f7fb");
    oval(ctx, 11.6, -1.8, 4, 1.6, "#f1f7fb");
  }
  ctx.restore();
  if (!magpie) return;
  ctx.save();
  ctx.rotate(wind * 0.03);
  ctx.translate(22, -51);
  perched(ctx, t);
  ctx.restore();
}

/** Him in the yard, or in hand on his way to somewhere else in it. */
export function drawHim(ctx: Ctx, g: Game, at: Point, tick: number) {
  const him = g.scarecrow;
  if (!him) return;
  ctx.save();
  ctx.translate(at.x, at.y);
  drawStraw(ctx, tick, isWinter(g.map), hasMagpie(him, at));
  ctx.restore();
}

/** The same mark on the path as there will be over their heads, wherever they would stop for him. */
export function drawStops(ctx: Ctx, g: Game, him: Point) {
  for (const { x, y } of stopsBy(g, him)) {
    oval(ctx, x, y, 17, 17, INK);
    oval(ctx, x, y, 14.5, 14.5, STRAW);
    text(ctx, "!", x, y + 9, 27, INK, "center", 700, 0);
  }
}

/** Over the head of a raider who has just seen him. It jumps up, and then stays put. */
export function drawStartled(ctx: Ctx, g: Game, r: Raider, top: number) {
  const y = top + 12 - (calm?.matches ? 0 : Math.min(6, r.balk - g.tick) * 0.9);
  // Edged in ink all round, to stand out from sky, hedge and hat alike.
  for (const [edge, fill] of [
    [3, INK],
    [0, STRAW],
  ] as const) {
    shape(ctx, fill, [r.x - 3.6 - edge, y - 25 - edge], [r.x + 3.6 + edge, y - 25 - edge], [r.x + 2 + edge, y - 8 + edge], [r.x - 2 - edge, y - 8 + edge]);
    oval(ctx, r.x, y - 2.6, 3 + edge, 3 + edge, fill);
  }
}

/** Him in hand, and what is wrong with where he is if anything is. */
export interface StrawGhost extends Point {
  ok: boolean;
  why: string;
  show: boolean;
}
export const strawGhost = (g: Game, x: number, y: number, show: boolean): StrawGhost => ({ ...strawSpot(g, x, y), show });

/** Whether a tap is on him. */
export const isOnHim = (g: Game, { x, y }: Point): boolean => !!g.scarecrow && Math.abs(x - g.scarecrow.x) <= 30 && y >= g.scarecrow.y - 82 && y <= g.scarecrow.y + 16;
