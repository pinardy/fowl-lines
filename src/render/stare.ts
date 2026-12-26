import type { Bird, Game, Raider, RaiderId } from "../game/types";
import { FAN, isAwed, isFanned, isStaring } from "../game/peacock";
import { INK } from "../palette";
import { calm } from "./calm";
import type { Pose } from "./chicken";
import { SIZE, type RaiderPose } from "./critters";
import { drawPlumeEye } from "./peacock";
import { findSprite, makeSprite, type Sprite } from "./sprites";
import { oval } from "./things";

// Percy putting his tail up, and those who stop to look at it: their eyes, and the mark over them.

type Ctx = CanvasRenderingContext2D;

/** Ticks his tail takes to go up, and to come down. */
const UP = 14;
const DOWN = 12;
/** How often he looks about him, for how long, and for how much of that behind him. */
const LOOKS = 330;
const LOOK = 84;

/** Where he has got to with looking about, from 0 to 1, or -1 if he is not. */
const lookAt = (tick: number, id: number): number => {
  const t = (tick + id * 97) % LOOKS;
  return t < LOOK ? t / LOOK : -1;
};

/** Whether there is no picture kept of what he is doing. */
export const isBusyPercy = (b: Bird, tick: number): boolean => isFanned(b) || lookAt(tick, b.id) >= 0;

/** How far open his tail is. */
function openness(b: Bird): number {
  if (!isFanned(b)) return 0;
  const left = Math.max(FAN - b.act, b.power);
  const k = Math.min(1, b.act / UP, left / DOWN);
  return k * k * (3 - 2 * k);
}

/** What he is doing: showing off, or having a look round to see who has noticed. */
export function percyPose(base: Pose, b: Bird, tick: number): Pose {
  const fan = openness(b);
  if (fan) {
    // Up on his toes with his eyes shut, and every feather shaking.
    const shake = calm.matches ? 0 : Math.sin(tick * 0.55) * 0.035;
    return { ...base, fan, tail: shake, rot: -0.1 * fan, hx: 2 - 3 * fan, hy: 5 * fan, hrot: -0.12 * fan, wing: -0.4 - 0.35 * fan, eye: "happy" };
  }
  const t = lookAt(tick, b.id);
  if (t < 0) return base;
  const k = Math.min(1, t * 7, (1 - t) * 7);
  return { ...base, hy: base.hy + 4 * k, hx: 2 - 4 * k, hrot: -0.06 * k, back: t > 0.3 && t < 0.72 };
}

/** Where each raider's eye is, as it is drawn in critters.ts and the files beside it, and how big to make it. The bosses do not stop to look. */
export const EYES: Partial<Record<RaiderId, readonly [x: number, y: number, r: number]>> = {
  fox: [13.6, -14.4, 2.9],
  bucket: [13.8, -13.8, 2.9],
  weasel: [16, -10.8, 2.6],
  hawk: [13.4, -4, 2.8],
  badger: [14.2, -12.6, 2.6],
  wolf: [15.6, -20, 2.6],
  magpie: [11.3, -3.5, 2.6],
  mole: [13.4, -10, 2.5],
  stoat: [15.6, -18.6, 2.7],
  skunk: [14.4, -10, 2.8],
  sow: [17.8, -15.4, 2.4],
  piglet: [10.9, -12, 2.8],
  raccoon: [15.2, -15.6, 2.7],
  ratking: [9.6, -30.6, 2.8],
  hedgehog: [13.6, -10, 2.7],
  rook: [11.8, -5, 2.7],
  ferret: [15.6, -13.5, 2.7],
  goat: [15.4, -24.8, 2.5],
  cuckoo: [12.4, -5.2, 2.8],
};
/** How high up the flyers are drawn, in the air and on the ground, and how fast they bob. */
const HOVER: Partial<Record<RaiderId, readonly [up: number, down: number, bob: number]>> = { hawk: [30, 9, 0.12], magpie: [26, 26, 0.16], rook: [28, 10, 0.16], cuckoo: [28, 10, 0.16] };

/** A raider's eye, as wide as it will go, over the one it has. Drawn where the raider is, in its own size. */
export function drawAgog(ctx: Ctx, g: Game, r: Raider, pose: RaiderPose) {
  if (!isStaring(g, r)) return;
  const at = r.kind === "raccoon" && r.bird ? ([9.4, -28.6, 2.7] as const) : EYES[r.kind];
  if (!at) return;
  const [x, y, z] = at;
  const { z: size, nose } = SIZE[r.kind];
  const [up, down, bob] = HOVER[r.kind] ?? [0, 0, 0];
  const lift = !up ? 0 : pose.flying ? -up + Math.sin(pose.tick * bob) * 1.5 : -down;
  ctx.save();
  ctx.scale(size, size);
  ctx.translate(-nose + x, y + lift);
  oval(ctx, 0, 0, z + 0.55, z + 0.75, INK);
  oval(ctx, 0, 0, z, z + 0.2, "#ffffff");
  oval(ctx, z * 0.3, -z * 0.08, z * 0.42, z * 0.46, INK);
  oval(ctx, z * 0.44, -z * 0.28, z * 0.15, z * 0.15, "#ffffff");
  ctx.restore();
}

/** After every other sort of picture scene.ts keeps. */
const AWE = 7 << 20;
/** The eye off one of his feathers, edged in ink. */
export const aweSprite = (): Sprite =>
  findSprite(AWE) ??
  makeSprite(AWE, { left: 10, right: 10, up: 12, down: 9 }, (ctx) => {
    ctx.rotate(-Math.PI / 2);
    oval(ctx, 0, 0, 10, 8.8, INK);
    drawPlumeEye(ctx, 6.9);
  });

/** Whether there is a mark over this raider, for being easier to hurt. It blinks as that wears off, unless nothing is to move. */
export const isMarked = (g: Game, r: Raider): boolean => isAwed(g, r) && (calm.matches || r.aweUntil - g.tick > 60 || (r.aweUntil - g.tick) % 30 < 18);
