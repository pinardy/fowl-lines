import { CREAM, INK, STRAW } from "../palette";
import type { RaiderPose } from "./critters";
import { oval } from "./things";
import type { Game } from "../game/types";
import { hasLift } from "../game/gale";
import { pathOf, pointAt } from "../game/yards";

// Gale the red kite: rust and black, a pale grey head, a fierce yellow eye, and a long forked tail. On the ground she stalks
// along with her wings held in like a cloak that is too big for her. Drawn like the rest of the raiders, facing right with her
// feet on the ground line.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const RUST = "#a9482a";
const RUST_LIT = "#cc6a3c";
const RUST_DEEP = "#7a2f1f";
const DARK = "#3a2620";
const HEAD = "#e6ddd0";
const HEAD_SHADE = "#b9ab9b";
const LEG = "#e0a52f";

/** One wing, out from the shoulder at the origin and up: rust in front, a pale patch, and five black fingers at the end. */
function wing(ctx: Ctx, c: Tint, near: boolean) {
  ctx.fillStyle = c(near ? DARK : "#2a1b17");
  // The fingers, then the back edge of it.
  ctx.beginPath();
  ctx.moveTo(-14, -26);
  for (const [x, y, bx, by] of [
    [-9, -45, -12, -32],
    [-15, -45.5, -16.5, -31.5],
    [-21, -43.5, -20, -30],
    [-26, -39.5, -22, -27],
    [-29.5, -34, -22, -22],
  ]) {
    ctx.lineTo(x, y);
    ctx.lineTo(bx, by);
  }
  ctx.quadraticCurveTo(-24, -9, -13, 0);
  ctx.lineTo(4, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(near ? HEAD : HEAD_SHADE);
  ctx.beginPath();
  ctx.moveTo(-9, -33);
  ctx.quadraticCurveTo(-19, -31, -20.6, -22);
  ctx.quadraticCurveTo(-15, -17, -8, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(near ? RUST : RUST_DEEP);
  ctx.beginPath();
  ctx.moveTo(6, -1);
  ctx.bezierCurveTo(8, -12, 2, -26, -8, -35);
  ctx.bezierCurveTo(-9, -26, -12, -20, -17, -15);
  ctx.quadraticCurveTo(-15, -4, -7, 0);
  ctx.closePath();
  ctx.fill();
  if (!near) return;
  // The leading edge catches the light, and the feathers behind it overlap.
  ctx.strokeStyle = c(RUST_LIT);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(4.6, -3);
  ctx.bezierCurveTo(6, -13, 1, -25, -7.4, -32.6);
  ctx.stroke();
  ctx.strokeStyle = c(RUST_DEEP);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const [x, y] of [[-2, -5], [-5, -11], [-7.6, -17]]) {
    ctx.moveTo(x + 4, y - 3);
    ctx.quadraticCurveTo(x - 1, y - 2, x - 4, y + 3);
  }
  ctx.stroke();
}

/** Held in along her back. `ruffle` is how much the wind has got under it. */
function folded(ctx: Ctx, c: Tint, ruffle: number) {
  ctx.fillStyle = c(DARK);
  ctx.beginPath();
  ctx.moveTo(4, -21);
  ctx.quadraticCurveTo(-14, -26 - ruffle * 3, -31, -9 - ruffle * 4);
  ctx.lineTo(-24, -9 - ruffle * 2);
  ctx.lineTo(-26.4, -5.6 - ruffle * 2);
  ctx.lineTo(-18.6, -7);
  ctx.lineTo(-19.6, -3.8);
  ctx.quadraticCurveTo(-6, -4, 5, -9.6);
  ctx.closePath();
  ctx.fill();
  oval(ctx, -12.4, -12.6, 6, 2.8, c(HEAD), -0.5);
  ctx.fillStyle = c(RUST);
  ctx.beginPath();
  ctx.moveTo(8, -21.6);
  ctx.quadraticCurveTo(-7, -27 - ruffle * 2, -17, -14);
  ctx.quadraticCurveTo(-9, -9, 6.6, -9.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(RUST_LIT);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(7, -20.8);
  ctx.quadraticCurveTo(-6, -25.4 - ruffle * 2, -14.6, -15);
  ctx.stroke();
  ctx.strokeStyle = c(RUST_DEEP);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const x of [-9, -3.6, 1.8]) {
    ctx.moveTo(x + 3, -18.6);
    ctx.quadraticCurveTo(x - 2, -16, x - 2.4, -11.4);
  }
  ctx.stroke();
}

/** Two long points to it, which she steers by. */
function tail(ctx: Ctx, c: Tint, lean: number) {
  ctx.save();
  ctx.translate(-11, -13);
  ctx.rotate(lean);
  for (const [color, dy] of [[RUST_DEEP, 1.4], [RUST_LIT, 0]] as const) {
    ctx.fillStyle = c(color);
    ctx.beginPath();
    ctx.moveTo(1, -4);
    ctx.quadraticCurveTo(-14, -5, -27, -9.6 + dy);
    ctx.quadraticCurveTo(-21, -3, -19.6, 0.4 + dy);
    ctx.quadraticCurveTo(-21, 3, -25, 9 + dy);
    ctx.quadraticCurveTo(-12, 7, 1, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = c(RUST);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-2, -1.6);
  ctx.quadraticCurveTo(-12, -2.6, -21, -5.6);
  ctx.moveTo(-2, 1.6);
  ctx.quadraticCurveTo(-12, 2.4, -20, 5.4);
  ctx.stroke();
  ctx.restore();
}

export function kite(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  const step = Math.sin(p.stride * 0.8);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.save();
  if (p.flying) {
    // Low, and hardly moving her wings.
    ctx.translate(0, -15 + Math.sin(p.tick * 0.11) * 1.6);
    ctx.rotate(0.06);
  } else {
    ctx.translate(0, -Math.abs(step) * 0.8);
    // Two yellow legs in rusty breeches, going like somebody in a hurry who does not care to be seen running.
    for (const [ph, near] of [[Math.PI, false], [0, true]] as const) {
      const swing = up > 0 ? (near ? 3 : -3) : Math.sin(p.stride * 0.8 + ph) * 5;
      const lift = up > 0 ? 0 : Math.max(0, Math.cos(p.stride * 0.8 + ph)) * 3;
      const x = near ? -1 : 2.6;
      ctx.strokeStyle = c(near ? LEG : "#a9781f");
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(x, -8);
      ctx.lineTo(x + swing, -1.2 - lift);
      ctx.lineTo(x + swing + 4.4, -0.4 - lift);
      ctx.moveTo(x + swing, -1.2 - lift);
      ctx.lineTo(x + swing + 2.6, 0.8 - lift);
      ctx.moveTo(x + swing, -1.2 - lift);
      ctx.lineTo(x + swing - 2.6, 0.2 - lift);
      ctx.stroke();
      oval(ctx, x + swing * 0.25, -8.6, 3.4, 4.4, c(near ? RUST : RUST_DEEP), swing * -0.05);
    }
  }
  const beat = p.flying ? 0.6 + Math.cos(p.tick * 0.13) * 0.34 : up > 0 ? Math.min(1, up * 3) * (0.94 + Math.sin(p.tick * 0.9) * 0.06) : 0;
  const shoulder = (near: boolean) => {
    ctx.save();
    ctx.translate(near ? 2 : 6, near ? -18 : -19);
    ctx.rotate(near ? 0 : 0.42);
    ctx.scale(1, Math.max(0.12, beat));
    wing(ctx, c, near);
    ctx.restore();
  };
  if (beat) shoulder(false);
  tail(ctx, c, p.flying ? Math.sin(p.tick * 0.09) * 0.1 - 0.04 : -0.16 + step * 0.04);
  // Body, streaked down the front.
  oval(ctx, -1, -14, 13, 7.4, c(RUST), -0.12);
  oval(ctx, 3.4, -11.6, 9, 5, c(RUST_LIT), -0.16);
  ctx.strokeStyle = c(RUST_DEEP);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const [x, y] of [[-2, -9.8], [2, -11.8], [2.6, -8.4], [6.4, -12.4], [7, -9.2], [10, -13]]) {
    ctx.moveTo(x, y);
    ctx.lineTo(x - 1.4, y + 2.4);
  }
  ctx.stroke();
  if (p.flying) {
    // Feet tucked up.
    ctx.strokeStyle = c(LEG);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const x of [-4, 0]) {
      ctx.moveTo(x, -8);
      ctx.lineTo(x - 5, -5.4);
    }
    ctx.stroke();
  }
  if (beat) shoulder(true);
  else folded(ctx, c, 0.5 + Math.sin(p.tick * 0.21) * 0.5);
  // Neck out in front, and a head like a bad-tempered uncle's.
  ctx.save();
  ctx.translate(10 + lunge * 4, -18.6 + lunge * 3 + (p.flying ? 2.4 : 0));
  ctx.rotate(lunge * 0.4 + (p.flying ? 0.1 : step * 0.03));
  ctx.fillStyle = c(HEAD_SHADE);
  ctx.beginPath();
  ctx.moveTo(-6, 5);
  ctx.quadraticCurveTo(-4, -7, 3, -9);
  ctx.lineTo(8, -3);
  ctx.quadraticCurveTo(5, 5, 1.6, 8.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 5, -5.4, 6.6, 5.6, c(HEAD));
  // Feathers sticking out at the back.
  ctx.fillStyle = c(HEAD);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(-6, -9.6);
  ctx.lineTo(-2.4, -6.6);
  ctx.lineTo(-6.6, -4.8);
  ctx.lineTo(-1.6, -3.4);
  ctx.lineTo(-4.4, 0);
  ctx.lineTo(3, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(HEAD_SHADE);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [x, y] of [[0.6, -7], [1.6, -3], [4.4, -1.6]]) {
    ctx.moveTo(x, y);
    ctx.lineTo(x - 2.4, y + 1.4);
  }
  ctx.stroke();
  // Yellow at the root of her beak, and a black hook.
  if (lunge > 0.2) {
    ctx.fillStyle = c("#7d2a22");
    ctx.beginPath();
    ctx.moveTo(9.4, -3.4);
    ctx.lineTo(15.4, -3.4);
    ctx.lineTo(10.4, 0.6);
    ctx.closePath();
    ctx.fill();
  }
  oval(ctx, 10.6, -5.4, 2.6, 2.6, c(LEG));
  ctx.fillStyle = c(INK);
  ctx.beginPath();
  ctx.moveTo(11, -8);
  ctx.quadraticCurveTo(17.6, -8.2, 17.6, -1.6 + lunge);
  ctx.quadraticCurveTo(15.6, -3.8, 11.2, -3.2);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 6.6, -7, 2.3, 2.1, c(STRAW));
  oval(ctx, 7.2, -7, 1.1, 1.2, INK);
  oval(ctx, 7.6, -7.6, 0.4, 0.4, c(CREAM));
  ctx.strokeStyle = c(DARK);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(3.4, -10);
  ctx.lineTo(10, -8.4);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** Where she is going to fly, ahead of her: arrows along whatever is left of the path with the wind behind it. */
export function drawFlight(ctx: Ctx, g: Game) {
  for (const r of g.raiders) {
    if (r.kind !== "gale") continue;
    const path = pathOf(g.map, r.lane);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let d = Math.ceil((r.d + 50) / 34) * 34; d < path.length - 40; d += 34) {
      if (!hasLift(g, { ...r, d })) continue;
      const { x, y, dx, dy } = pointAt(path, d);
      for (const s of [-1, 1]) {
        ctx.moveTo(x - dx * 6 - dy * 9 * s, y - dy * 6 + dx * 9 * s);
        ctx.lineTo(x + dx * 4, y + dy * 4);
      }
    }
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 7.5;
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    ctx.strokeStyle = "#b5392c";
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.9;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
