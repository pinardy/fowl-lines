import type { Bird, Cart, Game, Path, Raider } from "../game/types";
import { FLOCK } from "../game/flock";
import { atRisk, damNext, fordsOf, isRaining, isUp, isWading, onBank, rainsNext, riverOf } from "../game/river";
import { isFlying, isUnder } from "../game/state";
import { isStormy } from "../game/storm";
import { HEIGHT, PATH_HALF, WIDTH, YARDS, pathsOf } from "../game/yards";
import type { Backdrop } from "./field";
import { TALL } from "./reek";
import { scatter } from "./scenery";
import { oval } from "./things";

// The river: painted into the backdrop with the bank it floods marked out, then drawn over the top when it is up,
// along with the rain that brings it.

type Ctx = CanvasRenderingContext2D;

/** Where the ground starts, under the fence. */
const TOP = 56;
/** Ticks the water takes to come up or go down. */
const RISING = 110;

/** How ragged an edge is at each step along it, the same every time. */
const ragged = (i: number, side: number): number => Math.sin(i * 0.31 + side * 2) * 1.8 + Math.sin(i * 0.13 + side * 5) * 2.2;

/** Follows a river's two edges, `half` either side of its middle. */
function traceBanks(ctx: Ctx, course: Path, half: number, sides: "whole" | "edges" = "whole") {
  const edge = (side: 1 | -1, back: boolean) => {
    for (let j = 0; j < course.n; j += 3) {
      const i = Math.min(course.n - 2, back ? course.n - 1 - j : j);
      const dx = course.xs[i + 1] - course.xs[i];
      const dy = course.ys[i + 1] - course.ys[i];
      const len = Math.hypot(dx, dy) || 1;
      const out = (half + ragged(i, side)) * side;
      const x = course.xs[i] - (dy / len) * out;
      const y = course.ys[i] + (dx / len) * out;
      if (j || (sides === "whole" && back)) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
  };
  ctx.beginPath();
  edge(1, false);
  edge(-1, sides === "whole");
  if (sides === "whole") ctx.closePath();
}

/** Keeps to the ground, so that the river comes out from under the fence and not down out of the sky. */
function clipGround(ctx: Ctx) {
  ctx.beginPath();
  ctx.rect(0, TOP, WIDTH, HEIGHT - TOP);
  ctx.clip();
}

/** The river as it is every day, and the softer, darker grass of the bank that floods. Goes under the path. */
export function paintRiver(ctx: Ctx, map: number, rnd: () => number) {
  const course = riverOf(map);
  const { river } = YARDS[map];
  if (!course || !river) return;
  ctx.save();
  clipGround(ctx);
  ctx.lineJoin = "round";
  traceBanks(ctx, course, river.flood);
  ctx.fillStyle = "#64ab62";
  ctx.fill();
  // Where the last flood got to: a line of silt and washed up straw.
  ctx.setLineDash([16, 9, 5, 12]);
  traceBanks(ctx, course, river.flood, "edges");
  ctx.strokeStyle = "#a9a56a";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [half, fill] of [
    [river.half + 7, "#4f9158"],
    [river.half + 3, "#a98a5c"],
    [river.half, "#3f86a6"],
    [river.half - 5, "#4f9cbd"],
    [river.half * 0.45, "#5eadcb"],
  ] as const) {
    traceBanks(ctx, course, half);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(230,245,251,0.5)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 8; i < course.n - 4; i += 5) {
    const x = course.xs[i] + (rnd() - 0.5) * river.half * 1.2;
    const y = course.ys[i];
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.quadraticCurveTo(x, y + 4, x + 6, y);
    ctx.stroke();
  }
  // Rushes along the edges, in clumps, and puddles left on the bank.
  const lanes = pathsOf(map);
  const nearPath = (x: number, y: number, room: number) => lanes.some((path) => path.xs.some((px, i) => Math.hypot(px - x, path.ys[i] - y) < room));
  for (let i = 10; i < course.n - 2; i += 7) {
    const side = rnd() > 0.5 ? 1 : -1;
    const x = course.xs[i] + side * (river.half + 4);
    const y = course.ys[i];
    if (nearPath(x, y - 12, PATH_HALF + 16)) continue;
    for (let j = 0; j < 4; j++) {
      const lean = (rnd() - 0.4) * 9 * side;
      const tall = 13 + rnd() * 15;
      const foot = x + (j - 1.5) * 4;
      ctx.strokeStyle = j % 2 ? "#3f7f5a" : "#579a5d";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(foot, y);
      ctx.quadraticCurveTo(foot, y - tall * 0.6, foot + lean, y - tall);
      ctx.stroke();
      if (!j) oval(ctx, foot + lean, y - tall - 2, 2.2, 5, "#6a4829", 0.1);
    }
  }
  for (let i = 14; i < course.n; i += 11) {
    const x = course.xs[i] + (rnd() > 0.5 ? 1 : -1) * (river.half + 16 + rnd() * (river.flood - river.half - 28));
    const y = course.ys[i] + rnd() * 10;
    if (nearPath(x, y, PATH_HALF + 14)) continue;
    const wide = 5 + rnd() * 6;
    oval(ctx, x, y, wide + 2, wide * 0.42 + 1.4, "#4f9158");
    oval(ctx, x, y, wide, wide * 0.42, "#6fa9b4");
    oval(ctx, x - wide * 0.2, y - 0.6, wide * 0.5, wide * 0.14, "#c4dfe0");
  }
  ctx.restore();
}

/** Where the path goes through the river: shallow, clear water with the stones showing. Goes over the path. */
export function paintFord(ctx: Ctx, map: number, rnd: () => number) {
  const course = riverOf(map);
  const { river } = YARDS[map];
  if (!course || !river) return;
  ctx.save();
  ctx.beginPath();
  pathsOf(map).forEach((path, lane) =>
    fordsOf(map)[lane].forEach((wet, i) => {
      if (!wet) return;
      ctx.moveTo(path.xs[i] + PATH_HALF + 4, path.ys[i]);
      ctx.arc(path.xs[i], path.ys[i], PATH_HALF + 4, 0, Math.PI * 2);
    }),
  );
  ctx.clip();
  traceBanks(ctx, course, river.half + 3);
  ctx.fillStyle = "#9c7a50";
  ctx.fill();
  traceBanks(ctx, course, river.half - 1);
  ctx.fillStyle = "#6fb0c0";
  ctx.fill();
  traceBanks(ctx, course, river.half * 0.6);
  ctx.fillStyle = "#63a9c2";
  ctx.fill();
  for (let i = 0; i < course.n; i++) {
    if (rnd() < 0.2) continue;
    const x = course.xs[i] + (rnd() - 0.5) * river.half * 1.7;
    const y = course.ys[i] + (rnd() - 0.5) * 6;
    const size = 2 + rnd() * 3.4;
    oval(ctx, x, y + 1, size + 0.8, size * 0.6 + 0.8, "rgba(40,80,96,0.35)");
    oval(ctx, x, y, size, size * 0.6, rnd() > 0.5 ? "#c9b48e" : "#a9a08e");
  }
  ctx.restore();
}

/** The river in the snow: grey, with ice along both sides of it, and the bank that floods a little trodden. Goes under the path. */
export function paintIcyRiver(ctx: Ctx, map: number) {
  const course = riverOf(map);
  const { river } = YARDS[map];
  if (!course || !river) return;
  ctx.save();
  clipGround(ctx);
  ctx.lineJoin = "round";
  for (const [half, fill] of [
    [river.flood, "#93abc4"],
    [river.half + 7, "#7f98b2"],
    [river.half + 2, "#d3e8f1"],
    [river.half - 5, "#8fc4d8"],
    [river.half - 8, "#3a7594"],
    [river.half * 0.3, "#4a87a5"],
  ] as const) {
    traceBanks(ctx, course, half);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.restore();
}

/** And where the path goes through it. Goes over the path. */
export function paintIcyFord(ctx: Ctx, map: number) {
  const { river } = YARDS[map];
  if (!river) return;
  ctx.save();
  ctx.globalAlpha = 0.8;
  paintFord(ctx, map, scatter(734));
  ctx.restore();
}

/** How far up the water is, from 0 to 1, moved on to this tick. It comes and goes gently, but a yard that is opened in a flood is flooded. */
function tideAt(g: Game, backdrop: Backdrop, tick: number, what: "tide" | "rain" = "tide"): number {
  const to = (what === "tide" ? isUp(g) : isRaining(g)) ? 1 : 0;
  const had = backdrop[what] ?? { level: to, tick };
  const by = Math.abs(tick - had.tick) / RISING;
  const level = had.level < to ? Math.min(to, had.level + by) : Math.max(to, had.level - by);
  backdrop[what] = { level, tick };
  return level;
}

/** What goes on the ground, under everybody: the flood, or the mark that says where it is about to be, `moving` if that matters just now. Returns how far up it is. */
export function drawRiver(ctx: Ctx, g: Game, backdrop: Backdrop, tick: number, moving: boolean): number {
  const course = riverOf(g.map);
  const { river } = YARDS[g.map];
  if (!course || !river) return 0;
  const level = tideAt(g, backdrop, tick);
  const due = rainsNext(g) || damNext(g) || moving;
  if (!level && !due) return 0;
  ctx.save();
  clipGround(ctx);
  ctx.lineJoin = "round";
  if (level) {
    const half = river.half + (river.flood - river.half) * (1 - (1 - level) ** 2);
    traceBanks(ctx, course, half);
    ctx.fillStyle = "rgba(70,128,160,0.8)";
    ctx.fill();
    ctx.strokeStyle = "rgba(220,238,240,0.6)";
    ctx.lineWidth = 3;
    ctx.stroke();
    traceBanks(ctx, course, half * 0.66);
    ctx.fillStyle = "rgba(92,164,194,0.42)";
    ctx.fill();
    // Streaks going down with the current, and the odd ring where a drop has landed.
    ctx.strokeStyle = "rgba(225,240,246,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const at = Math.floor((i / 40) * course.n + tick * (0.16 + (i % 5) * 0.02)) % course.n;
      const x = course.xs[at] + (((i * 53) % 100) / 50 - 1) * half * 0.82;
      const y = course.ys[at];
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.sin(i + tick * 0.05) * 3, y + 7, x, y + 9 + (i % 4) * 3);
    }
    ctx.stroke();
    if (level > 0.5 && isRaining(g)) {
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const age = (tick + i * 17) % 40;
        const turn = Math.floor((tick + i * 17) / 40);
        const at = (i * 71 + turn * 37) % course.n;
        const x = course.xs[at] + (((i * 29 + turn * 61) % 100) / 50 - 1) * half * 0.85;
        const wide = 2 + age * 0.24;
        ctx.moveTo(x + wide, course.ys[at]);
        ctx.ellipse(x, course.ys[at], wide, wide * 0.5, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
  }
  if (due && level < 0.1) {
    // Hatched and edged in blue. It throbs if there is somebody standing in it.
    const loud = moving || atRisk(g).length > 0;
    traceBanks(ctx, course, river.flood);
    ctx.fillStyle = `rgba(58,132,190,${loud ? 0.3 + Math.sin(tick * 0.07) * 0.09 : 0.26})`;
    ctx.fill();
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -tick * 0.2;
    traceBanks(ctx, course, river.flood, "edges");
    ctx.strokeStyle = "#d5f0fb";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
  return level;
}

/** The rain, over everything in the yard. There is none if it is only a beaver who has brought the river up. */
export function drawRain(ctx: Ctx, g: Game, backdrop: Backdrop, tick: number) {
  const level = YARDS[g.map].river ? tideAt(g, backdrop, tick, "rain") : 0;
  // A storm brings its own.
  if (!level || isStormy(g)) return;
  ctx.fillStyle = `rgba(32,38,84,${0.15 * level})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = `rgba(214,232,246,${0.5 * level})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const fall = tick * (13 + (i % 6)) + i * 97;
    const y = (fall % (HEIGHT + 60)) - 30;
    const x = (((i * 193 - fall * 0.22) % (WIDTH + 80)) + WIDTH + 80) % (WIDTH + 80);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 19);
  }
  ctx.stroke();
}

/** Water round somebody's feet. */
function drawWash(ctx: Ctx, x: number, y: number, half: number, tick: number) {
  const k = (((tick % 50) + 50) % 50) / 50;
  ctx.fillStyle = "rgba(66,130,164,0.72)";
  ctx.beginPath();
  ctx.ellipse(x, y - 1, half, 6.5, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = `rgba(230,245,251,${0.8 * (1 - k)})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(x, y, half * (0.9 + k * 0.5), 5 + k * 4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** A raider up to its knees. */
export function drawWading(ctx: Ctx, g: Game, r: Raider, half: number, level: number, tick: number) {
  if (level < 0.5 || isFlying(g, r) || isUnder(g, r) || !isWading(g.map, r)) return;
  drawWash(ctx, r.x, r.y, half, tick + r.id * 13);
}

/** The corn cart, up to its axles. */
export function drawWetWheels(ctx: Ctx, g: Game, cart: Cart, level: number, tick: number) {
  if (level >= 0.5 && isWading(g.map, cart)) drawWash(ctx, cart.x, cart.y + 8, 40, tick);
}

/** A bird who is standing in it, with the wet running off her. */
export function drawSoaked(ctx: Ctx, g: Game, b: Bird, level: number, tick: number) {
  if (level < 0.5 || b.out || !onBank(g.map, b)) return;
  drawWash(ctx, b.x, b.y, 21, tick + b.id * 13);
  const top = b.y - TALL[FLOCK[b.kind].breed] - 4;
  for (let i = -1; i <= 1; i++) {
    const fall = (((tick * 0.5 + (i + 1) * 9) % 26) + 26) % 26;
    const x = b.x + i * 10;
    const y = top - 4 + fall * 0.5;
    ctx.globalAlpha = 1 - fall / 30;
    for (const [size, fill] of [
      [4.6, "#1f4a66"],
      [3.2, "#a9dcf2"],
    ] as const) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, y - size * 1.9);
      ctx.quadraticCurveTo(x + size * 1.2, y, x, y + size);
      ctx.quadraticCurveTo(x - size * 1.2, y, x, y - size * 1.9);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
