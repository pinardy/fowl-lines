import type { Game, Path } from "../game/types";
import { isCharging } from "../game/billhook";
import { LONG, SHORT, forkOf } from "../game/fork";
import { HOLDS, JAMMED, freshGate } from "../game/gate";
import { heading } from "../game/state";
import { YARDS, pathOf, pointAt } from "../game/yards";
import { BARN, CREAM, CREAM_DEEP, INK, LEAF, STRAW } from "../palette";
import { oval } from "./things";

// The gate at the fork: the gate itself, on its post in the point of the fork, the sign beside it that says which way is
// open and how much more it can take, and a few arrows on the ground along that way.

type Ctx = CanvasRenderingContext2D;

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

/** How long the gate is, how much of that is left when it swings up or down the yard, and how tall. */
const WIDE = 55;
const DEEP = 47;
const TALL = 31;
/** How far round it goes either way, from pointing straight back along the path. */
const ROUND = 0.86;
/** Ticks it takes to get there. */
const SWINGS = 14;

/** Where the gate was when it was last looked at. It is only for show, so a game says nothing of it. */
let seen = { game: null as Game | null, way: SHORT, at: 0 };

/** How far round it is now, from -1, across the short way, to 1. It moves even while the yard is stopped, or there would be nothing to show for a tap. */
function turnOf(g: Game, now: number): number {
  const way = g.gate!.way;
  if (seen.game !== g || now < seen.at) seen = { game: g, way, at: -SWINGS };
  else if (seen.way !== way) seen = { game: g, way, at: now };
  const to = way === LONG ? -1 : 1;
  const part = calm.matches ? 1 : Math.min(1, (now - seen.at) / SWINGS);
  // It bounces a little as it fetches up.
  const eased = part < 1 ? 1 - (1 - part) ** 3 : 1;
  // Whoever is on the way out with an egg pushes through it.
  const { at } = forkOf(g.map)!;
  if (g.raiders.some((r) => heading(r) < 0 && r.lane !== way && r.d > at - 20 && r.d < at + 62)) return to * 0.15;
  return -to + 2 * to * eased;
}

/** The gate on its hinge at the origin. `turn` is from -1 to 1. */
function leaf(ctx: Ctx, turn: number) {
  const x = Math.cos(turn * ROUND) * WIDE;
  const y = Math.sin(turn * ROUND) * DEEP;
  const at = (part: number, up: number): [number, number] => [x * part, y * part - up];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Its shadow, then every bar twice: the edge underneath and the face of it.
  ctx.strokeStyle = "rgba(20,8,2,0.22)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(x, y + 2);
  ctx.stroke();
  const bars: [from: [number, number], to: [number, number], wide: number][] = [
    [at(0.04, 3), at(0.96, TALL - 2), 3],
    ...[6, 14, 22, TALL].map((up): [[number, number], [number, number], number] => [at(0, up), at(1, up), 4.2]),
    [at(0.06, 0), at(0.06, TALL + 2), 4],
    [at(1, 0), at(1, TALL + 3), 4.4],
  ];
  for (const [from, to, wide] of bars)
    for (const [color, off] of [
      ["#8a6a45", 1.3],
      [CREAM, 0],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      ctx.beginPath();
      ctx.moveTo(from[0], from[1] + off);
      ctx.lineTo(to[0], to[1] + off);
      ctx.stroke();
    }
}

export function post(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y + 2, 9, 4, "rgba(20,8,2,0.25)");
  ctx.fillStyle = "#6b4426";
  ctx.fillRect(x - 5, y - 36, 10, 38);
  ctx.fillStyle = "#94643a";
  ctx.fillRect(x - 5, y - 36, 6.4, 38);
  oval(ctx, x, y - 36, 5.4, 2.8, "#c48d52");
}

/** An arrow that comes in from the right, as they do, and turns up or down the yard. */
function turnArrow(ctx: Ctx, way: number, color: string) {
  ctx.save();
  if (way === LONG) ctx.scale(1, -1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(12, 8.5);
  ctx.lineTo(3, 8.5);
  ctx.quadraticCurveTo(-4.4, 8.5, -4.4, 1);
  ctx.lineTo(-4.4, -3);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-4.4, -14.5);
  ctx.lineTo(5, -2);
  ctx.lineTo(-13.8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The sign: which way is open, and round the edge how much longer it will hold. Red while it cannot be swung, as it comes back. */
function sign(ctx: Ctx, g: Game, x: number, y: number) {
  const { way, left, worn, stuck } = g.gate!;
  const shut = stuck > 0 || (worn && way === SHORT);
  const share = stuck > 0 ? 1 - stuck / JAMMED : left / HOLDS;
  oval(ctx, x, y + 32, 13, 4.6, "rgba(20,8,2,0.25)");
  ctx.fillStyle = "#6b4426";
  ctx.fillRect(x - 4.5, y + 8, 9, 25);
  ctx.fillStyle = "#94643a";
  ctx.fillRect(x - 4.5, y + 8, 5.4, 25);
  oval(ctx, x, y + 2, 32, 32, "rgba(20,8,2,0.28)");
  oval(ctx, x, y, 32, 32, INK);
  ctx.strokeStyle = shut ? BARN : share > 0.3 ? "#56c08f" : STRAW;
  ctx.lineWidth = 6.5;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.arc(x, y, 27.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, share)));
  ctx.stroke();
  oval(ctx, x, y, 22.5, 22.5, shut ? "#e8c4b4" : CREAM);
  if (!shut) {
    ctx.strokeStyle = CREAM_DEEP;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 21, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x, y);
  turnArrow(ctx, way, shut ? BARN : LEAF);
  ctx.restore();
}

/** How far up from its foot the middle of the sign is drawn. */
export const SIGN_UP = 8;

/** A few arrows on the ground, creeping along a path from one place on it. */
export function arrowsAlong(ctx: Ctx, path: Path, from: number, tick: number) {
  const creep = calm.matches ? 0 : (tick * 0.4) % 34;
  ctx.fillStyle = CREAM;
  for (let i = 0; i < 4; i++) {
    const on = i * 34 + creep;
    const { x, y, dx, dy } = pointAt(path, from + on);
    ctx.globalAlpha = 0.75 * Math.min(1, on / 26, (136 - on) / 34);
    if (ctx.globalAlpha <= 0) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.beginPath();
    for (const [px, py] of [[7, 0], [-5, -13], [-11, -13], [1, 0], [-11, 13], [-5, 13]]) ctx.lineTo(px, py);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Arrows along the first stretch of whichever way is open, under everybody's feet. Billhook has a red ring round the gate for as long as he has it in mind. */
export function drawWayOpen(ctx: Ctx, g: Game, tick: number) {
  if (!g.gate) return;
  arrowsAlong(ctx, pathOf(g.map, g.gate.way), forkOf(g.map)!.at + 78, tick);
  if (!g.raiders.some(isCharging)) return;
  const at = YARDS[g.map].gate!;
  ctx.strokeStyle = "rgba(181,57,44,0.8)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(at.x + at.post + WIDE * 0.5, at.y, 48 + (calm.matches ? 0 : Math.sin(tick * 0.3) * 3), 0, Math.PI * 2);
  ctx.stroke();
}

/** What stands at the fork, for `drawEverybody` to put among the rest: how far down the yard each is, and how to draw it. */
export function gateThings(ctx: Ctx, g: Game, now: number): { y: number; draw(): void }[] {
  const at = YARDS[g.map].gate;
  if (!g.gate || !at) return [];
  const turn = turnOf(g, now);
  // Stuck fast, it hangs crooked.
  const askew = g.gate.stuck > 0 ? 0.1 : 0;
  const hinge = at.x + at.post;
  return [
    {
      y: at.y + Math.min(0, Math.sin(turn * ROUND) * DEEP * 0.5),
      draw() {
        ctx.save();
        ctx.translate(hinge, at.y);
        ctx.rotate(askew);
        leaf(ctx, turn);
        ctx.restore();
        post(ctx, hinge, at.y);
      },
    },
    { y: at.y + 24, draw: () => sign(ctx, g, at.x, at.y - SIGN_UP) },
  ];
}

/** The gate as it is when nobody has touched it, for a picture of the yard. */
export function paintGate(ctx: Ctx, map: number) {
  const gate = freshGate(map);
  if (!gate) return;
  const g = { map, gate, raiders: [] } as unknown as Game;
  for (const thing of gateThings(ctx, g, 0)) thing.draw();
  seen.game = null;
}

/** The pebbles of a path that runs along another start where it leaves it, or there would be twice as many on the shared stretch. */
export const pebblesFrom = (map: number, lane: number): number => 6 + (lane === LONG ? Math.round((forkOf(map)?.at ?? 0) / 4) : 0);
