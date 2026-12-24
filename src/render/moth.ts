import type { ChickenDef, Game } from "../game/types";
import { FLOCK } from "../game/flock";
import { lampOf } from "../game/strays";
import { CREAM, INK, STRAW } from "../palette";
import type { RaiderPose } from "./critters";
import { oval } from "./things";

// Luna the moth: a fur coat, two feathers on her head, and wings like a pair of curtains. Drawn like the rest of the
// raiders, facing right with her feet on the ground line. And the lantern she has her eye on.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const WING = "#d3e6b4";
const WING_FAR = "#a3bd90";
const WING_LIT = "#eef5d2";
const EDGE = "#7d5c96";
const EDGE_FAR = "#5e4674";
const FUR = "#fbf4e2";
const FUR_DARK = "#d8cbb0";

/** An eye on her wing, that is not one. */
function eyespot(ctx: Ctx, c: Tint, x: number, y: number, r: number) {
  oval(ctx, x, y, r, r * 0.92, c(EDGE));
  oval(ctx, x, y, r * 0.7, r * 0.64, c(STRAW));
  oval(ctx, x + r * 0.1, y, r * 0.36, r * 0.42, c(INK));
}

/** One side's wings, from the shoulder at the origin, standing up. The back one has a long tail to it. */
function wings(ctx: Ctx, c: Tint, near: boolean, trail: number) {
  const fill = c(near ? WING : WING_FAR);
  const edge = c(near ? EDGE : EDGE_FAR);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-1, -1);
  ctx.bezierCurveTo(-8, -12, -20, -13, -22.4, -6);
  ctx.bezierCurveTo(-23.4, -1, -26 - trail, 1, -31 - trail, 7.4);
  ctx.bezierCurveTo(-25 - trail, 7, -20, 5.6, -15.6, 3.4);
  ctx.bezierCurveTo(-9, 4, -4, 3, -1, 1);
  ctx.closePath();
  ctx.fill();
  if (near) eyespot(ctx, c, -14.6, -3.4, 3);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(1.6, 0);
  ctx.bezierCurveTo(3, -10, 0, -19, -8.6, -25);
  ctx.bezierCurveTo(-13, -26.4, -19, -23.4, -20.4, -18);
  ctx.bezierCurveTo(-18, -11, -10, -5, -1.4, 0);
  ctx.closePath();
  ctx.fill();
  if (near) {
    // A pale panel, and veins like the ribs of a leaf.
    ctx.fillStyle = c(WING_LIT);
    ctx.beginPath();
    ctx.moveTo(0.4, -3);
    ctx.bezierCurveTo(1, -10, -2, -17, -8.6, -21.6);
    ctx.bezierCurveTo(-8, -14, -5, -8, 0.4, -3);
    ctx.closePath();
    ctx.fill();
    eyespot(ctx, c, -10.4, -15.6, 3.6);
  }
  // The dark edge she leads with.
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(1.6, 0);
  ctx.bezierCurveTo(3, -10, 0, -19, -8.6, -25);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-8.6, -25);
  ctx.bezierCurveTo(-13, -26.4, -19, -23.4, -20.4, -18);
  ctx.moveTo(-22.4, -6);
  ctx.bezierCurveTo(-23.4, -1, -26 - trail, 1, -31 - trail, 7.4);
  ctx.stroke();
}

/** Shut, flat along her back like a cloak. */
function folded(ctx: Ctx, c: Tint, breath: number) {
  ctx.fillStyle = c(WING_FAR);
  ctx.beginPath();
  ctx.moveTo(6, -15);
  ctx.quadraticCurveTo(-8, -22 - breath, -25, -8);
  ctx.lineTo(-32, -1.4);
  ctx.lineTo(-20, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(WING);
  ctx.beginPath();
  ctx.moveTo(6, -14.4);
  ctx.quadraticCurveTo(-7, -20 - breath, -22, -6);
  ctx.lineTo(-27, -0.6);
  ctx.quadraticCurveTo(-12, -1.6, 3.4, -5.4);
  ctx.closePath();
  ctx.fill();
  eyespot(ctx, c, -10.6, -9, 3.6);
  ctx.strokeStyle = c(EDGE);
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(6, -14.4);
  ctx.quadraticCurveTo(-7, -20 - breath, -22, -6);
  ctx.stroke();
}

export function moth(ctx: Ctx, p: RaiderPose, c: Tint) {
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  const up = p.windup ?? 0;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // How far up her wings are: 1 is all the way, and less than nothing is below her.
  const beat = p.flying ? Math.cos(p.tick * 0.3) * 0.85 + 0.12 : up > 0 ? 0.86 + Math.sin(p.tick * 1.3) * 0.12 : 0.84 + Math.sin(p.tick * 0.07) * 0.1;
  ctx.save();
  if (p.flying) ctx.translate(0, -16 + Math.sin(p.tick * 0.3 + 0.6) * 1.8);
  else {
    // Six thin legs, and no hurry.
    ctx.lineWidth = 1.7;
    for (const [color, ph] of [
      ["#6b5668", Math.PI],
      ["#8e7689", 0],
    ] as const) {
      ctx.strokeStyle = c(color);
      ctx.beginPath();
      [-4, 1.6, 7].forEach((x, i) => {
        const swing = p.sits ? 0 : Math.sin(p.stride + ph + i * Math.PI) * 2;
        ctx.moveTo(x, -8);
        ctx.lineTo(x + (i - 1) * 3 + swing * 0.5 + (ph ? 1.4 : 0), -4);
        ctx.lineTo(x + (i - 1) * 4 + swing + (ph ? 1.4 : 0), -0.4);
      });
      ctx.stroke();
    }
  }
  const shoulder = (dx: number, dy: number, lean: number, near: boolean) => {
    ctx.save();
    ctx.translate(3 + dx, -13 + dy);
    ctx.rotate(lean);
    ctx.scale(1, beat);
    wings(ctx, c, near, p.flying ? Math.sin(p.tick * 0.3 - 1) * 2 : 0);
    ctx.restore();
  };
  if (!p.sits) shoulder(5, 0.4, 0.34, false);
  // Her tail end, in bands, then the fur coat.
  for (let i = 4; i >= 0; i--) oval(ctx, -3 - i * 3, -9.4 + i * (p.flying ? 0.9 : 0.5), 3.4, 4.7 - i * 0.55, c(i % 2 ? FUR_DARK : FUR));
  if (p.sits) folded(ctx, c, Math.sin(p.tick * 0.08) * 0.6);
  oval(ctx, 4.6, -11.4, 6.6, 6.2, c(FUR_DARK));
  oval(ctx, 4.8, -12.4, 6.2, 5.2, c(FUR));
  if (!p.sits) shoulder(0, 0, 0, true);
  ctx.save();
  ctx.translate(lunge * 3, lunge * 1.6 + (p.sits ? 1.6 : 0));
  // Two feathers to smell with, one behind the other.
  for (const [color, dx, lean] of [
    [EDGE_FAR, 1.8, 0.3],
    [EDGE, 0, 0],
  ] as const) {
    ctx.save();
    ctx.translate(12 + dx, -17);
    ctx.rotate(lean + Math.sin(p.tick * 0.09) * 0.05 + (p.sits ? 0.5 : 0));
    ctx.strokeStyle = c(color);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(1, -7, 7.4, -11.4);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= 5; i++) {
      const t = i / 5.6;
      const x = 2 * t * (1 - t) + 7.4 * t * t;
      const y = -14 * t * (1 - t) - 11.4 * t * t;
      ctx.moveTo(x - 2.7, y - 0.8);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 1.6, y + 2.3);
    }
    ctx.stroke();
    ctx.restore();
  }
  oval(ctx, 9.4, -14, 3.4, 5, c(FUR_DARK), 0.3);
  oval(ctx, 13, -13.2, 5.4, 4.9, c(FUR));
  // One big dark eye with two lights in it, and a tongue rolled up like a watch spring.
  oval(ctx, 15, -13.8, 2.9, 3.2, c("#3a2a48"));
  oval(ctx, 15.9, -15, 1, 1, c(CREAM));
  oval(ctx, 14.4, -12.6, 0.55, 0.55, c(CREAM));
  ctx.strokeStyle = c(EDGE);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (lunge > 0.2) {
    ctx.moveTo(17.4, -11);
    ctx.quadraticCurveTo(21, -10, 22.6, -7);
  } else {
    ctx.moveTo(17.2, -11);
    ctx.arc(18.6, -9.6, 1.5, -Math.PI * 0.8, Math.PI * 0.9);
  }
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** Which lantern she is about to go for, or is on her way to: a line to it, and a ring round the Dot who has it. */
export function drawLamps(ctx: Ctx, g: Game, tick: number) {
  for (const r of g.raiders) {
    if (r.kind !== "moth" || !r.lamp || r.off > 1) continue;
    const lamp = lampOf(g, r);
    if (!lamp) continue;
    ctx.save();
    ctx.strokeStyle = "rgba(181,57,44,0.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(lamp.x, lamp.y, 34, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4, 12]);
    ctx.lineCap = "round";
    ctx.lineDashOffset = -tick * 0.6;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(lamp.x, lamp.y);
    ctx.stroke();
    ctx.restore();
  }
}

/** A Dot with her lantern out. */
export const UNLIT: ChickenDef = { ...FLOCK.dot, look: { ...FLOCK.dot.look, unlit: true } };
