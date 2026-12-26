import type { Coming, Game, Raider, RaiderId } from "../game/types";
import { waysIn } from "../game/fork";
import { NEW_RAIDER } from "../game/fresh";
import { lastRound, ownRound } from "../game/legs";
import { latestRound } from "../game/overlap";
import { comingIn, puzzleOf } from "../game/puzzles";
import { RAIDERS } from "../game/raiders";
import { HZ, queueFor } from "../game/rounds";
import { beachOf, inSea, shoreOf, waysOpen } from "../game/sea";
import { heading } from "../game/state";
import { HEIGHT, WIDTH, YARDS } from "../game/yards";
import { CREAM, INK, STRAW } from "../palette";
import { RAIDER_SCALE, drawRaiderPicture, raiderRoom } from "./pose";
import { HORIZON, scatter } from "./scenery";
import { oval } from "./things";

// What moves on the sea round an island: the waves, the boats that bring the raiders, and whatever is flying in over it.
// None of it is written down. The boats go by who is still to come, so they are where they should be in a game that has just
// been read, and they stop when it does.

type Ctx = CanvasRenderingContext2D;

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

// The waves.

/** How far out a wave is first seen, how many of them there are at once, and how long one takes to come in. */
const OUT = 26;
const WAVES = 2;
const COMES_IN = 250;
/** One line for every so many units out. */
const FINE = 2;

const lines = new Map<number, Path2D[]>();
/** The line of the shore, moved so far out to sea, for each step of the way a wave comes. A little ragged, and only what is in view. */
function linesOf(map: number): Path2D[] {
  let all = lines.get(map);
  if (all) return all;
  const { xs, ys, n } = shoreOf(map)!;
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += xs[j] * ys[i] - xs[i] * ys[j];
  const side = area > 0 ? 1 : -1;
  all = Array.from({ length: OUT / FINE + 1 }, (_, step) => {
    const line = new Path2D();
    let on = false;
    for (let i = 0; i <= n; i++) {
      const [a, b, at] = [(i + n - 3) % n, (i + 3) % n, i % n];
      const [dx, dy] = [xs[b] - xs[a], ys[b] - ys[a]];
      const long = Math.hypot(dx, dy) || 1;
      const out = step * FINE + 1 + Math.sin(at * 0.31) * 1.6 + Math.sin(at * 0.13 + 1) * 2 * (step / 6);
      const [x, y] = [xs[at] + (dy / long) * out * side, ys[at] - (dx / long) * out * side];
      const seen = x > 64 && inSea(map, x, y);
      if (seen && on) line.lineTo(x, y);
      else if (seen) line.moveTo(x, y);
      on = seen;
    }
    return line;
  });
  lines.set(map, all);
  return all;
}

const glints = new Map<number, [x: number, y: number, when: number][]>();
function glintsOf(map: number) {
  let all = glints.get(map);
  if (all) return all;
  const rnd = scatter(4021 + map);
  all = [];
  for (let i = 0; i < 260 && all.length < 44; i++) {
    const [x, y] = [70 + rnd() * (WIDTH - 70), HORIZON + 8 + rnd() * (HEIGHT - HORIZON - 12)];
    if ([-34, 0, 34].every((off) => inSea(map, x + off, y) && inSea(map, x, y + off))) all.push([x, y, rnd()]);
  }
  glints.set(map, all);
  return all;
}

/** The waves coming in, and the light on the water. Under reduced motion they are there, and stay put. */
export function drawSea(ctx: Ctx, g: Game, tick: number) {
  if (!YARDS[g.map].sea) return;
  const still = calm.matches;
  const at = linesOf(g.map);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < WAVES; i++) {
    const part = still ? 0.3 + i * 0.45 : (tick / COMES_IN + i / WAVES) % 1;
    // Quick to come in, and slow up the sand.
    const out = 1 - (1 - (1 - part) ** 2);
    const alpha = Math.min(1, part * 3, (1 - part) * 5);
    const line = at[Math.round(out * (at.length - 1))];
    ctx.strokeStyle = `rgba(214,244,241,${0.5 * alpha})`;
    ctx.lineWidth = 6;
    ctx.stroke(line);
    ctx.strokeStyle = `rgba(255,255,255,${0.85 * alpha})`;
    ctx.lineWidth = 2.4;
    ctx.stroke(line);
  }
  ctx.lineWidth = 2;
  for (const [x, y, when] of glintsOf(g.map)) {
    const part = still ? when : (tick / 320 + when) % 1;
    const far = Math.min(1, (y - HORIZON) / 90);
    const long = 5 + far * 8;
    const over = still ? 0 : part * 12 - 6;
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * Math.sin(part * Math.PI)})`;
    ctx.beginPath();
    ctx.moveTo(x + over - long, y);
    ctx.quadraticCurveTo(x + over - long / 2, y - 4 * far, x + over, y);
    ctx.quadraticCurveTo(x + over + long / 2, y - 4 * far, x + over + long, y);
    ctx.stroke();
  }
}

// The boats: a rowing boat, a washtub and a raft, one to each beach.

/** How far off the beach a boat is when it is pulled up on it, when it is waiting, and when it is out of sight. The sea in the north goes back to the horizon, so there it gets smaller instead, and in the south there is not much of it. */
const UP = 24;
const WAITS = 78;
const WAITS_SOUTH = 46;
const GONE = 190;
/** How many ticks one takes to come in and to pull away, and how long before anybody gets out it sets off. */
const ROW = 80;
/** A thief this near to the beach has a boat to go to. */
const FETCH = 260;

/** Whether somebody comes by boat. */
const rows = (kind: RaiderId): boolean => !RAIDERS[kind].flies;

/** What each beach's boat is doing: 0 is out of sight, 1 is on the sand, and `waiting` is off the beach. */
interface Fleet {
  game: Game;
  tick: number;
  in: number[];
}
const waiting = (map: number, lane: number): number => (GONE - (beachOf(map, lane).dy > 0.5 ? WAITS_SOUTH : WAITS)) / (GONE - UP);
let fleet: Fleet | null = null;

/** The beaches the next round will land on, if there is to be one. */
const nextTo = (g: Game): readonly number[] => (g.puzzle ? (g.phase === "build" ? (puzzleOf(g)?.wave ?? []).map(([, , , , lane = 0]) => lane) : []) : !g.onward && latestRound(g) >= lastRound(g) ? [] : waysOpen(g.map, ownRound(g, latestRound(g) + 1), waysIn(g.map)));

/** Where a boat wants to be, and how many ticks it has to get there. */
function bound(g: Game, lane: number, next: readonly number[]): [to: number, ticks: number] {
  const due = g.queue.find((c) => c.lane === lane && rows(c.kind));
  if (due && due.at - g.tick <= ROW) return [1, Math.max(1, due.at - g.tick)];
  if (g.cart && g.cart.lane === lane && g.cart.d < 70) return [1, 1];
  if (g.chick && g.chick.lane === lane && g.chick.d < 70) return [1, 1];
  if (g.raiders.some((r) => r.lane === lane && !r.off && !r.swims && r.hp > 0 && (heading(r) < 0 ? r.d < FETCH : r.d < 40) && rows(r.kind))) return [1, ROW];
  return [g.phase !== "lost" && !g.queue.length && next.includes(lane) ? waiting(g.map, lane) : 0, ROW * 1.4];
}

function moor(g: Game): Fleet {
  const next = nextTo(g);
  const all = YARDS[g.map].lanes.map((_, lane) => bound(g, lane, next));
  const gone = fleet && fleet.game === g ? g.tick - fleet.tick : -1;
  if (!fleet || gone < 0 || gone > HZ * 2) return (fleet = { game: g, tick: g.tick, in: all.map(([to]) => to) });
  // Between rounds no time goes by, so a boat has either come already or is there at once.
  if (g.phase === "build") fleet.in = all.map(([to]) => to);
  else
    all.forEach(([to, ticks], lane) => {
      const had = fleet!.in[lane];
      const step = Math.max(Math.abs(to - had) / ticks, 1 / (ROW * 1.4)) * gone;
      fleet!.in[lane] = Math.abs(to - had) <= step ? to : had + Math.sign(to - had) * step;
    });
  fleet.tick = g.tick;
  return fleet;
}

/** Where a boat is, how big, and how plain to see. */
function berth(map: number, lane: number, part: number): { x: number; y: number; z: number; alpha: number } {
  const b = beachOf(map, lane);
  const out = GONE + (UP - GONE) * part;
  if (b.dy < -0.5) {
    const away = Math.min(1, (out - UP) / (WAITS - UP));
    const top = HORIZON + 16;
    return { x: b.x, y: b.y - UP + (top - b.y + UP) * away, z: 1 - away * 0.38, alpha: Math.max(0, Math.min(1, 1 - (out - WAITS) / 40)) };
  }
  return { x: b.x + b.dx * out, y: b.y + b.dy * out, z: 1, alpha: 1 };
}

const PLANK = "#a9743f";
const PLANK_LIT = "#c48d52";
const PLANK_DEEP = "#6b4528";

/** Each of them is drawn in two goes, with whoever is in it between the back and the front. The water line is y = 0. */
const HULLS: readonly { back(ctx: Ctx): void; front(ctx: Ctx, dip: number): void; seats: readonly number[]; sits: number }[] = [
  {
    seats: [-15, 1, 16],
    sits: -5,
    back(ctx) {
      oval(ctx, 0, -10, 32, 7, PLANK_DEEP);
    },
    front(ctx, dip) {
      ctx.fillStyle = "#2f6f8f";
      ctx.beginPath();
      ctx.moveTo(-34, -12);
      ctx.quadraticCurveTo(0, -2, 34, -12);
      ctx.quadraticCurveTo(30, 3, 18, 5);
      ctx.lineTo(-18, 5);
      ctx.quadraticCurveTo(-30, 3, -34, -12);
      ctx.fill();
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-34, -12);
      ctx.quadraticCurveTo(0, -2, 34, -12);
      ctx.stroke();
      ctx.strokeStyle = PLANK_LIT;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(s * 12, -8);
        ctx.lineTo(s * (34 + dip * 3), 3 + dip * 2);
      }
      ctx.stroke();
      for (const s of [-1, 1]) oval(ctx, s * (37 + dip * 3), 4 + dip * 2, 6, 2.6, PLANK, s * 0.4);
    },
  },
  {
    seats: [-10, 9],
    sits: -8,
    back(ctx) {
      oval(ctx, 0, -14, 25, 8, "#7f8b91");
      oval(ctx, 0, -13, 21, 6, "#525d63");
    },
    front(ctx) {
      ctx.fillStyle = "#aeb9bd";
      ctx.beginPath();
      ctx.moveTo(-25, -14);
      ctx.bezierCurveTo(-20, -4, 20, -4, 25, -14);
      ctx.lineTo(20, 4);
      ctx.quadraticCurveTo(0, 10, -20, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#8b979c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-23, -5);
      ctx.quadraticCurveTo(0, 4, 23, -5);
      ctx.stroke();
      ctx.strokeStyle = "#d9e1e2";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-25, -14);
      ctx.bezierCurveTo(-20, -4, 20, -4, 25, -14);
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(s * 26, -9, 3.4, 5, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "#8b979c";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    },
  },
  {
    seats: [-19, 0, 19],
    sits: 0,
    back(ctx) {
      // A pole for a mast, with a bit of old sheet on it.
      ctx.strokeStyle = PLANK_DEEP;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-28, -4);
      ctx.lineTo(-28, -44);
      ctx.stroke();
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      ctx.moveTo(-26, -43);
      ctx.quadraticCurveTo(-6, -36, -10, -24);
      ctx.quadraticCurveTo(-18, -20, -26, -20);
      ctx.fill();
      ctx.fillStyle = "#b5392c";
      ctx.fillRect(-24, -35, 7, 7);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 ? PLANK_LIT : PLANK;
        ctx.fillRect(-36, -9 + i * 4, 72, 4.6);
      }
    },
    front(ctx) {
      ctx.fillStyle = PLANK_DEEP;
      ctx.fillRect(-36, 3, 72, 4);
      for (let i = 0; i < 6; i++) {
        oval(ctx, -30 + i * 12, 5, 5.4, 4.6, PLANK_DEEP);
        oval(ctx, -30 + i * 12, 4.4, 3.6, 3, "#e0bd86");
      }
    },
  },
];

/** Whoever will be next out of a boat, as many as it holds. */
function aboard(queue: readonly Coming[], lane: number, tick: number, seats: number): RaiderId[] {
  const out: RaiderId[] = [];
  for (const c of queue) {
    if (c.lane !== lane || !rows(c.kind)) continue;
    if (tick && c.at - tick > HZ * 5) break;
    out.push(c.kind);
    // There is no room beside a boss.
    if (out.length === seats || RAIDERS[c.kind].boss) break;
  }
  return out;
}

/** What the next round will bring, kept because it is wanted every frame. */
let coming: { key: string; queue: Coming[] } = { key: "", queue: [] };

function drawBoat(ctx: Ctx, g: Game, lane: number, part: number, tick: number) {
  const { x, y, z, alpha } = berth(g.map, lane, part);
  if (alpha <= 0 || y > HEIGHT + 60 || x > WIDTH + 50) return;
  const hull = HULLS[lane % HULLS.length];
  const sway = calm.matches ? 0 : Math.sin(tick * 0.045 + lane * 2);
  const afloat = 1 - Math.max(0, (part - 0.94) / 0.06);
  let { queue } = g;
  // A fox has yet to say who is to go in it.
  if (!queue.length && g.way !== "fox" && g.way !== "duel") {
    const own = ownRound(g, latestRound(g) + 1);
    const puzzle = puzzleOf(g);
    const key = `${g.map}:${puzzle?.id ?? own}`;
    if (coming.key !== key) coming = { key, queue: puzzle ? comingIn(puzzle, 1, 0) : queueFor(g.map, own, 0) };
    // Not while it is still the boat that brought the last of this round.
    if (g.phase !== "wave" || part <= waiting(g.map, lane) + 0.02) queue = coming.queue;
  }
  const who = aboard(queue, lane, queue === g.queue ? g.tick : 0, hull.seats.length);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + sway * 1.6 * afloat);
  ctx.scale(z, z);
  oval(ctx, 0, 6, 42, 7, "rgba(16,70,96,0.28)");
  ctx.rotate(sway * 0.035 * afloat);
  hull.back(ctx);
  // They look the way they are going.
  const flip = beachOf(g.map, lane).dx > 0.5 ? -1 : 1;
  who.forEach((kind, i) => {
    const room = raiderRoom(kind);
    ctx.save();
    ctx.translate(who.length === 1 ? 2 : hull.seats[i], hull.sits);
    ctx.scale(flip, 1);
    drawRaiderPicture(ctx, kind, Math.min(RAIDER_SCALE * 0.92, 46 / room.tall, 44 / (room.half * 2)));
    ctx.restore();
  });
  hull.front(ctx, calm.matches ? 0 : Math.sin(tick * 0.09) * afloat);
  ctx.strokeStyle = "rgba(240,251,250,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 7, 40, 5, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();
}

/** Every boat that is in sight. They are under everybody, who gets out of them on to the sand. */
export function drawBoats(ctx: Ctx, g: Game, tick: number) {
  if (!YARDS[g.map].sea) return;
  moor(g).in.forEach((part, lane) => part > 0 && drawBoat(ctx, g, lane, part, tick));
}

/** Everybody on the wing who is still over the sea, as raiders, for the scene to draw. Nobody can throw at them until they are over the beach. */
export function flyingIn(g: Game): Raider[] {
  if (!YARDS[g.map].sea) return [];
  const out: Raider[] = [];
  for (const [i, c] of g.queue.entries()) {
    const left = c.at - g.tick;
    if (left > HZ * 5) break;
    if (left <= 0 || rows(c.kind)) continue;
    const b = beachOf(g.map, c.lane);
    const far = (left * RAIDERS[c.kind].speed) / HZ;
    out.push({ ...NEW_RAIDER, id: c.at % 97, kind: c.kind, round: c.round, lane: c.lane, x: b.x + b.dx * far, y: b.y + b.dy * far, hp: 1, max: 1, wait: 0, stride: (i * 1.7) % 6, face: b.dx > 0.5 ? -1 : 1 });
  }
  return out;
}

/** How high somebody is off the ground as they jump out of a boat. */
const JUMP = 36;
export const hopOf = (g: Game, r: Raider): number =>
  !YARDS[g.map].sea || r.off || r.d >= JUMP || heading(r) < 0 || !rows(r.kind) || r.shoved > 0 ? 0 : Math.sin((r.d / JUMP) * Math.PI) * 13;

/** Him under the water: where he will come up, a ring of bubbles, and which way that is. */
export function drawBubbles(ctx: Ctx, g: Game, r: Raider, tick: number) {
  const { dx, dy } = beachOf(g.map, r.lane);
  for (let i = 0; i < 3; i++) {
    const part = calm.matches ? 0.3 + i * 0.25 : (tick / 80 + i / 3) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - part)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 10 + part * 36, 4 + part * 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const part = calm.matches ? 0.5 : (tick / 50 + i * 0.37) % 1;
    oval(ctx, r.x + Math.sin(i * 2.4) * 16, r.y + Math.cos(i * 1.7) * 5 - part * 9, 2 + (i % 3) + part, 2 + (i % 3) + part, `rgba(255,255,255,${0.9 - part * 0.8})`);
  }
  // An arrow on to the sand.
  ctx.save();
  ctx.translate(r.x - dx * 34, r.y - dy * 34);
  ctx.rotate(Math.atan2(-dy, -dx));
  for (const [edge, fill] of [
    [4, INK],
    [0, STRAW],
  ] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(13 + edge * 1.6, 0);
    ctx.lineTo(-7 - edge, -13 - edge * 1.4);
    ctx.lineTo(-7 - edge, 13 + edge * 1.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Where the board that says who is in a boat goes, and which way it points: beside it, on the water. */
export function boardBy(map: number, lane: number, wide: number, tall: number): { left: number; top: number; points: "left" | "up" } {
  const { x, y } = berth(map, lane, waiting(map, lane));
  const { dx } = beachOf(map, lane);
  if (dx > 0.5) return { left: Math.max(8, Math.min(WIDTH - 8 - wide, x - wide / 2)), top: y + 22, points: "up" };
  return { left: x + 52, top: Math.max(HORIZON + 18, Math.min(HEIGHT - 8 - tall, y - tall / 2)), points: "left" };
}
