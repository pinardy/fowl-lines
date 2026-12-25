import type { RaiderId } from "../game/types";
import { drawBirdPicture, drawRaiderPicture } from "./pose";
import { oval } from "./things";

// The boss rush's card on the title: all of them coming over the hill at once, and one hen in the way.

type Ctx = CanvasRenderingContext2D;

/** Who is in it, from the back to the front: where the middle of him is and his feet, as shares of the card, and how big. */
const PARADE: readonly [kind: RaiderId, x: number, y: number, size: number][] = [
  ["heron", 0.8, 0.44, 0.92],
  ["billhook", 0.24, 0.44, 0.78],
  ["bruin", 0.5, 0.56, 1.35],
  ["moth", 0.24, 0.17, 0.62],
  ["whitewolf", 0.8, 0.6, 0.76],
  ["boar", 0.24, 0.65, 0.7],
  ["barnacle", 0.72, 0.74, 0.7],
  ["reynard", 0.34, 0.79, 0.86],
];

/** Drawn to fill a tall, narrow box. */
export function paintRushCard(ctx: Ctx, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, "#4d2f5e");
  sky.addColorStop(0.55, "#d9583f");
  sky.addColorStop(1, "#fbc56c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  oval(ctx, w * 0.5, h * 0.3, w * 0.36, w * 0.36, "rgba(255,226,150,0.35)");
  oval(ctx, w * 0.5, h * 0.3, w * 0.28, w * 0.28, "#ffe08e");
  oval(ctx, w * 0.5, h * 0.98, w * 1.1, h * 0.56, "#4f7352");
  oval(ctx, w * 0.5, h * 1.06, w * 1.1, h * 0.5, "#5f8a55");
  for (const [kind, x, y, size] of PARADE) {
    ctx.save();
    ctx.translate(w * x, h * y);
    if (kind !== "moth") oval(ctx, 0, 1, 62 * size, 9 * size, "rgba(30,14,30,0.35)");
    drawRaiderPicture(ctx, kind, size);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(w * 0.62, h * 0.965);
  oval(ctx, 0, 1, 30, 7, "rgba(30,14,30,0.35)");
  drawBirdPicture(ctx, "henrietta", 1.25);
  ctx.restore();
}
