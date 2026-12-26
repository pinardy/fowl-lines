import type { Game, GameEvent } from "../game/types";
import { goldIs, goldThief } from "../game/golden";
import { RAIDERS } from "../game/raiders";
import { isOnWing } from "../game/state";
import { HEIGHT, WIDTH, pathsOf } from "../game/yards";
import { CREAM, CREAM_DEEP, STRAW, STRAW_DEEP } from "../palette";
import type { Particles } from "./particles";
import { raised } from "./barn";
import { SIZE, raiderHeight } from "./critters";
import { RAIDER_SCALE as RIG } from "./pose";
import { calm } from "./steps";
import { oval } from "./things";

// The golden egg: in a pop-hole of its own in the henhouse wall, or on the back of whoever is making off with it.

type Ctx = CanvasRenderingContext2D;

/** The pop-holes there are, the same as `henhouse` has them (scenery.ts): how far down, how far from the door they have to be, and those at the top that are hidden by the buttons during a round. */
const FIRST = 130;
const APART = 118;
const CLEAR = 80;
const HIDDEN = 200;
const MIDDLE = 28;

/** The foot of the pop-hole it is in: the nearest one to the door. */
export function goldNest(map: number): { x: number; y: number } {
  const path = pathsOf(map)[0];
  const door = path.ys[path.n - 1];
  let best = FIRST;
  for (let y = FIRST; y < HEIGHT - 20; y += APART) if (y > HIDDEN && Math.abs(y - door) > CLEAR && (best < HIDDEN || Math.abs(y - door) < Math.abs(best - door))) best = y;
  return { x: MIDDLE, y: best };
}

/** The egg, standing on a place. `z` is half its height. */
function drawGold(ctx: Ctx, x: number, y: number, z: number, rot: number = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.translate(0, -z);
  oval(ctx, 0, 0, z * 0.78 + 1.6, z + 1.6, "#6b430f");
  oval(ctx, 0, 0, z * 0.78, z, STRAW_DEEP);
  oval(ctx, -z * 0.06, -z * 0.1, z * 0.68, z * 0.84, STRAW);
  oval(ctx, -z * 0.22, -z * 0.38, z * 0.27, z * 0.35, "#fff3bf", 0.45);
  ctx.restore();
}

/** A glint that comes and goes, or stays put for whoever wants things to keep still. */
function glint(ctx: Ctx, x: number, y: number, size: number, tick: number) {
  const k = calm.matches ? 0.8 : Math.sin(Math.min(1, (((tick % 110) + 110) % 110) / 34) * Math.PI);
  if (k <= 0.05) return;
  const r = size * k;
  ctx.fillStyle = "#fffbe6";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const d = i % 2 ? r * 0.24 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

/** The pop-hole it is kept in, which has only straw in it when it is not there. Goes over the one that is painted on the wall. */
export function drawGoldNest(ctx: Ctx, g: Game, tick: number) {
  const is = goldIs(g);
  if (!is) return;
  const { x, y } = goldNest(g.map);
  const hole = (half: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - half, y + 3);
    ctx.lineTo(x - half, y - 28);
    ctx.arc(x, y - 28, half, Math.PI, 0);
    ctx.lineTo(x + half, y + 3);
    ctx.closePath();
    ctx.fill();
  };
  hole(25, is === "gone" ? CREAM_DEEP : STRAW);
  hole(20, "#3f2316");
  if (is === "home") {
    const glow = ctx.createRadialGradient(x, y - 20, 4, x, y - 20, 27);
    glow.addColorStop(0, "rgba(255,221,120,0.75)");
    glow.addColorStop(1, "rgba(255,221,120,0)");
    hole(20, glow);
  }
  oval(ctx, x, y - 2, 19, 7, STRAW_DEEP);
  if (is === "home") {
    drawGold(ctx, x, y + 1, 17);
    glint(ctx, x + 7, y - 27, 8, tick);
  }
  ctx.fillStyle = "#e3b04a";
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 20, 7, 0, 0, Math.PI);
  ctx.fill();
}

/** Whoever has it, picked out from the rest: a ring round the feet, and the egg up on the back where nobody can miss it. */
export function drawGoldThief(ctx: Ctx, g: Game, tick: number) {
  const r = goldThief(g);
  if (!r) return;
  const { kind, face } = r;
  const { z } = SIZE[kind];
  const wing = isOnWing(g, r) && !!RAIDERS[kind].flies;
  const up = raised(g, r);
  const jog = calm.matches ? 0 : Math.sin(r.stride * 2);
  const back = r.y - up - raiderHeight(kind) * RIG * 0.62 - (wing ? 30 * z * RIG * 0.72 : 0) - Math.abs(jog) * 2;
  const x = r.x - face * 6;
  ctx.save();
  ctx.strokeStyle = "rgba(255,221,120,0.95)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = calm.matches ? 0 : tick * 0.5;
  ctx.beginPath();
  ctx.ellipse(r.x, r.y - up, 34, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const glow = ctx.createRadialGradient(x, back - 13, 5, x, back - 13, 34);
  glow.addColorStop(0, "rgba(255,221,120,0.7)");
  glow.addColorStop(1, "rgba(255,221,120,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 34, back - 47, 68, 68);
  drawGold(ctx, x, back, 14, jog * 0.12);
  glint(ctx, x + 6, back - 22, 9, tick * 2);
}

/** What each thing that happens to it looks like. */
export function showGold(g: Game, e: GameEvent, p: Particles) {
  const nest = goldNest(g.map);
  if (e.t === "goldPaid") {
    p.word(106, nest.y - 14, `+${e.n}`, STRAW, 22);
    p.stars(nest.x, nest.y - 22, STRAW, 5);
  } else if (e.t === "goldOut") {
    p.word(190, e.y - 74, "Golden egg!", STRAW, 28);
    p.ring(e.x, e.y - 14, 60, STRAW, 0, 24);
    p.stars(e.x, e.y - 24, STRAW, 14);
  } else if (e.t === "goldBack") {
    p.word(e.x, e.y - 74, "Saved!", STRAW, 28);
    p.ring(e.x, e.y - 14, 60, STRAW, 0, 24);
    p.stars(e.x, e.y - 24, STRAW, 18);
    p.ring(nest.x, nest.y - 18, 44, CREAM, 0, 24);
    p.stars(nest.x, nest.y - 22, STRAW, 10);
  } else if (e.t === "goldGone") {
    p.word(Math.max(190, Math.min(WIDTH - 200, e.x)), Math.max(96, e.y - 78), "Golden egg gone", "#f6a08e", 26);
    p.dust(e.x, e.y, STRAW, 10);
  }
}
