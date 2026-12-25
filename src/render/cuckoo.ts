import type { Bird, Game } from "../game/types";
import { BROODS, LAYS_WITHIN, isBroody } from "../game/cuckoo";
import { FLOCK } from "../game/flock";
import { birdOf } from "../game/state";
import { CREAM, INK } from "../palette";
import { drawCuckooEgg } from "./ferret-goat-cuckoo";
import { calm } from "./steps";
import { oval } from "./things";

// A bird with a cuckoo's egg under her. She is up on top of it, very pleased, and it is as big as she is. The ring round it
// is there to be tapped, and closes as she gets tired of it by herself. The button itself is in ui/CuckooEggs.tsx.

type Ctx = CanvasRenderingContext2D;

/** How much higher she is for sitting on it, and how far up from the ground the middle of the button and the ring is. */
export const PERCHED = 11;
export const EGG_UP = 20;
const RING = 34;

/** The egg, in front of her, with straw pulled up round it. `y` is the ground she stands on. */
export function drawBroody(ctx: Ctx, g: Game, b: Bird, x: number, y: number, tick: number) {
  if (!isBroody(g, b)) return;
  const rock = calm.matches ? 0 : Math.sin(tick * 0.16 + b.id) * 0.1;
  oval(ctx, x, y + 3, 22, 7, "#8a6424");
  ctx.save();
  ctx.translate(x, y - 7);
  ctx.rotate(rock);
  drawCuckooEgg(ctx, 2.05);
  ctx.restore();
  ctx.fillStyle = "#d8a93a";
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 21, 6.4, 0, 0, Math.PI);
  ctx.quadraticCurveTo(x, y + 9, x + 21, y + 3);
  ctx.closePath();
  ctx.fill();
}

/** The ring, over everybody, so that it can always be found. */
export function drawEggRings(ctx: Ctx, g: Game, now: number, lift: (b: Bird) => number) {
  for (const b of g.towers) {
    if (!isBroody(g, b)) continue;
    const y = b.y - lift(b) - EGG_UP;
    const left = Math.min(1, (b.broody - g.tick) / BROODS);
    const r = RING + (calm.matches ? 0 : Math.sin(now * 0.12) * 2);
    ctx.lineCap = "butt";
    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(b.x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#8fdcf0";
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.arc(b.x, y, r, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
    ctx.stroke();
  }
}

/** While a cuckoo hangs in the air: a thread from her to whoever she has picked. */
export function drawPicking(ctx: Ctx, g: Game, tick: number) {
  for (const r of g.raiders) {
    const b = r.kind === "cuckoo" && r.windup > 0 && r.hp > 0 ? birdOf(g, r.lamp) : undefined;
    if (!b || Math.hypot(b.x - r.x, b.y - r.y) > LAYS_WITHIN * 1.3) continue;
    ctx.save();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.setLineDash([0.1, 8]);
    ctx.lineDashOffset = -tick * 0.4;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y - 22);
    ctx.lineTo(b.x, b.y - 24 * FLOCK[b.kind].size);
    ctx.stroke();
    ctx.restore();
  }
}
