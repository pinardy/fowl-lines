import type { Bird, Breed, Game, Point, Raider, Spot } from "../game/types";
import { FLOCK } from "../game/flock";
import { liftOf } from "../game/ground";
import { canCarry } from "../game/wren";
import { CREAM, STRAW } from "../palette";
import { calm } from "./calm";
import { drawChicken, type Pose } from "./chicken";
import { BIRD_SCALE, breathOf, idlePose, rankOf } from "./pose";
import { whereabouts } from "./sorties";

// Wren, up on somebody's back: where that is on each of them, and what she does there.

type Ctx = CanvasRenderingContext2D;

/** Where she sits on each breed, from between its feet: forward, and up. On a chick or an owl there is only the head. */
const SEAT: Record<Breed, readonly [x: number, y: number]> = {
  rooster: [-14, 72],
  hen: [-14, 69],
  chick: [-3, 54],
  goose: [-10, 57],
  owl: [0, 74],
  turkey: [-1, 71],
  wren: [0, 0],
  peacock: [-9, 60],
};
/** Ticks she is in the air for when her bird does something, and how high she goes. */
const HOP = 15;
const HIGH = 7;

/** The place on a bird's back where Wren has her feet. */
export function seatOn(g: Game, b: Bird): Point {
  const { breed, size, goes, ground } = FLOCK[b.kind];
  const at = goes ? whereabouts(g, b) : { x: b.x, y: b.y + (ground === "water" ? 4 : -liftOf(g.map, b)) };
  const [x, up] = SEAT[breed];
  return { x: at.x + x * b.face * BIRD_SCALE * size, y: at.y - up * BIRD_SCALE * size };
}

/** How she holds herself: along with her bird's breathing, up in the air each time it does something, and flat out while her trick is on. */
function ridingPose(b: Bird, her: Bird, tick: number, over: boolean): Pose {
  const base = idlePose(tick, her.id);
  if (over) return { ...base, wing: 1.2, eye: "happy" };
  const still = calm.matches;
  const by = breathOf(tick, b.id) * 1.2;
  if (her.power > 0) return { ...base, by: by + (still ? 0 : Math.abs(Math.sin(tick * 0.45)) * 4), rot: 0.22, wing: still ? 1.2 : 1 + Math.sin(tick * 0.9) * 0.9, wingExt: 1.25, tail: -0.3, beak: 0.8, eye: "angry" };
  if (b.act >= HOP) return { ...base, by };
  const k = Math.sin((b.act / HOP) * Math.PI);
  return { ...base, by: by + k * (still ? 0 : HIGH), f1y: k * HIGH * 0.8, f2y: k * HIGH * 0.8, wing: -0.4 + k * 1.9, wingExt: 1 + k * 0.25, tail: k * 0.3, beak: k, eye: "happy" };
}

function drawHer(ctx: Ctx, her: Pick<Bird, "kind">, { x, y }: Point, face: 1 | -1, pose: Pose, rank: ReturnType<typeof rankOf> = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face * BIRD_SCALE, BIRD_SCALE);
  drawChicken(ctx, FLOCK[her.kind], pose, undefined, rank);
  ctx.restore();
}

/** The Wren on a bird's back, over the bird. */
export function drawOnBack(ctx: Ctx, g: Game, b: Bird, view: { tick: number; selected: number; moving?: Bird }) {
  const her = b.rider;
  if (!her) return;
  const at = seatOn(g, b);
  const { globalAlpha } = ctx;
  if (her === view.moving) ctx.globalAlpha = 0.35;
  if (her.id === view.selected) {
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y - 8, 19, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawHer(ctx, her, at, b.face, ridingPose(b, her, view.tick, g.phase === "won"), rankOf(her));
  if (her.power > 0 && !calm.matches) {
    // The wind of it, streaming off the pair of them.
    ctx.strokeStyle = STRAW;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const t = (view.tick * 0.07 + i / 3) % 1;
      const x = at.x - b.face * (14 + t * 20);
      const y = at.y + 4 + i * 11;
      ctx.moveTo(x, y);
      ctx.lineTo(x - b.face * 11 * (1 - t), y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = globalAlpha;
}

/** A Wren whose bird is under a raccoon's arm: she goes along, a little way over his head. */
export function drawAfterHim(ctx: Ctx, r: Raider, tick: number) {
  const her = r.bird?.rider;
  if (!her) return;
  const beat = calm.matches ? 0.5 : Math.sin(tick * 0.9);
  drawHer(ctx, her, { x: r.x - r.face * 16, y: r.y - 40 + beat * 2 }, r.face, { ...idlePose(tick, her.id), by: 0, f1y: 5, f2y: 5, wing: 1.1 + beat, wingExt: 1.25, beak: 0.9, eye: "angry" });
}

/** While she is in hand: a ring round everybody she could sit on. */
export function drawPerches(ctx: Ctx, g: Game, tick: number, moving?: Bird) {
  ctx.globalAlpha = 0.6 + (calm.matches ? 0.2 : Math.sin(tick * 0.1) * 0.3);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 3;
  for (const b of g.towers) {
    if (!canCarry(b.kind) || (b.rider && b.rider !== moving)) continue;
    const at = FLOCK[b.kind].goes ? { x: b.x, y: b.y } : b;
    ctx.beginPath();
    // Out beyond a nest, if there is one.
    const wide = b.kind === "goose" ? 33 : 26;
    ctx.ellipse(at.x, at.y - liftOf(g.map, b) + 2, wide, wide * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Where to draw her while she is in hand, and which way round: up on the bird she would go to, or where the pointer is. */
export function inHandSeat(g: Game, spot: Spot): Point & { face: 1 | -1 } {
  const b = spot.ok ? g.towers.find((t) => t.x === spot.x && t.y === spot.y) : undefined;
  return b ? { ...seatOn(g, b), face: b.face } : { x: spot.x, y: spot.y, face: 1 };
}
