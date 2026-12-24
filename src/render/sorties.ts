import type { Bird, Game } from "../game/types";
import { liftOf } from "../game/ground";
import { POST } from "../game/sorties";
import type { Pose } from "./chicken";
import { drawGosling, drawNest, drawPost } from "./goose-owl";
import { blit, findSprite, makeSprite, type Sprite } from "./sprites";

// Where Mabel and Olive are drawn and how they hold themselves when they are out, and what they leave behind: a nest and a post.

type Ctx = CanvasRenderingContext2D;

/** What each is doing, as the kept pictures are numbered: idle, 1 to 8 while she tugs at a leg, and two sorts of getting about. */
export const TUGS = 8;
export const RUNNING = 9;
export const STROLLING = 10;
/** Frames in a run or a flap. */
export const PACES = 12;
const TURN = Math.PI * 2;
/** Ticks a nip or a pounce shows for. */
const NIP = 12;

/** Which picture of her is wanted, and which frame of it if she is on the move. */
export function awayFrame(b: Bird): { frame: number; pace: number } {
  const { out } = b;
  if (!out) return { frame: 0, pace: 0 };
  if (out.held) return { frame: Math.max(1, Math.round((1 - Math.min(1, b.act / NIP)) * TUGS)), pace: 0 };
  const after = out.prey > 0 || out.lane >= 0;
  const quick = b.kind === "owl" ? (after ? 0.3 : 0.24) : after ? 0.5 : 0.24;
  return { frame: after ? RUNNING : STROLLING, pace: Math.floor(((out.t * quick) / TURN) * PACES) % PACES };
}

/** A bird out and about. `phase` goes round once for each two steps, or each beat of her wings. */
export function framePose(b: Pick<Bird, "kind">, base: Pose, frame: number, pace: number): Pose {
  const phase = (pace / PACES) * TURN;
  const swing = Math.sin(phase);
  if (b.kind === "owl") {
    if (frame === RUNNING) return { ...base, air: 0.25 + swing * 0.6, rot: 0.16, by: -swing * 2, hx: 3, hy: -5, eye: "angry" };
    return { ...base, air: swing, rot: 0.05, by: -swing * 4, hy: -4 };
  }
  if (frame <= TUGS) {
    // Her neck right down, wings up for balance, and a jerk of the head for each nip.
    const k = frame / TUGS;
    return { ...base, rot: 0.1 - 0.16 * k, bx: -5 * k, hx: 17 - 8 * k, hy: -50 + 6 * k, hrot: 0.32 - 0.5 * k, beak: 0.25 + 0.4 * k, wing: 0.75 + 0.6 * k, wingExt: 1.1, eye: "angry" };
  }
  const feet = { f1x: Math.cos(phase) * 10, f1y: Math.max(0, swing) * 8, f2x: -Math.cos(phase) * 10, f2y: Math.max(0, -swing) * 8 };
  // Flat out, neck along the ground, hissing.
  if (frame === RUNNING) return { ...base, ...feet, rot: 0.08, by: Math.abs(swing) * 2, hx: 17, hy: -27 + swing * 2, hrot: 0.05, beak: 0.9, wing: 1 + swing * 0.3, wingExt: 1.15, eye: "angry" };
  return { ...base, f1x: feet.f1x * 0.7, f2x: feet.f2x * 0.7, f1y: feet.f1y * 0.6, f2y: feet.f2y * 0.6, rot: swing * 0.09, by: Math.abs(swing) * 1.5, tail: swing * 0.2 };
}

export function awayPose(b: Bird, base: Pose): Pose {
  const { frame, pace } = awayFrame(b);
  return frame ? framePose(b, base, frame, pace) : base;
}

/** Where to draw her: on her nest or her post, or wherever she has got to. */
export function whereabouts(g: Game, b: Bird): { x: number; y: number; ground: number } {
  const lift = liftOf(g.map, b);
  if (b.kind === "owl") return b.out ? { x: b.out.x, y: b.out.y - b.out.z, ground: b.out.y } : { x: b.x, y: b.y - lift - POST, ground: b.y - lift };
  if (!b.out) return { x: b.x, y: b.y - lift - 2, ground: b.y - lift };
  // Off a bale it is a hop down.
  const high = lift * Math.max(0, 1 - Math.hypot(b.out.x - b.x, b.out.y - b.y) / 26);
  return { x: b.out.x, y: b.out.y - high, ground: b.out.y - high };
}

/** Kept with the birds, well past the last of their numbers. */
const HOMES = 1 << 19;
const homeSprite = (n: number, draw: (ctx: Ctx) => void): Sprite => findSprite(HOMES + n) ?? makeSprite(HOMES + n, { left: 32, right: 32, up: 24, down: 14 }, draw);

/** Her nest or her post, which is there whether she is or not. */
export function drawHome(ctx: Ctx, b: Pick<Bird, "kind" | "out">, x: number, y: number, k: number, half: "back" | "front") {
  if (b.kind === "owl" && half === "front") return;
  const sprite =
    b.kind === "owl"
      ? homeSprite(0, (c) => drawPost(c, POST))
      : half === "front"
        ? homeSprite(1, (c) => drawNest(c, "front", false))
        : homeSprite(b.out ? 3 : 2, (c) => drawNest(c, "back", !!b.out));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  blit(ctx, sprite, Math.round(x * k), Math.round(y * k));
  ctx.setTransform(k, 0, 0, k, 0, 0);
}

/** How big a gosling is next to the rest of the yard. */
const GOSLING = 0.85;

/** The goslings, out with her or in the nest: those further off than she is, who go behind her, or the rest. */
export function drawBrood(ctx: Ctx, b: Bird, tick: number, home: { x: number; y: number }, behind: boolean) {
  if (!b.s.brood) return;
  const all = b.out
    ? b.out.brood.map((one) => ({ x: one.x, y: one.y, low: one.prey > 0, stride: b.out!.t * 0.6 }))
    : Array.from({ length: b.s.brood }, (_, i) => ({ x: home.x + (i ? -20 : 19), y: home.y + 6, low: false, stride: 0 }));
  all.forEach((one, i) => {
    if (behind !== !!(b.out && one.y < b.out.y)) return;
    ctx.save();
    ctx.translate(one.x, one.y - (one.stride ? Math.abs(Math.sin(one.stride)) * 1.5 : Math.max(0, Math.sin(tick * 0.05 + i * 2)) * 1.2));
    ctx.scale(b.face * GOSLING, GOSLING);
    drawGosling(ctx, one.stride + i, one.low);
    ctx.restore();
  });
}
