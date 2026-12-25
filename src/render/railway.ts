import type { Game, Raider } from "../game/types";
import { type Crossing, BY, DUE, EVERY, GATES, LAMPS, PACE, alongLine, crossingsOf, dueAt, frontOf, fromLine, lineOf } from "../game/railway";
import { isRiding, stopOf } from "../game/stoker";
import { HZ } from "../game/rounds";
import { PATH_HALF } from "../game/yards";
import { BARN, BARN_DEEP, CARROT, CREAM, CREAM_DEEP, INK, STRAW } from "../palette";
import { scatter } from "./scenery";
import { calm } from "./steps";
import { VEHICLES, paintHandcar, paintVehicle } from "./train";
import { oval } from "./things";

// The railway in the yard: the line and the tunnel, which are painted into the backdrop; the arms and the lamps at each
// crossing; and the train going by. Everything on the line is drawn in the line's own units: `s` along it from the tunnel,
// `w` across it to the right, which is the side nearest to whoever is looking, and `z` up.

type Ctx = CanvasRenderingContext2D;
/** Draws one of the things a train is made of, with the back of it at a place. */
type Show = (i: number, x: number, y: number, front: number) => void;
type Thing = { y: number; draw(): void };

/** The tunnel's mouth: half as wide as this, and as high. */
const MOUTH = { half: 24, high: 54 };
/** How far to either side of the line the arms are, and how far above and below the middle of the path they reach. */
const ASIDE = 44;
const ABOVE = 35;
const BELOW = 28;
const ARM_UP = 18;
/** Ticks an arm takes to come down, or go up. */
const SWINGS = 40;

/** A place on the ground, from where it is along the line and across it. */
function placeOn(map: number, s: number, w: number): [x: number, y: number] {
  const l = lineOf(map)!;
  return [l.x + l.dx * s + l.dy * w, l.y + l.dy * s - l.dx * w];
}

function shape(ctx: Ctx, fill: string, points: [number, number][]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

/** How far along the line it is as far down the yard as `y`. */
const levelWith = (map: number, y: number): number => (y - lineOf(map)!.y) / lineOf(map)!.dy;

/** The line: stones, sleepers, two rails, and boards where a path goes over. Painted on top of the paths. */
export function paintLine(ctx: Ctx, map: number, rnd: () => number) {
  const line = lineOf(map);
  if (!line) return;
  const quad = (fill: string, s0: number, s1: number, w0: number, w1: number) =>
    shape(ctx, fill, [placeOn(map, s0, w0), placeOn(map, s1, w0), placeOn(map, s1, w1), placeOn(map, s0, w1)]);
  const end = line.long + 30;
  quad("#5c9f58", 0, end, -25, 25);
  quad("#8f8375", 0, end, -21, 21);
  quad("#a89a88", 0, end, -18, 18);
  for (let i = 0; i < 520; i++) {
    const [x, y] = placeOn(map, rnd() * end, (rnd() - 0.5) * 44);
    oval(ctx, x, y, 1.2 + rnd() * 1.8, 0.9 + rnd(), ["#7d7265", "#bfb2a0", "#94887a"][Math.floor(rnd() * 3)]);
  }
  for (let s = 4; s < end; s += 13) {
    quad("#4f3524", s, s + 6.4, -17, 17);
    quad("#7a5336", s, s + 4.6, -17, 17);
  }
  for (const { y } of crossingsOf(map)) {
    const s0 = levelWith(map, y - PATH_HALF);
    const s1 = levelWith(map, y + PATH_HALF);
    // Cut off level with the edges of the path, and not square across the line.
    const boards = (fill: string, w0: number, w1: number, from = s0, to = s1) => {
      const lean = -line.dx / line.dy;
      const at = (s: number, w: number) => placeOn(map, s - w * lean, w);
      shape(ctx, fill, [at(from, w0), at(to, w0), at(to, w1), at(from, w1)]);
    };
    boards("#5a3b24", -30, 30, s0 - 2, s1 + 3);
    for (let w = -28; w < 28; w += 8) boards(["#9a6d43", "#a97a4d", "#8f633c"][Math.floor(rnd() * 3)], w, w + 7);
    // Cream along both edges: whoever is between these is in the way of the train.
    boards(CREAM, -30, -27.4);
    boards(CREAM, 27.4, 30);
  }
  for (const w of [-9.5, 9.5]) {
    quad("#4a4c52", 0, end, w - 2.2, w + 2.2);
    quad("#cfd6db", 0, end, w - 1.5, w + 0.5);
  }
}

/** The bank the tunnel goes into, and its mouth, all in stone. */
export function paintTunnel(ctx: Ctx, map: number) {
  const line = lineOf(map);
  if (!line) return;
  const rnd = scatter(4021 + map);
  const { x, y } = line;
  // The bank, back to the fence and down on either side.
  oval(ctx, x + 8, y - 6, 96, 40, "#4f8f4c");
  oval(ctx, x + 14, y - 28, 88, 48, "#5fa457");
  oval(ctx, x + 6, y - 42, 66, 32, "#70b962");
  oval(ctx, x - 6, y - 54, 38, 14, "#8bcf78");
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd());
    const tx = x + 10 + Math.cos(a) * 82 * r;
    const ty = y - 30 + Math.sin(a) * 42 * r;
    ctx.strokeStyle = "#4c8f4e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tx - 3, ty - 5);
    ctx.lineTo(tx, ty);
    ctx.lineTo(tx + 3, ty - 6);
    ctx.stroke();
  }
  // From here on in the plane of the wall: across, and up.
  ctx.save();
  ctx.transform(line.dy, -line.dx, 0, -1, x, y);
  const arch = (half: number, high: number) => {
    ctx.beginPath();
    ctx.moveTo(-half, -2);
    ctx.lineTo(-half, high - half);
    ctx.arc(0, high - half, half, Math.PI, 0, true);
    ctx.lineTo(half, -2);
    ctx.closePath();
  };
  ctx.fillStyle = "#6f6a66";
  ctx.fillRect(-48, -3, 96, 68);
  ctx.fillStyle = "#9a938b";
  ctx.fillRect(-46, 0, 92, 64);
  for (let row = 0; row < 7; row++)
    for (let i = 0; i < 6; i++) {
      const at = -46 + i * 17 + (row % 2) * 8 - 6;
      const from = Math.max(-46, at);
      const wide = Math.min(46, at + 15.6) - from;
      ctx.fillStyle = ["#b3aba1", "#a39b92", "#bdb5aa", "#958d85"][Math.floor(rnd() * 4)];
      if (wide > 2) ctx.fillRect(from, row * 9.2 + 0.8, wide, 7.8);
    }
  // The arch stones, and the dark.
  arch(MOUTH.half + 9, MOUTH.high + 7);
  ctx.fillStyle = "#6f6a66";
  ctx.fill();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    ctx.save();
    ctx.translate(Math.cos(a) * (MOUTH.half + 4), MOUTH.high - MOUTH.half + Math.sin(a) * (MOUTH.half + 4));
    ctx.rotate(a);
    ctx.fillStyle = i === 5 ? CREAM_DEEP : i % 2 ? "#cbc3b7" : "#b9b0a4";
    ctx.fillRect(-4.4, -4, 9, 8);
    ctx.restore();
  }
  for (const side of [-1, 1])
    for (let z = 0; z < 3; z++) {
      ctx.fillStyle = z % 2 ? "#cbc3b7" : "#b9b0a4";
      ctx.fillRect(side * (MOUTH.half + 4) - 4.4, z * 9.6, 9, 8.6);
    }
  arch(MOUTH.half, MOUTH.high);
  ctx.fillStyle = "#1c1413";
  ctx.fill();
  // Soot over the top of it, and a coping.
  ctx.globalAlpha = 0.35;
  oval(ctx, 0, MOUTH.high + 6, 15, 9, INK);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#6f6a66";
  ctx.fillRect(-51, 63, 102, 8);
  ctx.fillStyle = "#cbc3b7";
  ctx.fillRect(-51, 65, 102, 6);
  ctx.restore();
}

/** Draws only what is out of the tunnel: all that is in front of its mouth, and what can be seen through it. */
function outOfTunnel(ctx: Ctx, map: number, draw: () => void) {
  const { dx, dy } = lineOf(map)!;
  const [ax, ay] = placeOn(map, 0, MOUTH.half);
  const [bx, by] = placeOn(map, 0, -MOUTH.half);
  const far = 1400;
  ctx.save();
  ctx.beginPath();
  for (const [x, y] of [
    [ax, ay],
    [ax, ay - MOUTH.high],
    [bx, by - MOUTH.high],
    [bx - dy * far, by - MOUTH.high + dx * far],
    [bx - dy * far + dx * far, by + dx * far + dy * far],
    [ax + dy * far + dx * far, ay - dx * far + dy * far],
    [ax + dy * far, ay - dx * far],
  ])
    ctx.lineTo(x, y);
  ctx.clip();
  draw();
  ctx.restore();
}

/** How far down the arms are, from 0 to 1, going by when the train is due. They go up again once the last of it is by. */
function shut(g: Game, c: Crossing): number {
  const left = dueAt(g, c.s);
  const since = EVERY - BY - left;
  return since >= 0 && since < SWINGS ? 1 - since / SWINGS : Math.max(0, Math.min(1, (GATES - left) / SWINGS));
}

/** An arm on its post, on the far side of the path, so that it comes down towards whoever is looking. `down` is from 0 to 1. */
function arm(ctx: Ctx, map: number, x: number, y: number, long: number, down: number, lit: boolean) {
  const { dx, dy } = lineOf(map)!;
  // It drops slowly at first, and bounces a little.
  const a = (1 - down * down * (3 - 2 * down)) * 1.42;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const at = (part: number): [number, number] => [x + dx * long * part * cos, y - ARM_UP + dy * long * part * cos - long * part * sin];
  if (down > 0.4) {
    ctx.strokeStyle = "rgba(20,8,2,0.2)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x + dx * long * cos, y + 2 + dy * long * cos);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
  const bar = (from: number, to: number, wide: number, color: string, off = 0) => {
    const [x0, y0] = at(from);
    const [x1, y1] = at(to);
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + off);
    ctx.lineTo(x1, y1 + off);
    ctx.stroke();
  };
  bar(-0.13, 1.01, 7.4, "#5b3a30");
  bar(-0.12, 1, 5.4, CREAM);
  for (let i = 0; i < 4; i++) bar(0.12 + i * 0.24, 0.24 + i * 0.24, 5.4, BARN);
  const [tx, ty] = at(-0.12);
  oval(ctx, tx, ty, 6, 5, "#4a4c52");
  // A little lamp on the end.
  const [ex, ey] = at(0.98);
  if (lit) oval(ctx, ex, ey, 9, 9, "rgba(255,90,60,0.35)");
  oval(ctx, ex, ey, 3.8, 3.8, lit ? "#ff5a3c" : BARN_DEEP);
}

function armPost(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y + 2, 9, 4, "rgba(20,8,2,0.25)");
  ctx.fillStyle = CREAM_DEEP;
  ctx.fillRect(x - 4.5, y - ARM_UP - 5, 9, ARM_UP + 7);
  ctx.fillStyle = CREAM;
  ctx.fillRect(x - 4.5, y - ARM_UP - 5, 5.4, ARM_UP + 7);
  ctx.fillStyle = INK;
  ctx.fillRect(x - 4.5, y - 3, 9, 5);
}

const LIGHTS = [STRAW, CARROT, "#ff4a30"];
/** Three lamps on a post, that come on one after another as the train gets nearer. With the last, it is here. */
function lamps(ctx: Ctx, x: number, y: number, on: number) {
  oval(ctx, x, y + 2, 7, 3.4, "rgba(20,8,2,0.25)");
  ctx.fillStyle = "#4a4c52";
  ctx.fillRect(x - 2.6, y - 28, 5.2, 30);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x - 10.5, y - 80, 21, 55, 9);
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  LIGHTS.forEach((color, i) => {
    const at = y - 69 + i * 16.5;
    const lit = i < on;
    if (lit) {
      ctx.globalAlpha = 0.4;
      oval(ctx, x, at, 13, 13, color);
      ctx.globalAlpha = 1;
    }
    oval(ctx, x, at, 6.8, 6.8, lit ? color : "#5a4a43");
    if (lit) oval(ctx, x - 1.8, at - 2, 2.4, 2, "rgba(255,255,255,0.75)");
  });
}

/** What stands at a crossing. */
function crossingThings(ctx: Ctx, g: Game, c: Crossing): Thing[] {
  const left = dueAt(g, c.s);
  const down = shut(g, c);
  const on = left > LAMPS ? 0 : left > (LAMPS * 2) / 3 ? 1 : left > LAMPS / 3 ? 2 : 3;
  const y = c.y - ABOVE;
  const mid = alongLine(lineOf(g.map)!, levelWith(g.map, y)).x;
  const long = (ABOVE + BELOW) / lineOf(g.map)!.dy;
  return [
    ...[-ASIDE, ASIDE].flatMap((aside): Thing[] => [
      { y, draw: () => armPost(ctx, mid + aside, y) },
      { y: down > 0.3 ? c.y + 6 : y + 0.1, draw: () => arm(ctx, g.map, mid + aside, y, long, down, on > 0) },
    ]),
    // On the right, but for a crossing right by the tunnel, where they would be in front of its mouth.
    { y: y - 2, draw: () => lamps(ctx, mid + (c.s < 160 ? -1 : 1) * (ASIDE + 15), y - 2, on) },
  ];
}

/** Steam, left behind in puffs along the line. */
const PUFF_EVERY = 44;
const PUFF_LASTS = 1.25;
const CHIMNEY = { back: 12, up: 52 };
function steam(ctx: Ctx, map: number, front: number) {
  const from = front - CHIMNEY.back;
  for (let i = Math.max(0, Math.ceil((from - PUFF_LASTS * PACE) / PUFF_EVERY)); i * PUFF_EVERY <= from; i++) {
    const s = i * PUFF_EVERY;
    const age = calm.matches ? 0 : (from - s) / PACE;
    if (calm.matches && from - s >= PUFF_EVERY) continue;
    const part = age / PUFF_LASTS;
    const [x, y] = placeOn(map, s, 0);
    const r = 8 + 14 * Math.sqrt(part);
    const px = x + age * 40 + Math.sin(i * 2.4) * 4;
    const py = y - CHIMNEY.up - 6 - age * 34;
    ctx.globalAlpha = 0.78 * (1 - part) ** 0.8;
    oval(ctx, px + r * 0.3, py + r * 0.35, r * 0.95, r * 0.8, "#d9cfc6");
    oval(ctx, px, py, r, r * 0.86, "#fffaf0");
    oval(ctx, px - r * 0.7, py + r * 0.3, r * 0.6, r * 0.52, "#fffaf0");
  }
  ctx.globalAlpha = 1;
}

/** Stoker's handcar goes on without him once he is off it. It is only for show, so a game says nothing of it: this is where it was when he was last seen on it. */
let left: { game: Game; tick: number; s: number } | null = null;
const COASTS = 150;

/** The train, a handcar, and what stands at the crossings, for `drawEverybody` to put among the rest: how far down the yard each is, and how to draw it. */
export function railwayThings(ctx: Ctx, g: Game, show: Show): Thing[] {
  const { map } = g;
  const line = lineOf(map);
  if (!line) return [];
  const things = crossingsOf(map).flatMap((c) => crossingThings(ctx, g, c));
  const front = frontOf(g);
  if (front !== null) {
    let to = front;
    for (const [i, v] of VEHICLES.entries()) {
      const from = to - v.long;
      if (to > 0 && from < line.long + 60) {
        const at = placeOn(map, from, 0);
        const middle = placeOn(map, from + v.long / 2, 0)[1];
        const draw = () => show(i, at[0], at[1], front);
        things.push({ y: middle, draw: from < 0 ? () => outOfTunnel(ctx, map, draw) : draw });
      }
      to = from - v.gap;
    }
    things.push({ y: 5000, draw: () => steam(ctx, map, front) });
  }
  const rider = g.raiders.find(isRiding);
  if (rider) left = { game: g, tick: g.tick, s: fromLine(line, rider).s };
  else if (left && left.game === g && g.tick >= left.tick && front === null) {
    const s = left.s + ((g.tick - left.tick) / HZ) * COASTS;
    const [x, y] = placeOn(map, s, 0);
    if (s < line.long + 60) things.push({ y, draw: () => paintHandcar(ctx, line, x, y, s) });
  }
  return things;
}

/** Stoker on his handcar, working the handle, which counts as winding himself up. `him` draws him like any raider. */
export function drawRider(ctx: Ctx, g: Game, r: Raider, him: (as: Raider) => void) {
  const line = lineOf(g.map)!;
  const { s } = fromLine(line, r);
  outOfTunnel(ctx, g.map, () => {
    paintHandcar(ctx, line, r.x, r.y, s, "back");
    him({ ...r, y: r.y - 15, windup: 36 + Math.sin(s * 0.075) * 30 });
    paintHandcar(ctx, line, r.x, r.y, s, "front");
  });
}

/** While he is on his way, a red ring round the crossing he is going to get off at. */
export function drawStop(ctx: Ctx, g: Game, tick: number) {
  const stop = stopOf(g.map);
  if (!stop || !g.raiders.some((r) => r.kind === "stoker" && r.off)) return;
  ctx.strokeStyle = "rgba(181,57,44,0.85)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(stop.x, stop.y, 46 + (calm.matches ? 0 : Math.sin(tick * 0.15) * 3), 0, Math.PI * 2);
  ctx.stroke();
}

/** The railway for a picture of the yard, with a train just past the middle crossing. */
export function paintRailway(ctx: Ctx, map: number) {
  const line = lineOf(map);
  if (!line) return;
  const front = line.long * 0.62;
  const g = { map, train: DUE + (front / PACE) * HZ, tick: 0, raiders: [] } as unknown as Game;
  for (const thing of railwayThings(ctx, g, (i, x, y) => paintVehicle(ctx, i, line, x, y)).sort((a, b) => a.y - b.y)) thing.draw();
}
