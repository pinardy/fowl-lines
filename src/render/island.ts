import { beachOf, inSea, shoreOf } from "../game/sea";
import { meets } from "../game/fork";
import type { Pond } from "../game/types";
import { HEIGHT, PATH_HALF, WIDTH, YARDS, pathsOf } from "../game/yards";
import { BARN, CREAM, STRAW } from "../palette";
import { paintBale, paintMud } from "./ground";
import { HORIZON, MOONLIT, SKIES, WALL, cloud, fullMoon, henhouse, layPaths, onPath, paintSky, rect, scatter, washOver, type Earth } from "./scenery";
import { oval } from "./things";

// A yard with the sea round it: the shallows and the sand, the grass on top, and a lighthouse a long way off. `paintYard`
// hands over to this. What moves on the water is in boats.ts.

type Ctx = CanvasRenderingContext2D;

const EARTH: Earth = [
  ["#5c9f58", PATH_HALF * 2 + 12],
  ["#b98a5a", PATH_HALF * 2 + 4],
  ["#c9a06c", PATH_HALF * 2 - 4],
  ["#d3ad7a", PATH_HALF * 0.9],
];
const SAND = "#efdba6";
const SAND_WET = "#d8bf88";
const SAND_DEEP = "#dfc68e";
/** The water, from out at sea to the edge of the sand: how far out each colour goes, and what it is. */
const WATER: readonly (readonly [out: number, fill: string])[] = [
  [128, "#3390b4"],
  [112, "#3897b8"],
  [97, "#3e9fbe"],
  [83, "#48a9c4"],
  [70, "#55b4ca"],
  [58, "#64bfcf"],
  [46, "#76cad3"],
  [34, "#8bd5d7"],
  [22, "#a6e0dc"],
  [11, "#c2ebe4"],
];
/** How wide the sand is where nobody lands. */
const RIM = 12;

export function traceShore(ctx: Ctx, map: number) {
  const { xs, ys, n } = shoreOf(map)!;
  ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 1; i < n; i++) ctx.lineTo(xs[i], ys[i]);
  ctx.closePath();
}

/** Far off: two low islands, and a lighthouse on the nearer of them. */
function skyline(ctx: Ctx, far: string, near: string, puff: string, night: boolean) {
  cloud(ctx, WIDTH * 0.2, 24, 0.9, puff);
  cloud(ctx, WIDTH * 0.57, 17, 0.8, puff);
  cloud(ctx, WIDTH * 0.95, 26, 0.7, puff);
  const hump = (x: number, half: number, tall: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - half, HORIZON + 1);
    ctx.bezierCurveTo(x - half * 0.6, HORIZON - tall, x - half * 0.1, HORIZON - tall * 1.2, x + half * 0.3, HORIZON - tall * 0.7);
    ctx.quadraticCurveTo(x + half * 0.7, HORIZON - tall * 0.5, x + half, HORIZON + 1);
    ctx.fill();
  };
  hump(330, 150, 15, far);
  hump(960, 130, 18, far);
  hump(712, 58, 11, near);
  const x = 718;
  const foot = HORIZON - 7;
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(x - 6, foot);
  ctx.lineTo(x - 3.8, foot - 24);
  ctx.lineTo(x + 3.8, foot - 24);
  ctx.lineTo(x + 6, foot);
  ctx.fill();
  rect(ctx, x - 5.4, foot - 8, 10.8, 5, BARN);
  rect(ctx, x - 4.6, foot - 18, 9.2, 5, BARN);
  rect(ctx, x - 5, foot - 25, 10, 1.8, "#5a3421");
  rect(ctx, x - 2.8, foot - 30, 5.6, 5, night ? "#fff3b8" : STRAW);
  oval(ctx, x, foot - 30.4, 3.8, 2.6, BARN);
}

/** A rock with its foot in the water. */
function rock(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y + r * 0.42, r * 1.5, r * 0.5, "rgba(240,251,250,0.75)");
  oval(ctx, x, y, r, r * 0.68, "#77726f");
  oval(ctx, x - r * 0.16, y - r * 0.2, r * 0.74, r * 0.42, "#989290");
  oval(ctx, x + r * 0.3, y + r * 0.26, r * 0.46, r * 0.2, "#5f6b5a");
}

/** Marram grass, in the sand. */
function marram(ctx: Ctx, x: number, y: number, rnd: () => number) {
  ctx.lineCap = "round";
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 6; i++) {
    const lean = (i - 2.5) * 2.6 + rnd() * 2;
    ctx.strokeStyle = i % 2 ? "#8fae5e" : "#6f9a4f";
    ctx.beginPath();
    ctx.moveTo(x + (i - 2.5) * 0.9, y);
    ctx.quadraticCurveTo(x + lean * 0.4, y - 7, x + lean, y - 10 - rnd() * 4);
    ctx.stroke();
  }
}

function shell(ctx: Ctx, x: number, y: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, 3.6, Math.PI, 0);
  ctx.lineTo(x, y + 3);
  ctx.fill();
}

function starfish(ctx: Ctx, x: number, y: number) {
  ctx.strokeStyle = "#e58a5c";
  ctx.lineCap = "round";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -1.2 + (i * Math.PI * 2) / 5;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 4.6, y + Math.sin(a) * 4);
  }
  ctx.stroke();
}

/** Sea water that has been left behind: sand round it, and the same colours as the shallows. */
function lagoon(ctx: Ctx, p: Pond) {
  const ring = (more: number, fill: string) => oval(ctx, p.x, p.y, p.rx + more, p.ry + more, fill);
  ring(8, "#5c9f58");
  ring(5, SAND);
  ring(1, SAND_WET);
  for (const [i, [, fill]] of [...WATER].reverse().slice(0, 7).entries()) ring(-i * 6, fill);
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (const [x, y] of [
    [-0.55, -0.1],
    [-0.1, -0.5],
    [0.35, -0.2],
    [0.1, 0.35],
    [-0.4, 0.45],
    [0.6, 0.3],
  ]) {
    ctx.beginPath();
    ctx.moveTo(p.x + x * p.rx - 9, p.y + y * p.ry);
    ctx.quadraticCurveTo(p.x + x * p.rx, p.y + y * p.ry - 4, p.x + x * p.rx + 9, p.y + y * p.ry);
    ctx.stroke();
  }
}

/** The sand of a beach: a wide fan of it, running a little way up the path. */
function beach(ctx: Ctx, map: number, lane: number, fill: string, more: number) {
  const { x, y, dx, dy } = beachOf(map, lane);
  const turn = Math.atan2(dy, dx) - Math.PI / 2;
  oval(ctx, x - dx * 2, y - dy * 2, 78 + more, 36 + more, fill, turn);
  oval(ctx, x - dx * 26, y - dy * 26, 46 + more, 26 + more, fill, turn);
}

/** Paints a whole yard on an island. */
export function paintIsland(ctx: Ctx, map: number, moon: boolean) {
  const yard = YARDS[map];
  const sky = moon ? MOONLIT : SKIES[yard.time];
  const rnd = scatter(77 + map * 13);
  const lanes = yard.lanes.map((_, lane) => lane);
  paintSky(ctx, sky);
  if (moon) {
    ctx.fillStyle = CREAM;
    for (let i = 0; i < 46; i++) ctx.fillRect(rnd() * WIDTH, rnd() * HORIZON * 0.8, 1.4, 1.4);
    fullMoon(ctx);
  } else {
    oval(ctx, WIDTH * 0.77, 22, 26, 26, "rgba(255,246,200,0.35)");
    oval(ctx, WIDTH * 0.77, 22, 15, 15, "#fff3b8");
  }
  skyline(ctx, moon ? sky.far : "#9cc7c4", moon ? sky.near : "#86b98c", sky.cloud, moon);
  // The sea, paler towards the sky and over the sand.
  const deep = ctx.createLinearGradient(0, HORIZON, 0, HEIGHT);
  deep.addColorStop(0, "#7cc6d8");
  deep.addColorStop(0.09, "#4ba7c6");
  deep.addColorStop(0.3, "#2f8fb4");
  deep.addColorStop(1, "#2a86ad");
  rect(ctx, 0, HORIZON, WIDTH, HEIGHT - HORIZON, deep);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HORIZON + 1, WIDTH, HEIGHT);
  ctx.clip();
  ctx.lineJoin = "round";
  traceShore(ctx, map);
  for (const [out, fill] of WATER) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = out * 2;
    ctx.stroke();
  }
  ctx.restore();
  // Ripples on the bottom, where it can be seen.
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 240; i++) {
    const [x, y] = [rnd() * WIDTH, HORIZON + 14 + rnd() * (HEIGHT - HORIZON)];
    const long = 6 + rnd() * 8;
    if (!inSea(map, x, y)) continue;
    ctx.beginPath();
    ctx.moveTo(x - long, y);
    ctx.quadraticCurveTo(x - long / 2, y - 3, x, y);
    ctx.quadraticCurveTo(x + long / 2, y + 3, x + long, y);
    ctx.stroke();
  }
  for (const [x, y, r] of [
    [96, 88, 11],
    [118, 96, 7],
    [470, 78, 9],
    [905, 176, 12],
    [926, 190, 7],
    [930, 610, 13],
    [906, 632, 8],
    [120, 640, 13],
    [142, 654, 8],
    [90, 668, 9],
    [470, 692, 10],
  ])
    if (inSea(map, x, y)) rock(ctx, x, y, r);
  // The land: sand all round, wet at the edge, and grass on the rest of it.
  ctx.save();
  traceShore(ctx, map);
  ctx.fillStyle = "#70b962";
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 44; i++) oval(ctx, WALL + rnd() * (WIDTH - WALL), 100 + rnd() * (HEIGHT - 120), 40 + rnd() * 60, 22 + rnd() * 26, "#7cc46c", rnd() * 0.6 - 0.3);
  rect(ctx, WALL, 0, 30, HEIGHT, "#c9a06c");
  rect(ctx, WALL + 24, 0, 6, HEIGHT, "#b98a5a");
  for (let i = 0; i < 20; i++) oval(ctx, WALL + 4 + rnd() * 20, 110 + rnd() * 480, 2 + rnd() * 3, 1.2 + rnd() * 1.6, rnd() > 0.5 ? "#b98a5a" : "#d8b582");
  layPaths(ctx, map, EARTH);
  const paths = pathsOf(map);
  for (const [lane, path] of paths.entries()) {
    // Once only, where two of them are one.
    const shared = Math.max(0, ...lanes.slice(0, lane).map((other) => meets(map, lane, other)));
    for (let i = 8; i < path.n - Math.max(6, shared / 4); i += 3) {
      if (rnd() < 0.45) continue;
      const [dx, dy] = [path.xs[i + 1] - path.xs[i], path.ys[i + 1] - path.ys[i]];
      const len = Math.hypot(dx, dy) || 1;
      const off = (rnd() - 0.5) * PATH_HALF * 1.6;
      oval(ctx, path.xs[i] - (dy / len) * off, path.ys[i] + (dx / len) * off, 1.6 + rnd() * 3.4, 1 + rnd() * 1.8, rnd() > 0.5 ? "#b98a5a" : "#dcc08f", rnd() * 3);
    }
  }
  for (const p of yard.ponds) lagoon(ctx, p);
  const loose = scatter(501 + map * 31);
  for (const mud of yard.mud) paintMud(ctx, paths[mud.lane], mud, loose);
  // The sand goes over the ends of the paths.
  const rim = (wide: number, fill: string) => {
    traceShore(ctx, map);
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide * 2;
    ctx.stroke();
  };
  rim(RIM + 4, "#5c9f58");
  for (const lane of lanes) beach(ctx, map, lane, "#5c9f58", 5);
  // Not across the path, which has no grass to have an edge.
  for (const lane of lanes) {
    const { x, y, dx, dy } = beachOf(map, lane);
    oval(ctx, x - dx * 56, y - dy * 56, Math.abs(dx) > 0.5 ? 12 : PATH_HALF - 3, Math.abs(dx) > 0.5 ? PATH_HALF - 3 : 12, "#d3ad7a");
  }
  rim(RIM, SAND);
  for (const lane of lanes) beach(ctx, map, lane, SAND, 0);
  for (const lane of lanes) {
    const { x, y, dx, dy } = beachOf(map, lane);
    for (let i = 0; i < 26; i++) {
      const [out, side] = [-6 - rnd() * 42, (rnd() - 0.5) * 100];
      oval(ctx, x + dx * out + dy * side * 0.8, y + dy * out + dx * side * 0.8, 1.4 + rnd() * 2.4, 1 + rnd() * 1.2, rnd() > 0.4 ? SAND_DEEP : "#fbf0c9");
    }
  }
  rim(5, SAND_WET);
  ctx.restore();
  for (const lane of lanes) {
    const { x, y, dx, dy } = beachOf(map, lane);
    const at = (out: number, side: number): [number, number] => [x + dx * out - dy * side, y + dy * out + dx * side];
    marram(ctx, ...at(-24, 62), rnd);
    marram(ctx, ...at(-30, -58), rnd);
    shell(ctx, ...at(-13, 44), "#f3b8a4");
    shell(ctx, ...at(-17, -40), CREAM);
    starfish(ctx, ...at(-12, -52));
  }
  // Tufts and daisies, where there is grass for them.
  for (let i = 0; i < 170; i++) {
    const [x, y] = [WALL + 34 + rnd() * (WIDTH - WALL - 150), 120 + rnd() * (HEIGHT - 150)];
    const flower = rnd() < 0.26;
    if ([-20, 0, 20].some((off) => inSea(map, x + off, y) || inSea(map, x, y + off)) || paths.some((path) => onPath(path, x, y))) continue;
    if (yard.ponds.some((p) => ((x - p.x) / (p.rx + 12)) ** 2 + ((y - p.y) / (p.ry + 12)) ** 2 < 1)) continue;
    if (lanes.some((lane) => Math.hypot(beachOf(map, lane).x - x, beachOf(map, lane).y - y) < 92)) continue;
    if (flower) {
      // Thrift, which likes the salt, among the daisies.
      const pink = i % 2 > 0;
      oval(ctx, x, y, 2.8, 2.8, pink ? "#ee9cb4" : CREAM);
      oval(ctx, x, y, 1.1, 1.1, pink ? "#c9668a" : STRAW);
      continue;
    }
    ctx.strokeStyle = "#5fa457";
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
  henhouse(ctx, paths[0].ys[paths[0].n - 1]);
  // Where the wall stands in the sea it has stones along its foot.
  for (let y = HORIZON + 14; y < HEIGHT + 12; y += 15) if (inSea(map, WALL + 6, y)) rock(ctx, WALL + 3 + rnd() * 5, y + rnd() * 4, 8 + rnd() * 4);
  if (sky.wash) washOver(ctx, sky.wash, 0, HORIZON + 1);
}
