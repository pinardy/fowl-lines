import type { Daylight, Path } from "../game/types";
import { HEIGHT, PATH_HALF, WIDTH, pathsOf } from "../game/yards";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, STRAW, STRAW_DEEP } from "../palette";
import { oval } from "./things";

// What the yards are painted from, whatever the time of year: the sky and the skyline, the paths, the fence and the henhouse.

type Ctx = CanvasRenderingContext2D;

/** Where the ground starts, the henhouse wall ends, and the hedge begins. */
export const HORIZON = 46;
export const WALL = 62;
export const HEDGE = 962;

export interface Sky {
  stops: [number, string][];
  far: string;
  near: string;
  /** Multiplied over everything on the ground, to take the colour out of it as the light goes. */
  wash: string | null;
  cloud: string;
  pine: string;
  pineCap: string;
  /** How big the cloud in the middle is, if it is not the usual size. */
  puff?: number;
  /** The hedge: its shade, its bushes, and the leaves that catch the light. */
  hedge: [dark: string, light: string, tip: string];
}

export const SKIES: Record<Daylight, Sky> = {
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

export function onPath(path: Path, x: number, y: number): boolean {
  const reach = (PATH_HALF + 8) ** 2;
  for (let i = 0; i < path.n; i += 3) {
    if ((path.xs[i] - x) ** 2 + (path.ys[i] - y) ** 2 < reach) return true;
  }
  return false;
}

/** The sky, down to where the ground starts. What is in it goes on top. */
export function paintSky(ctx: Ctx, sky: Pick<Sky, "stops">) {
  const light = ctx.createLinearGradient(0, 0, 0, HORIZON);
  for (const [stop, color] of sky.stops) light.addColorStop(stop, color);
  rect(ctx, 0, 0, WIDTH, HORIZON + 12, light);
}

/** Clouds, hills, and what stands on them. `onBarn` is for whatever lies on the roof of the barn. */
export function paintSkyline(ctx: Ctx, sky: Omit<Sky, "stops" | "hedge" | "wash">, rnd: () => number, onBarn?: () => void) {
  const w = WIDTH;
  cloud(ctx, w * 0.16, 24, 0.9, sky.cloud);
  cloud(ctx, w * 0.5, 16, sky.puff ?? 0.7, sky.cloud);
  cloud(ctx, w * 0.95, 28, 0.8, sky.cloud);
  hills(ctx, w, HORIZON - 10, HEIGHT, 9, 190, 0.6, sky.far);
  for (let i = 0; i < 9; i++) pine(ctx, (i + 0.3 + rnd() * 0.5) * (w / 9), HORIZON - 2 - rnd() * 6, 0.5 + rnd() * 0.3, sky.pine, sky.pineCap);
  barn(ctx, w * 0.63, HORIZON + 2, 0.66);
  onBarn?.();
  hills(ctx, w, HORIZON + 4, HEIGHT, 4, 260, 2.2, sky.near);
}

/** What a path is made of, from the edges in: a colour, and how wide it is. */
export type Earth = readonly (readonly [fill: string, wide: number])[];

export function layPaths(ctx: Ctx, map: number, earth: Earth) {
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  tracePaths(ctx, map);
  for (const [fill, wide] of earth) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide;
    ctx.stroke();
  }
}

/** Turns everything painted already, from a place down and to the right, the colour of the light. */
export function washOver(ctx: Ctx, wash: string, x: number, y: number) {
  const how = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "multiply";
  rect(ctx, x, y, WIDTH - x, HEIGHT - y, wash);
  ctx.globalCompositeOperation = how;
}
