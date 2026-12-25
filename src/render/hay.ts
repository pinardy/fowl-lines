import type { Game, Point } from "../game/types";
import { BALE } from "../game/ground";
import { MOUTHFULS } from "../game/hay";
import { YARDS } from "../game/yards";
import { STRAW, STRAW_DEEP } from "../palette";
import type { Backdrop } from "./field";
import { blank, fillRound, oval } from "./things";

// What a goat has left of a hay bale. The bales are painted into the backdrop with everything else on the ground, so a
// mouthful is that corner of the yard painted again with less hay in it, once, and copied over the backdrop from then on.
// Under every bale are the boards it was put down on, and those are what is left at the end.

type Ctx = CanvasRenderingContext2D;

/** Mouthfuls gone from each bale of the yard that is being painted. Nothing in it is a yard with all of its hay. */
let gone: readonly number[] = [];
let yard = -1;

/** How many mouthfuls are gone from a bale that is being painted. */
export function goneFrom(bale: Point): number {
  if (!gone.length) return 0;
  return gone[YARDS[yard].bales.findIndex((one) => one.x === bale.x && one.y === bale.y)] ?? 0;
}

/** A frame of boards as big as a bale, with what there still is of one in the middle of it. */
export function paintEaten(ctx: Ctx, { x, y }: Point, eaten: number, rnd: () => number) {
  const { half, front, back } = BALE;
  const edge = y - 5;
  oval(ctx, x + 2, y + front - 1, half + 5, 6, "rgba(20,8,2,0.25)");
  // The front of it: dark underneath, three blocks, and a board along the top.
  fillRound(ctx, x - half + 1, edge, half * 2 - 2, front + 4, 2, "#3f2c1f");
  for (const at of [-half + 1, -5, half - 11]) fillRound(ctx, x + at, edge + 3, 10, front + 2, 2, "#8a6a4a");
  // The top: boards from side to side, with gaps between.
  fillRound(ctx, x - half, y - back + 1, half * 2, back - 3, 3, "#4d3727");
  for (let i = 0; i < 4; i++) fillRound(ctx, x - half, y - back + 1 + i * 5.2, half * 2, 4.1, 1.5, i % 2 ? "#b08a63" : "#bd976e");
  const left = Math.max(0, 1 - eaten / MOUTHFULS);
  ctx.lineCap = "round";
  ctx.lineWidth = 1.4;
  if (left > 0) {
    // A heap that has gone down at both ends, with ragged sides.
    const wide = half * (0.42 + left * 0.52);
    const top = y - back + 1 + (1 - left) * 6;
    ctx.fillStyle = STRAW_DEEP;
    ctx.beginPath();
    ctx.moveTo(x - wide - 3, y + 4);
    for (let i = 0; i <= 6; i++) ctx.lineTo(x - wide + (i / 6) * wide * 2, y + (i % 2 ? 10 : 6) * (0.55 + left * 0.45));
    ctx.lineTo(x + wide + 3, y + 3);
    ctx.lineTo(x + wide, edge - 2);
    ctx.lineTo(x - wide, edge - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f3d27a";
    ctx.beginPath();
    ctx.moveTo(x - wide - 3, edge);
    for (let i = 0; i <= 8; i++) ctx.lineTo(x - wide + (i / 8) * wide * 2, top + (i === 0 || i === 8 ? 7 : i % 2 ? 0 : 3));
    ctx.lineTo(x + wide + 3, edge);
    ctx.quadraticCurveTo(x, edge + 5, x - wide - 3, edge);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 18; i++) {
      const sx = x - wide + 3 + rnd() * (wide * 2 - 10);
      const sy = top + 5 + rnd() * (y + 4 - top - 5);
      ctx.strokeStyle = ["#e2b954", "#fbe7a8", "#a87c1f", STRAW][i % 4];
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 5 + rnd() * 3, sy + (rnd() - 0.5) * 4);
      ctx.stroke();
    }
  }
  // Bits of it dropped all round.
  ctx.strokeStyle = STRAW;
  ctx.beginPath();
  for (const [dx, dy, lx, ly] of [
    [-half - 5, 11, 7, 3],
    [half - 2, 13, 8, -3],
    [-8, front + 2, 7, 2],
    [12, front + 1, 6, 3],
    [-half + 6, -8, 7, -3],
    [9, -14, 6, 2],
  ]) {
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx + lx, y + dy + ly);
  }
  ctx.stroke();
}

/** How much of the yard round a bale goes with it. */
const ROUND = { x: BALE.half + 16, up: BALE.back + 6, down: BALE.front + 12 };

/** Keeps the hay in a backdrop as it is in the yard. `paint` paints the whole of it, and is only asked for a bale at a time. */
export function tendHay(g: Game, backdrop: Backdrop, k: number, paint: (ctx: Ctx) => void) {
  const now = g.hay.join();
  if ((backdrop.hay?.now ?? "") === now) return;
  const kept = (backdrop.hay ??= { now: "", bits: new Map() });
  const was = kept.now ? kept.now.split(",").map(Number) : [];
  const back = backdrop.back.getContext("2d")!;
  YARDS[g.map].bales.forEach((bale, i) => {
    const eaten = Math.min(MOUTHFULS, g.hay[i] ?? 0);
    if (eaten === (was[i] ?? 0)) return;
    const left = Math.round((bale.x - ROUND.x) * k);
    const top = Math.round((bale.y - ROUND.up) * k);
    const key = `${i}:${eaten}`;
    let bit = kept.bits.get(key);
    if (!bit) {
      const ctx = blank(Math.round(ROUND.x * 2 * k), Math.round((ROUND.up + ROUND.down) * k));
      ctx.setTransform(k, 0, 0, k, -left, -top);
      gone = YARDS[g.map].bales.map((_, n) => (n === i ? eaten : 0));
      yard = g.map;
      paint(ctx);
      gone = [];
      kept.bits.set(key, (bit = ctx.canvas));
    }
    back.setTransform(1, 0, 0, 1, 0, 0);
    back.drawImage(bit, left, top);
    back.setTransform(k, 0, 0, k, 0, 0);
  });
  kept.now = now;
  // Whatever was made from it has to be made again.
  if (backdrop.lit) backdrop.lit.lamps = "none yet";
  if (backdrop.thaw) backdrop.thaw.fires = "";
}
