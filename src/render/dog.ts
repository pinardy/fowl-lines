import { CREAM, INK } from "../palette";
import { oval } from "./things";

// Bramble the sheepdog: black and white, with one ear up and one that never quite made it, white socks, and a red
// neckerchief. Flat ovals like everybody else. She is drawn facing right, with the ground at 0 and the middle of her there too.

type Ctx = CanvasRenderingContext2D;

const COAT = "#2c2832";
const GLOSS = "#454052";
const FAR = "#1c1921";
const WHITE = "#fdf8ec";
const SHADE = "#d8cfc4";
const RED = "#c43d2e";
const RED_DEEP = "#97291f";
const PINK = "#f0818a";
const PINK_DEEP = "#d65c6c";

/** How big she is in the yard. */
export const DOG_SCALE = 1.3;

/**
 * What she can be drawn doing: head on her paws, looking up all ready to go, getting her breath back, running, trotting
 * home, crouched in front of somebody, and wishing she was not in front of him.
 */
export type DogMood = "rests" | "ready" | "pants" | "runs" | "trots" | "crouches" | "cowers";

interface Face {
  x: number;
  y: number;
  turn: number;
  /** How far up her ears are, from flat back at -1 to pricked at 1. */
  ears: number;
  eye: "open" | "shut" | "glad" | "keen" | "wide";
  /** How far open her mouth is, from 0 to 1, and how far her tongue hangs out. */
  mouth?: number;
  tongue?: number;
}

function blob(ctx: Ctx, fill: string, path: (c: Ctx) => void) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  path(ctx);
  ctx.closePath();
  ctx.fill();
}

/** A leg with a white sock, from the body at `x`, `y` to a foot. */
function leg(ctx: Ctx, x: number, y: number, fx: number, fy: number, far: boolean, bend = 0) {
  const mx = (x + fx) / 2 + bend;
  const my = (y + fy) / 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = far ? FAR : COAT;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(mx, my);
  ctx.stroke();
  ctx.strokeStyle = far ? SHADE : WHITE;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(fx, fy - 1.4);
  ctx.stroke();
  oval(ctx, fx + 0.9, fy - 1.3, 2.5, 1.5, far ? SHADE : WHITE);
}

/** Her tail, from its root to its white tip, by way of a bend. */
function tail(ctx: Ctx, x: number, y: number, bx: number, by: number, tx: number, ty: number) {
  const at = (t: number) => ({ x: (1 - t) ** 2 * x + 2 * (1 - t) * t * bx + t * t * tx, y: (1 - t) ** 2 * y + 2 * (1 - t) * t * by + t * t * ty });
  // Thin at the root, bushy in the middle, and white at the end.
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const p = at(t);
    const r = 1.7 + Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.8) * 2.1;
    oval(ctx, p.x, p.y, r, r, t > 0.72 ? WHITE : COAT);
  }
}

function ear(ctx: Ctx, x: number, y: number, up: number, tips: boolean, far: boolean) {
  ctx.save();
  ctx.translate(x, y);
  // Up and a little forward, or laid along her neck.
  ctx.rotate(-1.25 + Math.max(-1, Math.min(1, up)) * 1.05);
  blob(ctx, far ? FAR : COAT, (c) => {
    c.moveTo(-2.6, 1.2);
    c.quadraticCurveTo(-2.4, -4.6, tips ? -0.4 : 0.4, -7);
    c.quadraticCurveTo(2.4, -4.4, 2.6, 0.8);
  });
  if (!far) oval(ctx, 0.1, -2.2, 0.95, 2.2, "#8d6a70");
  // The tip of this one flops over.
  if (tips)
    blob(ctx, far ? GLOSS : GLOSS, (c) => {
      c.moveTo(-1.7, -5);
      c.quadraticCurveTo(0.4, -8.2, 2, -5.4);
      c.quadraticCurveTo(3.4, -3.4, 3.7, -1.4);
      c.quadraticCurveTo(0.8, -2.4, -1.7, -5);
    });
  ctx.restore();
}

function head(ctx: Ctx, { x, y, turn, ears, eye, mouth = 0, tongue = 0 }: Face) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ear(ctx, 0.2, -4.6, ears * 0.95 - 0.05, false, true);
  if (mouth > 0) {
    // The lower jaw goes under everything, with her tongue lolling over the side of it.
    ctx.save();
    ctx.translate(3.4, 2.2);
    ctx.rotate(0.12 + mouth * 0.4);
    oval(ctx, 3.4, 0.6, 4.8, 1.7, SHADE);
    oval(ctx, 3.6, -0.3, 4.2, 1.2, "#8e2f3a");
    ctx.restore();
  }
  oval(ctx, 0, -0.8, 6.9, 6.3, COAT);
  // Muzzle, cheek and the blaze up between her eyes, none of it outside the line of her head.
  oval(ctx, 6.9, 0.9, 5, 2.9, WHITE, 0.1);
  oval(ctx, 2.6, 3, 4.2, 2.5, WHITE, 0.12);
  blob(ctx, WHITE, (c) => {
    c.moveTo(9.8, -1.5);
    c.quadraticCurveTo(6.4, -2.4, 4.4, -5.6);
    c.quadraticCurveTo(3.2, -6.8, 1.8, -6.7);
    c.quadraticCurveTo(4.2, -3.4, 4.6, 0.8);
  });
  oval(ctx, -1.8, -4.6, 2.8, 1.1, GLOSS, -0.5);
  if (tongue > 0) {
    const long = 2.4 + tongue * 5.4;
    ctx.save();
    ctx.translate(6.4, 3.2);
    ctx.rotate(0.12 - turn);
    oval(ctx, 0, long * 0.5, 2, long * 0.62, PINK);
    ctx.strokeStyle = PINK_DEEP;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, 0.4);
    ctx.lineTo(0, long * 0.75);
    ctx.stroke();
    ctx.restore();
  } else {
    // Something of a smile.
    ctx.strokeStyle = "#6b4b4a";
    ctx.lineWidth = 0.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(10.2, 2);
    ctx.quadraticCurveTo(7, 3.7, 4.4, 2);
    ctx.stroke();
  }
  oval(ctx, 11.3, -0.7, 1.75, 1.45, INK);
  oval(ctx, 10.9, -1.2, 0.55, 0.4, "#8d8791");
  // Her eye, on the black side of the blaze.
  if (eye === "shut" || eye === "glad") {
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 1.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (eye === "glad") ctx.arc(1.5, -0.7, 1.9, Math.PI * 1.12, Math.PI * 1.9);
    else ctx.arc(1.5, -2.6, 1.9, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
  } else {
    const wide = eye === "wide" ? 2.6 : 2.15;
    oval(ctx, 1.5, -1.9, wide, wide * (eye === "keen" ? 0.82 : 1), CREAM);
    oval(ctx, 2.1, -1.8, 1.45, 1.55, "#6a3d1c");
    oval(ctx, 2.3, -1.7, 0.85, 1.05, INK);
    oval(ctx, 1.9, -2.4, 0.5, 0.5, "#ffffff");
    if (eye === "keen") {
      ctx.strokeStyle = COAT;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-0.8, -4.6);
      ctx.lineTo(3.9, -3.4);
      ctx.stroke();
    }
  }
  // A white dot of an eyebrow, which does half the talking.
  oval(ctx, 0.9, eye === "wide" ? -5.4 : -4.9, 0.95, 0.7, WHITE, 0.3);
  ear(ctx, -2.9, -4.7, ears * 0.9, true, false);
  ctx.restore();
}

/** Knotted at the back, with a point down her front. */
function kerchief(ctx: Ctx, x: number, y: number, turn: number, flap = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  blob(ctx, RED_DEEP, (c) => {
    c.moveTo(-4.4, -3.4);
    c.lineTo(-9.6, -4.6 + flap);
    c.lineTo(-8, -1.2 + flap);
  });
  blob(ctx, RED, (c) => {
    c.moveTo(-5, -4);
    c.quadraticCurveTo(0.6, -1.2, 5.4, -3.4);
    c.quadraticCurveTo(5, 1.4, 1.8, 6);
    c.quadraticCurveTo(-3, 2.6, -5, -4);
  });
  for (const [dx, dy] of [[-1.6, -0.2], [2.4, -0.6], [1.2, 2.8]]) oval(ctx, dx, dy, 0.75, 0.75, CREAM);
  ctx.restore();
}

/** Lying down like a small sphinx, which goes for all three of the ways she lies. */
function lying(ctx: Ctx, wag: number, breath: number, up: boolean) {
  tail(ctx, -14, -5, -21, -3 - (up ? 5 : 0), -23 - Math.abs(wag) * 1.5, (up ? -9 : -3) - wag * (up ? 5 : 1.6));
  // Haunch, back, and the white of her chest.
  oval(ctx, -1.6, -6.8 - breath * 0.5, 13.6, 6.8 + breath * 0.5, COAT);
  oval(ctx, -3, -10.4 - breath, 8.4, 2.2, GLOSS, -0.05);
  oval(ctx, -9.6, -5.6, 6.4, 5.8, COAT);
  ctx.strokeStyle = GLOSS;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(-9.4, -5, 5.4, Math.PI * 1.35, Math.PI * 2.1);
  ctx.stroke();
  oval(ctx, -5, -1.5, 5, 1.7, WHITE);
  oval(ctx, 8.6, -6.6, 5, 5.8, WHITE, 0.2);
}

/** Her front paws, out in front of her. */
function paws(ctx: Ctx) {
  oval(ctx, 14.6, -2.6, 6, 1.9, SHADE);
  oval(ctx, 13, -1.6, 6.8, 2.1, WHITE);
  ctx.strokeStyle = SHADE;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (const x of [16.6, 18.2]) {
    ctx.moveTo(x, -2.6);
    ctx.lineTo(x + 0.3, -1);
  }
  ctx.stroke();
}

/** Drops of puff, going up from her while she gets her breath back. */
function puffs(ctx: Ctx, t: number) {
  for (let i = 0; i < 2; i++) {
    const k = (((t / 52 + i * 0.5) % 1) + 1) % 1;
    ctx.globalAlpha = 0.75 * Math.sin(k * Math.PI);
    oval(ctx, 27 + k * 5, -19 - k * 9, 1.8 + k * 2, 1.4 + k * 1.6, "#ffffff");
  }
  ctx.globalAlpha = 1;
}

/** Up on her feet and going. `gait` goes round once for each bound. */
function going(ctx: Ctx, gait: number, quick: boolean) {
  const swing = Math.sin(gait);
  const reach = Math.cos(gait);
  if (quick) {
    // Flat out: she bunches up, and then she is all in one line with nothing on the ground.
    const up = 2.6 + Math.max(0, swing) * 4.6;
    const long = 1 + reach * 0.1;
    leg(ctx, -9, -11 - up, -13 - reach * 11, -Math.max(0, swing) * 6, true, -2);
    leg(ctx, 8, -11 - up, 9 + reach * 13, -Math.max(0, swing) * 7, true, 1);
    tail(ctx, -14 * long, -15 - up, -23, -17 - up + swing * 2, -31, -14 - up - swing * 4);
    oval(ctx, 0, -14 - up, 14.4 * long, 6 - reach * 0.5, COAT, -0.06 - swing * 0.08);
    oval(ctx, -2, -17.6 - up, 9, 2, GLOSS, -0.06 - swing * 0.08);
    oval(ctx, 9, -12.4 - up, 5.6, 5, WHITE, -0.2);
    leg(ctx, -9, -10.5 - up, -11 - reach * 13, -Math.max(0, swing) * 5, false, -2);
    leg(ctx, 9, -10.5 - up, 11 + reach * 13, -Math.max(0, swing) * 6, false, 1);
    kerchief(ctx, 12, -16.4 - up, -0.35, -swing * 1.6);
    head(ctx, { x: 18.4, y: -20.6 - up, turn: 0.04 + swing * 0.07, ears: -0.75, eye: "keen", mouth: 0.4, tongue: 0.25 });
    return;
  }
  const dip = Math.abs(swing) * 1.1;
  leg(ctx, -9, -11, -9.5 + swing * 6, -Math.max(0, reach) * 2.6, true, -1.4);
  leg(ctx, 8.6, -11, 9.6 - swing * 6, -Math.max(0, -reach) * 2.6, true, 0.8);
  tail(ctx, -13, -13.6 + dip, -20, -12, -24, -5 + swing * 1.6);
  oval(ctx, 0, -12.6 + dip, 13.8, 5.9, COAT);
  oval(ctx, -2, -16.2 + dip, 9, 2, GLOSS);
  oval(ctx, 8.6, -10.8 + dip, 5.4, 5, WHITE, -0.1);
  leg(ctx, -8, -10, -8.5 - swing * 6, -Math.max(0, -reach) * 2.6, false, -1.4);
  leg(ctx, 9.4, -10, 10.6 + swing * 6, -Math.max(0, reach) * 2.6, false, 0.8);
  kerchief(ctx, 11.4, -14 + dip, -0.1, swing);
  head(ctx, { x: 17.6, y: -16.6 + dip * 1.5, turn: 0.16, ears: -0.15, eye: "glad", mouth: 0.8, tongue: 0.7 + swing * 0.2 });
}

/** Down in front with her tail end up, and her eye on somebody. `creep` goes round once for each two steps. */
function crouching(ctx: Ctx, t: number, afraid: boolean) {
  const creep = Math.sin(t * 0.32);
  const back = afraid ? -3 + Math.sin(t * 0.9) * 0.5 : 0;
  ctx.save();
  ctx.translate(back, 0);
  leg(ctx, -9, -10, -12 - creep * 1.6, 0, true, -2.6);
  leg(ctx, 8, -6, 15 + creep * 1.8, 0, true, -1);
  if (afraid) tail(ctx, -13, -11, -19, -3, -11, -2.2);
  else tail(ctx, -13.4, -13, -21, -13, -27, -7 + creep * 1.4);
  ctx.save();
  ctx.translate(-1, -9.6);
  ctx.rotate(0.24);
  oval(ctx, 0, 0, 14, 5.9, COAT);
  oval(ctx, -2.4, -3.8, 8.8, 1.9, GLOSS);
  ctx.restore();
  oval(ctx, 8.6, -5.6, 5.4, 4.4, WHITE, 0.3);
  leg(ctx, -9.4, -9, -9 + creep * 1.8, 0, false, -3);
  leg(ctx, 9, -5, 18 - creep * 1.8, 0, false, -1);
  kerchief(ctx, 12.4, -8.8, 0.1, creep * 0.5);
  if (afraid) head(ctx, { x: 17, y: -12.4, turn: -0.12, ears: -1, eye: "wide" });
  else head(ctx, { x: 19.6, y: -10.4 + creep * 0.6, turn: 0.1, ears: -0.35, eye: "keen", mouth: Math.max(0, Math.sin(t * 0.21)) * 0.7 });
  ctx.restore();
}

/** Three lines out of her mouth: that was a bark. */
function bark(ctx: Ctx, t: number) {
  const k = (t % 30) / 14;
  if (k > 1) return;
  ctx.save();
  ctx.translate(34, -13);
  ctx.globalAlpha = 1 - k * 0.7;
  ctx.lineCap = "round";
  for (const [stroke, width] of [[INK, 4.2], [CREAM, 2.2]] as const) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const a of [-0.6, 0, 0.6]) {
      ctx.moveTo(Math.cos(a) * (2 + k * 4), Math.sin(a) * (2 + k * 4));
      ctx.lineTo(Math.cos(a) * (7 + k * 6), Math.sin(a) * (7 + k * 6));
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Her, with her feet on the origin, `t` ticks into whatever it is. */
export function drawDog(ctx: Ctx, mood: DogMood, t: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (mood === "runs" || mood === "trots") return going(ctx, t * (mood === "runs" ? 0.42 : 0.3), mood === "runs");
  if (mood === "crouches" || mood === "cowers") {
    crouching(ctx, t, mood === "cowers");
    if (mood === "crouches") bark(ctx, t);
    return;
  }
  if (mood === "rests") {
    lying(ctx, Math.max(0, Math.sin(t * 0.021)) * Math.sin(t * 0.16), Math.sin(t * 0.045), false);
    kerchief(ctx, 9.4, -7.4, 0.35);
    paws(ctx);
    // She looks up every now and then, in case.
    const looks = Math.sin(t * 0.013) > 0.4;
    head(ctx, { x: 13.4, y: -7.4 - Math.sin(t * 0.045) * 0.3, turn: 0.06, ears: looks ? 0.35 : -0.35, eye: looks ? "open" : "shut" });
  } else if (mood === "ready") {
    lying(ctx, Math.sin(t * 0.34), 0, true);
    kerchief(ctx, 9.6, -11, 0.05);
    paws(ctx);
    head(ctx, { x: 12.2, y: -18.6 - Math.max(0, Math.sin(t * 0.17)) * 0.8, turn: -0.08, ears: 1, eye: "open", mouth: 0.35, tongue: 0.12 });
  } else {
    const huff = Math.sin(t * 0.42);
    lying(ctx, 0, huff, false);
    kerchief(ctx, 9.6, -10 - huff * 0.5, 0.1);
    paws(ctx);
    head(ctx, { x: 12.4, y: -16.6 - huff * 0.7, turn: 0.1, ears: -0.55, eye: "glad", mouth: 1, tongue: 0.95 + huff * 0.2 });
    puffs(ctx, t);
  }
}

/** Only her head and the top of her back: the rest of her is under the water. */
export function drawSwimmer(ctx: Ctx, t: number, mood: DogMood) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-60, -60, 120, 60.5);
  ctx.clip();
  const bob = Math.sin(t * 0.2) * 0.8;
  oval(ctx, -3, 0.6 + bob, 13, 4.6, COAT);
  oval(ctx, -5, -2.4 + bob, 8, 1.4, GLOSS);
  tail(ctx, -14, 0, -20, -2, -26, -1 + Math.sin(t * 0.3) * 1.4);
  kerchief(ctx, 9, -2.4 + bob, 0);
  head(ctx, { x: 14, y: -7.4 + bob, turn: -0.12, ears: -0.2, eye: mood === "runs" ? "open" : "glad" });
  ctx.restore();
}
