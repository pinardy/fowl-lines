import type { Game, Point } from "../game/types";
import { windIn, windOf, WAYS } from "../game/wind";
import { isOn } from "../game/overlap";
import { inRiver } from "../game/river";
import { BOUNDS, HEIGHT, WIDTH, YARDS, pathsOf } from "../game/yards";
import { BARN, CREAM, STRAW } from "../palette";
import { washOf } from "./field";
import { drawMill, tintFor, type Tint } from "./mill";
import { HORIZON, onPath, scatter } from "./scenery";
import { oval } from "./things";

// What there is to see of the wind: the grass lying over, streamers on poles, the mill, and the gusts themselves going by.
// All of it only for show. Which way it blows is in game/wind.ts, and this follows it round.

type Ctx = CanvasRenderingContext2D;

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const TURN = Math.PI * 2;

/** Ticks the wind takes to go round. The rings and the throws do not wait for it. */
const VEERS = 46;
let seen = { game: null as Game | null, to: 0, from: 0, at: 0 };

/** The way it is blowing to look at, as an angle, and how much of it there is: it drops as it turns. */
function vaneOf(g: Game, tick: number): { angle: number; blow: number } {
  const way = WAYS[windOf(g)!];
  const to = Math.atan2(way.y, way.x);
  if (seen.game !== g || tick < seen.at) seen = { game: g, to, from: to, at: tick - VEERS };
  else if (seen.to !== to) seen = { game: g, to, from: vaneAt(tick).angle, at: tick };
  return vaneAt(tick);
}

function vaneAt(tick: number): { angle: number; blow: number } {
  const part = calm.matches ? 1 : Math.min(1, (tick - seen.at) / VEERS);
  // The short way round.
  const far = ((((seen.to - seen.from) % TURN) + TURN * 1.5) % TURN) - Math.PI;
  return { angle: seen.from + far * (part * part * (3 - 2 * part)), blow: 1 - Math.sin(part * Math.PI) * 0.6 };
}

const tufts = new Map<number, readonly { x: number; y: number; z: number }[]>();
/** Where the long grass is: anywhere that is not path or pond, or under the mill. */
function tuftsOf(map: number) {
  let all = tufts.get(map);
  if (all) return all;
  const rnd = scatter(4177 + map);
  const { ponds, mill } = YARDS[map];
  const out: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < 260; i++) {
    const x = BOUNDS.x0 + rnd() * (BOUNDS.x1 - BOUNDS.x0);
    const y = HORIZON + 40 + rnd() * (HEIGHT - HORIZON - 48);
    const z = 0.8 + rnd() * 0.6;
    if (ponds.some((p) => ((x - p.x) / (p.rx + 10)) ** 2 + ((y - p.y) / (p.ry + 10)) ** 2 < 1) || inRiver(map, x, y) || pathsOf(map).some((path) => onPath(path, x, y))) continue;
    if (mill && Math.hypot((x - mill.x) / 72, (y - mill.y - 10) / 26) < 1) continue;
    out.push({ x, y, z });
  }
  tufts.set(map, (all = out));
  return all;
}

/** The grass, under everybody's feet. Each gust that goes over it is seen as it comes. */
export function drawGrass(ctx: Ctx, g: Game, tick: number) {
  if (!windOf(g)) return;
  const { angle, blow } = vaneOf(g, tick);
  const [wx, wy] = [Math.cos(angle), Math.sin(angle)];
  const c = tintFor(washOf(g.map, isOn(g, "moon")));
  const t = calm.matches ? 0 : tick;
  ctx.lineCap = "round";
  for (const [color, wide, some] of [
    ["#4f9a4c", 2, 0],
    ["#a5dc8d", 1.7, 1],
  ] as const) {
    ctx.strokeStyle = c(color);
    ctx.lineWidth = wide;
    ctx.beginPath();
    tuftsOf(g.map).forEach(({ x, y, z }, i) => {
      if (i % 2 !== some) return;
      const wave = 0.72 + 0.28 * Math.sin((x * wx + y * wy) * 0.02 - t * 0.09);
      const lean = 11 * wave * blow * z;
      for (const off of [-4, 0, 4]) {
        ctx.moveTo(x + off * z, y);
        ctx.quadraticCurveTo(x + off * z, y - 6 * z, x + off * 1.3 * z + wx * lean, y - 9 * z + wy * lean * 0.75);
      }
    });
    ctx.stroke();
  }
}

/** Poles with a striped windsock on, where nobody can stand: by the ways in and out, and at the edge of the ponds. */
function polesOf(map: number): Point[] {
  const { ponds, winds } = YARDS[map];
  if (!winds) return [];
  const [path] = pathsOf(map);
  return [{ x: 938, y: path.ys[0] + 92 }, { x: 96, y: path.ys[path.n - 1] - 40 }, ...ponds.map((p) => ({ x: p.x - p.rx - 4, y: p.y + 4 }))];
}

const STRIPES = 5;
/** A pole, its foot on a place, and the sock out on the wind from the top of it. */
function windsock(ctx: Ctx, c: Tint, { x, y }: Point, angle: number, blow: number, tick: number) {
  const top = y - 66;
  oval(ctx, x + 1, y + 1, 8, 3.4, "rgba(20,8,2,0.25)");
  ctx.strokeStyle = c("#6b4426");
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, top - 3);
  ctx.stroke();
  ctx.strokeStyle = c("#a8784a");
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 1, y);
  ctx.lineTo(x - 1, top - 3);
  ctx.stroke();
  oval(ctx, x, top - 5, 4, 4, c(STRAW));
  const long = 56 * (0.6 + 0.4 * blow);
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  /** The middle of it, a share of the way along, with a ripple running down it. */
  const at = (part: number) => {
    const wag = Math.sin(part * 5 - tick * 0.16 + x) * 5 * part;
    return { x: x + ux * long * part - uy * wag, y: top + 6 + uy * long * part + ux * wag, half: 10.5 - part * 5 };
  };
  for (let i = 0; i < STRIPES; i++) {
    const a = at(i / STRIPES);
    const b = at((i + 1) / STRIPES);
    ctx.fillStyle = c(i % 2 ? CREAM : BARN);
    ctx.beginPath();
    ctx.moveTo(a.x - uy * a.half, a.y + ux * a.half);
    ctx.lineTo(b.x - uy * b.half, b.y + ux * b.half);
    ctx.lineTo(b.x + uy * b.half, b.y - ux * b.half);
    ctx.lineTo(a.x + uy * a.half, a.y - ux * a.half);
    ctx.closePath();
    ctx.fill();
  }
  oval(ctx, x, top + 6, 3.4, 10.5, c("#7d2a22"), angle);
}

/** The mill and the windsocks, for `drawEverybody` to put among the rest: how far down the yard each is, and how to draw it. */
export function windThings(ctx: Ctx, g: Game, tick: number): { y: number; draw(): void }[] {
  if (!windOf(g)) return [];
  const { angle, blow } = vaneOf(g, tick);
  const wash = washOf(g.map, isOn(g, "moon"));
  const c = tintFor(wash);
  const t = calm.matches ? 0 : tick;
  const things = polesOf(g.map).map((pole) => ({ y: pole.y, draw: () => windsock(ctx, c, pole, angle, blow, t) }));
  const { mill } = YARDS[g.map];
  if (mill) things.push({ y: mill.y + 12, draw: () => drawMill(ctx, g.map, { x: -Math.cos(angle), y: -Math.sin(angle) }, 0.4 + t * 0.022, wash) });
  return things;
}

/** How many gusts are to be seen at a time, how long one lasts, and how far it goes. */
const GUSTS = 9;
const LASTS = 130;
const GOES = 300;

/** The gusts themselves: long white strokes with a curl at the end, over everybody's heads. */
export function drawGusts(ctx: Ctx, g: Game, tick: number) {
  if (!windOf(g)) return;
  const { angle, blow } = vaneOf(g, tick);
  ctx.strokeStyle = "#ffffff";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < GUSTS; i++) {
    const clock = (calm.matches ? 0 : tick) + (i * LASTS) / GUSTS;
    const part = calm.matches ? 0.5 : (clock % LASTS) / LASTS;
    const turn = calm.matches ? 0 : Math.floor(clock / LASTS);
    // One to a part of the yard, somewhere new in it each time.
    const rnd = scatter(i * 7919 + turn * 104729 + 11);
    rnd();
    const x = WIDTH * (0.14 + (0.74 * ((i % 3) + rnd())) / 3);
    const y = 110 + ((HEIGHT - 160) * (Math.floor(i / 3) + rnd())) / 3;
    const on = (part - 0.5) * GOES;
    const long = 74 + rnd() * 44;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.62 * Math.sin(part * Math.PI) * blow;
    const flip = i % 2 ? 1 : -1;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(on - long, 0);
    ctx.bezierCurveTo(on - long * 0.6, -7 * flip, on - long * 0.3, 7 * flip, on, 0);
    ctx.bezierCurveTo(on + 15, -4 * flip, on + 17, -19 * flip, on + 5, -18 * flip);
    ctx.bezierCurveTo(on - 3, -17 * flip, on - 1, -8 * flip, on + 5, -10 * flip);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(on - long * 0.72, 10 * flip);
    ctx.quadraticCurveTo(on - long * 0.4, 6 * flip, on - long * 0.12, 11 * flip);
    ctx.stroke();
    ctx.restore();
  }
}

/** The mill and the poles as they are to begin with, for a picture of the yard. */
export function paintWind(ctx: Ctx, map: number) {
  const wind = windIn(map, 1);
  if (!wind) return;
  const { x, y } = WAYS[wind];
  const c = tintFor(null);
  for (const pole of polesOf(map)) windsock(ctx, c, pole, Math.atan2(y, x), 1, 0);
  drawMill(ctx, map, { x: -x, y: -y }, 0.4);
}
