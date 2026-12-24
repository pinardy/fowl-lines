import type { Daylight, Path, Pond } from "../game/types";
import { inRiver } from "../game/river";
import { HEIGHT, PATH_HALF, WIDTH, YARDS, pathsOf } from "../game/yards";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, STRAW, STRAW_DEEP } from "../palette";
import { paintBale, paintMud } from "./ground";
import { paintFord, paintRiver } from "./river";
import { oval } from "./things";
import { paintTrees } from "./trees";
import { paintWinterHedge, paintWinterYard } from "./winter";

// The yard itself, painted once for each size of screen: sky, hills and a fence behind; the henhouse
// on the left; the grass, the ponds and the path in the middle; and the hedge the raiders come through on the
// right, kept apart so that it can go on top of them.

type Ctx = CanvasRenderingContext2D;

/** Where the ground starts, the henhouse wall ends, and the hedge begins. */
export const HORIZON = 46;
export const WALL = 62;
export const HEDGE = 962;

interface Sky {
  stops: [number, string][];
  far: string;
  near: string;
  /** Multiplied over everything on the ground, to take the colour out of it as the light goes. */
  wash: string | null;
  cloud: string;
  pine: string;
  pineCap: string;
  /** The hedge: its shade, its bushes, and the leaves that catch the light. */
  hedge: [dark: string, light: string, tip: string];
}

const SKIES: Record<Daylight, Sky> = {
  day: {
    stops: [
      [0, "#7cc4e8"],
      [1, "#e4f4e2"],
    ],
    far: "#a5d39a",
    near: "#86c47c",
    wash: null,
    cloud: "#ffffff",
    pine: "#5fa26a",
    pineCap: "#7fba80",
    hedge: ["#2f7a4a", "#3f8a50", "#5fa865"],
  },
  dusk: {
    stops: [
      [0, "#4d4f8f"],
      [0.55, "#e8845c"],
      [1, "#fbd58c"],
    ],
    far: "#8d6f8f",
    near: "#6f7a5c",
    wash: "#ffc9a0",
    cloud: "#f7b89a",
    pine: "#59566f",
    pineCap: "#77708a",
    hedge: ["#3d6248", "#4f7352", "#6b8a5c"],
  },
  night: {
    stops: [
      [0, "#10142b"],
      [1, "#2f3f68"],
    ],
    far: "#26304f",
    near: "#1f3542",
    wash: "#8f9edb",
    cloud: "#39466e",
    pine: "#1d2a44",
    pineCap: "#26365a",
    hedge: ["#1c3d46", "#24505a", "#2f6468"],
  },
};

/** Any yard under a full moon: as blue as the night, but light enough to see right across. */
export const MOONLIT: Sky = {
  ...SKIES.night,
  stops: [
    [0, "#1a2350"],
    [1, "#5a72a8"],
  ],
  far: "#3a4a78",
  near: "#2f4f62",
  wash: "#a3b6ee",
  cloud: "#5f70a4",
};

/** Cheap repeatable noise so scattered details stay put between repaints. */
export function scatter(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string | CanvasGradient) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

export function hills(ctx: Ctx, w: number, y: number, floor: number, amp: number, period: number, phase: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, floor);
  for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, y - Math.sin(x / period + phase) * amp - Math.sin(x / (period * 0.37) + phase * 2) * amp * 0.3);
  ctx.lineTo(w + 8, floor);
  ctx.closePath();
  ctx.fill();
}

export function cloud(ctx: Ctx, x: number, y: number, s: number, fill: string) {
  oval(ctx, x, y, 26 * s, 10 * s, fill);
  oval(ctx, x - 14 * s, y - 6 * s, 14 * s, 9 * s, fill);
  oval(ctx, x + 8 * s, y - 9 * s, 16 * s, 11 * s, fill);
}

export function fence(ctx: Ctx, x0: number, x1: number, y: number, post: string, rail: string) {
  rect(ctx, x0, y + 7, x1 - x0, 4.5, rail);
  rect(ctx, x0, y + 18, x1 - x0, 4.5, rail);
  for (let x = x0 + 6; x < x1; x += 30) {
    ctx.fillStyle = post;
    ctx.beginPath();
    ctx.moveTo(x, y + 32);
    ctx.lineTo(x, y + 4);
    ctx.lineTo(x + 3.5, y);
    ctx.lineTo(x + 7, y + 4);
    ctx.lineTo(x + 7, y + 32);
    ctx.closePath();
    ctx.fill();
  }
}

export function pine(ctx: Ctx, x: number, y: number, s: number, fill: string, cap: string) {
  rect(ctx, x - 1.5 * s, y - 6 * s, 3 * s, 6 * s, "#5a3421");
  for (let i = 0; i < 3; i++) {
    const top = y - (30 - i * 8) * s;
    const half = (7 + i * 4) * s;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half, top + 14 * s);
    ctx.lineTo(x - half, top + 14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half * 0.45, top + 6 * s);
    ctx.lineTo(x - half * 0.45, top + 6 * s);
    ctx.closePath();
    ctx.fill();
  }
}

/** A barn on the skyline: red boards, a darker roof, a hayloft door. */
export function barn(ctx: Ctx, x: number, y: number, s: number) {
  rect(ctx, x - 30 * s, y - 34 * s, 60 * s, 34 * s, BARN);
  ctx.fillStyle = BARN_DEEP;
  ctx.beginPath();
  ctx.moveTo(x - 35 * s, y - 34 * s);
  ctx.lineTo(x - 20 * s, y - 52 * s);
  ctx.lineTo(x + 20 * s, y - 52 * s);
  ctx.lineTo(x + 35 * s, y - 34 * s);
  ctx.closePath();
  ctx.fill();
  rect(ctx, x - 9 * s, y - 22 * s, 18 * s, 22 * s, BARN_DEEP);
  rect(ctx, x - 5 * s, y - 46 * s, 10 * s, 8 * s, CREAM_DEEP);
}

/** A pop-hole in the henhouse wall, with a nest of eggs in it: what the raiders have come for. */
function nest(ctx: Ctx, x: number, y: number, s: number) {
  ctx.fillStyle = CREAM_DEEP;
  ctx.beginPath();
  ctx.moveTo(x - 23 * s, y + 2);
  ctx.lineTo(x - 23 * s, y - 36 * s);
  ctx.arc(x, y - 36 * s, 23 * s, Math.PI, 0);
  ctx.lineTo(x + 23 * s, y + 2);
  ctx.closePath();
  ctx.fill();
  // Dark inside, with a cream frame.
  ctx.fillStyle = "#3f2316";
  ctx.beginPath();
  ctx.moveTo(x - 18 * s, y + 2);
  ctx.lineTo(x - 18 * s, y - 36 * s);
  ctx.arc(x, y - 36 * s, 18 * s, Math.PI, 0);
  ctx.lineTo(x + 18 * s, y + 2);
  ctx.closePath();
  ctx.fill();
  oval(ctx, x, y - 2, 19 * s, 7 * s, STRAW_DEEP);
  for (const [dx, dy] of [
    [-8, -9],
    [1, -12],
    [9, -8],
  ]) {
    oval(ctx, x + dx * s, y + dy * s, 5.4 * s, 7 * s, CREAM, dx * 0.03);
    oval(ctx, x + (dx + 1) * s, y + (dy + 2.6) * s, 3.4 * s, 2.6 * s, CREAM_DEEP);
  }
  ctx.fillStyle = STRAW;
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 20 * s, 7 * s, 0, 0, Math.PI);
  ctx.fill();
}

/** The henhouse wall down the left of the yard, with the way in where the path meets it. */
export function henhouse(ctx: Ctx, doorY: number) {
  const top = HORIZON - 6;
  rect(ctx, 0, top, WALL, HEIGHT - top, BARN);
  ctx.fillStyle = BARN_DEEP;
  // Boards.
  for (let y = top + 20; y < HEIGHT; y += 20) ctx.fillRect(0, y, WALL, 1.6);
  for (let x = WALL - 24, i = 0; x > 0; x -= 30, i++) for (let y = top + (i % 2) * 20; y < HEIGHT; y += 40) ctx.fillRect(x, y, 1.6, 20);
  // The roof's edge along the top, and a cream corner post.
  rect(ctx, 0, top - 14, WALL + 8, 18, BARN_DEEP);
  rect(ctx, 0, top + 4, WALL + 8, 4, "#5e1f19");
  rect(ctx, WALL - 6, top + 8, 6, HEIGHT - top - 8, CREAM_DEEP);
  for (let y = 130; y < HEIGHT - 20; y += 118) {
    if (Math.abs(y - doorY) > 80) nest(ctx, 28, y, 0.72);
  }
  ctx.fillStyle = CREAM_DEEP;
  ctx.beginPath();
  ctx.moveTo(WALL, doorY + PATH_HALF + 8);
  ctx.lineTo(WALL - 44, doorY + PATH_HALF + 8);
  ctx.lineTo(WALL - 44, doorY - 30);
  ctx.arc(WALL - 6, doorY - 30, 38, Math.PI, Math.PI * 1.5);
  ctx.lineTo(WALL, doorY - 68);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3f2316";
  ctx.beginPath();
  ctx.moveTo(WALL, doorY + PATH_HALF + 3);
  ctx.lineTo(WALL - 38, doorY + PATH_HALF + 3);
  ctx.lineTo(WALL - 38, doorY - 30);
  ctx.arc(WALL - 6, doorY - 30, 32, Math.PI, Math.PI * 1.5);
  ctx.lineTo(WALL, doorY - 62);
  ctx.closePath();
  ctx.fill();
}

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

/** Every path in one go, so that where two of them meet there is no seam. */
export function tracePaths(ctx: Ctx, map: number) {
  ctx.beginPath();
  for (const path of pathsOf(map)) {
    ctx.moveTo(path.xs[0], path.ys[0]);
    for (let i = 2; i < path.n; i += 2) ctx.lineTo(path.xs[i], path.ys[i]);
    ctx.lineTo(path.xs[path.n - 1], path.ys[path.n - 1]);
  }
}

/** The moon at its fullest, in the bit of sky the buttons do not cover. */
export function fullMoon(ctx: Ctx) {
  const x = WIDTH * 0.755;
  oval(ctx, x, 23, 34, 34, "rgba(246,239,212,0.16)");
  oval(ctx, x, 23, 26, 26, "rgba(246,239,212,0.25)");
  oval(ctx, x, 23, 19, 19, "#fbf5dc");
  for (const [dx, dy, r] of [
    [-6, -4, 4],
    [5, 3, 5],
    [-4, 8, 2.6],
    [7, -8, 2.4],
  ])
    oval(ctx, x + dx, 23 + dy, r, r * 0.9, "#e6dcb8");
}

/** Paints a whole yard, all but the hedge, as it always is or with a full moon up. */
export function paintYard(ctx: Ctx, map: number, moon: boolean = false) {
  const yard = YARDS[map];
  if (yard.frost) return paintWinterYard(ctx, map, moon);
  const sky = moon ? MOONLIT : SKIES[yard.time];
  const rnd = scatter(77 + map * 13);
  const w = WIDTH;
  const light = ctx.createLinearGradient(0, 0, 0, HORIZON);
  for (const [stop, color] of sky.stops) light.addColorStop(stop, color);
  rect(ctx, 0, 0, w, HORIZON + 12, light);
  if (moon || yard.time === "night") {
    // Stars that are only out for the moon have a scatter of their own, so that nothing on the ground moves under it.
    const star = yard.time === "night" ? rnd : scatter(19 + map);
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
  // Clouds, hills, and what stands on them.
  cloud(ctx, w * 0.16, 24, 0.9, sky.cloud);
  cloud(ctx, w * 0.5, 16, 0.7, sky.cloud);
  cloud(ctx, w * 0.95, 28, 0.8, sky.cloud);
  hills(ctx, w, HORIZON - 10, HEIGHT, 9, 190, 0.6, sky.far);
  for (let i = 0; i < 9; i++) pine(ctx, (i + 0.3 + rnd() * 0.5) * (w / 9), HORIZON - 2 - rnd() * 6, 0.5 + rnd() * 0.3, sky.pine, sky.pineCap);
  barn(ctx, w * 0.63, HORIZON + 2, 0.66);
  hills(ctx, w, HORIZON + 4, HEIGHT, 4, 260, 2.2, sky.near);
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
  for (let i = 0; i < yard.ponds.length; i++) pond(ctx, yard.ponds[i], i + map * 7);
  paintRiver(ctx, map, scatter(311 + map));
  // The paths: their edges, then the trodden middle.
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  tracePaths(ctx, map);
  ctx.strokeStyle = "#5c9f58";
  ctx.lineWidth = PATH_HALF * 2 + 12;
  ctx.stroke();
  ctx.strokeStyle = "#b98a5a";
  ctx.lineWidth = PATH_HALF * 2 + 4;
  ctx.stroke();
  ctx.strokeStyle = "#c9a06c";
  ctx.lineWidth = PATH_HALF * 2 - 4;
  ctx.stroke();
  ctx.strokeStyle = "#d3ad7a";
  ctx.lineWidth = PATH_HALF * 0.9;
  ctx.stroke();
  // Pebbles along them.
  const paths = pathsOf(map);
  for (const path of paths)
    for (let i = 6; i < path.n - 6; i += 3) {
      if (rnd() < 0.45) continue;
      const dx = path.xs[i + 1] - path.xs[i];
      const dy = path.ys[i + 1] - path.ys[i];
      const off = (rnd() - 0.5) * PATH_HALF * 1.6;
      const len = Math.hypot(dx, dy) || 1;
      oval(ctx, path.xs[i] - (dy / len) * off, path.ys[i] + (dx / len) * off, 1.6 + rnd() * 3.4, 1 + rnd() * 1.8, rnd() > 0.5 ? "#b98a5a" : "#dcc08f", rnd() * 3);
    }
  const loose = scatter(501 + map * 31);
  for (const mud of yard.mud) paintMud(ctx, paths[mud.lane], mud, loose);
  paintFord(ctx, map, scatter(733 + map));
  // Tufts and daisies, anywhere that is not path or pond.
  for (let i = 0; i < 150; i++) {
    const x = WALL + 34 + rnd() * (w - WALL - 34);
    const y = ground + 10 + rnd() * (HEIGHT - ground - 14);
    let wet = false;
    for (const p of yard.ponds) {
      if (((x - p.x) / (p.rx + 8)) ** 2 + ((y - p.y) / (p.ry + 8)) ** 2 < 1) wet = true;
    }
    if (wet || inRiver(map, x, y) || paths.some((path) => onPath(path, x, y))) continue;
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
  henhouse(ctx, paths[0].ys[paths[0].n - 1]);
  if (sky.wash) {
    ctx.globalCompositeOperation = "multiply";
    rect(ctx, 0, ground, w, HEIGHT - ground, sky.wash);
    ctx.globalCompositeOperation = "source-over";
  }
}

export function onPath(path: Path, x: number, y: number): boolean {
  const reach = (PATH_HALF + 8) ** 2;
  for (let i = 0; i < path.n; i += 3) {
    if ((path.xs[i] - x) ** 2 + (path.ys[i] - y) ** 2 < reach) return true;
  }
  return false;
}

/** The hedge on the right, which the raiders come out from behind. */
function paintHedge(ctx: Ctx, map: number, moon: boolean) {
  if (YARDS[map].frost) return paintWinterHedge(ctx, moon);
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
  const c = document.createElement("canvas");
  c.width = Math.round(WIDTH * k);
  c.height = Math.round(HEIGHT * k);
  const dark = c.getContext("2d")!;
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
  ctx.drawImage(c, 0, 0);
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
  /** The yard again with the lanterns' light on it: see `litYard` in scene.ts. */
  lit?: { c: HTMLCanvasElement; lamps: string };
  /** And as the braziers have left it, in winter: see `thawedYard` in winter.ts. */
  thaw?: { c: HTMLCanvasElement; fires: string };
}

/** What a backdrop goes by, so that it is painted again when any of this changes. */
export const backdropKey = (map: number, k: number, moon: boolean): string => `${map}:${k}${moon ? ":moon" : ""}`;

/** Paints a yard at `k` pixels to the unit, to be copied to the screen every frame. */
export function makeBackdrop(map: number, k: number, moon: boolean = false): Backdrop {
  const back = document.createElement("canvas");
  back.width = Math.round(WIDTH * k);
  back.height = Math.round(HEIGHT * k);
  const ctx = back.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  paintYard(ctx, map, moon);
  const frontX = HEDGE - 16;
  const front = document.createElement("canvas");
  front.width = Math.round((WIDTH - frontX) * k);
  front.height = back.height;
  const fctx = front.getContext("2d")!;
  fctx.setTransform(k, 0, 0, k, -frontX * k, 0);
  paintHedge(fctx, map, moon);
  return { back, front, frontX, key: backdropKey(map, k, moon) };
}

/** What is multiplied over the ground of a yard, for whatever has to match it. */
export const washOf = (map: number, moon: boolean): string | null => (moon ? MOONLIT : SKIES[YARDS[map].time]).wash;

/** How strongly a lantern shows up, which depends on how dark it is. */
export const lampGlow = (map: number): number => (YARDS[map].time === "night" ? 0.3 : YARDS[map].time === "dusk" ? 0.2 : 0.12);
