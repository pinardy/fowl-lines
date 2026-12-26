import type { Cart, Game, RaiderId } from "../game/types";
import { latestRound } from "../game/overlap";
import { waysIn } from "../game/fork";
import { ownRound } from "../game/legs";
import { comingIn, puzzleOf } from "../game/puzzles";
import { queueFor } from "../game/rounds";
import { cartLane, setPieceOf } from "../game/setpieces";
import { HEIGHT, PATH_HALF, WIDTH, YARDS, pathOf, pointAt } from "../game/yards";
import { CREAM, INK, LEAF, STRAW, STRAW_DEEP } from "../palette";
import { doorLift } from "./barn";
import { boardBy } from "./boats";
import { drawWaifPicture } from "./chick";
import { drawRaiderPicture, raiderRoom } from "./pose";
import { blank, drawBar, fillRound, oval } from "./things";

// What the set pieces look like: mist, a cart of corn, and, in a yard with two gaps, who is waiting behind each.

type Ctx = CanvasRenderingContext2D;

/** What fog lays over the ground, with a hole in it for each lantern, as the dark has. */
export const MURK = "rgba(208,219,226,0.38)";

/** The mist is painted once, small, and blown up: it has no edges to lose. It joins up with itself from side to side. */
const MIST = { w: 330, h: 190, wide: 1320 };
let mist: HTMLCanvasElement | null = null;
function mistPicture(): HTMLCanvasElement {
  if (mist) return mist;
  const ctx = blank(MIST.w, MIST.h);
  mist = ctx.canvas;
  for (let i = 0; i < 22; i++) {
    const x = (i * 137.5) % MIST.w;
    const y = 24 + ((i * 61.8) % (MIST.h - 48));
    const r = 26 + ((i * 17) % 22);
    for (const over of [-MIST.w, 0, MIST.w]) {
      ctx.save();
      ctx.translate(x + over, y);
      ctx.scale(1.9, 0.6);
      const puff = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      puff.addColorStop(0, "rgba(240,246,249,0.5)");
      puff.addColorStop(0.6, "rgba(240,246,249,0.22)");
      puff.addColorStop(1, "rgba(240,246,249,0)");
      ctx.fillStyle = puff;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
  }
  return ctx.canvas;
}

/** Two sheets of mist drifting over everybody, one behind the other. */
export function drawMist(ctx: Ctx, tick: number) {
  const picture = mistPicture();
  ctx.imageSmoothingEnabled = true;
  for (const [speed, top, alpha] of [
    [0.32, 50, 0.5],
    [-0.19, 90, 0.4],
  ]) {
    ctx.globalAlpha = alpha;
    const from = -((((tick * speed) % MIST.wide) + MIST.wide) % MIST.wide);
    for (let x = from; x < WIDTH; x += MIST.wide) ctx.drawImage(picture, x, top, MIST.wide, HEIGHT - 40);
  }
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
}

/** A cob on the heap. */
function cob(ctx: Ctx, x: number, y: number, rot: number) {
  oval(ctx, x, y, 8.5, 4.2, STRAW_DEEP, rot);
  oval(ctx, x - 0.6, y - 0.8, 7.2, 3, STRAW, rot);
  oval(ctx, x + Math.cos(rot) * 7, y + Math.sin(rot) * 7, 4, 2.6, LEAF, rot);
}

function wheel(ctx: Ctx, x: number, y: number, r: number, turn: number) {
  oval(ctx, x, y, r, r, INK);
  oval(ctx, x, y, r - 2.6, r - 2.6, "#a9743f");
  oval(ctx, x, y, r - 4.6, r - 4.6, "#5a3421");
  ctx.strokeStyle = "#c48d52";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 4;
    ctx.moveTo(x - Math.cos(a) * (r - 3), y - Math.sin(a) * (r - 3));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
  }
  ctx.stroke();
  oval(ctx, x, y, 2.8, 2.8, INK);
}

/** Where the cobs go, from the bottom of the heap to the top. */
const HEAP: [x: number, y: number, rot: number][] = [
  [-20, -31, 0.2],
  [-7, -31, -0.3],
  [7, -31, 0.25],
  [20, -31, -0.2],
  [-14, -37, -0.4],
  [0, -38, 0.1],
  [14, -37, 0.4],
  [-7, -43, 0.3],
  [8, -43, -0.25],
  [0, -48, -0.1],
];

/** The cart on its own, its wheels on the origin, going right. */
function cartBody(ctx: Ctx, part: number, turn: number) {
  // The shafts, sticking out in front.
  ctx.strokeStyle = "#7a4a29";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(24, -16);
  ctx.lineTo(46, -10);
  ctx.stroke();
  const cobs = Math.ceil(part * HEAP.length);
  for (let i = 0; i < cobs; i++) cob(ctx, ...HEAP[i]);
  ctx.fillStyle = "#7a4a29";
  ctx.beginPath();
  ctx.moveTo(-34, -31);
  ctx.lineTo(34, -31);
  ctx.lineTo(28, -11);
  ctx.lineTo(-28, -11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#a9743f";
  for (let i = 0; i < 2; i++) ctx.fillRect(-31 + i * 2, -29 + i * 9, 62 - i * 4, 7);
  fillRound(ctx, -36, -34, 72, 5, 2, "#c48d52");
  wheel(ctx, -15, -11, 11.5, turn);
  wheel(ctx, 15, -11, 11.5, turn);
}

export function drawCart(ctx: Ctx, cart: Cart) {
  const jolt = cart.v > 0 ? Math.sin(cart.d * 0.35) * 0.9 : 0;
  oval(ctx, cart.x, cart.y + 9, 38, 7, "rgba(20,8,2,0.25)");
  ctx.save();
  ctx.translate(cart.x, cart.y + 9 + jolt);
  ctx.scale(cart.face * 1.12, 1.12);
  cartBody(ctx, cart.load / cart.full, cart.d / 12);
  ctx.restore();
  drawBar(ctx, cart.x, cart.y - 62, 58, cart.load / cart.full, STRAW);
}

/** What was behind each gap when it was last asked, since it is wanted every frame. */
let behind: { key: string; lanes: RaiderId[][] } = { key: "", lanes: [] };
/** The most to show at each gap. */
const FACES = 3;

/** Between rounds in a yard with more than one way in, a board across each gap with who is about to come through it. */
export function drawGaps(ctx: Ctx, g: Game) {
  const { lanes } = YARDS[g.map];
  // A fox knows who he is sending.
  if (g.phase !== "build" || waysIn(g.map) < 2 || g.way === "fox" || g.way === "duel") return;
  const round = latestRound(g) + 1;
  const own = ownRound(g, round);
  const puzzle = puzzleOf(g);
  const key = `${g.map}:${puzzle?.id ?? own}`;
  if (behind.key !== key) {
    const queue = puzzle ? comingIn(puzzle, round, 0) : queueFor(g.map, own, 0);
    behind = { key, lanes: lanes.map((_, lane) => [...new Set(queue.filter((c) => c.lane === lane).map((c) => c.kind))].slice(0, FACES)) };
  }
  const piece = setPieceOf(g.map, own);
  const cart = piece === "cart" || piece === "chick" ? cartLane(g.map, own) : -1;
  behind.lanes.forEach((kinds, lane) => {
    const at = pointAt(pathOf(g.map, lane), 0);
    at.y -= doorLift(g.map, lane);
    const faces = kinds.length + (lane === cart ? 1 : 0);
    if (!faces) return;
    const wide = 14 + faces * 46;
    const tall = PATH_HALF * 2 - 4;
    const { left, top, points } = YARDS[g.map].sea ? boardBy(g.map, lane, wide, tall) : { left: WIDTH - 6 - wide, top: at.y - PATH_HALF + 2, points: "left" };
    at.y = top + tall / 2;
    ctx.fillStyle = INK;
    ctx.beginPath();
    if (points === "up") {
      ctx.moveTo(left + wide / 2 - 13, top + 4);
      ctx.lineTo(left + wide / 2, top - 14);
      ctx.lineTo(left + wide / 2 + 13, top + 4);
    }
    if (points === "left") {
      ctx.moveTo(left + 4, at.y - 13);
      ctx.lineTo(left - 14, at.y);
      ctx.lineTo(left + 4, at.y + 13);
    }
    ctx.fill();
    fillRound(ctx, left - 3, top - 3, wide + 6, tall + 6, 13, INK);
    fillRound(ctx, left, top, wide, tall, 10, CREAM);
    kinds.forEach((kind, i) => {
      const room = raiderRoom(kind);
      ctx.save();
      ctx.translate(left + 7 + (i + 0.5) * 46, top + tall - 8);
      drawRaiderPicture(ctx, kind, Math.min(42 / (room.half * 2), (tall - 14) / room.tall));
      ctx.restore();
    });
    if (lane === cart) {
      ctx.save();
      ctx.translate(left + 7 + (faces - 0.5) * 46, top + tall - 8);
      ctx.scale(-0.55, 0.55);
      if (piece === "chick") drawWaifPicture(ctx, 1);
      else cartBody(ctx, 1, 0);
      ctx.restore();
    }
  });
}
