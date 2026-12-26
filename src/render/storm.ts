import type { Game, Point, Raider } from "../game/types";
import { feels } from "../game/lightning";
import { isOn } from "../game/overlap";
import { inFlood } from "../game/river";
import { onRails } from "../game/railway";
import { FADES, RING, dread, isStormy, lastBolt } from "../game/storm";
import { isOnWing } from "../game/state";
import { WAYS, windOf } from "../game/wind";
import { HEIGHT, PATH_HALF, WIDTH, YARDS, isAir, isLoft, pathOf, pathsOf, pointAt } from "../game/yards";
import { STRAW } from "../palette";
import { calm } from "./calm";
import { STILL, drawRaider, raiderHeight } from "./critters";
import { RAIDER_SCALE } from "./pose";
import { HORIZON, cloud, rect, scatter } from "./scenery";
import { oval } from "./things";

// What a storm looks like: a black sky, slanting rain, puddles, and the lightning. When a bolt is due the light goes and
// the scarecrow's hat and hands begin to glow. A bolt is a new one every time, but always the same for the same one, so that
// it stays as it is while the yard is stopped. There is no more than one in a good many seconds, and its light is a soft one.
// For anybody who would rather that things kept still there is the bolt, and nothing flashes or falls.

type Ctx = CanvasRenderingContext2D;

const TURN = Math.PI * 2;
const PALE = "#fffbe6";
const GLOW = "#ffe58a";

/** What a storm lays over the ground, with a hole in it for each lantern, as the dark has. It is darker still by night. */
export const stormGloom = (map: number): string => (YARDS[map].time === "night" ? "rgba(9,12,40,0.5)" : "rgba(20,28,62,0.38)");
/** The same, for whatever stands on the ground and has to match it, or null if there is no storm. */
export const stormMurk = (g: Game): string | null => (isStormy(g) && !isOn(g, "fog") && YARDS[g.map].time !== "night" ? stormGloom(g.map) : null);

/** Where the puddles are: on the paths, a good way apart, and not where there is water or a railway already. */
function puddlesOf(map: number): { x: number; y: number; r: number }[] {
  const rnd = scatter(6211);
  const out: { x: number; y: number; r: number }[] = [];
  for (const lane of pathsOf(map).keys()) {
    if (isAir(map, lane) || isLoft(map, lane)) continue;
    const path = pathOf(map, lane);
    for (let d = 90; d < path.length - 60; d += 90 + rnd() * 90) {
      const at = pointAt(path, d);
      const off = (rnd() - 0.5) * PATH_HALF;
      const x = at.x - at.dy * off;
      const y = at.y + at.dx * off;
      const r = 9 + rnd() * 8;
      if (inFlood(map, x, y) || onRails(map, x, y) || out.some((p) => Math.hypot(p.x - x, p.y - y) < 60)) continue;
      out.push({ x, y, r });
    }
  }
  return out;
}

/** The sky and the puddles, painted once on to the yard with the dark (see `litYard` in scene.ts). */
export function paintStorm(ctx: Ctx, map: number) {
  const night = YARDS[map].time === "night";
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 10);
  sky.addColorStop(0, night ? "rgba(8,10,28,0.6)" : "rgba(38,44,72,0.94)");
  sky.addColorStop(1, night ? "rgba(20,24,50,0.45)" : "rgba(72,80,112,0.62)");
  rect(ctx, 0, 0, WIDTH, HORIZON + 10, sky);
  const rnd = scatter(83);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, HORIZON);
  ctx.clip();
  for (let i = 0; i < 13; i++) cloud(ctx, (i + rnd()) * (WIDTH / 12) - 20, 4 + rnd() * 13, 1.3 + rnd() * 0.9, i % 2 ? (night ? "#161b36" : "#3a4263") : night ? "#1e2443" : "#4b5478");
  ctx.restore();
  for (const { x, y, r } of puddlesOf(map)) {
    oval(ctx, x, y, r + 2, r * 0.45 + 1.6, "rgba(20,24,50,0.28)");
    oval(ctx, x, y, r, r * 0.45, "#7793b3");
    oval(ctx, x - r * 0.2, y - r * 0.08, r * 0.55, r * 0.16, "#b7cbdc");
  }
}

/** How far the lightning reaches from him, with the path that is in it lit up if where he stands is being thought about. */
export function drawStormRing(ctx: Ctx, g: Game, him: Point, picked: boolean, ok: boolean, tick: number) {
  const near = dread(g);
  ctx.save();
  ctx.beginPath();
  ctx.arc(him.x, him.y, RING, 0, TURN);
  if (picked && ok) {
    ctx.fillStyle = "rgba(255,229,138,0.16)";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(255,229,138,0.55)";
    ctx.lineWidth = PATH_HALF * 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const [lane, { xs, ys, n }] of pathsOf(g.map).entries()) {
      if (isAir(g.map, lane)) continue;
      for (let i = 0; i < n; i += 2) if (i) ctx.lineTo(xs[i], ys[i]);
      else ctx.moveTo(xs[i], ys[i]);
    }
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(him.x, him.y, RING, 0, TURN);
  }
  ctx.strokeStyle = picked && !ok ? "rgba(181,57,44,0.9)" : GLOW;
  ctx.globalAlpha = picked ? 0.95 : 0.38 + near * 0.5;
  ctx.lineWidth = picked ? 4 : 2.5 + near * 1.5;
  ctx.setLineDash([3, 13]);
  ctx.lineDashOffset = calm.matches ? 0 : -tick * 0.12;
  ctx.stroke();
  ctx.restore();
}

/** Rings where the rain comes down on the ground, under everybody's feet. */
export function drawSplashes(ctx: Ctx, g: Game, tick: number) {
  if (!isStormy(g) || calm.matches) return;
  ctx.strokeStyle = "rgba(222,236,248,0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const clock = tick + i * 11;
    const age = clock % 26;
    const turn = Math.floor(clock / 26);
    const x = 70 + ((i * 367 + turn * 211) % 890);
    const y = HORIZON + 34 + ((i * 149 + turn * 317) % (HEIGHT - HORIZON - 50));
    const wide = 2 + age * 0.34;
    if (age < 7) {
      // Two drops thrown up.
      ctx.moveTo(x - 2 - age * 0.5, y - 2 - age);
      ctx.lineTo(x - 3 - age * 0.6, y - 5 - age);
      ctx.moveTo(x + 2 + age * 0.5, y - 2 - age);
      ctx.lineTo(x + 3 + age * 0.6, y - 5 - age);
    }
    ctx.moveTo(x + wide, y);
    ctx.ellipse(x, y, wide, wide * 0.45, 0, 0, TURN);
  }
  ctx.stroke();
}

const DROPS = 120;
/** The rain itself. It is blown about if there is a wind, and stays where it is for whoever would rather it did. */
function drawDownpour(ctx: Ctx, g: Game, tick: number) {
  const wind = windOf(g);
  const lean = wind && WAYS[wind].x > 0 ? 0.42 : -0.42;
  const t = calm.matches ? 0 : tick;
  const [wide, tall] = [WIDTH + 80, HEIGHT + 60];
  ctx.strokeStyle = `rgba(208,224,244,${calm.matches ? 0.28 : 0.5})`;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (let i = 0; i < DROPS; i++) {
    const fall = t * (14 + (i % 6)) + i * 97;
    const y = (fall % tall) - 30;
    const x = ((((i * 193 + fall * lean) % wide) + wide) % wide) - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 22 * lean, y + 22);
  }
  ctx.stroke();
}

/** A soft round light. */
function light(ctx: Ctx, x: number, y: number, r: number, alpha: number) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, `rgba(255,244,190,${alpha})`);
  glow.addColorStop(0.35, `rgba(255,232,150,${alpha * 0.5})`);
  glow.addColorStop(1, "rgba(255,229,138,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Where his hat and his hands are, from his foot. */
const TIPS: readonly (readonly [x: number, y: number])[] = [
  [0, -80],
  [-33, -43],
  [33, -45],
];

/** The light goes, and he begins to glow. */
function drawDread(ctx: Ctx, g: Game, near: number, tick: number) {
  if (!calm.matches) {
    ctx.fillStyle = `rgba(12,14,44,${0.24 * near})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  const him = g.scarecrow;
  if (!him) return;
  TIPS.forEach(([x, y], i) => {
    light(ctx, him.x + x, him.y + y, 13 + 15 * near, 0.95 * near);
    // Little brushes of it, standing up.
    ctx.strokeStyle = PALE;
    ctx.globalAlpha = near;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let j = -1; j <= 1; j++) {
      const long = 6 + 7 * near + (calm.matches ? 0 : Math.sin(tick * 0.5 + i * 2 + j * 1.7) * 3);
      const a = -Math.PI / 2 + j * 0.5;
      ctx.moveTo(him.x + x + Math.cos(a) * 4, him.y + y + Math.sin(a) * 4);
      ctx.lineTo(him.x + x + Math.cos(a) * long, him.y + y + Math.sin(a) * long);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
}

/** A crooked line from one place to another, a corner at a time. */
function crooked(ctx: Ctx, from: Point, to: Point, sway: number, rnd: () => number): Point[] {
  const steps = Math.max(3, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 34));
  const all: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const part = i / steps;
    // It is loose in the middle and sure of both ends.
    const off = i && i < steps ? (rnd() - 0.5) * 2 * sway * (0.5 + Math.sin(part * Math.PI) * 0.5) : 0;
    const at = { x: from.x + (to.x - from.x) * part + off, y: from.y + (to.y - from.y) * part + (i && i < steps ? (rnd() - 0.5) * 12 : 0) };
    all.push(at);
    if (i) ctx.lineTo(at.x, at.y);
    else ctx.moveTo(at.x, at.y);
  }
  return all;
}

/** The bolt, with a branch or two, down to a place. `small` is one a long way off. */
function drawBolt(ctx: Ctx, to: Point, n: number, ago: number, small: boolean) {
  const rnd = scatter(n * 7919 + Math.round(to.x) * 31 + 17);
  rnd();
  const size = small ? 0.45 : 1;
  const from = { x: to.x + (rnd() - 0.5) * (small ? 40 : 190), y: -14 };
  const shown = Math.min(1, (FADES - ago) / (FADES * 0.6));
  if (!small) light(ctx, to.x, to.y, 120, 0.6 * shown);
  const trunk = new Path2D();
  const twigs = new Path2D();
  const line = crooked(trunk as unknown as Ctx, from, to, 26 * size, rnd);
  for (let i = 0; i < (small ? 1 : 3); i++) {
    const at = line[1 + Math.floor(rnd() * Math.max(1, line.length - 3))];
    const side = rnd() > 0.5 ? 1 : -1;
    crooked(twigs as unknown as Ctx, at, { x: at.x + side * (34 + rnd() * 50) * size, y: at.y + (40 + rnd() * 50) * size }, 12 * size, rnd);
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const [color, wide, alpha] of [
    [GLOW, 20, 0.22],
    [GLOW, 10, 0.5],
    [PALE, 4.6, 1],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * shown;
    ctx.lineWidth = wide * size;
    ctx.stroke(trunk);
    ctx.lineWidth = wide * size * 0.5;
    ctx.stroke(twigs);
  }
  ctx.globalAlpha = 1;
}

/** Sparks running over whoever was near enough, for as long as they stand there. */
function drawSinged(ctx: Ctx, g: Game, him: Point, tick: number) {
  const hit = g.raiders.filter((r) => r.stunUntil > g.tick && feels(g, r, him));
  if (!hit.length) return;
  const t = calm.matches ? 0 : Math.floor(tick / 5);
  const bodyOf = (r: Raider) => {
    const tall = raiderHeight(r.kind) * RAIDER_SCALE;
    return { y: r.y - tall * 0.5 - (isOnWing(g, r) ? 30 : 0), half: Math.max(12, tall * 0.55) };
  };
  ctx.fillStyle = "rgba(255,229,138,0.26)";
  ctx.beginPath();
  for (const r of hit) {
    const { y, half } = bodyOf(r);
    ctx.moveTo(r.x + half * 1.5, y);
    ctx.ellipse(r.x, y, half * 1.5, half * 1.25, 0, 0, TURN);
  }
  ctx.fill();
  ctx.beginPath();
  for (const r of hit) {
    const { y, half } = bodyOf(r);
    // Fewer each when there is a crowd, or there would be nothing else to see.
    for (let i = 0; i < (hit.length > 8 ? 1 : 3); i++) {
      const a = (r.id * 1.3 + t * 2.1 + i * 2.1) % TURN;
      const x = r.x + Math.cos(a) * half * 1.35;
      const at = y + Math.sin(a) * half * 1.1;
      ctx.moveTo(x - 4, at - 5);
      ctx.lineTo(x + 2, at - 1);
      ctx.lineTo(x - 2, at + 1);
      ctx.lineTo(x + 4, at + 6);
    }
  }
  ctx.lineJoin = "round";
  ctx.strokeStyle = STRAW;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = PALE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

/** Ticks it takes the magpie to be out of sight. */
const AWAY = 100;
/** Off she goes. */
function drawFlown(ctx: Ctx, g: Game, tick: number) {
  const him = g.scarecrow;
  const ago = him?.flew ? g.tick - him.flew : AWAY;
  if (!him || ago >= AWAY) return;
  const way = him.x > WIDTH / 2 ? -1 : 1;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (AWAY - ago) / 30);
  ctx.translate(him.x + 22 + way * ago * 3.4, him.y - 40 - ago * 2.4);
  ctx.rotate(-0.4 * way);
  ctx.scale(RAIDER_SCALE, RAIDER_SCALE);
  drawRaider(ctx, "magpie", { ...STILL, flying: true, away: way > 0, tick: tick * 1.6 });
  ctx.restore();
}

/** How strong the light of a bolt is over the whole yard to begin with, and the ticks it takes to go. */
const FLASH = 0.13;
const FLASHES = 22;

/** Everything that goes over everybody: the rain, and the lightning. */
export function drawStorm(ctx: Ctx, g: Game, tick: number) {
  const stormy = isStormy(g);
  const bolt = lastBolt(g);
  const him = g.scarecrow;
  drawFlown(ctx, g, tick);
  if (!stormy && !bolt) return;
  ctx.save();
  if (stormy) {
    const near = dread(g);
    if (near) drawDread(ctx, g, near, tick);
    if (him && bolt) drawSinged(ctx, g, him, tick);
    drawDownpour(ctx, g, tick);
  }
  if (bolt && bolt.ago < FADES) {
    if (!calm.matches && bolt.ago < FLASHES) {
      ctx.fillStyle = `rgba(236,240,255,${(him ? FLASH : FLASH / 2) * (1 - bolt.ago / FLASHES)})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    if (him) drawBolt(ctx, { x: him.x, y: him.y - 76 }, bolt.n, bolt.ago, false);
    else drawBolt(ctx, { x: 180 + ((bolt.n * 277) % 640), y: HORIZON - 4 }, bolt.n, bolt.ago, true);
  }
  ctx.restore();
}
