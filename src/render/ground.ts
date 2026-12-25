import type { Mud, Path, Point } from "../game/types";
import { BALE } from "../game/ground";
import { PATH_HALF, pointAt } from "../game/yards";
import { STRAW, STRAW_DEEP } from "../palette";
import { goneFrom, paintEaten } from "./hay";
import { fillRound, oval } from "./things";

// The things on the ground that make a difference to whoever is on them: mud and hay bales. Painted into the backdrop.

type Ctx = CanvasRenderingContext2D;

/** A stretch of mud, ragged at the edges, with water standing in it. Kept to the path. */
export function paintMud(ctx: Ctx, path: Path, mud: Mud, rnd: () => number) {
  const blob = (d: number, off: number, rx: number, ry: number, fill: string) => {
    const at = pointAt(path, d);
    oval(ctx, at.x - at.dy * off, at.y + at.dx * off, rx, ry, fill, Math.atan2(at.dy, at.dx));
  };
  // Twice over: a damp edge, then the mud itself.
  for (const [fill, wide] of [
    ["#9a7046", PATH_HALF - 2],
    ["#6f4a2e", PATH_HALF - 7],
  ] as const)
    for (let d = mud.from; d <= mud.to; d += 7) {
      // Narrower towards the ends, so that it does not stop dead.
      const end = Math.min(1, 0.45 + (Math.min(d - mud.from, mud.to - d) / 34) * 0.55);
      blob(d, (rnd() - 0.5) * 5, 13 + rnd() * 5, wide * end * (0.86 + rnd() * 0.16), fill);
    }
  const n = Math.round((mud.to - mud.from) / 9);
  const along = (i: number) => mud.from + 14 + ((i + rnd() * 0.8) / n) * (mud.to - mud.from - 28);
  for (let i = 0; i < n; i++) blob(along(i), (rnd() - 0.5) * PATH_HALF * 1.2, 3 + rnd() * 6, 2 + rnd() * 2.5, rnd() > 0.5 ? "#5a3a24" : "#835a39");
  // Puddles, with a bit of sky in them.
  for (let i = 0; i < n; i += 4) {
    const d = along(i);
    const off = (rnd() - 0.5) * PATH_HALF * 0.8;
    const long = 9 + rnd() * 6;
    blob(d, off, long, 5.5, "#4f3a30");
    blob(d, off, long - 2, 4, "#7f8f97");
    blob(d - 2, off - 1, long * 0.4, 1.3, "#b9c9cd");
  }
}

/** A bale of hay with its top in the light, two lengths of twine round it, and some of it coming loose. */
export function paintBale(ctx: Ctx, bale: Point, rnd: () => number) {
  const eaten = goneFrom(bale);
  if (eaten) return paintEaten(ctx, bale, eaten, rnd);
  const { x, y } = bale;
  const { half, front, back } = BALE;
  const edge = y - 5;
  oval(ctx, x + 2, y + front - 1, half + 7, 6, "rgba(20,8,2,0.25)");
  fillRound(ctx, x - half, edge - 4, half * 2, front + 9, 4, STRAW_DEEP);
  fillRound(ctx, x - half, y - back, half * 2, back - 4, 5, "#f3d27a");
  // Stalks: along the top, and cut ends down the front.
  ctx.lineCap = "round";
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 26; i++) {
    const top = i % 2 === 0;
    const sx = x - half + 4 + rnd() * (half * 2 - 14);
    const sy = top ? y - back + 3 + rnd() * (back - 11) : edge + 3 + rnd() * (front - 1);
    ctx.strokeStyle = top ? (rnd() > 0.5 ? "#e2b954" : "#fbe7a8") : rnd() > 0.5 ? "#a87c1f" : STRAW;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 5 + rnd() * 4, sy + (rnd() - 0.5) * 3);
    ctx.stroke();
  }
  ctx.strokeStyle = "#8a5a22";
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * half * 0.46, y - back + 1);
    ctx.lineTo(x + side * half * 0.5, edge);
    ctx.lineTo(x + side * half * 0.5, y + front - 1);
    ctx.stroke();
  }
  ctx.strokeStyle = STRAW;
  ctx.lineWidth = 1.5;
  for (const [dx, dy, lx, ly] of [
    [-half, 8, -7, 5],
    [-half + 6, front, -4, 4],
    [half - 2, front - 3, 8, 4],
    [half, -10, 6, -3],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx + lx, y + dy + ly);
    ctx.stroke();
  }
}

/** A ring on an empty bale while there is somebody in hand who could get up on it. */
export function drawBaleRing(ctx: Ctx, { x, y }: Point, tick: number) {
  ctx.globalAlpha = 0.55 + Math.sin(tick * 0.1) * 0.3;
  ctx.strokeStyle = "#fff6e3";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y - BALE.lift + 1, 20, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}
