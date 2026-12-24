import type { Bird } from "../game/types";
import { CREAM, CREAM_DEEP } from "../palette";
import { drawNest } from "./goose-owl";
import { calm } from "./steps";
import { oval } from "./things";

// A hen with an egg to keep warm: she sits down in a nest, with the egg beside her where it can be seen. It begins to
// crack in the last round, and rocks now and then.

type Ctx = CanvasRenderingContext2D;

/** How much lower she is, sitting. */
export const SUNK = 8;
/** How much bigger her nest is than Mabel's, as there is an egg to go in it as well. */
const WIDE = 1.22;
const EGG = { x: 19, y: -6, rx: 7.6, ry: 9.6 };

/** The nest, and the egg if it is the front of it. `x`, `y` is the ground she stands on. */
export function drawClutch(ctx: Ctx, b: Pick<Bird, "sits" | "face">, x: number, y: number, tick: number, half: "back" | "front") {
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.scale(-b.face * WIDE, WIDE);
  if (half === "front") {
    // Straw over her feet.
    oval(ctx, 0, 3.4, 19.5, 5.6, "#c4952f");
    drawEgg(ctx, b.sits, tick);
  }
  drawNest(ctx, half, false);
  ctx.restore();
}

function drawEgg(ctx: Ctx, sits: number, tick: number) {
  const last = sits <= 1;
  const rock = last && !calm.matches && tick % 150 < 40 ? Math.sin(tick * 0.63) * 0.13 : 0;
  ctx.save();
  ctx.translate(EGG.x, EGG.y + EGG.ry);
  ctx.rotate(0.14 + rock);
  oval(ctx, 0, -EGG.ry, EGG.rx + 1.3, EGG.ry + 1.3, "#8a6424");
  oval(ctx, 0, -EGG.ry, EGG.rx, EGG.ry, CREAM);
  oval(ctx, 1, -EGG.ry * 0.55, EGG.rx * 0.7, EGG.ry * 0.42, CREAM_DEEP);
  if (last) {
    ctx.strokeStyle = "#6b4a34";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6.2, -12);
    for (const [cx, cy] of [
      [-3, -9.6],
      [-0.4, -12.4],
      [2.4, -9.4],
      [4.6, -11.4],
    ])
      ctx.lineTo(cx, cy);
    ctx.stroke();
  }
  ctx.restore();
}
