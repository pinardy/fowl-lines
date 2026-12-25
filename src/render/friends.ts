import type { Bird, FlockId, Game, Spot } from "../game/types";
import { FLOCK } from "../game/flock";
import { friendOf, friendsFor } from "../game/friends";
import { liftOf } from "../game/ground";
import { backDoor, isAlone, isWarm } from "../game/perks";
import { has } from "../game/state";
import { PATH_HALF, YARDS, isAir, pathOf, pointAt } from "../game/yards";
import { CREAM, STRAW } from "../palette";

// What best friends and the things from the market look like out in the yard: hearts, the line between two friends,
// a quill or a raider on fire, and where the back door begins.

type Ctx = CanvasRenderingContext2D;

const HEART = "#ee6f80";

/** A heart with its middle at a place, `z` from there to its point, and a pale edge so that it shows on anything. */
export function drawHeart(ctx: Ctx, x: number, y: number, z: number, edge: boolean = true) {
  ctx.beginPath();
  ctx.moveTo(x, y + z);
  ctx.bezierCurveTo(x - z * 1.9, y - z * 0.3, x - z * 1, y - z * 1.5, x, y - z * 0.45);
  ctx.bezierCurveTo(x + z * 1, y - z * 1.5, x + z * 1.9, y - z * 0.3, x, y + z);
  ctx.closePath();
  if (edge) {
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = z * 0.55;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.fillStyle = HEART;
  ctx.fill();
}

function drawTie(ctx: Ctx, ax: number, ay: number, bx: number, by: number, tick: number) {
  ctx.save();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = HEART;
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 7]);
  ctx.lineDashOffset = -tick * 0.4;
  ctx.stroke();
  ctx.restore();
}

/** The line from the bird who is picked to her friend. */
export function drawFriend(ctx: Ctx, g: Game, b: Bird, tick: number) {
  const friend = friendOf(g, b)?.bird;
  if (friend) drawTie(ctx, b.x, b.y - liftOf(g.map, b), friend.x, friend.y - liftOf(g.map, friend), tick);
}

/** While a bird is in hand: the line from her to whoever would be her friend from there. Goes under the birds. */
export function drawWouldBe(ctx: Ctx, g: Game, ghost: { kind: FlockId; spot: Spot; show: boolean }, tick: number, moving?: Bird) {
  if (!ghost.show || !ghost.spot.ok) return;
  const { would } = friendsFor(g, ghost.kind, ghost.spot, moving);
  if (would) drawTie(ctx, ghost.spot.x, ghost.spot.y, would.x, would.y - liftOf(g.map, would), tick);
}

/** The hearts over everybody in the yard who could be her friend, and what there is to say about where she
    is, with how high up to say it, so that it is not written across one of them. Goes over the birds. */
export function drawHopes(ctx: Ctx, g: Game, { kind, spot, show }: { kind: FlockId; spot: Spot; show: boolean }, tick: number, words: number, moving?: Bird): { says: string; y: number } {
  const { could, would, says } = friendsFor(g, kind, spot, moving);
  const near = show && spot.ok ? would : undefined;
  for (const b of could) {
    const z = (b === near ? 13 : 9) * (words > 1 ? 1.35 : 1) + Math.sin(tick * 0.12) * 1.2;
    drawHeart(ctx, b.x, b.y - liftOf(g.map, b) - 66 * FLOCK[b.kind].size, z);
  }
  const y = spot.y - liftOf(g.map, { kind, x: spot.x, y: spot.y }) - 70;
  if (near) return { says, y: Math.min(y, near.y - liftOf(g.map, near) - 66 * FLOCK[near.kind].size - 26) };
  if (!show || !spot.ok || (!FLOCK[kind].shot && !FLOCK[kind].goes && kind !== "rusty")) return { says: "", y };
  if (has(g, "warm") && isWarm(g, spot)) return { says: "Warm feet: quicker", y };
  return { says: has(g, "elbow") && isAlone(g, { id: moving?.id ?? 0, x: spot.x, y: spot.y }) ? "Elbow room: quicker" : "", y };
}

/** A flame, licking up from a place. */
export function drawFlame(ctx: Ctx, x: number, y: number, z: number, tick: number) {
  const lick = Math.sin(tick * 0.5 + x) * z * 0.25;
  for (const [size, colour] of [
    [1, "#e8622c"],
    [0.55, "#f7c948"],
  ] as const) {
    const s = z * size;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x + lick * size, y - s * 2);
    ctx.quadraticCurveTo(x + s * 1.2, y - s * 0.6, x + s * 0.75, y);
    ctx.quadraticCurveTo(x, y + s * 0.5, x - s * 0.75, y);
    ctx.quadraticCurveTo(x - s * 1.1, y - s * 0.8, x + lick * size, y - s * 2);
    ctx.fill();
  }
}

/** A corn-coloured line over each path where raiders begin to pay double, for whoever has the back door. */
export function drawBackDoor(ctx: Ctx, g: Game) {
  if (!has(g, "door")) return;
  ctx.save();
  ctx.strokeStyle = STRAW;
  ctx.lineWidth = 4;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  YARDS[g.map].lanes.forEach((_, lane) => {
    if (isAir(g.map, lane)) return;
    const at = pointAt(pathOf(g.map, lane), backDoor(g.map, lane));
    ctx.moveTo(at.x - at.dy * PATH_HALF, at.y + at.dx * PATH_HALF);
    ctx.lineTo(at.x + at.dy * PATH_HALF, at.y - at.dx * PATH_HALF);
  });
  ctx.stroke();
  ctx.restore();
}
