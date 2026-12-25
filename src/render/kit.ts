import type { Game, KitId, Laid, Path, Point, Pond, Wicket } from "../game/types";
import { DOWN, ACROSS, MUDDY, gateIn, isFlat, pondsWith } from "../game/openfield";
import { OPEN_WAY, SHUT_WAY } from "../game/twoways";
import { RESTS } from "../game/wicket";
import { YARDS, layPath, nearestOn, pathOf } from "../game/yards";
import { BARN, CREAM, INK, LEAF, STRAW } from "../palette";
import { arrowsAlong, post } from "./gate";
import { paintBale, paintMud } from "./ground";
import { rect, scatter } from "./scenery";
import { oval } from "./things";

// What there is to put down in an open field besides fences: how each looks in hand, and the gate, which is the only one of
// them that ever moves. The rest are painted into the yard once they are down (see meadow.ts).

type Ctx = CanvasRenderingContext2D;
type Hung = Pick<Wicket, "x" | "y" | "flat">;

const calm = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

/** A pond, as it is in the open: every one of them is the same. */
export function paintPond(ctx: Ctx, p: Pond) {
  oval(ctx, p.x, p.y + 3, p.rx + 6, p.ry + 5, "#5c9f58");
  oval(ctx, p.x, p.y, p.rx, p.ry, "#3f86a6");
  oval(ctx, p.x, p.y + 3, p.rx - 3, p.ry - 5, "#4f9cbd");
  oval(ctx, p.x + 5, p.y + 7, p.rx * 0.6, p.ry * 0.5, "#58a7c7");
  ctx.strokeStyle = "rgba(230,245,251,0.55)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (const [dx, dy] of [[-20, -12], [12, -20], [22, 6], [-10, 14]]) {
    ctx.beginPath();
    ctx.moveTo(p.x + dx - 8, p.y + dy);
    ctx.quadraticCurveTo(p.x + dx, p.y + dy - 4, p.x + dx + 8, p.y + dy);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const a = -2.75 + i * 0.13;
    const x = p.x + Math.cos(a) * p.rx;
    const y = p.y + Math.sin(a) * p.ry + 3;
    rect(ctx, x - 1, y - 20 - (i % 3) * 5, 2, 20 + (i % 3) * 5, "#4d8f47");
    rect(ctx, x - 2, y - 26 - (i % 3) * 5, 4, 9, "#7a4f2c");
  }
}

/** How tall the gate is. */
const TALL = 31;
const WOOD = "#d9a05b";
const EDGE = "#7a4a26";
/** Ticks it takes to swing. */
const SWINGS = 16;

/** The gate from its hinge to its end. Seen end on it is no more than a plank with the others behind it. */
function leaf(ctx: Ctx, from: Point, to: Point) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const line = (a: Point, up: number, b: Point, over: number, wide: number) => {
    for (const [color, more, off] of [[EDGE, 1.6, 0.8], [WOOD, 0, 0]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide + more;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - up + off);
      ctx.lineTo(b.x, b.y - over + off);
      ctx.stroke();
    }
  };
  const at = (part: number): Point => ({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part });
  ctx.strokeStyle = "rgba(20,8,2,0.22)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y + 2);
  ctx.lineTo(to.x, to.y + 2);
  ctx.stroke();
  if (Math.abs(to.x - from.x) > 34) {
    line(at(0.05), 4, at(0.95), TALL - 3, 3);
    for (const up of [6, 14.5, 23, TALL]) line(from, up, to, up, 4.4);
    for (const part of [0.04, 0.5, 1]) line(at(part), 0, at(part), TALL + 2, 4.4);
    return;
  }
  line(from, TALL * 0.55, to, TALL * 0.55, 9);
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const { x, y } = at(i / n);
    line({ x: x - 5, y }, TALL * 0.55, { x: x + 5, y }, TALL * 0.55, 2.4);
  }
}

/** The gate on its two posts. `turn` is how far open it is, from 0 to 1. */
export function drawGate(ctx: Ctx, { x, y, flat }: Hung, turn: number) {
  const [a, b] = flat ? [{ x: x - ACROSS / 2, y }, { x: x + ACROSS / 2, y }] : [{ x, y: y - DOWN / 2 }, { x, y: y + DOWN / 2 }];
  const [shut, open] = flat ? [0, -1.45] : [Math.PI / 2, Math.PI - 0.12];
  const round = shut + (open - shut) * turn;
  const long = (flat ? ACROSS : DOWN) - 9;
  const end = { x: a.x + Math.cos(round) * long, y: a.y + Math.sin(round) * long * (flat ? 1 - turn * 0.22 : 1) };
  if (flat) {
    leaf(ctx, a, end);
    post(ctx, a.x, a.y);
    post(ctx, b.x, b.y);
  } else {
    post(ctx, a.x, a.y);
    leaf(ctx, a, end);
    post(ctx, b.x, b.y);
  }
}

/** Where its gate was when a game was last looked at. It is only for show, so the game says nothing of it. */
let seen = { game: null as Game | null, open: false, at: 0 };

/** How far open it is just now. It moves even while the yard is stopped, or there would be nothing to show for a tap. */
function turnOf(g: Game, now: number): number {
  const { open } = g.wicket;
  if (seen.game !== g || now < seen.at) seen = { game: g, open, at: -SWINGS };
  else if (seen.open !== open) seen = { game: g, open, at: now };
  const part = calm?.matches ? 1 : Math.min(1, (now - seen.at) / SWINGS);
  const eased = 1 - (1 - part) ** 3;
  // Whoever is going home with an egg pushes through it, and so does a boss.
  const { x, y } = YARDS[g.map].wicket!;
  if (!open && g.raiders.some((r) => r.lane === OPEN_WAY && Math.hypot(r.x - x, r.y - y) < 34)) return 0.6;
  return open ? eased : 1 - eased;
}

/** How big the sign on its post is, and where that goes: at one end of it, clear of whoever is going through. */
const SIGN = 25;
export const signAt = ({ x, y, flat }: Hung): Point => (flat ? { x: x + ACROSS / 2, y: y - 44 } : { x, y: y - DOWN / 2 - 34 });

/** Which way it is, plain to see from anywhere: an arrow, or no way through. Round the edge is how long until it can be swung again. */
function sign(ctx: Ctx, g: Game, at: Hung) {
  const { x, y } = signAt(at);
  const { open, rest } = g.wicket;
  oval(ctx, x, y + 2, SIGN + 1, SIGN + 1, "rgba(20,8,2,0.28)");
  oval(ctx, x, y, SIGN, SIGN, INK);
  ctx.strokeStyle = rest > 0 ? STRAW : CREAM;
  ctx.lineWidth = 4;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.arc(x, y, SIGN - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - rest / RESTS));
  ctx.stroke();
  ctx.globalAlpha = rest > 0 ? 0.6 : 1;
  oval(ctx, x, y, SIGN - 6, SIGN - 6, open ? LEAF : BARN);
  ctx.fillStyle = CREAM;
  if (open) {
    ctx.beginPath();
    // Through a gate that goes across the yard they go down it, and otherwise over to the left.
    ctx.save();
    ctx.translate(x, y);
    if (at.flat) ctx.rotate(-Math.PI / 2);
    for (const [px, py] of [[-13, 0], [-1, -10], [-1, -4], [12, -4], [12, 4], [-1, 4], [-1, 10]]) ctx.lineTo(px, py);
    ctx.fill();
    ctx.restore();
  } else ctx.fillRect(x - 11, y - 3.5, 22, 7);
  ctx.globalAlpha = 1;
}

/** The gate, for `drawEverybody` to put among the rest: how far down the yard it is, and how to draw it. */
export function wicketThings(ctx: Ctx, g: Game, now: number): { y: number; draw(): void }[] {
  const at = YARDS[g.map].wicket;
  if (!at) return [];
  return [
    { y: at.flat ? at.y : at.y - DOWN / 2, draw: () => drawGate(ctx, at, turnOf(g, now)) },
    { y: at.y + DOWN / 2, draw: () => sign(ctx, g, at) },
  ];
}

/** Arrows on the ground, along the way there is now from where the two of them part. */
export function drawWayThrough(ctx: Ctx, g: Game, tick: number) {
  const ways = YARDS[g.map].wicket?.ways;
  if (ways) arrowsAlong(ctx, pathOf(g.map, g.wicket.open ? OPEN_WAY : SHUT_WAY), Math.max(ways.at, 116) + 24, tick);
}

/** One of them, wherever it is. The mud goes on `path`. */
export function drawThing(ctx: Ctx, thing: Laid, path: Path | null) {
  if (thing.kind === "pond") paintPond(ctx, { ...pondsWith([])[0], x: thing.x, y: thing.y });
  else if (thing.kind === "hay") paintBale(ctx, thing, scatter(77));
  else if (thing.kind === "gate") drawGate(ctx, { ...thing, flat: isFlat(gateIn([thing])) }, 0);
  else {
    const { d, gap } = path ? nearestOn(path, thing.x, thing.y) : { d: 0, gap: Infinity };
    if (path && gap < MUDDY) paintMud(ctx, path, { lane: 0, from: Math.max(0, d - MUDDY), to: d + MUDDY }, scatter(31));
    else oval(ctx, thing.x, thing.y, MUDDY, 22, "#6f4a2e");
  }
}

const RING: Record<Laid["kind"], [rx: number, ry: number, up: number]> = { pond: [66, 55, 0], hay: [42, 30, 4], mud: [70, 48, 0], gate: [48, 48, 10] };

/** Round one in hand, or under a finger that would take it up: a ring that says whether it can be. */
export function ringThing(ctx: Ctx, thing: Laid, ok: boolean) {
  const [rx, ry, up] = RING[thing.kind];
  ctx.strokeStyle = ok ? CREAM : "#e0573f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (thing.kind === "gate" && !isFlat(gateIn([thing]))) ctx.ellipse(thing.x, thing.y - up, 34, 82, 0, 0, Math.PI * 2);
  else ctx.ellipse(thing.x, thing.y - up, thing.kind === "gate" ? 80 : rx, thing.kind === "gate" ? 34 : ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** One of them on a card of its own, in the middle of so much room. */
export function drawThingPicture(ctx: Ctx, kind: KitId, w: number, h: number) {
  const big = Math.min(w / 128, h / 92);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(big, big);
  if (kind === "mud") {
    // On a bit of path, or nobody would know it from a hole.
    const along = layPath([[-80, 0], [80, 0]]);
    for (const [fill, wide] of [["#83b95f", 62], ["#a5ae62", 52], ["#c0a468", 44]] as const) rect(ctx, -80, -wide / 2, 160, wide, fill);
    paintMud(ctx, along, { lane: 0, from: 28, to: 132 }, scatter(31));
  } else if (kind === "gate") drawGate(ctx, { x: 0, y: 18, flat: true }, 0);
  else {
    if (kind === "hay") ctx.scale(1.7, 1.7);
    drawThing(ctx, { kind, x: 0, y: kind === "hay" ? 5 : 6 }, null);
  }
  ctx.restore();
}
