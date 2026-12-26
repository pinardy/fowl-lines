import type { Bed, Crop, Game, Point } from "../game/types";
import { BOARDS, PLANT, bedsOf, besideBeds, fullBed, halfBed } from "../game/beds";
import { isWinter } from "../game/frost";
import { isOn } from "../game/overlap";
import { isFallow } from "../game/rush";
import { isMinded } from "../game/supper";
import { WIDTH, pathOf, pointAt } from "../game/yards";
import { CREAM, STRAW } from "../palette";
import { MURK } from "./setpieces";
import { WALL, scatter } from "./scenery";
import { blit, findSprite, makeSprite } from "./sprites";
import { stormMurk } from "./storm";
import { fillRound, oval } from "./things";
import { inLight, murkNo } from "./trees";

// The vegetable beds: boards and earth, which are painted into the backdrop, and what is growing in them, a plant at a
// time, so that how much is left is there to be seen. The ones nearest the path are the first to go.

type Ctx = CanvasRenderingContext2D;

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

const EARTH = "#6b4527";
const FURROW = "#573620";
const CRUMB = "#83593a";

function line(ctx: Ctx, stroke: string, wide: number, ...at: number[]) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = wide;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (at.length === 6) {
    ctx.moveTo(at[0], at[1]);
    ctx.quadraticCurveTo(at[2], at[3], at[4], at[5]);
  } else for (let i = 0; i < at.length; i += 2) ctx.lineTo(at[i], at[i + 1]);
  ctx.stroke();
}

function cabbage(ctx: Ctx, way: number) {
  oval(ctx, 0, 0, 14, 5, "rgba(20,8,2,0.28)");
  for (const [x, y, rx, ry, a, fill] of [
    [-9, -4, 7, 4.6, 0.5, "#3f8a63"],
    [9, -4, 7, 4.6, -0.5, "#3f8a63"],
    [0, -1.6, 8.6, 4.2, 0, "#3f8a63"],
    [-6.4, -8, 6.4, 6, 0.3, "#56a873"],
    [6.6, -8, 6.4, 6, -0.3, "#56a873"],
  ] as const)
    oval(ctx, x, y, rx, ry, fill, a);
  oval(ctx, 0, -8.6, 8.4, 7.8, "#84cc80");
  oval(ctx, -1.6 * way, -10.4, 5.6, 4.8, "#a8e09a");
  line(ctx, "#d8f3c0", 1.2, 0, -2.4, 0.6 * way, -8, 2 * way, -13.4);
  line(ctx, "#d8f3c0", 0.9, 0.4 * way, -6.6, -4, -9);
  line(ctx, "#d8f3c0", 0.9, 0.9 * way, -8.4, 5.4, -10.4);
  line(ctx, "#2f7352", 1, -11, -5.4, -5, -4);
  line(ctx, "#2f7352", 1, 11, -5.4, 5, -4);
}

function strawberry(ctx: Ctx, way: number) {
  // Straw to keep them off the ground.
  oval(ctx, 0, -0.6, 14, 4.8, "#d9b35a");
  for (const [x, y] of [[-11, 1], [-5, 2.6], [2, 1.4], [8, 2.4]]) line(ctx, "#f3d27a", 1.2, x, y, x + 5, y - 1.6);
  for (const [x, y, a] of [
    [-7.4, -7, -0.5],
    [7.4, -7, 0.5],
    [0, -10.4, 0],
    [-3.6, -4.8, -0.2],
    [4, -4.8, 0.2],
  ]) {
    oval(ctx, x, y, 6.2, 4.6, "#2f8a4c", a);
    oval(ctx, x - 0.8, y - 1, 4.4, 2.8, "#57b562", a);
  }
  oval(ctx, 1.8 * way, -13, 2.5, 2.3, CREAM);
  oval(ctx, 1.8 * way, -13, 0.9, 0.9, STRAW);
  for (const [x, y, r] of [
    [-8.4 * way, -2, 3.7],
    [0.6 * way, -0.8, 4],
    [8.8 * way, -2.4, 3.6],
  ]) {
    ctx.fillStyle = "#d8322f";
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 0.5);
    ctx.quadraticCurveTo(x, y - r * 1.5, x + r, y - r * 0.5);
    ctx.quadraticCurveTo(x + r * 0.8, y + r * 0.8, x, y + r * 1.2);
    ctx.quadraticCurveTo(x - r * 0.8, y + r * 0.8, x - r, y - r * 0.5);
    ctx.fill();
    oval(ctx, x, y - r * 0.9, r * 0.7, r * 0.34, "#3f9a4c");
    oval(ctx, x - r * 0.3, y, 0.6, 0.7, "#ffd98a");
    oval(ctx, x + r * 0.36, y + 0.4, 0.6, 0.7, "#ffd98a");
  }
}

function pumpkin(ctx: Ctx, way: number) {
  oval(ctx, 0, 0.4, 14, 4.6, "rgba(20,8,2,0.3)");
  oval(ctx, -11 * way, -3, 5.6, 4, "#3f8f4c", 0.4 * way);
  oval(ctx, -11.4 * way, -3.8, 3.8, 2.4, "#62b25d", 0.4 * way);
  for (const [x, rx, fill] of [
    [-6.6, 5.4, "#d9701f"],
    [6.6, 5.4, "#d9701f"],
    [-3.4, 5.4, "#ee8f3b"],
    [3.6, 5.4, "#e88430"],
    [0, 4.4, "#f7a652"],
  ] as const)
    oval(ctx, x, -7, rx, 7.4 - Math.abs(x) * 0.12, fill);
  oval(ctx, -1.6, -10, 1.8, 2.4, "#ffc684", 0.3);
  line(ctx, "#4c7f3a", 2.6, 0, -13.4, 0.4 * way, -16.4, 3.2 * way, -17.4);
  line(ctx, "#4c9a4c", 1.3, 2 * way, -14, 9 * way, -16, 11 * way, -11);
}

function carrot(ctx: Ctx, way: number) {
  oval(ctx, 0, 1, 8, 3, "rgba(20,8,2,0.3)");
  // The tops: feathery, and in all directions, but short enough not to hide the row behind.
  for (const [x, y] of [
    [-12, -11.6],
    [12, -12],
    [-6.4, -15.6],
    [7, -16],
    [0.8 * way, -17.4],
  ]) {
    line(ctx, "#3f8f45", 1.7, 0, -6.4, x * 0.35, y * 0.8, x, y);
    for (const part of [0.55, 0.78, 1]) {
      const [px, py] = [x * part * part, -6.4 + (y + 6.4) * part];
      oval(ctx, px - 1.8, py, 2.4, 1.3, "#5cb457", 0.6);
      oval(ctx, px + 1.8, py, 2.4, 1.3, "#7fce6b", -0.6);
    }
  }
  ctx.fillStyle = "#e8792a";
  ctx.beginPath();
  ctx.moveTo(-6, 1.4);
  ctx.quadraticCurveTo(-7.4, -7.6, 0, -8.4);
  ctx.quadraticCurveTo(7.4, -7.6, 6, 1.4);
  ctx.quadraticCurveTo(0, 3.6, -6, 1.4);
  ctx.fill();
  oval(ctx, -2, -4.6, 2.2, 2, "#ffb066");
  line(ctx, "#b9551a", 1, 0.8, -1.2, 5, -1.7);
  line(ctx, "#b9551a", 1, -5, -0.2, -2, 0.2);
}

/** The pole is there whether or not the beans are. */
function pole(ctx: Ctx, way: number) {
  oval(ctx, 0, 0, 5, 2.2, "rgba(20,8,2,0.3)");
  line(ctx, "#7a5532", 3, 0, 0, 2.4 * way, -47);
  line(ctx, "#b08a5a", 1.1, -0.7, -1, 2.4 * way - 0.7, -46);
}

function bean(ctx: Ctx, way: number) {
  pole(ctx, way);
  for (let i = 0; i < 6; i++) {
    const y = -4 - i * 7.4;
    const x = (i % 2 ? 1 : -1) * way * (6.6 - i * 0.5);
    line(ctx, "#4d9a4c", 1.4, -x * 0.4, y + 3, 0, y, x, y - 2);
    oval(ctx, x, y - 2.4, 6.2, 4.6, "#2f8a4c", x > 0 ? 0.4 : -0.4);
    oval(ctx, x - 0.6, y - 3.4, 4.2, 2.6, "#58b45f", x > 0 ? 0.4 : -0.4);
    if (i % 2 === 0) line(ctx, "#a6dc7a", 2.4, -x * 0.7, y - 2, -x * 0.95, y + 2, -x * 0.8, y + 6);
    else oval(ctx, -x * 0.7, y - 1, 2.4, 1.9, "#e2523e");
  }
  oval(ctx, 2.4 * way, -47, 4.6, 3.6, "#58b45f");
}

/** What is left where a plant was: a hole, and a few crumbs of whatever it is. */
const SCRAPS: Record<Crop, readonly string[]> = {
  cabbage: ["#56a873", "#a8e09a"],
  strawberry: ["#d8322f", "#57b562"],
  pumpkin: ["#ee8f3b", "#62b25d"],
  carrot: ["#e8792a", "#5cb457"],
  bean: ["#58b45f", "#a6dc7a"],
};
export const scrapsOf = (g: Game, at: Point): readonly string[] => SCRAPS[bedsOf(g.map).find((bed) => bed.x === at.x && bed.y === at.y)?.crop ?? "cabbage"];

function hole(ctx: Ctx, crop: Crop, way: number) {
  oval(ctx, 0, -1, 8, 3.8, CRUMB);
  oval(ctx, 0, -0.6, 6, 2.6, "#3f2616");
  const [a, b] = SCRAPS[crop];
  oval(ctx, -7 * way, 1.6, 2.4, 1.2, a, 0.5);
  oval(ctx, 6.4 * way, -2.6, 1.9, 1, b, -0.4);
  if (crop === "bean") pole(ctx, way);
}

const GROWN: Record<Crop, (ctx: Ctx, way: number) => void> = { cabbage, strawberry, pumpkin, carrot, bean };

/** Where each plant stands, the first to be eaten first. */
const orders = new Map<Bed, Point[]>();
function plantsOf(map: number, i: number): Point[] {
  const bed = bedsOf(map)[i];
  let all = orders.get(bed);
  if (all) return all;
  const { across, down, x, y } = bed;
  const path = pointAt(pathOf(map), besideBeds(map)[i].at);
  all = Array.from({ length: fullBed(bed) }, (_, n) => ({ x: x + ((n % across) - (across - 1) / 2) * PLANT.wide, y: y + (Math.floor(n / across) - (down - 1) / 2) * PLANT.deep + 6 }));
  // Whole rows or whole columns, whichever way the path runs by.
  const upAndDown = Math.abs(path.x - x) > Math.abs(path.y - y);
  all.sort((a, b) => (upAndDown ? Math.abs(a.x - path.x) - Math.abs(b.x - path.x) || a.y - b.y : Math.abs(a.y - path.y) - Math.abs(b.y - path.y) || a.x - b.x));
  orders.set(bed, all);
  return all;
}

/** Where the last plant to go was, for the bits of it to fly from there. */
export function lastEaten(g: Game, at: Point): Point {
  const i = bedsOf(g.map).findIndex((bed) => bed.x === at.x && bed.y === at.y);
  if (i < 0) return at;
  const all = plantsOf(g.map, i);
  return all[Math.max(0, Math.min(all.length - 1, all.length - g.beds[i] - 1))];
}

/** The boards and the earth, and the sunflowers along the fence, for the backdrop. */
export function paintBeds(ctx: Ctx, map: number) {
  const beds = bedsOf(map);
  if (!beds.length) return;
  if (!isWinter(map)) sunflowers(ctx);
  for (const bed of beds) {
    const half = halfBed(bed);
    const [x, y, w, h] = [bed.x - half.x, bed.y - half.y, half.x * 2, half.y * 2];
    const rnd = scatter(300 + Math.round(bed.x));
    fillRound(ctx, x - 2, y + 2, w + 6, h + 7, 5, "rgba(20,8,2,0.22)");
    fillRound(ctx, x - 1, y - 1, w + 2, h + 6, 3, "#6d4a2c");
    fillRound(ctx, x - 1, y - 1, w + 2, h + 1, 3, "#b98a5a");
    ctx.fillStyle = "#94683f";
    ctx.fillRect(x - 1, y + h, w + 2, 1.4);
    fillRound(ctx, x + BOARDS - 1, y + BOARDS - 1, w - BOARDS * 2 + 2, h - BOARDS * 2 + 1, 2, EARTH);
    ctx.fillStyle = "rgba(20,8,2,0.3)";
    ctx.fillRect(x + BOARDS - 1, y + BOARDS - 1, w - BOARDS * 2 + 2, 3);
    // A furrow between one row and the next.
    for (let row = 1; row < bed.down; row++) line(ctx, FURROW, 3.4, x + BOARDS + 3, y + BOARDS + row * PLANT.deep, x + w - BOARDS - 3, y + BOARDS + row * PLANT.deep);
    for (let n = 0; n < w / 4; n++) oval(ctx, x + BOARDS + 3 + rnd() * (w - BOARDS * 2 - 6), y + BOARDS + 4 + rnd() * (h - BOARDS * 2 - 7), 1 + rnd() * 1.6, 0.8 + rnd(), rnd() > 0.5 ? CRUMB : FURROW);
    // Pegs at the corners.
    for (const px of [x + 1.6, x + w - 1.6]) for (const py of [y + 1, y + h + 1]) oval(ctx, px, py, 3.4, 2.8, "#d3a873");
  }
}

function sunflowers(ctx: Ctx) {
  const rnd = scatter(4242);
  for (let x = WALL + 50; x < WIDTH - 100; x += 34 + rnd() * 30) {
    // Their faces are above the grass, all of them, so that they are lit as the fence is.
    const foot = 88 + rnd() * 5;
    const tall = foot - 33 - rnd() * 11;
    const lean = (rnd() - 0.5) * 8;
    line(ctx, "#3f8a4a", 3, x, foot, x, foot - tall * 0.5, x + lean, foot - tall);
    oval(ctx, x - 6, foot - tall * 0.36, 7, 3.4, "#4c9f52", 0.5);
    oval(ctx, x + 7, foot - tall * 0.54, 7, 3.4, "#5cb35c", -0.5);
    const r = 7.6 + rnd() * 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + lean;
      oval(ctx, x + lean + Math.cos(a) * r * 0.86, foot - tall + Math.sin(a) * r * 0.86, r * 0.46, r * 0.24, i % 2 ? "#f0c24f" : "#f7d469", a);
    }
    oval(ctx, x + lean, foot - tall, r * 0.56, r * 0.54, "#6b4226");
    oval(ctx, x + lean - 1, foot - tall - 1, r * 0.26, r * 0.24, "#8a5a34");
  }
}

/** Everything in the beds as it is with nobody about, for a picture of the yard. */
export function paintCrops(ctx: Ctx, map: number) {
  bedsOf(map).forEach((bed, i) => {
    for (const [n, p] of [...plantsOf(map, i).entries()].sort((a, b) => a[1].y - b[1].y)) {
      ctx.save();
      ctx.translate(p.x, p.y);
      GROWN[bed.crop](ctx, n % 2 ? 1 : -1);
      ctx.restore();
    }
  });
}

/** Where the plants are kept among the sprites, clear of the trees and everything else. */
const PLANTS = 26 << 20;
const CROPS = Object.keys(GROWN) as Crop[];
const ROOM = { left: 18, right: 18, up: 54, down: 6 };

/** When each plant that was not there a moment ago came up. It is only for show, so a game says nothing of it. */
let seen: { game: Game | null; had: number[]; at: number[] } = { game: null, had: [], at: [] };
/** Ticks they take to come up. */
const COMES_UP = 34;

/** What is in the beds, for `drawEverybody` to put among the rest: how far down the yard each plant is, and how to draw it. */
export function cropThings(ctx: Ctx, g: Game, k: number, tick: number, now: number, wash: string | null): { y: number; draw(): void }[] {
  const beds = bedsOf(g.map);
  if (!beds.length) return [];
  if (seen.game !== g || seen.at.some((at) => now < at)) seen = { game: g, had: [...g.beds], at: g.beds.map(() => -COMES_UP) };
  if (isFallow(g)) return [];
  const murk = isOn(g, "fog") ? MURK : stormMurk(g);
  const light = murkNo(murk) * 2 + (wash ? 1 : 0);
  return beds.flatMap((bed, i) => {
    const all = plantsOf(g.map, i);
    const gone = all.length - g.beds[i];
    if (g.beds[i] > seen.had[i]) seen.at[i] = now;
    // How many of them are coming up is not worth writing down: it is half a bed at most.
    seen.had[i] = g.beds[i];
    const part = calm.matches ? 1 : Math.min(1, (now - seen.at[i]) / COMES_UP);
    const eaten = !calm.matches && g.raiders.some((r) => r.table === i || (r.goal === i && r.astray > 0 && !r.leap && r.kind === "burdock"));
    return all.map((p, n) => ({
      y: p.y,
      draw() {
        const there = n >= gone;
        const way = n % 2 ? 1 : -1;
        const paint = (c: Ctx) => (there ? GROWN[bed.crop](c, way) : hole(c, bed.crop, way));
        const grow = there && n < gone + Math.ceil(all.length / 2) ? part : 1;
        // The next one to go shakes while somebody is at it.
        const shake = eaten && n === gone ? Math.sin(tick * 1.1) * 0.12 : 0;
        if (grow < 1 || shake) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(shake);
          // Up a little too far, and back.
          const size = grow < 1 ? 1 - (1 - grow) ** 2 * Math.cos(grow * 7) : 1;
          ctx.scale(size, size);
          paint(ctx);
          ctx.restore();
          return;
        }
        const key = PLANTS + ((CROPS.indexOf(bed.crop) * 2 + (there ? 1 : 0)) * 2 + (way > 0 ? 1 : 0)) * 8 + light;
        const sprite =
          findSprite(key) ??
          makeSprite(key, ROOM, (c) => {
            paint(c);
            if (light) inLight(c, wash, murk);
          });
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        blit(ctx, sprite, Math.round(p.x * k), Math.round(p.y * k));
        ctx.setTransform(k, 0, 0, k, 0, 0);
      },
    }));
  });
}

/** Round the beds, under everybody's feet: cream for one the scarecrow would keep them off from `him`, and red for the one Burdock means to leap into. */
export function drawBedRings(ctx: Ctx, g: Game, him: Point | null, tick: number) {
  bedsOf(g.map).forEach((bed, i) => {
    const his = g.raiders.some((r) => r.kind === "burdock" && r.goal === i && (r.windup > 0 || r.leap));
    if (!his && !(him && isMinded(g, i, him))) return;
    const half = halfBed(bed);
    const out = 6 + (his && !calm.matches ? Math.sin(tick * 0.3) * 2 : 0);
    ctx.strokeStyle = his ? "rgba(181,57,44,0.9)" : CREAM;
    ctx.lineWidth = his ? 5 : 4;
    ctx.strokeRect(bed.x - half.x - out, bed.y - half.y - out, (half.x + out) * 2, (half.y + out) * 2 + 4);
  });
}
