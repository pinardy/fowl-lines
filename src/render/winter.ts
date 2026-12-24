import type { Brazier, Game, Mud, Point, Pond } from "../game/types";
import { brazierSpot } from "../game/braziers";
import { BRAZIER, isWinter, meltedFrom, underfoot } from "../game/frost";
import { BALE } from "../game/ground";
import { isOn } from "../game/overlap";
import { HEIGHT, PATH_HALF, WIDTH, YARDS, pathOf, pathsOf, pointAt } from "../game/yards";
import { CREAM } from "../palette";
import { HEDGE, HORIZON, MOONLIT, WALL, barn, cloud, fence, fullMoon, henhouse, hills, onPath, pine, rect, scatter, tracePaths, type Backdrop } from "./field";
import { paintBale } from "./ground";
import { fillRound, oval } from "./things";

// The yard in winter: snow on everything, ice and drifts on the path, the braziers that melt them, and the flakes
// coming down. The snow on the ground is a good deal bluer and darker than snow is, or half the flock would vanish into it.

type Ctx = CanvasRenderingContext2D;

const SNOW = "#9db4cb";
const SNOW_LIGHT = "#abc1d6";
const SNOW_DEEP = "#8ea6bf";
/** Only for what is above the birds, or where they do not stand. */
const WHITE = "#f1f7fb";
const WHITE_DEEP = "#c4d5e4";
const ICE = "#a5e2f0";
const ICE_DEEP = "#5aa5c4";
/** The path, frozen hard: its edges, then the trodden middle. */
const EARTH: readonly (readonly [fill: string, wide: number])[] = [
  [SNOW_DEEP, PATH_HALF * 2 + 12],
  ["#7f6b59", PATH_HALF * 2 + 4],
  ["#957f6a", PATH_HALF * 2 - 4],
  ["#a08a74", PATH_HALF * 0.9],
];


/** Runs a line down the middle of a stretch of path, for stroking. */
function traceStretch(ctx: Ctx, map: number, m: Mud, inset: number = 0) {
  ctx.beginPath();
  for (let d = m.from + inset; d <= m.to - inset; d += 4) {
    const at = pointAt(pathOf(map, m.lane), d);
    ctx.lineTo(at.x, at.y);
  }
}

/** A thing on the path, `off` to one side of the middle of it, turned the way the path goes. */
function onStretch(ctx: Ctx, map: number, lane: number, d: number, off: number, rx: number, ry: number, fill: string) {
  const at = pointAt(pathOf(map, lane), d);
  oval(ctx, at.x - at.dy * off, at.y + at.dx * off, rx, ry, fill, Math.atan2(at.dy, at.dx));
}

/** Ice from edge to edge: pale and bright, with the light sliding across it and a crack or two. */
function paintIce(ctx: Ctx, map: number, m: Mud, rnd: () => number) {
  const wide = PATH_HALF * 2;
  ctx.lineCap = "round";
  for (const [fill, width, inset] of [
    [ICE_DEEP, wide + 2, PATH_HALF],
    [ICE, wide - 4, PATH_HALF],
    ["#c3eef7", wide * 0.4, PATH_HALF + 6],
  ] as const) {
    traceStretch(ctx, map, m, inset);
    ctx.strokeStyle = fill;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  const half = PATH_HALF - 6;
  const place = (d: number, off: number): [number, number] => {
    const at = pointAt(pathOf(map, m.lane), d);
    return [at.x - at.dy * off, at.y + at.dx * off];
  };
  // Cracks, wandering across.
  ctx.strokeStyle = "#62abc8";
  ctx.lineWidth = 1.4;
  for (let d = m.from + 26 + rnd() * 20; d < m.to - 26; d += 46 + rnd() * 40) {
    ctx.beginPath();
    ctx.moveTo(...place(d, -half + rnd() * 8));
    ctx.lineTo(...place(d + 9 + rnd() * 6, -half * 0.2));
    ctx.lineTo(...place(d + 3 + rnd() * 4, half * 0.3));
    ctx.lineTo(...place(d + 12 + rnd() * 9, half - rnd() * 8));
    ctx.stroke();
  }
  // Streaks of light in pairs, all leaning the same way, as on a window.
  ctx.strokeStyle = "#ffffff";
  for (let d = m.from + 20; d < m.to - 16; d += 30 + rnd() * 16) {
    const [x, y] = place(d, (rnd() - 0.5) * half);
    const long = 6 + rnd() * 5;
    for (const [dx, width] of [
      [0, 3.4],
      [7, 1.8],
    ]) {
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x + dx - long * 0.6, y + long * 0.8);
      ctx.lineTo(x + dx + long * 0.6, y - long * 0.8);
      ctx.stroke();
    }
  }
}

type Heap = [d: number, off: number, r: number];

/** Heaps of snow with their shaded sides to the front. */
function paintHeaps(ctx: Ctx, map: number, lane: number, heaps: readonly Heap[]) {
  for (const [dy, size, fill] of [
    [4, 1, "#8099b3"],
    [0, 1, WHITE_DEEP],
    [-3, 0.88, WHITE],
  ] as const)
    for (const [d, off, r] of heaps) {
      const at = pointAt(pathOf(map, lane), d);
      oval(ctx, at.x - at.dy * off, at.y + at.dx * off + dy, r * 1.25 * size, r * 0.8 * size, fill);
    }
}

/** A drift, blown a little over the edges of the path. */
function paintDrift(ctx: Ctx, map: number, m: Mud, rnd: () => number) {
  const heaps: Heap[] = [];
  for (let d = m.from + 12; d <= m.to - 12; d += 11)
    for (const off of [-0.7, 0.05, 0.75]) {
      // Lower at the ends, where it tails off.
      const end = Math.min(1, 0.6 + Math.min(d - m.from, m.to - d) / 60);
      heaps.push([d + (rnd() - 0.5) * 14, (off + (rnd() - 0.5) * 0.4) * PATH_HALF, (12 + rnd() * 8) * end]);
    }
  paintHeaps(ctx, map, m.lane, heaps);
  // The wind has left a few ripples in it.
  ctx.strokeStyle = WHITE_DEEP;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let d = m.from + 18; d < m.to - 14; d += 17) {
    const at = pointAt(pathOf(map, m.lane), d);
    const off = (rnd() - 0.5) * PATH_HALF * 1.1;
    const x = at.x - at.dy * off;
    const y = at.y + at.dx * off;
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.quadraticCurveTo(x - 1, y + 4.5, x + 9, y - 1);
    ctx.stroke();
  }
}

/** What a brazier leaves of either: the path again, with puddles and a few last lumps, and a ragged edge to whatever is left. */
function paintSlush(ctx: Ctx, g: Game, m: Mud, rnd: () => number) {
  const { map } = g;
  const { ice, snow } = YARDS[map].frost!;
  const all = [...ice, ...snow].find((s) => s.lane === m.lane && s.from <= m.from && s.to >= m.to)!;
  // A drift spreads a little past its own ends, so where all of it has gone that has to go too.
  const from = m.from - all.from < 6 ? all.from - 16 : m.from;
  const to = all.to - m.to < 6 ? all.to + 16 : m.to;
  ctx.lineCap = "butt";
  for (const [fill, wide] of EARTH) {
    traceStretch(ctx, map, { lane: m.lane, from, to });
    ctx.strokeStyle = fill;
    ctx.lineWidth = fill === SNOW_DEEP ? wide + 6 : wide;
    ctx.stroke();
  }
  for (let d = m.from + 8; d < m.to - 6; d += 11) {
    const off = (rnd() - 0.5) * PATH_HALF * 1.3;
    if (rnd() < 0.55) {
      const long = 7 + rnd() * 8;
      onStretch(ctx, map, m.lane, d, off, long + 2, 6, "#6d5a4a");
      onStretch(ctx, map, m.lane, d, off, long, 4.6, "#6f92a6");
      onStretch(ctx, map, m.lane, d - 1, off - 1, long * 0.6, 1.8, "#c2dce8");
    } else onStretch(ctx, map, m.lane, d, off, 4 + rnd() * 4, 2.6, "#c3d0da");
  }
  for (const [d, beyond] of [
    [from, underfoot(g, m.lane, m.from - 8)],
    [to, underfoot(g, m.lane, m.to + 8)],
  ] as const) {
    if (beyond !== "ice" && beyond !== "snow") continue;
    const edge = [-0.8, -0.4, 0, 0.4, 0.8].map((off): Heap => [d + (rnd() - 0.5) * 8, off * PATH_HALF, 8 + rnd() * 5]);
    if (beyond === "snow") paintHeaps(ctx, map, m.lane, edge);
    else for (const [at, off, r] of edge) onStretch(ctx, map, m.lane, at, off * 0.95, r, r * 0.75, ICE);
  }
}

/** Frozen round the edge, with a hole kept open in the middle by somebody paddling. */
function winterPond(ctx: Ctx, p: Pond, rnd: () => number) {
  oval(ctx, p.x, p.y + 3, p.rx + 6, p.ry + 5, SNOW_DEEP);
  oval(ctx, p.x, p.y, p.rx + 1, p.ry + 1, "#c9e6f0");
  oval(ctx, p.x, p.y + 1, p.rx - 9, p.ry - 8, "#8fc4d8");
  oval(ctx, p.x, p.y + 2, p.rx - 12, p.ry - 10, "#2f6d8c");
  oval(ctx, p.x + 4, p.y + 5, p.rx * 0.66, p.ry * 0.52, "#3d7f9f");
  ctx.strokeStyle = "rgba(230,245,251,0.5)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const x = p.x + (rnd() - 0.5) * p.rx * 1.1;
    const y = p.y + 2 + (rnd() - 0.5) * p.ry * 0.9;
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.quadraticCurveTo(x, y - 4, x + 8, y);
    ctx.stroke();
  }
  // Last summer's reeds.
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#8a7656";
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (1.15 + rnd() * 0.3);
    const x = p.x + Math.cos(a) * p.rx * 0.98;
    const y = p.y + Math.sin(a) * p.ry * 0.94;
    const tall = 14 + rnd() * 16;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 2, y - tall * 0.6, x + 5 + rnd() * 5, y - tall);
    ctx.stroke();
  }
}

/** A tree with nothing on it but a little snow along the boughs. */
function bareTree(ctx: Ctx, x: number, y: number, tall: number, rnd: () => number) {
  oval(ctx, x + 4, y, tall * 0.3, 4, "rgba(40,60,90,0.25)");
  ctx.lineCap = "round";
  const limbs: [x0: number, y0: number, x1: number, y1: number, w: number][] = [];
  const grow = (x0: number, y0: number, a: number, long: number, w: number) => {
    const x1 = x0 + Math.cos(a) * long;
    const y1 = y0 + Math.sin(a) * long;
    limbs.push([x0, y0, x1, y1, w]);
    if (long < tall * 0.13) return;
    for (const side of [-1, 1]) grow(x1, y1, a + side * (0.32 + rnd() * 0.38), long * (0.6 + rnd() * 0.16), w * 0.6);
  };
  grow(x, y, -Math.PI / 2 + (rnd() - 0.5) * 0.16, tall * 0.36, tall * 0.09);
  for (const [dx, dy, thin, color] of [
    [0, 0, 1, "#54423c"],
    [-0.6, -1.4, 0.45, WHITE],
  ] as const)
    for (const [x0, y0, x1, y1, w] of limbs) {
      // Snow does not lie on what goes straight up.
      if (color === WHITE && Math.abs(x1 - x0) < Math.abs(y1 - y0) * 0.4) continue;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.9, w * thin);
      ctx.beginPath();
      ctx.moveTo(x0 + dx, y0 + dy);
      ctx.lineTo(x1 + dx, y1 + dy);
      ctx.stroke();
    }
}

/** Snow lying along the top of something, thicker here and thinner there. */
function lying(ctx: Ctx, x0: number, x1: number, y: number, deep: number, rnd: () => number) {
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  for (let x = x0; x < x1; x += 14) ctx.quadraticCurveTo(x + 7, y - deep * (0.9 + rnd() * 0.7), Math.min(x1, x + 14), y - deep * 0.45);
  ctx.lineTo(x1, y + 2);
  ctx.lineTo(x0, y + 2);
  ctx.fill();
}

/** Paints a whole yard in winter, all but the hedge: `paintYard` hands over to this. */
export function paintWinterYard(ctx: Ctx, map: number, moon: boolean) {
  const yard = YARDS[map];
  const rnd = scatter(77 + map * 13);
  const w = WIDTH;
  const ground = HORIZON + 10;
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  if (moon) for (const [stop, color] of MOONLIT.stops) sky.addColorStop(stop, color);
  else {
    sky.addColorStop(0, "#7fa6c6");
    sky.addColorStop(1, "#dbe7ee");
  }
  rect(ctx, 0, 0, w, HORIZON + 12, sky);
  if (moon) fullMoon(ctx);
  else {
    oval(ctx, w * 0.82, 22, 24, 24, "rgba(255,246,214,0.35)");
    oval(ctx, w * 0.82, 22, 13, 13, "#fff4cf");
  }
  for (const [x, y, s] of [
    [0.16, 24, 0.9],
    [0.5, 16, 0.8],
    [0.95, 28, 0.8],
  ])
    cloud(ctx, w * x, y, s, moon ? MOONLIT.cloud : "#eef4f8");
  hills(ctx, w, HORIZON - 10, HEIGHT, 9, 190, 0.6, moon ? MOONLIT.far : "#b5c8d8");
  for (let i = 0; i < 9; i++) pine(ctx, (i + 0.3 + rnd() * 0.5) * (w / 9), HORIZON - 2 - rnd() * 6, 0.5 + rnd() * 0.3, "#5a7f7c", WHITE);
  barn(ctx, w * 0.63, HORIZON + 2, 0.66);
  lying(ctx, w * 0.63 - 14, w * 0.63 + 14, HORIZON - 31, 4, rnd);
  hills(ctx, w, HORIZON + 4, HEIGHT, 4, 260, 2.2, moon ? "#6d82b0" : "#a9bfd2");
  // The ground: snow, blown about, and trodden to mud by the henhouse.
  rect(ctx, 0, ground, w, HEIGHT - ground, SNOW);
  for (let i = 0; i < 40; i++)
    oval(ctx, WALL + rnd() * (HEDGE - WALL), ground + 20 + rnd() * (HEIGHT - ground - 20), 44 + rnd() * 66, 16 + rnd() * 20, i % 3 ? SNOW_LIGHT : "#96aec6", rnd() * 0.4 - 0.2);
  rect(ctx, HEDGE - 14, ground, w - HEDGE + 14, HEIGHT - ground, SNOW_DEEP);
  rect(ctx, WALL, ground, 30, HEIGHT - ground, "#957f6a");
  rect(ctx, WALL + 24, ground, 6, HEIGHT - ground, "#7f6b59");
  for (let i = 0; i < 22; i++) oval(ctx, WALL + 4 + rnd() * 24, ground + rnd() * (HEIGHT - ground), 3 + rnd() * 5, 1.6 + rnd() * 2, i % 2 ? "#7f6b59" : WHITE_DEEP);
  for (const p of yard.ponds) winterPond(ctx, p, rnd);
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  tracePaths(ctx, map);
  for (const [fill, wide] of EARTH) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide;
    ctx.stroke();
  }
  // Frozen ruts and a little snow caught in them.
  const paths = pathsOf(map);
  paths.forEach((path, lane) => {
    for (let d = 24; d < path.length - 24; d += 12) {
      if (rnd() < 0.4) continue;
      onStretch(ctx, map, lane, d, (rnd() - 0.5) * PATH_HALF * 1.6, 2 + rnd() * 5, 1 + rnd() * 1.4, rnd() > 0.45 ? "#7f6b59" : "#c2cdd6");
    }
  });
  for (const m of yard.frost?.snow ?? []) paintDrift(ctx, map, m, rnd);
  for (const m of yard.frost?.ice ?? []) paintIce(ctx, map, m, rnd);
  // What sticks up through the snow, and who has been across it.
  for (let i = 0; i < 90; i++) {
    const x = WALL + 40 + rnd() * (HEDGE - WALL - 60);
    const y = ground + 40 + rnd() * (HEIGHT - ground - 50);
    const turn = rnd() * Math.PI * 2;
    if (yard.ponds.some((p) => ((x - p.x) / (p.rx + 14)) ** 2 + ((y - p.y) / (p.ry + 14)) ** 2 < 1) || paths.some((path) => onPath(path, x, y))) continue;
    ctx.lineCap = "round";
    if (i % 5 === 0) {
      ctx.strokeStyle = "#7f97b0";
      ctx.lineWidth = 1.5;
      for (let n = 0; n < 4; n++) {
        const fx = x + Math.cos(turn) * n * 13 - Math.sin(turn) * (n % 2 ? 4 : -4);
        const fy = y + Math.sin(turn) * n * 13 + Math.cos(turn) * (n % 2 ? 4 : -4);
        if (paths.some((path) => onPath(path, fx, fy))) break;
        ctx.beginPath();
        for (const a of [-0.6, 0, 0.6]) {
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + Math.cos(turn + a) * 5, fy + Math.sin(turn + a) * 5);
        }
        ctx.stroke();
      }
      continue;
    }
    oval(ctx, x, y + 1, 5, 2, SNOW_DEEP);
    ctx.strokeStyle = i % 2 ? "#7c8a6a" : "#8d8264";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const [dx, dy] of [
      [-3, -5],
      [0, -7],
      [3, -5],
    ]) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
    }
    ctx.stroke();
  }
  for (const bale of yard.bales) {
    oval(ctx, bale.x, bale.y + BALE.front, BALE.half + 13, 8, SNOW_LIGHT);
    paintBale(ctx, bale, rnd);
    for (const side of [-1, 1]) oval(ctx, bale.x + side * (BALE.half - 3), bale.y + BALE.front + 1, 10, 5, "#c0d2e2");
  }
  // The fence, the trees in front of it, and the henhouse with its roof white.
  fence(ctx, WALL + 4, w + 10, HORIZON - 14, "#8b7a6c", "#75665a");
  for (let x = WALL + 10; x < w; x += 30) oval(ctx, x + 3.5, HORIZON - 14, 5, 2.6, WHITE);
  for (const rail of [7, 18]) rect(ctx, WALL + 4, HORIZON - 15.5 + rail, w, 2.4, WHITE);
  for (const [x, tall] of [
    [548, 74],
    [742, 84],
    [806, 62],
    [470, 60],
    [250, 78],
    [120, 66],
    [924, 80],
  ])
    bareTree(ctx, x, 84 + rnd() * 8, tall, rnd);
  const door = paths[0].ys[paths[0].n - 1];
  henhouse(ctx, door);
  lying(ctx, 0, WALL + 9, HORIZON - 19, 10, rnd);
  ctx.fillStyle = "#d6ecf5";
  for (let x = 5; x < WALL + 6; x += 9) {
    const long = 6 + rnd() * 10;
    ctx.beginPath();
    ctx.moveTo(x - 2.4, HORIZON - 2);
    ctx.lineTo(x + 2.4, HORIZON - 2);
    ctx.lineTo(x, HORIZON - 2 + long);
    ctx.fill();
  }
  if (moon) moonWash(ctx, 0, ground);
}

/** The blue that a full moon turns everything, over whatever has been painted already. */
function moonWash(ctx: Ctx, x: number, y: number) {
  const how = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "multiply";
  rect(ctx, x, y, WIDTH - x, HEIGHT - y, MOONLIT.wash!);
  ctx.globalCompositeOperation = how;
}

/** The hedge with snow on it: `paintHedge` hands over to this. */
export function paintWinterHedge(ctx: Ctx, moon: boolean) {
  const rnd = scatter(1234);
  // It is cut out against nothing, so there is no washing it blue afterwards.
  const [deep, leaf, under, top] = moon ? ["#263f55", "#2f4c62", "#7d8fbf", "#a5b6e0"] : ["#3c6156", "#4a7164", WHITE_DEEP, WHITE];
  rect(ctx, HEDGE + 30, 0, WIDTH - HEDGE, HEIGHT, deep);
  for (let y = HORIZON - 20; y < HEIGHT + 30; y += 30) oval(ctx, HEDGE + 30 + rnd() * 10, y, 34 + rnd() * 8, 27 + rnd() * 6, deep);
  for (let y = HORIZON - 6; y < HEIGHT + 30; y += 34) {
    const x = HEDGE + 58 + rnd() * 20;
    const r = 26 + rnd() * 10;
    oval(ctx, x, y, r, r * 0.82, leaf);
    oval(ctx, x - 1, y - r * 0.44, r * 0.86, r * 0.36, under);
    oval(ctx, x - 2, y - r * 0.52, r * 0.78, r * 0.3, top);
    oval(ctx, x - r - 8, y + 6, 9 + rnd() * 5, 5, top);
  }
  for (let i = 0; i < 12; i++) oval(ctx, HEDGE + 8 + rnd() * 30, HORIZON + rnd() * (HEIGHT - HORIZON), 5, 2.6, "#5c8475", -0.6 + rnd() * 0.5);
}

/** What a set of braziers is remembered by. */
export const firesKey = (g: Game): string => g.braziers.map((z) => `${z.x},${z.y}`).join(";");

/** The yard as the braziers have left it: grass round each of them, slush on the path, and their light. Painted again only when one comes or goes. */
export function thawedYard(g: Game, backdrop: Backdrop, k: number): HTMLCanvasElement {
  const key = firesKey(g);
  if (!key) return backdrop.back;
  if (!backdrop.thaw) {
    const c = document.createElement("canvas");
    c.width = backdrop.back.width;
    c.height = backdrop.back.height;
    backdrop.thaw = { c, fires: "" };
  }
  const { thaw } = backdrop;
  const { c } = thaw;
  if (thaw.fires === key) return c;
  thaw.fires = key;
  const ctx = c.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop.back, 0, 0);
  // Grass first, on a sheet of its own, so that the path can be cut out of it.
  const grass = document.createElement("canvas");
  grass.width = c.width;
  grass.height = c.height;
  const green = grass.getContext("2d")!;
  green.setTransform(k, 0, 0, k, 0, 0);
  for (const z of g.braziers) {
    const rnd = scatter(300 + Math.round(z.x * 7 + z.y));
    for (const [size, fill] of [
      [1, "#8f9c86"],
      [0.82, "#7da06f"],
    ] as const)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const out = (24 + rnd() * 8) * size;
        oval(green, z.x + Math.cos(a) * out, z.y + Math.sin(a) * out * 0.72, 17 * size, 12 * size, fill);
      }
    oval(green, z.x, z.y, 30, 22, "#7da06f");
    oval(green, z.x, z.y + 2, 15, 9, "#6b5a49");
  }
  green.globalCompositeOperation = "destination-out";
  green.lineJoin = "round";
  green.lineWidth = PATH_HALF * 2 + 8;
  tracePaths(green, g.map);
  green.stroke();
  for (const p of YARDS[g.map].ponds) oval(green, p.x, p.y, p.rx + 5, p.ry + 5, "#000");
  green.globalCompositeOperation = "source-over";
  for (const z of g.braziers) for (const m of meltedFrom(g.map, z)) paintSlush(green, g, m, scatter(400 + Math.round(m.from)));
  ctx.drawImage(grass, 0, 0);
  if (isOn(g, "moon")) {
    // As blue as the rest of the yard, but only where something has been painted over it.
    green.globalCompositeOperation = "source-in";
    rect(green, 0, 0, WIDTH, HEIGHT, MOONLIT.wash!);
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(grass, 0, 0);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.setTransform(k, 0, 0, k, 0, 0);
  for (const z of g.braziers) {
    const light = ctx.createRadialGradient(z.x, z.y, 6, z.x, z.y, BRAZIER.reach);
    light.addColorStop(0, "rgba(255,176,84,0.5)");
    light.addColorStop(0.6, "rgba(255,176,84,0.2)");
    light.addColorStop(1, "rgba(255,176,84,0)");
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(z.x, z.y, BRAZIER.reach, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/** A tongue of flame, licking up from `y`. */
function flame(ctx: Ctx, x: number, y: number, wide: number, tall: number, lean: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x - wide, y);
  ctx.bezierCurveTo(x - wide * 1.2, y - tall * 0.5, x + lean * 0.3, y - tall * 0.55, x + lean, y - tall);
  ctx.bezierCurveTo(x + wide * 0.5 + lean * 0.4, y - tall * 0.6, x + wide * 1.3, y - tall * 0.4, x + wide, y);
  ctx.closePath();
  ctx.fill();
}

/** An iron basket on three legs, full of hot coals. */
export function drawBrazier(ctx: Ctx, z: Point, tick: number) {
  const { x, y } = z;
  // Every one flickers in its own time.
  const t = tick * 0.16 + x * 0.7;
  const lick = (n: number) => Math.sin(t * (1 + n * 0.37) + n * 2.1) * 0.6 + Math.sin(t * 2.3 + n) * 0.4;
  oval(ctx, x, y + 1, 19, 6, "rgba(20,8,2,0.3)");
  oval(ctx, x, y - 24, 30 + lick(4) * 3, 26 + lick(5) * 3, `rgba(255,170,70,${0.2 + lick(3) * 0.05})`);
  ctx.strokeStyle = "#2f2a2c";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const dx of [-13, 0, 13]) {
    ctx.moveTo(x + dx * 0.55, y - 12);
    ctx.lineTo(x + dx, y + (dx ? 0 : 3));
  }
  ctx.stroke();
  flame(ctx, x - 7, y - 24, 5.5, 17 + lick(1) * 4, lick(1) * 3, "#e8602c");
  flame(ctx, x + 7, y - 24, 5.5, 18 + lick(2) * 4, lick(2) * 3, "#e8602c");
  flame(ctx, x, y - 23, 8, 27 + lick(0) * 5, lick(0) * 3.5, "#f08a35");
  flame(ctx, x, y - 23, 4.6, 16 + lick(3) * 3, lick(3) * 2, "#ffe08a");
  // The basket, and the coals showing through the bars.
  ctx.fillStyle = "#3b3436";
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 26);
  ctx.lineTo(x + 16, y - 26);
  ctx.lineTo(x + 10, y - 9);
  ctx.lineTo(x - 10, y - 9);
  ctx.closePath();
  ctx.fill();
  for (let i = -2; i <= 2; i++) fillRound(ctx, x + i * 5.4 - 1.7, y - 21, 3.4, 8.5, 1.4, i % 2 ? "#ff9a3c" : "#e2552a");
  fillRound(ctx, x - 18, y - 28, 36, 4.4, 2, "#57494a");
}

/** The ring round a brazier that has been tapped. */
export function drawHearthRing(ctx: Ctx, { x, y }: Point) {
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 26, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Picks out the ice and snow a brazier would melt from here, or does melt. */
export function drawMelt(ctx: Ctx, map: number, z: Point, tick: number) {
  ctx.save();
  ctx.lineCap = "butt";
  ctx.globalAlpha = 0.6 + Math.sin(tick * 0.12) * 0.12;
  for (const m of meltedFrom(map, z)) {
    traceStretch(ctx, map, m);
    ctx.strokeStyle = "#ff9a3c";
    ctx.lineWidth = PATH_HALF * 2 - 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** The heap over a Shelly who has been snowed under. */
export function drawBuried(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y + 3, 36, 12, WHITE_DEEP);
  oval(ctx, x - 12, y - 3, 20, 12, WHITE);
  oval(ctx, x + 13, y - 1, 18, 10, WHITE);
  oval(ctx, x + 1, y - 8, 14, 8, WHITE);
}

const FLAKES = 44;
const rndFlake = scatter(2024);
/** Where each flake starts, how big it is, and how fast it falls. */
const flakes = Array.from({ length: FLAKES }, () => ({ x: rndFlake() * WIDTH, y: rndFlake() * HEIGHT, r: 1.3 + rndFlake() * 1.7, sway: rndFlake() * 6 }));

/** A light fall of snow over the lot of it, all in one go to be easy on a phone. */
export function drawFlakes(ctx: Ctx, map: number, tick: number) {
  if (!isWinter(map)) return;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  for (const f of flakes) {
    const x = (f.x + tick * 0.12 * f.r + Math.sin(tick * 0.012 + f.sway) * 16 + WIDTH) % WIDTH;
    const y = (f.y + tick * 0.3 * f.r) % HEIGHT;
    ctx.moveTo(x + f.r, y);
    ctx.arc(x, y, f.r, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** A brazier in hand, and what is wrong with where it is if anything is. */
export interface FireGhost extends Point {
  ok: boolean;
  why: string;
  show: boolean;
}
export const fireGhost = (g: Game, x: number, y: number, show: boolean): FireGhost => ({ ...brazierSpot(g, x, y), show });

/** Which brazier is under a tap, if any. */
export const brazierAt = (g: Game, x: number, y: number): Brazier | undefined => g.braziers.find((z) => Math.abs(x - z.x) <= 26 && y >= z.y - 56 && y <= z.y + 16);
