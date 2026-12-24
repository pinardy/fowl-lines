import type { ChickenDef, Palette, Rank } from "../game/types";
import { CREAM, INK, STRAW } from "../palette";
import { RIGS, drawRosette, leg, mixHex, shadesOf, type Pose } from "./chicken";
import { oval } from "./things";

// The two who are not chickens, on the same rig and out of the same flat shapes. A goose is mostly neck, and an owl
// is mostly face. Mabel is white, so she has a grey edge all round, or she would be lost on a pale path.

type Ctx = CanvasRenderingContext2D;

const EDGE = "#7d8892";
const WEB = [-0.5, 0, 0.5];

/** A webbed foot, over the end of a leg. */
function web(ctx: Ctx, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (y > -1.5) {
    ctx.moveTo(x - 3, y - 2.5);
    ctx.lineTo(x + 11, y + 1.5);
    ctx.lineTo(x - 5, y + 1.5);
  } else {
    ctx.moveTo(x, y - 2);
    for (const a of WEB) ctx.lineTo(x - 9 * Math.cos(a), y + 3 + 9 * Math.sin(a));
  }
  ctx.closePath();
  ctx.fill();
}

function gooseEye(ctx: Ctx, kind: Pose["eye"], c: Palette) {
  ctx.strokeStyle = c.eye;
  ctx.lineWidth = 1.9;
  if (kind === "open" || kind === "angry") {
    oval(ctx, 2.5, -2, 2.5, 2.7, c.eye);
    oval(ctx, 3.3, -2.9, 0.9, 0.9, "#ffffff");
    if (kind === "open") return;
    ctx.beginPath();
    ctx.moveTo(-2.5, -7.4);
    ctx.lineTo(6.5, -4.6);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  if (kind === "hurt") {
    ctx.moveTo(0, -4.5);
    ctx.lineTo(4.4, -2);
    ctx.lineTo(0, 0.5);
  } else {
    const bow = kind === "closed" ? 2.6 : -3.4;
    ctx.moveTo(-0.6, -1.8);
    ctx.quadraticCurveTo(2.5, -1.8 + bow, 5.6, -1.8);
  }
  ctx.stroke();
}

/** A goose on the origin, facing right. */
export function drawGoose(ctx: Ctx, def: ChickenDef, p: Pose, palette?: Palette, rosette: Rank = 0) {
  const r = RIGS.goose;
  const c = palette ?? def.colors;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const hipY = -(r.hipY + p.by);
  const far = shadesOf(c).leg;
  leg(ctx, r, far, p.bx - r.hipDX * 0.8, hipY, -r.hipDX + p.f2x, -p.f2y);
  web(ctx, -r.hipDX + p.f2x, -p.f2y, far);
  leg(ctx, r, c.leg, p.bx + r.hipDX * 0.8, hipY, r.hipDX + p.f1x, -p.f1y);
  web(ctx, r.hipDX + p.f1x, -p.f1y, c.leg);

  ctx.translate(p.bx, hipY);
  ctx.rotate(p.rot);
  ctx.scale(p.sx, p.sy);
  const by = -r.bodyUp;
  const len = r.wing * p.wingExt;
  const wing = (dx: number, turn: number, fill: string) => {
    ctx.save();
    ctx.translate(r.rx * 0.18 + dx, by - r.ry * 0.12);
    ctx.rotate(turn);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(6, -6);
    ctx.quadraticCurveTo(-len * 0.45, -17, -len * 1.12, -3);
    // Three long feathers at the end of it.
    ctx.lineTo(-len * 0.88, 2);
    ctx.lineTo(-len * 0.96, 7);
    ctx.lineTo(-len * 0.7, 8);
    ctx.lineTo(-len * 0.72, 13);
    ctx.quadraticCurveTo(-len * 0.2, 17, 6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = mixHex(c.wing, "#ffffff", 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.12, 7);
    ctx.quadraticCurveTo(-len * 0.4, 6, -len * 0.6, 1);
    ctx.stroke();
    ctx.restore();
  };
  // The far wing only shows when they are up.
  if (p.wing > 0.3) wing(8, p.wing + 0.35, mixHex(c.wing, INK, 0.18));

  const hx = r.headX + p.hx;
  const hy = by - r.headUp - p.hy;
  const neck = () => {
    ctx.beginPath();
    ctx.moveTo(r.rx * 0.52, by + 2);
    // Out over her chest and then up: a crook when she stands, and nearly straight when she goes for somebody.
    ctx.bezierCurveTo(r.rx * 1.12, by - 12, hx - 13 + Math.min(10, Math.max(0, -p.hy) * 0.3), hy + 24 - Math.max(0, -p.hy) * 0.4, hx, hy);
    ctx.stroke();
  };
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(r.rx * 0.98, by - 2);
    ctx.bezierCurveTo(r.rx * 0.95, by + r.ry * 1.25, -r.rx * 0.55, by + r.ry * 1.3, -r.rx * 0.95, by - 2);
    // Up to a point: her tail.
    ctx.lineTo(-r.rx * 1.38 - p.tail * 6, by - r.ry * 0.78 - p.tail * 12);
    ctx.bezierCurveTo(-r.rx * 0.5, by - r.ry * 0.86, r.rx * 0.75, by - r.ry * 1.25, r.rx * 0.98, by - 2);
    ctx.closePath();
  };
  // Once a size bigger for the edge, and then again.
  const edge = palette ? c.wing : EDGE;
  ctx.strokeStyle = edge;
  ctx.fillStyle = edge;
  ctx.lineWidth = 5.5;
  body();
  ctx.stroke();
  ctx.lineWidth = 19;
  neck();
  oval(ctx, hx, hy, r.headR + 2.7, r.headR * 0.92 + 2.7, edge);
  ctx.strokeStyle = c.body;
  ctx.fillStyle = c.body;
  body();
  ctx.fill();
  ctx.lineWidth = 13.5;
  neck();
  oval(ctx, r.rx * 0.02, by + r.ry * 0.62, r.rx * 0.62, r.ry * 0.34, c.belly);

  // Her head: a grey cap, a flat bill that parts, and an eye.
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.hrot);
  const gape = p.beak * 7;
  const bill = (y: number, tip: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(r.headR * 0.5, y - 3.8);
    ctx.quadraticCurveTo(r.headR + 6, y - 2.6 + dy * 0.5, tip, y + dy);
    ctx.quadraticCurveTo(tip + 1, y + 4 + dy, tip - 5, y + 3.6 + dy);
    ctx.lineTo(r.headR * 0.5, y + 3.8);
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = mixHex(c.beak, INK, 0.2);
  bill(4.8, r.headR + 15, gape);
  oval(ctx, 0, 0, r.headR, r.headR * 0.92, c.body);
  ctx.fillStyle = c.comb;
  ctx.beginPath();
  ctx.ellipse(-0.6, -0.8, r.headR, r.headR * 0.92, 0, Math.PI * 0.86, Math.PI * 1.76);
  ctx.quadraticCurveTo(0, -5, -r.headR * 0.93, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.beak;
  bill(1.8, r.headR + 17, -gape * 0.4);
  gooseEye(ctx, p.eye, c);
  ctx.restore();

  wing(0, p.wing + 0.28, c.wing);
  if (rosette) drawRosette(ctx, r.rx * 0.66, by - 1, rosette);
  ctx.restore();
}

const TUFTS = [-1, 1];

function face(ctx: Ctx, p: Pose, c: Palette, R: number) {
  // The two halves of the disc, turned a little the way she is facing.
  const pale = mixHex(c.belly, "#ffffff", 0.35);
  const rim = mixHex(c.wing, INK, 0.25);
  ctx.fillStyle = c.comb;
  for (const s of TUFTS) {
    ctx.beginPath();
    ctx.moveTo(s * R * 0.2, -R * 0.82);
    ctx.lineTo(s * R * 0.92, -R * 1.42);
    ctx.lineTo(s * R * 0.95, -R * 0.36);
    ctx.closePath();
    ctx.fill();
  }
  oval(ctx, 0, 0, R * 1.08, R * 0.98, c.body);
  const turn = 2.5;
  for (const s of TUFTS) oval(ctx, turn + s * R * 0.43, R * 0.06, R * 0.56, R * 0.66, rim, s * -0.15);
  for (const s of TUFTS) oval(ctx, turn + s * R * 0.42, R * 0.07, R * 0.48, R * 0.58, pale, s * -0.15);
  for (const s of TUFTS) {
    const x = turn + s * R * 0.4;
    const y = R * 0.02;
    ctx.strokeStyle = c.eye;
    ctx.lineWidth = 2.4;
    if (p.eye === "open" || p.eye === "angry") {
      oval(ctx, x, y, R * 0.34, R * 0.34, STRAW);
      oval(ctx, x + 0.8, y, R * 0.2, R * 0.21, c.eye);
      oval(ctx, x + 2.4, y - 2.2, 1.6, 1.6, "#ffffff");
      if (p.eye === "angry") {
        // A lid drawn down towards the beak.
        ctx.strokeStyle = rim;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(x + s * R * 0.4, y - R * 0.42);
        ctx.lineTo(x - s * R * 0.3, y - R * 0.18);
        ctx.stroke();
      }
      continue;
    }
    ctx.beginPath();
    if (p.eye === "hurt") {
      ctx.moveTo(x + s * 4.5, y - 4);
      ctx.lineTo(x - s * 3, y);
      ctx.lineTo(x + s * 4.5, y + 4);
    } else {
      const bow = p.eye === "closed" ? 5 : -6;
      ctx.moveTo(x - 5.5, y);
      ctx.quadraticCurveTo(x, y + bow, x + 5.5, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = c.beak;
  ctx.beginPath();
  ctx.moveTo(turn - 4.2, R * 0.16);
  ctx.lineTo(turn + 4.2, R * 0.16);
  ctx.lineTo(turn + 0.8, R * (0.56 + p.beak * 0.14));
  ctx.closePath();
  ctx.fill();
}

const BARS = [
  [-7, 4],
  [6, 4],
  [-1, 11],
  [12, 11],
  [-13, 11],
  [6, 18],
  [-7, 18],
];

/** An owl on the origin, facing right as far as an owl faces anywhere. With `p.air` she is flying: it says how far up her wings are, from -1 to 1. */
export function drawOwl(ctx: Ctx, def: ChickenDef, p: Pose, palette?: Palette, rosette: Rank = 0) {
  const r = RIGS.owl;
  const c = palette ?? def.colors;
  const flying = p.air !== undefined;
  const dark = mixHex(c.wing, INK, 0.2);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const hipY = -(r.hipY + p.by);
  ctx.save();
  ctx.translate(p.bx, hipY);
  ctx.rotate(p.rot);
  ctx.scale(p.sx, p.sy);
  const by = -r.bodyUp;
  if (flying) for (const s of TUFTS) spread(ctx, s, by - 6, p.air!, s < 0 ? dark : c.wing, mixHex(c.wing, c.belly, 0.4));
  // Her tail, straight down.
  ctx.fillStyle = c.tail;
  ctx.beginPath();
  ctx.moveTo(-r.rx * 0.5, by + r.ry * 0.4);
  ctx.lineTo(-r.rx * 0.62, r.hipY + (flying ? 4 : 6));
  ctx.lineTo(-r.rx * 0.02, r.hipY + (flying ? 6 : 8));
  ctx.lineTo(r.rx * 0.3, by + r.ry * 0.6);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0, by, r.rx, r.ry, c.body);
  oval(ctx, 2.5, by + r.ry * 0.26, r.rx * 0.72, r.ry * 0.68, c.belly);
  ctx.strokeStyle = c.body;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (const [x, y] of BARS) {
    ctx.moveTo(x - 3, by + y - 2);
    ctx.lineTo(x, by + y + 1.5);
    ctx.lineTo(x + 3, by + y - 2);
  }
  ctx.stroke();
  ctx.restore();

  // Feet: round whatever she is standing on, or held out in front.
  ctx.strokeStyle = c.leg;
  ctx.lineWidth = r.legW;
  ctx.beginPath();
  for (const s of TUFTS) {
    const x = s * r.hipDX + (s > 0 ? p.f1x : p.f2x);
    const y = flying ? hipY + 9 : -(s > 0 ? p.f1y : p.f2y);
    if (flying) {
      ctx.moveTo(p.bx + s * r.hipDX, hipY);
      ctx.lineTo(x + 2, y);
    }
    for (const t of [-4.5, 0, 4.5]) {
      ctx.moveTo(x + t * 0.5, y - 2);
      ctx.lineTo(x + t + 1, y + (flying ? 5 : 2));
    }
  }
  ctx.stroke();

  ctx.translate(p.bx, hipY);
  ctx.rotate(p.rot);
  ctx.scale(p.sx, p.sy);
  if (!flying) {
    // Wings folded down her sides, or lifted.
    for (const s of TUFTS) {
      ctx.save();
      ctx.translate(s * r.rx * 0.78, by - r.ry * 0.42);
      ctx.rotate(-s * (p.wing + 0.4) * 0.95);
      ctx.scale(s, p.wingExt);
      ctx.fillStyle = s < 0 ? dark : c.wing;
      ctx.beginPath();
      ctx.moveTo(-7, -6);
      ctx.quadraticCurveTo(13, -4, 10, r.wing * 0.62);
      ctx.quadraticCurveTo(6, r.wing * 1.05, -3, r.wing * 1.24);
      ctx.quadraticCurveTo(-9, r.wing * 0.6, -7, -6);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(r.headX + p.hx, by - r.headUp - p.hy);
  ctx.rotate(p.hrot);
  face(ctx, p, c, r.headR);
  ctx.restore();
  if (rosette) drawRosette(ctx, r.rx * 0.56, by + 5, rosette);
  ctx.restore();
}

/** One wing out to the side. `up` is 1 at the top of a beat and -1 at the bottom. */
function spread(ctx: Ctx, side: number, y: number, up: number, fill: string, bar: string) {
  ctx.save();
  ctx.translate(side * 13, y);
  ctx.scale(side, 1);
  ctx.rotate(-up * 0.62 - 0.05);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-8, -11);
  ctx.quadraticCurveTo(24, -24, 57, -9);
  // Fingers.
  ctx.lineTo(50, -2);
  ctx.lineTo(56, 5);
  ctx.lineTo(44, 7);
  ctx.lineTo(47, 15);
  ctx.lineTo(33, 14);
  ctx.lineTo(33, 21);
  ctx.quadraticCurveTo(10, 22, -8, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = bar;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6, 6);
  ctx.quadraticCurveTo(24, 8, 40, -1);
  ctx.stroke();
  ctx.restore();
}

/** Mabel's nest. The back of it goes behind her and the front over her feet. */
export function drawNest(ctx: Ctx, half: "back" | "front", egg: boolean) {
  const [a, b] = half === "back" ? [Math.PI, Math.PI * 2] : [0, Math.PI];
  if (half === "back") {
    oval(ctx, 0, 3, 27, 9, "rgba(20,8,2,0.22)");
    oval(ctx, 0, 0, 22, 7, "#8a6424");
  }
  ctx.lineCap = "round";
  for (const [w, colour, dy] of [
    [6.5, "#a87d27", 1],
    [3.4, "#e2bb58", -0.6],
  ] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(0, dy, 22, 7, 0, a, b);
    ctx.stroke();
  }
  ctx.strokeStyle = "#e2bb58";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const [x, y, dx, dy] of half === "back" ? [[-20, -3, -6, -4], [17, -5, 6, -4]] : [[-15, 6, -7, 3], [4, 8, 6, 3], [18, 4, 7, 1]]) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
  }
  ctx.stroke();
  if (egg && half === "back") oval(ctx, 1, -4, 6.6, 8, CREAM);
}

/** Olive's post, with the top of it `high` above the ground. */
export function drawPost(ctx: Ctx, high: number) {
  oval(ctx, 2, 2, 17, 5.5, "rgba(20,8,2,0.24)");
  ctx.fillStyle = "#7b5535";
  ctx.fillRect(-6, -high, 12, high + 2);
  oval(ctx, 0, 2, 6, 2.2, "#7b5535");
  ctx.fillStyle = "#93683f";
  ctx.fillRect(-6, -high, 4, high + 1);
  ctx.fillStyle = "#5f3f26";
  ctx.beginPath();
  ctx.roundRect(-15, -high - 1, 30, 6, 3);
  ctx.fill();
  ctx.fillStyle = "#a97c4c";
  ctx.beginPath();
  ctx.roundRect(-15, -high - 1, 30, 3, 1.5);
  ctx.fill();
}

const FUZZ = { body: "#f3d982", wing: "#dcb850", bill: "#ef8a2f", edge: "#a98a3a" };

/** A gosling, on the origin and facing right. `stride` moves its feet, and `low` puts its head down to somebody's ankle. */
export function drawGosling(ctx: Ctx, stride: number, low: boolean) {
  ctx.lineCap = "round";
  ctx.strokeStyle = FUZZ.bill;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const s of TUFTS) {
    ctx.moveTo(s * 2.5, -6);
    ctx.lineTo(s * 2.5 + Math.sin(stride + (s > 0 ? Math.PI : 0)) * 3.5, 0);
  }
  ctx.stroke();
  const [hx, hy] = low ? [13, -11] : [8, -20];
  for (const [grow, colour] of [
    [1.3, FUZZ.edge],
    [0, FUZZ.body],
  ] as const) {
    oval(ctx, 0, -10, 10 + grow, 7 + grow, colour);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 6 + grow * 2;
    ctx.beginPath();
    ctx.moveTo(5, -11);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    oval(ctx, hx, hy, 5.4 + grow, 5 + grow, colour);
  }
  oval(ctx, -2, -10, 6, 3.6, FUZZ.wing, 0.2);
  ctx.fillStyle = FUZZ.bill;
  ctx.beginPath();
  ctx.moveTo(hx + 4, hy - 2);
  ctx.lineTo(hx + 11, hy + 1);
  ctx.lineTo(hx + 4, hy + 3);
  ctx.closePath();
  ctx.fill();
  oval(ctx, hx + 1.5, hy - 1, 1.3, 1.3, INK);
}
