import type { Bird, Game, Laid, Path, Point, RaiderId } from "../game/types";
import { ownRound } from "../game/legs";
import { COLS, ROWS, endsOf, fencesIn, postAt } from "../game/openfield";
import { latestRound } from "../game/overlap";
import { RAIDERS } from "../game/raiders";
import { kindsIn } from "../game/rounds";
import { OPEN_WAY, SHUT_WAY } from "../game/twoways";
import { HEIGHT, PATH_HALF, STEP, WIDTH, YARDS, pathOf, pathsOf } from "../game/yards";
import { BARN, CREAM, CREAM_DEEP, STRAW } from "../palette";
import { paintBale, paintMud } from "./ground";
import { drawThing, paintPond, ringThing } from "./kit";
import { HEDGE, HORIZON, MOONLIT, SKIES, WALL, fence, fullMoon, henhouse, onPath, paintSky, paintSkyline, rect, scatter, washOver } from "./scenery";
import { fontOf, text } from "./text";
import { oval } from "./things";

// The open field: long grass and flowers, a pond or two, whatever else has been put down, and the
// way that has been trodden round it all. And what is shown while the player has some of that in hand.

type Ctx = CanvasRenderingContext2D;

const calm = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

/** From the edges in: flattened grass, then grass worn thin, and earth down the middle. */
const TRODDEN = [
  ["#83b95f", PATH_HALF * 2 + 14],
  ["#a5ae62", PATH_HALF * 2],
  ["#c0a468", PATH_HALF * 1.6],
  ["#cfb07a", PATH_HALF * 0.95],
] as const;

function trace(ctx: Ctx, { xs, ys, n }: Path, more: boolean = false) {
  if (!more) ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 2; i < n; i += 2) ctx.lineTo(xs[i], ys[i]);
  ctx.lineTo(xs[n - 1], ys[n - 1]);
}

/** `short` is the way through a gate, if there is one, and `from` how far along that leaves the other. */
function paintTrodden(ctx: Ctx, path: Path, rnd: () => number, short?: Path, from: number = 0) {
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  trace(ctx, path);
  // Both in one go, or there would be a seam where they meet.
  if (short) trace(ctx, short, true);
  for (const [fill, wide] of TRODDEN) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide;
    ctx.stroke();
  }
  // Grass that still stands in from the sides, and the marks of a good many feet.
  ctx.lineCap = "round";
  footprints(ctx, path, 4, rnd);
  if (short) footprints(ctx, short, 4 + Math.round(from / STEP), rnd);
}

function footprints(ctx: Ctx, path: Path, from: number, rnd: () => number) {
  for (let i = from; i < path.n - 4; i += 2) {
    const dx = (path.xs[i + 1] - path.xs[i]) / STEP;
    const dy = (path.ys[i + 1] - path.ys[i]) / STEP;
    const side = rnd() > 0.5 ? 1 : -1;
    const off = side * (PATH_HALF - 5 + rnd() * 11);
    const x = path.xs[i] - dy * off;
    const y = path.ys[i] + dx * off;
    ctx.strokeStyle = rnd() > 0.5 ? "#6fae58" : "#8fbf62";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 4);
    ctx.lineTo(x, y + 1);
    ctx.lineTo(x + 3, y - 5);
    ctx.stroke();
    if (rnd() < 0.4) {
      const mid = (rnd() - 0.5) * PATH_HALF * 1.1;
      oval(ctx, path.xs[i] - dy * mid, path.ys[i] + dx * mid, 3 + rnd() * 2, 1.7 + rnd(), rnd() > 0.4 ? "#b08d57" : "#dcc295", Math.atan2(dy, dx));
    }
  }
}

/** How tall a fence is, and how far apart its pales are. */
const TALL = 32;
const PALES = 18;

function pale(ctx: Ctx, x: number, y: number, tall: number, wide: number, fill: string, dark: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x - wide / 2, y);
  ctx.lineTo(x - wide / 2, y - tall + 4);
  ctx.lineTo(x, y - tall);
  ctx.lineTo(x + wide / 2, y - tall + 4);
  ctx.lineTo(x + wide / 2, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(x + wide / 2 - 2, y - tall + 5, 2, tall - 5);
}

/** One fence, across or down. */
export function drawFence(ctx: Ctx, id: number, fill: string = CREAM, dark: string = CREAM_DEEP) {
  const [a, b] = endsOf(id).map(postAt);
  if (a.y === b.y) {
    rect(ctx, a.x, a.y - 1, b.x - a.x, 5, "rgba(20,8,2,0.18)");
    rect(ctx, a.x, a.y - 22, b.x - a.x, 5, dark);
    rect(ctx, a.x, a.y - 10, b.x - a.x, 5, dark);
    const n = Math.round((b.x - a.x) / PALES);
    for (let i = 1; i < n; i++) pale(ctx, a.x + ((b.x - a.x) * i) / n, a.y, TALL - 4, 8, fill, dark);
  } else {
    // Seen end on, one pale behind another. It stops short of the bottom of the yard, not to be cut off there.
    const end = Math.min(b.y, HEIGHT - 4);
    rect(ctx, a.x + 4, a.y, 9, end - a.y, "rgba(20,8,2,0.18)");
    rect(ctx, a.x - 3, a.y - 20, 6, end - a.y, "#a88f66");
    const n = Math.round((end - a.y) / 16);
    for (let i = 1; i < n; i++) pale(ctx, a.x, a.y + ((end - a.y) * i) / n, 13, 11, fill, dark);
  }
  for (const p of [a, b]) if (p.y > HORIZON + 20 && p.y < HEIGHT) pale(ctx, p.x, p.y + 1, TALL + 3, 11, fill, dark);
}

/** All of them, the furthest first. */
function drawFences(ctx: Ctx, ids: readonly number[], fill?: string, dark?: string) {
  const foot = (id: number) => postAt(endsOf(id)[1]).y;
  for (const id of [...ids].sort((a, b) => foot(a) - foot(b))) drawFence(ctx, id, fill, dark);
}

const FLOWERS = ["#fff6e3", "#f6d25a", "#f08aa0", "#b48ae0"];

/** Paints the whole field, all but the hedge: `paintYard` hands over to this. */
export function paintMeadow(ctx: Ctx, map: number, moon: boolean = false, fences: readonly number[] = fencesIn(map)) {
  const sky = moon ? MOONLIT : SKIES.day;
  const rnd = scatter(4177);
  const path = pathOf(map);
  const { ponds, mud, bales } = YARDS[map];
  paintSky(ctx, sky);
  if (moon) {
    const star = scatter(23);
    ctx.fillStyle = CREAM;
    for (let i = 0; i < 46; i++) {
      const size = 0.7 + star() * 1.3;
      ctx.globalAlpha = 0.4 + star() * 0.6;
      ctx.fillRect(star() * WIDTH, star() * HORIZON * 0.8, size, size);
    }
    ctx.globalAlpha = 1;
    fullMoon(ctx);
  } else {
    oval(ctx, WIDTH * 0.82, 20, 26, 26, "rgba(255,246,200,0.35)");
    oval(ctx, WIDTH * 0.82, 20, 15, 15, "#fff3b8");
  }
  paintSkyline(ctx, sky, rnd);
  const ground = HORIZON + 10;
  rect(ctx, 0, ground, WIDTH, HEIGHT - ground, "#79bf62");
  // The wind has been through it: long swathes, lighter and darker by turns.
  for (let i = 0; i < 40; i++)
    oval(ctx, WALL + rnd() * (HEDGE - WALL), ground + 14 + rnd() * (HEIGHT - ground - 20), 70 + rnd() * 110, 12 + rnd() * 16, i % 3 ? "#86ca6c" : "#6fb55c", -0.12 + rnd() * 0.1);
  rect(ctx, HEDGE - 14, ground, WIDTH - HEDGE + 14, HEIGHT - ground, "#5c9f58");
  rect(ctx, WALL, ground, 30, HEIGHT - ground, "#c9a06c");
  rect(ctx, WALL + 24, ground, 6, HEIGHT - ground, "#b98a5a");
  for (const p of ponds) paintPond(ctx, p);
  const short = YARDS[map].wicket?.ways ? pathsOf(map)[OPEN_WAY] : undefined;
  const parts = YARDS[map].wicket?.ways?.at ?? 0;
  paintTrodden(ctx, path, scatter(911), short, parts);
  const loose = scatter(501);
  for (const m of mud) if (m.lane === SHUT_WAY || (m.lane === OPEN_WAY && m.from > parts && m.from < pathOf(map, OPEN_WAY).length - YARDS[map].wicket!.ways!.meets)) paintMud(ctx, pathOf(map, m.lane), m, loose);
  // Long grass and flowers wherever nobody has walked. The scatter is always the same, so that only the path seems to move.
  const wet = (x: number, y: number) => ponds.some((p) => ((x - p.x) / (p.rx + 9)) ** 2 + ((y - p.y) / (p.ry + 9)) ** 2 < 1);
  for (let i = 0; i < 520; i++) {
    const x = WALL + 36 + rnd() * (WIDTH - WALL - 36);
    const y = ground + 12 + rnd() * (HEIGHT - ground - 16);
    const what = rnd();
    const hue = Math.floor(rnd() * FLOWERS.length);
    if (wet(x, y) || onPath(path, x, y) || (short && onPath(short, x, y))) continue;
    if (what < 0.26 && x < HEDGE - 20) {
      // In twos and threes, each on a stalk.
      for (let n = 0; n < 1 + (i % 3); n++) {
        const fx = x + n * 8 - 6;
        const fy = y - (n % 2) * 5;
        rect(ctx, fx - 0.7, fy, 1.4, 7, "#5c9f4c");
        oval(ctx, fx, fy, 3.1, 2.8, FLOWERS[hue]);
        oval(ctx, fx, fy, 1.2, 1.1, hue === 1 ? "#c98a2a" : STRAW);
      }
      continue;
    }
    ctx.strokeStyle = x > HEDGE - 14 ? "#4c8f4e" : what > 0.6 ? "#5fa850" : "#95d477";
    ctx.lineWidth = 1.7;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const lean of [-4, 0, 4]) {
      ctx.moveTo(x + lean * 0.3, y);
      ctx.quadraticCurveTo(x + lean * 0.4, y - 6, x + lean, y - 9 - (lean ? 0 : 3));
    }
    ctx.stroke();
  }
  rect(ctx, WALL, ground - 2, WIDTH - WALL, 3, "#5c9f58");
  fence(ctx, WALL + 4, WIDTH + 10, HORIZON - 14, CREAM, CREAM_DEEP);
  drawFences(ctx, fences);
  for (const bale of bales) paintBale(ctx, bale, loose);
  henhouse(ctx, path.ys[path.n - 1]);
  if (sky.wash) washOver(ctx, sky.wash, 0, ground);
}

/** What the player has in hand: some fences, or something else, to go up or come down, and what would come of it. */
export interface FencePen {
  ids: readonly number[];
  up: boolean;
  /** Where the finger is, for anything there is to say. */
  at: Point | null;
  path: Path | null;
  why: string;
  bird: Bird | null;
  /** The shorter way there would be with the gate open, and the place that something is in the way at. */
  open?: Path | null;
  spot?: Point | null;
  /** Something other than a fence: where it would go, or where it is if it would be taken up. */
  thing?: Laid | null;
  /** Whether what is in hand goes between the posts, so that they want showing. */
  posts?: boolean;
}

const NO = "#e0573f";

function drawWay(ctx: Ctx, path: Path, tick: number, line: string, wash: string) {
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  trace(ctx, path);
  ctx.strokeStyle = wash;
  ctx.lineWidth = PATH_HALF * 1.7;
  ctx.stroke();
  ctx.strokeStyle = line;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.setLineDash([16, 22]);
  ctx.lineDashOffset = calm?.matches ? 0 : -tick * 0.9;
  ctx.stroke();
  ctx.restore();
}

/** On the grass, under everybody: the posts there are to go between, the way they would go, and the bird who is in it. */
export function drawWouldGo(ctx: Ctx, pen: FencePen, tick: number) {
  const { path, open, why, bird, ids, thing, spot, posts = true } = pen;
  for (let col = 0; posts && col <= COLS; col++)
    for (let row = 1; row < ROWS; row++) {
      const { x, y } = postAt([col, row]);
      oval(ctx, x, y + 2, 9, 9, "rgba(20,8,2,0.35)");
      oval(ctx, x, y, 8, 8, CREAM);
      oval(ctx, x, y, 4, 4, "#8a5a35");
    }
  if (path && (ids.length || thing)) {
    // The way through the gate is the colour of corn, and the way there is with it shut goes over it as far as they are the same.
    if (open && open.length !== path.length) drawWay(ctx, open, tick, why ? NO : STRAW, "rgba(240,194,79,0.4)");
    drawWay(ctx, path, tick, why ? NO : CREAM, why ? "rgba(181,57,44,0.45)" : "rgba(255,246,227,0.5)");
  }
  const ring = bird ? { x: bird.x, y: bird.y - 2 } : spot;
  if (ring) {
    ctx.strokeStyle = NO;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, bird ? 32 : 40, bird ? 14 : 22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Under everybody as well, so that whoever is in the way of it can be seen.
  if (thing) drawThing(ctx, thing, path);
}

/** Over everybody: the fences in hand. */
export function drawInPen(ctx: Ctx, pen: FencePen, words: number) {
  const { ids, up, why, at } = pen;
  if (up && !why) drawFences(ctx, ids, "#fff6c9", STRAW);
  else drawFences(ctx, ids, NO, BARN);
  if (pen.thing) ringThing(ctx, pen.thing, pen.up && !why);
  if (!why || !at) return;
  // On a dark strip, over the finger, or under it near the top. The path beneath is too busy to read them on.
  const size = 21 * words;
  ctx.font = fontOf(700, size);
  const half = ctx.measureText(why).width / 2 + size * 0.8;
  const x = Math.max(WALL + half + 8, Math.min(HEDGE - half, at.x));
  const above = at.y - 74;
  // Nor over the bird it is about.
  const hides = pen.bird && Math.abs(pen.bird.x - x) < half + 30 && pen.bird.y > above - size * 1.5 && pen.bird.y - 70 < above + size;
  const y = at.y < 190 || (hides && at.y < HEIGHT - 110) ? at.y + 80 : above;
  ctx.fillStyle = "rgba(43,26,18,0.92)";
  ctx.beginPath();
  ctx.roundRect(x - half, y - size * 1.25, half * 2, size * 1.9, size * 0.95);
  ctx.fill();
  text(ctx, why, x, y, size, CREAM, "center", 700, 0);
}

let looked = { key: "", comes: false };
const flies = (kind: RaiderId): boolean => !!RAIDERS[kind].flies;

/** Between rounds, the straight way over everything, if any of those who come next will take it. */
export function drawFlyway(ctx: Ctx, g: Game) {
  const { air } = YARDS[g.map];
  if (air === undefined || g.phase !== "build") return;
  const next = ownRound(g, latestRound(g) + 1);
  const key = `${next}`;
  if (looked.key !== key) looked = { key, comes: kindsIn(g.map, next).some(flies) };
  if (!looked.comes) return;
  const { xs, ys, n } = pathOf(g.map, air);
  const long = Math.hypot(xs[n - 1] - xs[0], ys[n - 1] - ys[0]);
  const [dx, dy] = [(xs[n - 1] - xs[0]) / long, (ys[n - 1] - ys[0]) / long];
  // A string of birds on the wing, no more than a tick each.
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [fill, wide, down] of [["rgba(20,8,2,0.35)", 5, 2], [CREAM, 4, 0]] as const) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide;
    ctx.beginPath();
    for (let d = 130; d < long - 60; d += 46) {
      const x = xs[0] + dx * d;
      const y = ys[0] + dy * d + down;
      ctx.moveTo(x - 10, y - 5);
      ctx.quadraticCurveTo(x - 4, y - 8, x, y);
      ctx.quadraticCurveTo(x + 4, y - 8, x + 10, y - 5);
    }
    ctx.stroke();
  }
  ctx.restore();
}
