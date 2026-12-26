import type { FlockId, Game, Raider } from "../game/types";
import { FLOCK } from "../game/flock";
import { liftOf } from "../game/ground";
import { RAIDERS } from "../game/raiders";
import { HEARD, SITS_FOR, inEarshot, kingAbout } from "../game/ratking";
import { carried } from "../game/state";
import { BARN, CREAM, STRAW, STRAW_DEEP } from "../palette";
import { drawClutch } from "./clutch";
import { RAIDER_SCALE } from "./pose";
import { SIZE, STILL, drawRaider, raiderHeight } from "./critters";
import { findSprite, makeSprite, type Sprite } from "./sprites";
import { drawStar, oval } from "./things";

// What the two rogues leave about the yard: raiders sitting where they were seen off, for as long as there is a rat king
// to get them up, and the empty nest of a chicken who has been carried off, with a mark on whoever has her.

type Ctx = CanvasRenderingContext2D;
type Stamp = (sprite: Sprite, x: number, y: number, flip?: boolean) => void;

/** Well clear of the numbers scene.ts and tricks.ts keep their pictures under. */
const SITTING = 40 << 20;
const NEST = 41 << 20;
const ARROW = 42 << 20;
const KINDS = Object.keys(RAIDERS);

/** One raider sat back on its tail, rather the worse for wear. */
function sittingSprite(kind: Raider["kind"]): Sprite {
  const key = SITTING + KINDS.indexOf(kind);
  const had = findSprite(key);
  if (had) return had;
  const { z, nose } = SIZE[kind];
  const wide = nose * z * RAIDER_SCALE * 1.7;
  return makeSprite(key, { left: wide * 1.3, right: wide, up: Math.max(wide, raiderHeight(kind) * RAIDER_SCALE) + 22, down: 12 }, (ctx) => {
    oval(ctx, -wide * 0.2, 1, wide * 0.42, 5, "rgba(20,8,2,0.3)");
    ctx.scale(RAIDER_SCALE, RAIDER_SCALE);
    // Haunches down and nose up.
    ctx.translate(-nose * z * 0.5, 2);
    ctx.rotate(-0.5);
    ctx.translate(nose * z * 1.4, 0);
    drawRaider(ctx, kind, { ...STILL, stride: 1.57, away: true, bucket: 0 });
  });
}

/** Everybody who might be got up, with those within earshot of a rat king plainer than the rest. Drawn on the ground, under everybody. */
export function drawFallen(ctx: Ctx, g: Game, tick: number, stamp: Stamp) {
  if (!g.fallen.length || !kingAbout(g)) return;
  const next = new Set<number>();
  let lifted = false;
  for (const king of g.raiders) {
    if (king.kind !== "ratking" || king.hp <= 0) continue;
    for (const f of inEarshot(g, king)) next.add(f.id);
    if (king.windup <= 0) continue;
    lifted = true;
    ctx.strokeStyle = "rgba(240,194,79,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(king.x, king.y, HEARD, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const f of g.fallen) {
    const near = next.has(f.id);
    // Fading as it makes up its mind to go home.
    const left = Math.min(1, (f.until - g.tick) / (SITS_FOR * 0.25));
    ctx.globalAlpha = Math.max(0, left) * (near ? (lifted ? 0.85 : 0.6) : 0.32);
    // A shiver, when the spoon goes up.
    stamp(sittingSprite(f.kind), f.x + (near && lifted ? Math.sin(tick * 1.3 + f.id) * 1.2 : 0), f.y, f.face < 0);
    if (near)
      for (let i = 0; i < 2; i++) {
        const a = tick * 0.1 + f.id + i * Math.PI;
        drawStar(ctx, f.x + Math.cos(a) * 11, f.y - raiderHeight(f.kind) * RAIDER_SCALE - 8 + Math.sin(a) * 3.5, 4, STRAW);
      }
  }
  ctx.globalAlpha = 1;
}

/** Straw, a dent where she sat, and a feather. */
const nestSprite = (kind: FlockId): Sprite =>
  findSprite(NEST + KIND_ORDER.indexOf(kind)) ??
  makeSprite(NEST + KIND_ORDER.indexOf(kind), { left: 26, right: 26, up: 14, down: 11 }, (ctx) => {
    oval(ctx, 0, 1, 23, 9, STRAW_DEEP);
    oval(ctx, 0, -1, 21, 7.6, STRAW);
    oval(ctx, 0, -0.6, 14, 4.6, "#8a6420");
    ctx.strokeStyle = STRAW_DEEP;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const [x, y, dx, dy] of [
      [-18, -2, -6, -4],
      [16, -3, 7, -4],
      [-8, 6, -5, 3],
      [10, 6, 6, 2],
    ]) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
    }
    ctx.stroke();
    const { body, wing } = FLOCK[kind].colors;
    oval(ctx, -4, -3, 6, 2.2, body, -0.5);
    oval(ctx, 7, -1, 4.6, 1.7, wing, 0.6);
  });
const KIND_ORDER = Object.keys(FLOCK) as FlockId[];

/** The places of the birds who have been carried off, kept for them. */
export function drawNests(ctx: Ctx, g: Game, tick: number, stamp: Stamp) {
  for (const b of carried(g)) {
    const y = b.y - liftOf(g.map, b);
    if (b.sits) for (const half of ["back", "front"] as const) drawClutch(ctx, b, b.x, y, tick, half);
    else stamp(nestSprite(b.kind), b.x, y);
    ctx.save();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -tick * 0.2;
    ctx.beginPath();
    ctx.ellipse(b.x, y, 31, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

const arrowSprite = (): Sprite =>
  findSprite(ARROW) ??
  makeSprite(ARROW, { left: 17, right: 17, up: 31, down: 4 }, (ctx) => {
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-13, -14);
    ctx.lineTo(-5.5, -14);
    ctx.lineTo(-5.5, -27);
    ctx.lineTo(5.5, -27);
    ctx.lineTo(5.5, -14);
    ctx.lineTo(13, -14);
    ctx.closePath();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = BARN;
    ctx.fill();
  });

/** A big red arrow over anybody with a chicken under his arm or the lost chick on his back, above everything else there is to look at. */
export function drawMarks(g: Game, tick: number, stamp: Stamp) {
  for (const r of g.raiders) if (r.bird || r.chick) stamp(arrowSprite(), r.x, r.y - raiderHeight(r.kind) * RAIDER_SCALE - 38 + Math.sin(tick * 0.18) * 4);
}
