import type { Game, Raider, Tree } from "../game/types";
import { BUILDS, isBuilding } from "../game/beaver";
import { SHOWER } from "../game/boar";
import { stretchesOf, underfoot, type NewIce } from "../game/frost";
import { isOn } from "../game/overlap";
import { riverOf } from "../game/river";
import { FREEZES, HOWLS, wake } from "../game/whitewolf";
import { PATH_HALF, YARDS, pathOf, pathsOf, pointAt } from "../game/yards";
import { log } from "./beaver";
import { washOf, type Backdrop } from "./field";
import { scatter } from "./scenery";
import { MURK } from "./setpieces";
import { oval } from "./things";
import { onStretch, paintIce, traceStretch } from "./winter";

// What the last bosses do to a yard, and the marks that say beforehand where: the tree a boar is going for, a beaver's dam,
// and the path behind a white wolf.

type Ctx = CanvasRenderingContext2D;

const RED = "rgba(181,57,44,0.75)";
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

/** How far the apples will come down, and which way he is going to get there. */
function markTree(ctx: Ctx, r: Raider, t: Tree, tick: number) {
  ctx.fillStyle = "rgba(181,57,44,0.16)";
  ctx.strokeStyle = RED;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(t.x, t.y, SHOWER, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const far = Math.hypot(t.x - r.x, t.y - r.y);
  if (r.windup <= 0 || far < 40) return;
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(Math.atan2(t.y - r.y, t.x - r.x));
  ctx.lineWidth = 6;
  ctx.lineCap = "butt";
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = calm.matches ? 0 : -tick * 0.8;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(far - 26, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(far - 6, 0);
  ctx.lineTo(far - 27, -12);
  ctx.lineTo(far - 27, 12);
  ctx.fill();
  ctx.restore();
}

function flake(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const [dx, dy] = [Math.cos(a) * r, Math.sin(a) * r];
    ctx.moveTo(x - dx, y - dy);
    ctx.lineTo(x + dx, y + dy);
  }
  ctx.stroke();
}

/** Flakes along the path behind him, one after another, as far as it is about to freeze. */
function markWake(ctx: Ctx, g: Game, r: Raider) {
  const m = wake(r);
  ctx.save();
  ctx.lineCap = "butt";
  traceStretch(ctx, g.map, m);
  ctx.strokeStyle = "rgba(190,236,250,0.45)";
  ctx.lineWidth = PATH_HALF * 2;
  ctx.stroke();
  ctx.lineCap = "round";
  const all = Math.floor((m.to - m.from - 30) / 40);
  // They are all there well before he is done.
  const out = Math.min(all, Math.ceil((1 - r.windup / HOWLS) * 1.6 * all));
  for (let i = 0; i < out; i++) {
    const at = pointAt(pathOf(g.map, m.lane), m.to - 44 - i * 40);
    for (const [wide, color] of [
      [6, "#3f7fa3"],
      [2.8, "#ffffff"],
    ] as const) {
      ctx.lineWidth = wide;
      ctx.strokeStyle = color;
      flake(ctx, at.x, at.y, 11);
    }
  }
  ctx.restore();
}

/** Under everybody's feet, with the ring that Bruin has: where a trick is about to come down. */
export function drawTelling(ctx: Ctx, g: Game, tick: number) {
  for (const r of g.raiders) {
    if (r.kind === "boar" && r.goal >= 0 && (r.windup > 0 || r.dash > 0)) markTree(ctx, r, YARDS[g.map].trees![r.goal], tick);
    if (r.kind === "whitewolf" && r.windup > 0) markWake(ctx, g, r);
  }
}

/** A tree where it is, or shivering, if a boar has just run into it. */
export function shaken(g: Game, t: Tree, i: number, tick: number): Tree {
  const hit = calm.matches ? undefined : g.raiders.find((r) => r.goal === i && !r.dash && !r.windup && r.astray > 0.5);
  return hit ? { ...t, x: t.x + Math.sin(tick * 1.4) * (hit.astray - 0.5) * 9 } : t;
}

/** What a white wolf has frozen: the same ice as the rest, but it comes all at once and goes in a second. */
export function drawNewIce(ctx: Ctx, g: Game) {
  for (const m of stretchesOf(g)) {
    const left = m.until - g.tick;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (FREEZES - left + 4) / 16, left / 50);
    if (m.slush) puddles(ctx, g, m);
    else freeze(ctx, g, m);
    ctx.restore();
  }
}

function freeze(ctx: Ctx, g: Game, m: NewIce) {
  // On into the ice that was there already, or there would be a gap between two round ends.
  const joins = (d: number, on: number) => (underfoot(g, m.lane, d) === "ice" ? on : 0);
  const all = { lane: m.lane, from: Math.max(0, m.from - joins(m.from - 6, 34)), to: m.to + joins(m.to + 6, 34) };
  if (all.to - all.from < PATH_HALF * 2 + 4) return onStretch(ctx, g.map, m.lane, (all.from + all.to) / 2, 0, (all.to - all.from) / 2, PATH_HALF - 3, "#a5e2f0");
  paintIce(ctx, g.map, all, scatter(900 + Math.round(m.from)));
  const wash = isOn(g, "moon") ? washOf(g.map, true) : isOn(g, "fog") ? MURK : null;
  if (!wash) return;
  if (isOn(g, "moon")) ctx.globalCompositeOperation = "multiply";
  traceStretch(ctx, g.map, all, PATH_HALF);
  ctx.strokeStyle = wash;
  ctx.lineWidth = PATH_HALF * 2 + 2;
  ctx.stroke();
}

/** Where there is a brazier it never gets further than this. */
function puddles(ctx: Ctx, g: Game, m: NewIce) {
  const rnd = scatter(500 + Math.round(m.from));
  for (let d = m.from + 6; d < m.to; d += 12) {
    const off = (rnd() - 0.5) * PATH_HALF * 1.3;
    const long = 7 + rnd() * 7;
    onStretch(ctx, g.map, m.lane, d, off, long + 2, 6, "#6d5a4a");
    onStretch(ctx, g.map, m.lane, d, off, long, 4.6, "#6f92a6");
    onStretch(ctx, g.map, m.lane, d - 1, off - 1, long * 0.6, 1.8, "#c2dce8");
  }
}

/** The logs of a dam, in the order they go on: where, how long, and how they lie. */
const LOGS: readonly [x: number, y: number, long: number, rot: number][] = [
  [-26, 2, 62, 0.05],
  [30, 3, 60, -0.06],
  [0, -1, 70, 0.02],
  [-34, -7, 46, -0.12],
  [28, -7, 54, 0.1],
  [-6, -10, 60, -0.04],
  [-22, -16, 44, 0.14],
  [20, -16, 48, -0.12],
  [-2, -21, 46, 0.03],
];
/** How far down the river from the path it goes, in steps along it. */
const BELOW = 13;

const sites = new Map<number, { x: number; y: number }>();
/** Where a dam goes: across the river, just below where the path does. */
function siteOf(map: number): { x: number; y: number } {
  let site = sites.get(map);
  if (site) return site;
  const course = riverOf(map)!;
  let best = Infinity;
  let at = 0;
  for (const path of pathsOf(map))
    for (let i = 0; i < path.n; i++)
      for (let j = 0; j < course.n; j++) {
        const gap = Math.hypot(path.xs[i] - course.xs[j], path.ys[i] - course.ys[j]);
        if (gap < best) {
          best = gap;
          at = j;
        }
      }
  at = Math.min(course.n - 1, at + BELOW);
  sites.set(map, (site = { x: course.xs[at], y: course.ys[at] }));
  return site;
}

/** How much of the dam is there, from 0 to 1. It goes up as she builds it, and is washed away when its time is up. */
function damAt(g: Game, backdrop: Backdrop, tick: number): number {
  const had = backdrop.dam ?? { level: 0, tick };
  const built = Math.max(0, ...g.raiders.map((r) => (r.kind === "beaver" && r.windup > 0 ? 1 - r.windup / BUILDS : 0)));
  const level = g.phase === "wave" && g.dam > g.tick ? 1 : Math.max(built, had.level - Math.abs(tick - had.tick) / 45);
  backdrop.dam = { level, tick };
  return level;
}

export function drawDam(ctx: Ctx, g: Game, backdrop: Backdrop, tick: number) {
  if (!YARDS[g.map].river) return;
  const level = damAt(g, backdrop, tick);
  if (level <= 0) return;
  const { x, y } = siteOf(g.map);
  const building = isBuilding(g);
  ctx.save();
  ctx.translate(x, y);
  // Mud at the foot of it, and foam below.
  ctx.globalAlpha = Math.min(1, level * 3);
  oval(ctx, 0, 9, 68, 9, "rgba(230,245,251,0.55)");
  oval(ctx, 0, 4, 64, 11, "#5f4630");
  ctx.globalAlpha = 1;
  // Stakes behind, to keep it there.
  for (const [i, sx] of [-44, -16, 12, 42].entries()) {
    const up = Math.max(0, Math.min(1, level * 5 - i * 0.4));
    ctx.strokeStyle = "#533a26";
    ctx.lineWidth = 6;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(sx, 4);
    ctx.lineTo(sx + (i % 2 ? 3 : -3), 4 - 30 * up);
    ctx.stroke();
    if (up > 0.2) oval(ctx, sx + (i % 2 ? 3 : -3), 4 - 30 * up, 3, 1.6, "#e0bd86");
  }
  LOGS.forEach(([lx, ly, long, rot], i) => {
    // Each drops into place in its turn, or floats off again.
    const t = Math.max(0, Math.min(1, level * (LOGS.length + 1) - i));
    if (!t) return;
    ctx.globalAlpha = Math.min(1, t * 2);
    log(ctx, lx, ly + (building ? -26 : 14) * (1 - t) ** 2, long, 10, rot + (1 - t) * 0.3);
  });
  ctx.globalAlpha = Math.max(0, level * 4 - 3);
  for (const [lx, ly, rot] of [
    [-40, -13, -0.8],
    [-36, -10, 0.4],
    [44, -14, 0.7],
    [8, -27, -0.4],
    [13, -25, 0.6],
  ])
    oval(ctx, lx, ly, 6, 3, "#4f9a61", rot);
  // What gets over the top.
  ctx.strokeStyle = "rgba(230,245,251,0.85)";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const wx = -38 + i * 19;
    const run = (((tick * 0.6 + i * 7) % 12) + 12) % 12;
    ctx.moveTo(wx, -12 + run);
    ctx.lineTo(wx, -7 + run);
  }
  ctx.stroke();
  ctx.restore();
}
