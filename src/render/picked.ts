import type { Game, Point, Raider } from "../game/types";
import { RAIDERS } from "../game/raiders";
import { isUnder } from "../game/state";
import { pathOf, pointAt } from "../game/yards";
import { CREAM, INK } from "../palette";
import { raised } from "./barn";
import { SIZE, raiderHeight } from "./critters";
import { RAIDER_SCALE } from "./pose";

// Picking a raider: which one a tap is meant for, and the ring round whoever has been picked.

type Ctx = CanvasRenderingContext2D;

/** How far up in the air the middle of a flyer is, before it is scaled. */
const ALOFT = 27;
/** Taps this far outside a raider still count, and none is a smaller target than this from its middle to its edge. They are
    small and quick, and a finger is neither. */
const SPARE = 16;
const LEAST = 42;

/** Up on its own wings, and not only up on a beam. */
const onWing = (g: Game, r: Raider): boolean => !!RAIDERS[r.kind].flies && r.shownUntil <= g.tick;

/** Half of how long a raider is, half of how tall, and how high up the middle of it is. */
function bodyOf(g: Game, r: Raider): { half: number; tall: number; up: number } {
  const { z, nose } = SIZE[r.kind];
  const tall = (raiderHeight(r.kind) * RAIDER_SCALE) / 2;
  return { half: nose * z * RAIDER_SCALE, tall, up: raised(g, r) + (onWing(g, r) ? ALOFT * z * RAIDER_SCALE : tall) };
}

/** Whether a place is on a raider itself, and not only near it. */
export function isRightOn(g: Game, r: Raider, at: Point, stands: Point = r): boolean {
  const { half, tall, up } = bodyOf(g, r);
  return Math.abs(at.x - stands.x) <= half && Math.abs(at.y - (stands.y - up)) <= tall;
}

/** How far a tap is from the middle of a raider standing at a place, or Infinity if it is too far off to be meant for it. One right on it always counts as nearer than one beside it. */
function miss(g: Game, r: Raider, stands: Point, at: Point): number {
  const { half, tall, up } = bodyOf(g, r);
  const dx = Math.abs(at.x - stands.x);
  const dy = Math.abs(at.y - (stands.y - up));
  if (dx > Math.max(LEAST, half + SPARE) || dy > Math.max(LEAST, tall + SPARE)) return Infinity;
  return Math.hypot(dx, dy) + (isRightOn(g, r, at, stands) ? 0 : 1000);
}

/** The raider a tap is meant for, if there is one. What is underground cannot be seen, so it cannot be picked. A tap that finds
    nobody has another try with everybody where they were `ago` ticks back, as a quick one will have run out from under the finger. */
export function raiderAt(g: Game, at: Point, ago: number = 0): Raider | undefined {
  const seen = g.raiders.filter((r) => r.hp > 0 && !isUnder(g, r));
  for (const back of ago ? [0, ago] : [0]) {
    let found: Raider | undefined;
    let best = Infinity;
    for (const r of seen) {
      const dist = miss(g, r, back ? pointAt(pathOf(g.map, r.lane), Math.max(0, r.d - r.v * back)) : r, at);
      if (dist < best) {
        best = dist;
        found = r;
      }
    }
    if (found) return found;
  }
  return undefined;
}

/** The ring round the raider who is picked: on the ground beneath it, round the mound of one who has gone under, or all
    the way round one in the air, or it would look to be somebody else's. It goes over everybody, for the same reason. */
export function drawPicked(ctx: Ctx, g: Game, r: Raider) {
  const { half, up } = bodyOf(g, r);
  const flies = onWing(g, r);
  const rx = isUnder(g, r) ? 24 : half + (flies ? 10 : 5);
  ctx.beginPath();
  ctx.ellipse(r.x, flies ? r.y - up : r.y - raised(g, r) + 1, rx, rx * (flies ? 0.72 : 0.36), 0, 0, Math.PI * 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}
