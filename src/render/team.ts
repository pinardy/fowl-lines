import type { Bird, Game } from "../game/types";
import { FLOCK } from "../game/flock";
import { liftOf } from "../game/ground";
import { ownerOf } from "../game/purse";
import { CREAM, STRAW } from "../palette";
import { COLOURS, drawDisc, drawFox, drawGuard } from "./duel";
import { seatOn } from "./rider";
import { oval } from "./things";

// Two players on the same side: whose each bird is, and the two pictures they pick between.

type Ctx = CanvasRenderingContext2D;

/** Under a bird's feet, a ring in the colour of whoever she belongs to. If the Wren on her back is the other one's, that one has a button in theirs. */
export function drawOwner(ctx: Ctx, g: Game, b: Bird) {
  if (!g.team) return;
  const { size, ground, goes } = FLOCK[b.kind];
  const side = ownerOf(g.team, b.kind);
  const wet = ground === "water";
  const wide = (wet ? 37 : goes ? 32 : 25) * size;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + (wet ? 6 : 1 - liftOf(g.map, b)), wide, wide * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = COLOURS[side].back;
  ctx.fill();
  ctx.strokeStyle = COLOURS[side].scarf;
  ctx.lineWidth = 3;
  ctx.stroke();
  // On a pond, blue wants an edge to it.
  if (!wet) return;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 6, wide + 2, wide * 0.42 + 2, 0, 0, Math.PI * 2);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawOwnerOnBack(ctx: Ctx, g: Game, b: Bird) {
  if (!g.team || !b.rider) return;
  const side = ownerOf(g.team, b.rider.kind);
  if (side === ownerOf(g.team, b.kind)) return;
  const { x, y } = seatOn(g, b);
  oval(ctx, x, y - 8, 15, 15, CREAM);
  oval(ctx, x, y - 8, 12.5, 12.5, COLOURS[side].scarf);
}

/** Somebody with a shadow, so many times as big as life. */
function stand(ctx: Ctx, x: number, y: number, z: number, draw: () => void, flip: boolean = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -z : z, z);
  oval(ctx, 0, 1, 46, 6, "rgba(20,8,20,0.25)");
  draw();
  ctx.restore();
}

/** Shoulder to shoulder in front of the one henhouse. */
export function paintSameSide(ctx: Ctx, w: number, h: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.fillStyle = "#f4c98a";
  ctx.fillRect(0, 0, w, h);
  oval(ctx, w * 0.8, h * 0.3, h * 0.17, h * 0.17, "#f7dfa6");
  oval(ctx, w * 0.5, h * 1.08, w * 0.85, h * 0.44, "#7cbf5f");
  // The henhouse.
  const [x, y, u] = [w * 0.31, h * 0.75, h / 460];
  ctx.fillStyle = "#96301f";
  ctx.fillRect(x - 130 * u, y - 190 * u, 260 * u, 190 * u);
  ctx.fillStyle = "#5a3421";
  ctx.beginPath();
  ctx.moveTo(x - 158 * u, y - 178 * u);
  ctx.lineTo(x, y - 300 * u);
  ctx.lineTo(x + 158 * u, y - 178 * u);
  ctx.closePath();
  ctx.fill();
  oval(ctx, x, y - 212 * u, 21 * u, 21 * u, STRAW);
  stand(ctx, w * 0.36, h * 0.91, 2.35 * u, () => drawGuard(ctx, 0));
  stand(ctx, w * 0.68, h * 0.94, 2.35 * u, () => drawGuard(ctx, 1));
}

/** A hen on one side, and the other's fox on the other. */
export function paintAgainst(ctx: Ctx, w: number, h: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const u = h / 460;
  const [top, foot] = [w * 0.57, w * 0.43];
  ctx.fillStyle = COLOURS[0].back;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = COLOURS[1].back;
  ctx.beginPath();
  ctx.moveTo(top, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(foot, h);
  ctx.fill();
  const moon = (draw: () => void) => () => {
    drawDisc(ctx, 60);
    draw();
  };
  stand(ctx, w * 0.24, h * 0.8, 2.2 * u, moon(() => drawGuard(ctx, 0)));
  stand(ctx, w * 0.76, h * 0.8, 2.1 * u, moon(() => drawFox(ctx, 1)), true);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 9 * u;
  ctx.beginPath();
  ctx.moveTo(top + 2, -9);
  ctx.lineTo(foot - 2, h + 9);
  ctx.stroke();
}
