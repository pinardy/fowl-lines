import type { Pond } from "../game/types";
import { inRiver } from "../game/river";
import { HEIGHT, PATH_HALF, WIDTH, YARDS, pathsOf } from "../game/yards";
import { CREAM, CREAM_DEEP, STRAW } from "../palette";
import { paintBarn, paintHay } from "./barn";
import { paintBeds } from "./beds";
import { pebblesFrom } from "./gate";
import { paintBale, paintMud } from "./ground";
import { paintHill } from "./mill";
import { paintMeadow } from "./meadow";
import { isShowGround } from "../game/rush";
import { onRails } from "../game/railway";
import { paintLine, paintTunnel } from "./railway";
import { paintIsland } from "./island";
import { paintFord, paintRiver } from "./river";
import { HEDGE, HORIZON, MOONLIT, SKIES, WALL, fence, fullMoon, henhouse, layPaths, onPath, paintSky, paintSkyline, rect, scatter, washOver, type Earth } from "./scenery";
import { blank, oval } from "./things";
import { paintTrees } from "./trees";
import { paintWinterHedge, paintWinterYard } from "./winter";

// The yard itself, painted once for each size of screen: sky, hills and a fence behind; the henhouse
// on the left; the grass, the ponds and the path in the middle; and the hedge the raiders come through on the
// right, kept apart so that it can go on top of them.

type Ctx = CanvasRenderingContext2D;

const EARTH: Earth = [
  ["#5c9f58", PATH_HALF * 2 + 12],
  ["#b98a5a", PATH_HALF * 2 + 4],
  ["#c9a06c", PATH_HALF * 2 - 4],
  ["#d3ad7a", PATH_HALF * 0.9],
];

function pond(ctx: Ctx, p: Pond, n: number) {
  const rnd = scatter(900 + n);
  oval(ctx, p.x, p.y + 3, p.rx + 5, p.ry + 4, "#5c9f58");
  oval(ctx, p.x, p.y, p.rx, p.ry, "#3f86a6");
  oval(ctx, p.x, p.y + 3, p.rx - 3, p.ry - 5, "#4f9cbd");
  oval(ctx, p.x + p.rx * 0.1, p.y + p.ry * 0.16, p.rx * 0.62, p.ry * 0.5, "#58a7c7");
  ctx.strokeStyle = "rgba(230,245,251,0.55)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < Math.round(p.rx / 12); i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 0.72;
    const x = p.x + Math.cos(a) * p.rx * r;
    const y = p.y + Math.sin(a) * p.ry * r;
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.quadraticCurveTo(x, y - 4, x + 8, y);
    ctx.stroke();
  }
  // Bulrushes at the back.
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (1.15 + rnd() * 0.3);
    const x = p.x + Math.cos(a) * p.rx * 0.96;
    const y = p.y + Math.sin(a) * p.ry * 0.9;
    const tall = 20 + rnd() * 18;
    ctx.strokeStyle = "#3f7f5a";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 3, y - tall * 0.6, x + 2 + rnd() * 5, y - tall);
    ctx.stroke();
    oval(ctx, x + 4, y - tall - 3, 2.4, 5.6, "#6a4829", 0.1);
  }
}

/** Paints a whole yard, all but the hedge, as it always is or with a full moon up. */
export function paintYard(ctx: Ctx, map: number, moon: boolean = false) {
  const yard = YARDS[map];
  if (yard.frost) return paintWinterYard(ctx, map, moon);
  if (yard.loft !== undefined) return paintBarn(ctx, map);
  if (yard.air !== undefined) return paintMeadow(ctx, map, moon);
  if (yard.sea) return paintIsland(ctx, map, moon);
  const sky = moon ? MOONLIT : SKIES[yard.time];
  // Whatever the weather, there is only the one Show Ground.
  const own = isShowGround(map) ? 1 : map;
  const rnd = scatter(77 + own * 13);
  const w = WIDTH;
  paintSky(ctx, sky);
  if (moon || yard.time === "night") {
    // Stars that are only out for the moon have a scatter of their own, so that nothing on the ground moves under it.
    const star = yard.time === "night" ? rnd : scatter(19 + own);
    ctx.fillStyle = CREAM;
    for (let i = 0; i < 46; i++) {
      const size = 0.7 + star() * 1.3;
      ctx.globalAlpha = 0.4 + star() * 0.6;
      ctx.fillRect(star() * w, star() * HORIZON * 0.8, size, size);
    }
    ctx.globalAlpha = 1;
    if (!moon) {
      oval(ctx, w * 0.8, 22, 13, 13, "#f6efd4");
      oval(ctx, w * 0.8 + 6, 19, 11, 11, sky.stops[0][1]);
    } else {
      fullMoon(ctx);
    }
  } else {
    const day = yard.time === "day";
    const sunX = w * (day ? 0.82 : 0.7);
    const sunY = day ? 20 : HORIZON - 12;
    oval(ctx, sunX, sunY, 26, 26, day ? "rgba(255,246,200,0.35)" : "rgba(255,220,150,0.3)");
    oval(ctx, sunX, sunY, 15, 15, day ? "#fff3b8" : "#ffd98a");
  }
  paintSkyline(ctx, sky, rnd);
  // The grass, and the bare earth by the henhouse.
  const ground = HORIZON + 10;
  rect(ctx, 0, ground, w, HEIGHT - ground, "#70b962");
  for (let i = 0; i < 46; i++)
    oval(ctx, WALL + rnd() * (HEDGE - WALL), ground + 20 + rnd() * (HEIGHT - ground - 20), 40 + rnd() * 60, 22 + rnd() * 26, "#7cc46c", rnd() * 0.6 - 0.3);
  rect(ctx, HEDGE - 14, ground, w - HEDGE + 14, HEIGHT - ground, "#5c9f58");
  rect(ctx, WALL, ground, 30, HEIGHT - ground, "#c9a06c");
  rect(ctx, WALL + 24, ground, 6, HEIGHT - ground, "#b98a5a");
  for (let i = 0; i < 20; i++)
    oval(ctx, WALL + 4 + rnd() * 20, ground + rnd() * (HEIGHT - ground), 2 + rnd() * 3, 1.2 + rnd() * 1.6, rnd() > 0.5 ? "#b98a5a" : "#d8b582");
  paintHill(ctx, map);
  for (let i = 0; i < yard.ponds.length; i++) pond(ctx, yard.ponds[i], i + own * 7);
  paintRiver(ctx, map, scatter(311 + own));
  layPaths(ctx, map, EARTH);
  // Pebbles along them.
  const paths = pathsOf(map);
  for (const path of paths)
    for (let i = pebblesFrom(map, paths.indexOf(path)); i < path.n - 6; i += 3) {
      if (rnd() < 0.45) continue;
      const dx = path.xs[i + 1] - path.xs[i];
      const dy = path.ys[i + 1] - path.ys[i];
      const off = (rnd() - 0.5) * PATH_HALF * 1.6;
      const len = Math.hypot(dx, dy) || 1;
      oval(ctx, path.xs[i] - (dy / len) * off, path.ys[i] + (dx / len) * off, 1.6 + rnd() * 3.4, 1 + rnd() * 1.8, rnd() > 0.5 ? "#b98a5a" : "#dcc08f", rnd() * 3);
    }
  const loose = scatter(501 + own * 31);
  for (const mud of yard.mud) paintMud(ctx, paths[mud.lane], mud, loose);
  paintFord(ctx, map, scatter(733 + own));
  paintLine(ctx, map, scatter(877 + map));
  // Tufts and daisies, anywhere that is not path or pond.
  for (let i = 0; i < 150; i++) {
    const x = WALL + 34 + rnd() * (w - WALL - 34);
    const y = ground + 10 + rnd() * (HEIGHT - ground - 14);
    let wet = false;
    for (const p of yard.ponds) {
      if (((x - p.x) / (p.rx + 8)) ** 2 + ((y - p.y) / (p.ry + 8)) ** 2 < 1) wet = true;
    }
    if (wet || inRiver(map, x, y) || onRails(map, x, y) || paths.some((path) => onPath(path, x, y))) continue;
    if (rnd() < 0.22 && x < HEDGE) {
      oval(ctx, x, y, 2.6, 2.6, CREAM);
      oval(ctx, x, y, 1.1, 1.1, STRAW);
      continue;
    }
    ctx.strokeStyle = x < HEDGE - 14 ? "#5fa457" : "#4c8f4e";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 5);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 3, y - 6);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 7);
    ctx.stroke();
  }
  for (const bale of yard.bales) paintBale(ctx, bale, loose);
  paintTrees(ctx, map);
  // The fence, the henhouse, and the evening over all of it. The paths all end at the one door.
  rect(ctx, WALL, ground - 2, w - WALL, 3, "#5c9f58");
  fence(ctx, WALL + 4, w + 10, HORIZON - 14, CREAM, CREAM_DEEP);
  paintTunnel(ctx, map);
  henhouse(ctx, paths[0].ys[paths[0].n - 1]);
  paintBeds(ctx, map);
  if (sky.wash) washOver(ctx, sky.wash, 0, ground);
}

/** The hedge on the right, which the raiders come out from behind. */
function paintHedge(ctx: Ctx, map: number, moon: boolean) {
  if (YARDS[map].frost) return paintWinterHedge(ctx, moon);
  if (YARDS[map].loft !== undefined) return paintHay(ctx);
  // There is nothing there but the sea.
  if (YARDS[map].sea) return;
  const rnd = scatter(1234);
  const [dark, light, tip] = (moon ? MOONLIT : SKIES[YARDS[map].time]).hedge;
  rect(ctx, HEDGE + 30, 0, WIDTH - HEDGE, HEIGHT, dark);
  for (let y = HORIZON - 20; y < HEIGHT + 30; y += 30) oval(ctx, HEDGE + 30 + rnd() * 10, y, 34 + rnd() * 8, 27 + rnd() * 6, dark);
  for (let y = HORIZON - 6; y < HEIGHT + 30; y += 34) {
    const x = HEDGE + 58 + rnd() * 20;
    const r = 26 + rnd() * 10;
    oval(ctx, x, y, r, r * 0.82, light);
    oval(ctx, x - r * 0.3, y - r * 0.36, r * 0.34, r * 0.2, tip, -0.5);
  }
  for (let i = 0; i < 16; i++) oval(ctx, HEDGE + 8 + rnd() * 30, HORIZON + rnd() * (HEIGHT - HORIZON), 5, 2.6, tip, -0.6 + rnd() * 0.5);
}

/** The dark over a night yard, away from any lantern: from the grass down, so the sky and the skyline keep their light. */
const GLOOM = "rgba(9,12,40,0.42)";
/** How much of a lantern's reach is properly lit, before it starts to fail. */
const LIT_TO = 0.92;

/** Lays the dark over a night yard, or something else instead, with a hole in it for each lantern. */
export function paintGloom(ctx: Ctx, k: number, lamps: readonly { x: number; y: number; r: number }[], murk: string = GLOOM) {
  const dark = blank(Math.round(WIDTH * k), Math.round(HEIGHT * k));
  dark.setTransform(k, 0, 0, k, 0, 0);
  rect(dark, 0, HORIZON + 10, WIDTH, HEIGHT, murk);
  dark.globalCompositeOperation = "destination-out";
  for (const { x, y, r } of lamps) {
    const hole = dark.createRadialGradient(x, y, 0, x, y, r);
    hole.addColorStop(0, "#000");
    hole.addColorStop(LIT_TO, "#000");
    hole.addColorStop(1, "rgba(0,0,0,0)");
    dark.fillStyle = hole;
    dark.beginPath();
    dark.arc(x, y, r, 0, Math.PI * 2);
    dark.fill();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(dark.canvas, 0, 0);
  ctx.restore();
}

export interface Backdrop {
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  /** Where the left edge of `front` goes, in units. */
  frontX: number;
  /** The yard and scale it was painted for. */
  key: string;
  /** How far up the river is, and when that was so: see river.ts. */
  tide?: { level: number; tick: number };
  /** The same for the rain, which is not all that brings it up, and for a beaver's dam: see marks.ts. */
  rain?: { level: number; tick: number };
  dam?: { level: number; tick: number };
  /** The yard again with the lanterns' light on it: see `litYard` in scene.ts. */
  lit?: { c: HTMLCanvasElement; lamps: string };
  /** And as the braziers have left it, in winter: see `thawedYard` in winter.ts. */
  thaw?: { c: HTMLCanvasElement; fires: string };
  /** What goats have had out of the bales, and the pieces of ground that have been painted for that: see hay.ts. */
  hay?: { now: string; bits: Map<string, HTMLCanvasElement> };
}

/** What a backdrop goes by, so that it is painted again when any of this changes. */
export const backdropKey = (map: number, k: number, moon: boolean): string => `${map}:${k}${moon ? ":moon" : ""}`;

/** Paints a yard at `k` pixels to the unit, to be copied to the screen every frame. */
export function makeBackdrop(map: number, k: number, moon: boolean = false): Backdrop {
  const back = blank(Math.round(WIDTH * k), Math.round(HEIGHT * k));
  back.setTransform(k, 0, 0, k, 0, 0);
  paintYard(back, map, moon);
  const frontX = HEDGE - 16;
  const front = blank(Math.round((WIDTH - frontX) * k), back.canvas.height);
  front.setTransform(k, 0, 0, k, -frontX * k, 0);
  paintHedge(front, map, moon);
  return { back: back.canvas, front: front.canvas, frontX, key: backdropKey(map, k, moon) };
}

/** What is multiplied over the ground of a yard, for whatever has to match it. */
export const washOf = (map: number, moon: boolean): string | null => (moon ? MOONLIT : SKIES[YARDS[map].time]).wash;

/** How strongly a lantern shows up, which depends on how dark it is. */
export const lampGlow = (map: number): number => (YARDS[map].time === "night" ? 0.3 : YARDS[map].time === "dusk" ? 0.2 : 0.12);
