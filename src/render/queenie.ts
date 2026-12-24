import { CREAM, INK } from "../palette";
import type { RaiderPose } from "./critters";
import { legs, tri } from "./critters";
import { oval } from "./things";

// Queenie, the barn cat: long-haired, striped, a white front and one torn ear. Her tail does most of the talking.

type Ctx = CanvasRenderingContext2D;

const COAT = "#8b7f78";
const LIGHT = "#a89b92";
const DEEP = "#4a403f";
const WHITE = "#f7efe2";

export function queenie(ctx: Ctx, p: RaiderPose, c: (hex: string) => string) {
  const air = !!p.dash;
  const low = air ? 0 : Math.min(1, (p.windup ?? 0) * 3);
  const run = air ? 0 : Math.sin(p.stride) * 0.7;
  const lash = Math.sin(p.tick * (low ? 0.5 : 0.09)) * (low ? 1 : 0.6);
  // The tail, a brush with rings on it: up behind her as she walks, lashing as she crouches, straight out as she springs.
  const tail: [number, number, number, number, number, number] = air ? [-20, -20, -27, -19, -32, -13] : low ? [-20, -13, -24, -14 + lash * 5, -30, -13 - lash * 6] : [-21, -13, -25, -23, -19 + lash * 3, -31];
  for (const [fill, wide] of [
    [c(DEEP), 7.6],
    [c(COAT), 6],
  ] as const) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, -14 + low * 2);
    ctx.bezierCurveTo(...tail);
    ctx.stroke();
  }
  ctx.strokeStyle = c(DEEP);
  ctx.lineWidth = 6;
  ctx.setLineDash([2, 3.6]);
  ctx.lineCap = "butt";
  ctx.stroke();
  ctx.setLineDash([]);
  oval(ctx, tail[4], tail[5], 3.4, 3.4, c(DEEP));
  ctx.save();
  if (air) {
    // At full stretch: forelegs out in front and hind legs trailing.
    ctx.translate(0, -3);
    ctx.rotate(-0.1);
    ctx.lineCap = "round";
    for (const [far, dy] of [
      [true, -1.6],
      [false, 0],
    ] as const) {
      ctx.strokeStyle = c(far ? DEEP : COAT);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(8, -11 + dy);
      ctx.lineTo(21, -6 + dy * 2);
      ctx.moveTo(-9, -11 + dy);
      ctx.lineTo(-21, -5 + dy * 2);
      ctx.stroke();
      oval(ctx, 22, -5.6 + dy * 2, 2.8, 2.1, c(WHITE));
      oval(ctx, -22, -4.6 + dy * 2, 2.8, 2, c(WHITE));
    }
  } else {
    legs(ctx, [-9.5, 7], -8 + low * 4, 8 - low * 4, p.stride, c(COAT), c(DEEP), 3.8);
    for (const x of [-9, 7.4]) if (low) oval(ctx, x + 2, -1.4, 4, 1.8, c(WHITE));
  }
  // Her body: hindquarters up and shoulders down when she is about to go.
  ctx.save();
  ctx.translate(0, low * 4 + run * 0.2);
  ctx.rotate(low * 0.2);
  if (air) ctx.scale(1.16, 0.86);
  oval(ctx, -1, -13.4, 14.4, 7.8, c(COAT));
  oval(ctx, -8.4, -13.6, 7.6, 7.6, c(COAT));
  oval(ctx, -2, -17.4, 10.6, 3.6, c(LIGHT));
  // A belly that nearly reaches the floor, with a ragged edge.
  for (let i = 0; i < 5; i++) tri(ctx, c(LIGHT), -8 + i * 3.6, -8.4, -4 + i * 3.6, -8.4, -6.8 + i * 3.6, -4.6);
  ctx.strokeStyle = c(DEEP);
  ctx.lineWidth = 1.9;
  ctx.lineCap = "round";
  for (const x of [-13, -9, -5, -1, 3]) {
    ctx.beginPath();
    ctx.moveTo(x, -20.4 + Math.abs(x + 4) * 0.12);
    ctx.quadraticCurveTo(x + 2.2, -16.6, x + 0.6, -13);
    ctx.stroke();
  }
  ctx.restore();
  // Her head and her ruff.
  ctx.translate(low * 2.4 + (air ? 3 : 0), low * 7 + run * 0.3);
  oval(ctx, 10, -14.6, 6.4, 7.4, c(WHITE), -0.2);
  for (const [x, y] of [
    [6.4, -8.6],
    [9.8, -7.2],
    [13, -8.2],
  ])
    tri(ctx, c(WHITE), x - 2.6, y - 2, x + 2.6, y - 2, x + 0.4, y + 2.6);
  // Ears back for the spring, or up, with a nick out of the near one.
  const ear = low || air ? 1 : 0;
  tri(ctx, c(DEEP), 9 - ear, -25.4, 13, -28.4, 8.4 - ear * 3.4, -33 + ear * 3.4);
  tri(ctx, c(COAT), 15.6, -28, 20.8, -26, 20 - ear * 2.4, -33.6 + ear * 2.6);
  tri(ctx, c("#e6a596"), 16.8, -27.8, 19.8, -26.6, 19.4 - ear * 2.2, -31.4 + ear * 2.4);
  tri(ctx, c(WHITE), 20.8, -30.8, 22, -28.6, 19.6, -29.4);
  oval(ctx, 14.6, -22.6, 8.4, 7.2, c(COAT));
  tri(ctx, c(COAT), 7, -24, 7.4, -18.6, 3.8, -19);
  tri(ctx, c(LIGHT), 8, -21, 9.6, -16.4, 5.4, -15.8);
  ctx.strokeStyle = c(DEEP);
  ctx.lineWidth = 1.4;
  for (const [x0, y0, x1, y1] of [
    [13, -29.2, 13.6, -26.2],
    [15.8, -29.6, 16, -26.6],
    [18.4, -28.8, 18.2, -26.4],
    [7, -23, 10, -22.4],
    [7.4, -20.2, 10.2, -20.4],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  oval(ctx, 19.4, -19.4, 4.6, 3.4, c(WHITE));
  tri(ctx, c("#d9707a"), 21.6, -21.6, 24.6, -21.4, 23.2, -19.6);
  if (air) {
    oval(ctx, 21, -17, 2.4, 1.9, c("#7d2a22"));
    tri(ctx, c(CREAM), 21.2, -18.4, 22.6, -18.4, 21.9, -16.4);
  }
  // A great amber eye, all black when she means it.
  oval(ctx, 16, -23.6, 2.8, 2.6, c("#f2b632"));
  oval(ctx, 16.6, -23.6, low || air ? 2 : 0.9, 2.2, INK);
  ctx.strokeStyle = c(DEEP);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12.6, -26.4);
  ctx.lineTo(18.6, -25.4);
  ctx.stroke();
  ctx.strokeStyle = c(WHITE);
  ctx.lineWidth = 0.7;
  for (const dy of [-1.6, 0.4, 2.4]) {
    ctx.beginPath();
    ctx.moveTo(18.6, -18.8 + dy * 0.4);
    ctx.quadraticCurveTo(14, -18.6 + dy, 9.4, -17.6 + dy * 1.7);
    ctx.stroke();
  }
  ctx.restore();
}
