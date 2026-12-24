import type { ShotKind } from "../game/types";
import { BARN, CREAM, CREAM_DEEP, INK } from "../palette";

// Everything in the yard that is not a chicken, a raider or the grass.

type Ctx = CanvasRenderingContext2D;

/** A canvas to paint on out of sight. */
export function blank(width: number, height: number): Ctx {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

export function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

/** A star, point up, for a bird with her upgrade. */
export function drawStar(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.46 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function fillRound(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}

/** Draws one kind of shot at the origin, heading right. `t` animates it; `z` is its size. */
export function drawShot(ctx: Ctx, kind: ShotKind, z: number, t: number) {
  ctx.save();
  switch (kind) {
    case "egg":
      ctx.rotate(t * 0.3);
      oval(ctx, 0, 0, z * 1.0, z * 1.3, CREAM);
      oval(ctx, z * 0.15, z * 0.5, z * 0.62, z * 0.48, CREAM_DEEP);
      break;
    case "quill":
      // A feather thrown like a dart: a stiff shaft with the vane swept back.
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = z * 0.34;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-z * 3.4, 0);
      ctx.lineTo(z * 2, 0);
      ctx.stroke();
      ctx.fillStyle = BARN;
      ctx.beginPath();
      ctx.moveTo(-z * 3.4, 0);
      ctx.quadraticCurveTo(-z * 2, -z * 1.5, 0, 0);
      ctx.quadraticCurveTo(-z * 2, z * 1.5, -z * 3.4, 0);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(z * 2.6, 0);
      ctx.lineTo(z * 1.4, -z * 0.5);
      ctx.lineTo(z * 1.4, z * 0.5);
      ctx.closePath();
      ctx.fill();
      break;
    case "honey":
      // A little pot of honey, dripping.
      ctx.rotate(t * 0.18);
      oval(ctx, 0, z * 0.15, z * 1.05, z * 0.95, "#c98a2a");
      oval(ctx, 0, -z * 0.15, z * 0.95, z * 0.55, "#f0b840");
      ctx.fillStyle = "#8a5a22";
      ctx.fillRect(-z * 0.75, -z * 0.95, z * 1.5, z * 0.35);
      oval(ctx, z * 0.55, z * 0.95, z * 0.22, z * 0.36, "#f0b840");
      break;
    case "clod":
      // A clod of earth, grit and all: Cluck & Cover's.
      ctx.rotate(t * 0.2);
      oval(ctx, 0, 0, z * 1.1, z * 0.95, "#7a5233");
      for (const [gx, gy, gr] of [
        [-0.5, -0.2, 0.34],
        [0.3, -0.4, 0.3],
        [0.1, 0.3, 0.4],
        [-0.3, 0.4, 0.26],
        [0.6, 0.1, 0.24],
      ])
        oval(ctx, gx * z, gy * z, gr * z * 0.6, gr * z * 0.6, gr > 0.3 ? "#5a3b22" : "#96701f");
      break;
    case "stone":
      // A flat grey pebble, spinning: Cluck & Cover's skimming stone.
      ctx.rotate(t * 0.4);
      oval(ctx, 0, 0, z * 1.35, z * 0.75, "#8d867e");
      oval(ctx, -z * 0.2, -z * 0.15, z * 0.9, z * 0.42, "#b2aba3");
      break;
    case "boot":
      // An old boot, laces flying, turning end over end.
      ctx.rotate(t * 0.22);
      ctx.fillStyle = "#6b4028";
      ctx.beginPath();
      ctx.moveTo(-z * 0.9, -z * 1.5);
      ctx.lineTo(z * 0.2, -z * 1.5);
      ctx.lineTo(z * 0.3, z * 0.1);
      ctx.quadraticCurveTo(z * 1.7, z * 0.2, z * 1.7, z * 0.95);
      ctx.lineTo(-z * 0.9, z * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#3f2316";
      ctx.fillRect(-z * 1, z * 0.9, z * 2.8, z * 0.36);
      ctx.fillStyle = "#8a5f3a";
      ctx.fillRect(-z * 0.9, -z * 1.5, z * 1.1, z * 0.34);
      ctx.strokeStyle = CREAM_DEEP;
      ctx.lineWidth = z * 0.16;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(z * 0.15, -z * 0.7);
      ctx.lineTo(z * 0.9, -z * 1.3);
      ctx.moveTo(z * 0.2, -z * 0.3);
      ctx.lineTo(z * 1, -z * 0.5);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

/** The earth Shelly has pulled up round herself. Drawn over her feet. */
export function drawMound(ctx: Ctx, x: number, y: number, live: boolean, tick: number) {
  ctx.fillStyle = "#7a5233";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 32, 13, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(x + 32, y + 6);
  ctx.lineTo(x - 32, y + 6);
  ctx.fill();
  oval(ctx, x - 14, y - 3, 7, 3.4, "#96703f");
  oval(ctx, x + 12, y - 1, 5, 2.4, "#5a3b22");
  if (live && tick % 50 < 25) {
    // Dug in: a red light, blinking.
    oval(ctx, x + 22, y - 9, 4.2, 4.2, BARN);
    oval(ctx, x + 21, y - 10, 1.6, 1.6, "#f6a08e");
  }
}

/** A small bar over something that has taken a knock. */
export function drawBar(ctx: Ctx, x: number, y: number, w: number, part: number, color: string) {
  fillRound(ctx, x - w / 2 - 1.5, y - 1.5, w + 3, 8, 4, INK);
  fillRound(ctx, x - w / 2, y, Math.max(5, w * Math.max(0, Math.min(1, part))), 5, 2.5, color);
}

/** A lily pad, for Puddles to sit on. */
export function drawPad(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y, 40, 13, "#3f7f5a");
  ctx.fillStyle = "#4f9a61";
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 36, 11, 0, 0.35, Math.PI * 2 - 0.1);
  ctx.lineTo(x, y - 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#3f7f5a";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const a of [2.2, 3.2, 4.2, 5.2]) {
    ctx.moveTo(x, y - 1);
    ctx.lineTo(x + Math.cos(a) * 30, y - 1 + Math.sin(a) * 9);
  }
  ctx.stroke();
}

/** Rings on the water round something standing or swimming in it. */
export function drawRipple(ctx: Ctx, x: number, y: number, w: number, tick: number) {
  const k = (tick % 60) / 60;
  ctx.strokeStyle = `rgba(230,245,251,${0.7 * (1 - k)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, w * (0.5 + k * 0.4), 5 + k * 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(90,169,201,0.85)";
  ctx.beginPath();
  ctx.ellipse(x, y + 3, w * 0.5, 6, 0, 0, Math.PI);
  ctx.fill();
}
