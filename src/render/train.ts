import { type Line, lineOf } from "../game/railway";
import { BARN, BARN_DEEP, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../palette";
import { type Sprite, findSprite, makeSprite } from "./sprites";
import { oval } from "./things";

// The train, and Stoker's handcar. Each is made of blocks, seen from above and a little in front like the rest of the
// yard: what is on the ground is where it is, and what is higher up is drawn that much further up. So there are three
// sides to a block: its top, the side nearest us and its front. Each of those is painted flat, in its own units.

type Ctx = CanvasRenderingContext2D;

/** Paints things that stand on the line, with the back of them at the origin. */
class Bench {
  constructor(
    readonly ctx: Ctx,
    readonly line: Pick<Line, "dx" | "dy">,
  ) {}

  /** Where a place is, from how far along, across and up it is. */
  at(s: number, w: number, z: number): [number, number] {
    const { dx, dy } = this.line;
    return [dx * s + dy * w, dy * s - dx * w - z];
  }

  private plane(a: number, b: number, c: number, d: number, [x, y]: [number, number], paint: (ctx: Ctx) => void) {
    this.ctx.save();
    this.ctx.transform(a, b, c, d, x, y);
    paint(this.ctx);
    this.ctx.restore();
  }

  /** The side nearest us: along, and up. */
  side(w: number, paint: (ctx: Ctx) => void) {
    this.plane(this.line.dx, this.line.dy, 0, -1, this.at(0, w, 0), paint);
  }

  /** The front: across, and up. */
  front(s: number, paint: (ctx: Ctx) => void) {
    this.plane(this.line.dy, -this.line.dx, 0, -1, this.at(s, 0, 0), paint);
  }

  /** The top: along, and across. */
  top(z: number, paint: (ctx: Ctx) => void) {
    const { dx, dy } = this.line;
    this.plane(dx, dy, dy, -dx, this.at(0, 0, z), paint);
  }

  block(s0: number, s1: number, half: number, z0: number, z1: number, top: string, side: string, front: string) {
    this.side(half, (c) => box(c, side, s0, z0, s1 - s0, z1 - z0));
    this.front(s1, (c) => box(c, front, -half, z0, half * 2, z1 - z0));
    this.top(z1, (c) => box(c, top, s0, -half, s1 - s0, half * 2));
  }

  /** Something the same all the way along, whatever it looks like end on. */
  sweep(s0: number, s1: number, fill: string, trace: (ctx: Ctx) => void) {
    for (let s = s0; s < s1 + 1; s += 1.2)
      this.front(Math.min(s, s1), (c) => {
        c.fillStyle = fill;
        c.beginPath();
        trace(c);
        c.fill();
      });
  }

  wheel(s: number, w: number, r: number, turn: number, tyre: string, hub: string) {
    this.side(w, (c) => {
      disc(c, s, r, r, tyre);
      disc(c, s, r, r * 0.74, hub);
      c.strokeStyle = tyre;
      c.lineWidth = 1.3;
      c.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = turn + (i * Math.PI) / 3;
        c.moveTo(s - Math.cos(a) * r * 0.74, r - Math.sin(a) * r * 0.74);
        c.lineTo(s + Math.cos(a) * r * 0.74, r + Math.sin(a) * r * 0.74);
      }
      c.stroke();
      disc(c, s, r, r * 0.24, tyre);
    });
  }

  shadow(s0: number, s1: number, half: number) {
    this.top(0, (c) => box(c, "rgba(20,8,2,0.28)", s0 - 2, -half, s1 - s0 + 5, half * 2 + 7));
  }
}

function box(c: Ctx, fill: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}
function disc(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

const IRON = "#3b3a40";
const IRON_LIT = "#5b5c64";
const WOOD = "#9a6838";
const WOOD_LIT = "#c08a50";
const WOOD_DEEP = "#754a26";
const TIN = "#aab4bb";
const TIN_LIT = "#dbe3e7";
const TIN_DEEP = "#7e8990";

/** The wheels and the iron under anything on the line. */
function chassis(b: Bench, long: number, turn: number, wheels: readonly number[], r = 7) {
  b.shadow(0, long, 17);
  b.block(1, long - 1, 14, 7, 12, IRON, "#2a2629", IRON);
  for (const s of wheels) b.wheel(s, 15, r, turn, "#2a2629", "#8d6f63");
  // Buffers.
  for (const w of [-10, 10]) b.front(long + 1.5, (c) => disc(c, w, 10, 3.2, IRON_LIT));
}

function engine(b: Bench, turn: number) {
  const { ctx } = b;
  b.shadow(0, 80, 18);
  b.block(2, 78, 13, 8, 14, IRON, "#2a2629", BARN);
  for (const s of [20, 38, 56]) b.wheel(s, 15.5, 9.5, turn, "#241f22", BARN);
  // The rod that joins them goes round with them.
  b.side(17, (c) => {
    const [ox, oy] = [Math.cos(turn) * 5, Math.sin(turn) * 5];
    c.strokeStyle = TIN_DEEP;
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(20 + ox, 9.5 + oy);
    c.lineTo(56 + ox, 9.5 + oy);
    c.stroke();
    c.strokeStyle = TIN_LIT;
    c.lineWidth = 1.4;
    c.stroke();
    for (const s of [20, 38, 56]) disc(c, s + ox, 9.5 + oy, 2.2, STRAW);
  });
  // Footplate, and the cab with nobody we know in it.
  b.block(0, 76, 17, 16, 19, BARN_DEEP, "#5e1f19", BARN_DEEP);
  b.block(1, 27, 16.5, 19, 46, BARN, BARN, "#8f2d23");
  b.side(16.5, (c) => {
    box(c, "#5e1f19", 6, 29, 16, 14);
    box(c, "#ffd98a", 7.6, 30.4, 12.8, 11.2);
    box(c, "#5e1f19", 13.4, 30.4, 1.4, 11.2);
    c.strokeStyle = STRAW;
    c.lineWidth = 1.2;
    c.strokeRect(3, 21, 21.5, 6);
  });
  b.block(-1.5, 30, 18.5, 46, 49.5, IRON_LIT, "#2a2629", IRON);
  b.top(49.5, (c) => box(c, "#747680", 2, -13, 25, 12));
  // The boiler, lit from above.
  const round = (r: number, w = 0, z = 0) => (c: Ctx) => c.arc(w, 31 + z, r, 0, Math.PI * 2);
  b.sweep(27, 63, BARN_DEEP, round(13));
  b.sweep(27, 63, BARN, round(11.4, -1, 1.6));
  b.sweep(27, 63, "#d2563f", round(5, -4, 6.6));
  for (const s of [35, 50, 62]) {
    b.sweep(s, s + 1.6, STRAW_DEEP, round(13.4));
    b.sweep(s, s + 1.2, STRAW, round(12, -1, 1.6));
  }
  // The dome.
  const [mx, my] = b.at(43, -1, 42);
  oval(ctx, mx, my + 2, 7.4, 4.4, STRAW_DEEP);
  ctx.fillStyle = STRAW;
  ctx.beginPath();
  ctx.moveTo(mx - 6, my + 1);
  ctx.quadraticCurveTo(mx - 6, my - 10, mx, my - 10);
  ctx.quadraticCurveTo(mx + 6, my - 10, mx + 6, my + 1);
  ctx.closePath();
  ctx.fill();
  oval(ctx, mx - 2, my - 5, 1.6, 3.2, "#fff0b8", 0.2);
  // The smokebox and its door.
  b.sweep(64, 76, "#241f22", round(13));
  b.sweep(64, 75, IRON, round(10.8, -1.4, 1.8));
  b.front(76.6, (c) => {
    disc(c, 0, 31, 13, IRON);
    disc(c, 0, 31, 10.4, "#4e4d55");
    c.strokeStyle = TIN;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-9, 34.6);
    c.lineTo(5, 33);
    c.moveTo(-9, 27);
    c.lineTo(5, 29);
    c.stroke();
    disc(c, 1, 31, 2.6, STRAW);
  });
  // The chimney, with a brass lip.
  const [cx, cy] = b.at(69, -1, 42);
  ctx.fillStyle = "#241f22";
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy + 2);
  ctx.lineTo(cx - 6.6, cy - 13);
  ctx.lineTo(cx + 6.6, cy - 13);
  ctx.lineTo(cx + 5, cy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = IRON_LIT;
  ctx.fillRect(cx - 4, cy - 12, 3, 13);
  oval(ctx, cx, cy - 12, 8.4, 4.2, STRAW_DEEP);
  oval(ctx, cx, cy - 13.4, 8.4, 4.2, STRAW);
  oval(ctx, cx, cy - 13.4, 5.4, 2.5, "#1c1413");
  // The buffer beam, the buffers, a coupling and a lamp.
  b.block(76, 79, 17, 9, 19, BARN, BARN_DEEP, "#d2402f");
  b.front(79.2, (c) => {
    box(c, CREAM, -17, 9, 34, 1.8);
    box(c, CREAM, -17, 17.2, 34, 1.8);
  });
  for (const w of [-11, 11]) {
    b.sweep(79, 84, IRON, (c) => c.arc(w, 14, 2.4, 0, Math.PI * 2));
    b.front(84.4, (c) => {
      disc(c, w, 14, 5, "#2a2629");
      disc(c, w - 0.6, 14.6, 3.8, TIN);
    });
  }
  b.front(79.6, (c) => {
    disc(c, 0, 22, 7.6, "rgba(255,226,140,0.35)");
    disc(c, 0, 22, 4.6, INK);
    disc(c, 0, 22, 3.6, "#fff0b8");
  });
}

/** A milk churn, standing up. */
function churn(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y, 6.4, 3.2, TIN_DEEP);
  ctx.fillStyle = TIN;
  ctx.fillRect(x - 6.4, y - 13, 12.8, 13);
  ctx.fillStyle = TIN_LIT;
  ctx.fillRect(x - 4.8, y - 13, 3.4, 13.6);
  ctx.fillStyle = TIN_DEEP;
  ctx.fillRect(x + 3.6, y - 13, 2.8, 13);
  oval(ctx, x, y - 13, 6.4, 3, TIN);
  ctx.fillStyle = TIN;
  ctx.fillRect(x - 3.8, y - 18, 7.6, 5);
  ctx.fillStyle = TIN_LIT;
  ctx.fillRect(x - 3, y - 18, 2.2, 5);
  oval(ctx, x, y - 18, 5.4, 2.6, TIN_DEEP);
  oval(ctx, x - 0.3, y - 19, 5, 2.3, TIN_LIT);
}

function churns(b: Bench, turn: number) {
  chassis(b, 62, turn, [13, 49]);
  b.block(0, 62, 17, 12, 16, WOOD_LIT, WOOD_DEEP, WOOD);
  b.top(16, (c) => {
    for (let s = 9; s < 62; s += 9) box(c, WOOD, s, -17, 1.2, 34);
  });
  // The far side first, then the churns from the back to the front, then the near side.
  b.side(-16.5, (c) => box(c, WOOD_DEEP, 0, 16, 62, 7));
  for (let i = 0; i < 4; i++)
    for (const w of [-8, 7.4]) {
      const [x, y] = b.at(8.5 + i * 14.6, w, 16);
      churn(b.ctx, x, y);
    }
  b.side(17, (c) => {
    box(c, WOOD, 0, 12, 62, 11);
    box(c, WOOD_LIT, 0, 20.4, 62, 2.6);
    for (const s of [1, 20, 40, 58]) box(c, WOOD_DEEP, s, 11, 2.6, 13);
  });
  b.front(62, (c) => {
    box(c, WOOD_DEEP, -17, 12, 34, 10);
    box(c, WOOD, -17, 19.4, 34, 2.6);
  });
}

function hay(b: Bench, turn: number) {
  chassis(b, 62, turn, [13, 49]);
  b.block(0, 62, 17, 12, 21, WOOD_LIT, WOOD, WOOD_DEEP);
  b.side(17, (c) => {
    box(c, WOOD_DEEP, 0, 16, 62, 1.3);
    for (const s of [1, 20, 40, 58]) box(c, WOOD_DEEP, s, 12, 2.6, 10);
  });
  // A heap of it, rounded off at both ends.
  for (const [fill, rx, high, w, z] of [
    [STRAW_DEEP, 19, 25, 0, 0],
    ["#e2b954", 17, 22.5, -1.4, 2],
    ["#f3d27a", 12, 16.5, -3.4, 7.4],
  ] as const)
    for (let s = 2; s <= 60; s += 1.4) {
      const end = Math.min(1, 0.72 + Math.min(s - 2, 60 - s) / 30);
      b.front(s, (c) => {
        c.fillStyle = fill;
        c.beginPath();
        c.ellipse(w, 20 + z, rx * end, high * end, 0, 0, Math.PI);
        c.fill();
      });
    }
  // Stalks, always the same ones, and two ropes over it.
  let seed = 41;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  b.ctx.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const a = 0.25 + rnd() * 2.5;
    const [x, y] = b.at(6 + rnd() * 50, Math.cos(a) * 15, 21 + Math.sin(a) * 20);
    b.ctx.strokeStyle = ["#fbe7a8", "#a87c1f", STRAW][i % 3];
    b.ctx.lineWidth = 1.2;
    b.ctx.beginPath();
    b.ctx.moveTo(x, y);
    b.ctx.lineTo(x + (rnd() - 0.5) * 9, y + (rnd() - 0.5) * 7);
    b.ctx.stroke();
  }
  for (const s of [18, 43])
    b.front(s, (c) => {
      c.strokeStyle = "#8a5a22";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(-0.6, 21, 18.6, 24.6, 0, 0, Math.PI);
      c.stroke();
    });
}

/** The van at the back, with a stove in it for whoever sees to the brake. */
function van(b: Bench, turn: number) {
  chassis(b, 62, turn, [13, 49]);
  b.block(0, 62, 16.5, 12, 42, LEAF, LEAF, "#24735a");
  b.side(16.5, (c) => {
    for (let s = 6; s < 62; s += 7) box(c, "#24735a", s, 13, 1, 28);
    box(c, CREAM_DEEP, 0, 12, 62, 2.4);
    for (const s of [9, 40]) {
      box(c, CREAM, s, 25, 14, 13);
      box(c, "#ffd98a", s + 2, 27, 10, 9);
      box(c, CREAM, s + 6.4, 27, 1.4, 9);
    }
    box(c, "#1d5c48", 27, 14, 10, 24);
    disc(c, 34.6, 25, 1.1, STRAW);
  });
  b.front(62, (c) => {
    for (const w of [-11, 2]) {
      box(c, CREAM, w, 25, 9.4, 12);
      box(c, "#ffd98a", w + 1.6, 26.6, 6.2, 8.8);
    }
  });
  // A roof with a curve to it.
  const roof = (r: number, w = 0, z = 0) => (c: Ctx) => c.ellipse(w, 41 + z, r, r * 0.42, 0, 0, Math.PI);
  b.sweep(-2, 64, "#5b4a45", roof(19));
  b.sweep(-2, 63, "#7a6660", roof(15, -2, 1.6));
  b.front(64.4, (c) => {
    c.fillStyle = CREAM_DEEP;
    c.beginPath();
    roof(19)(c);
    c.fill();
  });
  const [x, y] = b.at(18, -4, 47);
  b.ctx.fillStyle = INK;
  b.ctx.fillRect(x - 2.4, y - 11, 4.8, 12);
  oval(b.ctx, x, y - 11, 4.4, 2.2, IRON_LIT);
}

/** What the train is made of, from the front: how long each is, and the gap to the next. */
export const VEHICLES: readonly { long: number; gap: number; paint(b: Bench, turn: number): void }[] = [
  { long: 85, gap: 6, paint: engine },
  { long: 63, gap: 5, paint: churns },
  { long: 63, gap: 5, paint: hay },
  { long: 65, gap: 0, paint: van },
];

/** One of them, drawn there and then, with the back of it at a place on the line. */
export function paintVehicle(ctx: Ctx, i: number, line: Line, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  VEHICLES[i].paint(new Bench(ctx, line), 0);
  ctx.restore();
}

/** Pictures of a wheel going round, and how far that takes it. */
const TURNS = 6;
const ROUND = 60;
const TRAIN = 90 << 20;

/** The kept picture of one of them, with its wheels as they are when the front of the train is so far along the line. Its origin is on the line, at the back of it. */
export function vehicleSprite(i: number, map: number, front: number): Sprite {
  const line = lineOf(map)!;
  const { long, paint } = VEHICLES[i];
  // Half a turn of a wheel looks the same as none, but for the rod on the engine.
  const turn = Math.floor((((front % ROUND) + ROUND) % ROUND) / (ROUND / TURNS));
  const key = TRAIN + (map * VEHICLES.length + i) * TURNS + turn;
  const across = 26;
  const [x, y] = [line.dx * long, line.dy * long];
  return (
    findSprite(key) ??
    makeSprite(key, { left: across - Math.min(0, x), right: across + Math.max(0, x), up: 74, down: y + 24 }, (ctx) => paint(new Bench(ctx, line), (-turn / TURNS) * Math.PI * 2))
  );
}

/** Stoker's handcar, with the middle of it at a place: all of it, or what goes behind whoever is standing on it, or in front. */
export function paintHandcar(ctx: Ctx, line: Line, x: number, y: number, s: number, part: "all" | "back" | "front" = "all") {
  const LEN = 70;
  ctx.save();
  ctx.translate(x - (line.dx * LEN) / 2, y - (line.dy * LEN) / 2);
  const b = new Bench(ctx, line);
  if (part !== "front") {
    b.shadow(0, LEN, 17);
    b.block(2, LEN - 2, 13, 6, 10, IRON, "#2a2629", IRON);
    for (const at of [14, LEN - 14]) b.wheel(at, 15, 7, -s / 7, "#2a2629", "#8d6f63");
    b.block(0, LEN, 17, 11, 15, WOOD_LIT, WOOD_DEEP, WOOD);
    b.top(15, (c) => {
      for (let i = 7; i < LEN; i += 7) box(c, WOOD, i, -17, 1.2, 34);
    });
  }
  if (part !== "back") {
    // The handle, see-sawing on its post.
    const rock = Math.sin(s * 0.075) * 9;
    const line_ = (from: [number, number], to: [number, number], wide: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.lineTo(...to);
      ctx.stroke();
    };
    const post = LEN * 0.7;
    line_(b.at(post, -5, 15), b.at(post, 0, 36), 4, IRON);
    line_(b.at(post, 5, 15), b.at(post, 0, 36), 4, IRON_LIT);
    line_(b.at(post - 21, 0, 38 + rock), b.at(post + 21, 0, 38 - rock), 4.6, "#241f22");
    line_(b.at(post - 21, 0, 39 + rock), b.at(post + 21, 0, 39 - rock), 2, TIN_DEEP);
    for (const [at, z] of [
      [post - 21, 38 + rock],
      [post + 21, 38 - rock],
    ]) {
      line_(b.at(at, -11, z), b.at(at, 11, z), 4.4, WOOD_DEEP);
      line_(b.at(at, -11, z + 0.8), b.at(at, 11, z + 0.8), 2, WOOD_LIT);
    }
  }
  ctx.restore();
}
