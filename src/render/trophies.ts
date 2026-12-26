import type { Game, GameEvent, Raider } from "../game/types";
import { hasBell, hasFish, isChilled, isRattling, logsIn } from "../game/trophies";
import { PATH_HALF } from "../game/yards";
import { BARN, INK, STRAW, STRAW_DEEP } from "../palette";
import type { Particles } from "./particles";
import { calm } from "./steps";
import { oval } from "./things";

// What the trophies look like in the yard. The rules are in game/trophies.ts, and the pictures on the shelf in
// ui/TrophyPictures.tsx.

type Ctx = CanvasRenderingContext2D;

const ICE = "#cfeefc";

/** Brook's log, lying across every path. It goes under everybody's feet. */
export function drawLogs(ctx: Ctx, g: Game) {
  const logs = logsIn(g);
  if (!logs.length) return;
  ctx.save();
  ctx.lineCap = "round";
  for (const { x, y, dx, dy } of logs) {
    const across = (by: number): [number, number] => [x - dy * by, y + dx * by];
    const half = PATH_HALF + 3;
    const stroke = (color: string, width: number, from: number, to: number, down: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      const [ax, ay] = across(from);
      const [bx, by] = across(to);
      ctx.moveTo(ax, ay + down);
      ctx.lineTo(bx, by + down);
      ctx.stroke();
    };
    stroke("rgba(20,8,2,0.28)", 13, -half, half, 5);
    stroke(INK, 14, -half, half, 0);
    stroke("#8d5a33", 11, -half, half, 0);
    stroke("#b37a49", 2.6, -half + 2, half - 8, -3);
    stroke("#5f3a20", 1.6, -half + 10, -half + 24, 1.4);
    stroke("#5f3a20", 1.6, 4, 17, 2.6);
    // The end that was gnawed through is the one nearer to whoever is looking.
    const [ex, ey] = across(dx >= 0 ? half : -half);
    oval(ctx, ex, ey, 5.6, 5.6, "#e0bd86");
    oval(ctx, ex, ey, 2.4, 2.4, "#b98a54");
  }
  ctx.restore();
}

function fish(ctx: Ctx) {
  ctx.fillStyle = ctx.strokeStyle = INK;
  const body = (grow: number) => {
    ctx.beginPath();
    ctx.ellipse(0, 9, 5 + grow, 9 + grow, 0, 0, Math.PI * 2);
    ctx.moveTo(-5 - grow, -4 - grow);
    ctx.lineTo(5 + grow, -4 - grow);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
  };
  body(1.5);
  ctx.fillStyle = "#9fc0d6";
  body(0);
  oval(ctx, 2, 10, 2.4, 6, "#e6f0f4");
  oval(ctx, -1.4, 13.6, 1.3, 1.3, INK);
}

function bell(ctx: Ctx) {
  oval(ctx, 0, 0, 8, 8, INK);
  oval(ctx, 0, 0, 6.6, 6.6, STRAW);
  ctx.fillStyle = STRAW_DEEP;
  ctx.beginPath();
  ctx.arc(0, 0, 6.6, 0.1, Math.PI - 0.1);
  ctx.fill();
  oval(ctx, 0, 3, 1.5, 1.5, INK);
  oval(ctx, -2.2, -2.6, 1.9, 1.4, "#fff3bf");
}

/** What a trophy has put on somebody. `half` is half as long as it is, `tall` how tall, and `up` how high in the air it is. */
export function drawToken(ctx: Ctx, g: Game, r: Raider, half: number, tall: number, up: number, tick: number) {
  if (!g.trophy) return;
  const t = calm.matches ? 0 : tick + r.id * 17;
  ctx.save();
  if (isChilled(g, r)) {
    // Frost round the feet, and a flake or two going round it.
    ctx.strokeStyle = ICE;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 1, half + 7, 10, 0, 0, Math.PI);
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#fff";
    for (const side of [-1, 1]) {
      const x = r.x + side * (half + 3);
      const y = r.y - up - tall * 0.55 + Math.sin(t * 0.05 + side) * 5;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3 + t * 0.01;
        ctx.moveTo(x - Math.cos(a) * 6, y - Math.sin(a) * 6);
        ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
      }
      ctx.stroke();
    }
  } else if (hasFish(g, r)) {
    // Hanging from its feet.
    ctx.translate(r.x, r.y - up + 2);
    ctx.rotate(Math.sin(t * 0.09) * 0.25);
    ctx.scale(0.85, 0.85);
    fish(ctx);
  } else if (hasBell(g, r)) {
    ctx.translate(r.x + r.face * half * 0.55, r.y - up - tall * 0.42);
    ctx.rotate(Math.sin(t * 0.2) * 0.35);
    bell(ctx);
  } else if (isRattling(g, r)) {
    // The latch over its head, being tried.
    ctx.translate(r.x, r.y - up - tall - 20);
    ctx.lineCap = "round";
    const pull = Math.max(0, Math.sin(t * 0.2)) * 4;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(13, 0);
    ctx.stroke();
    ctx.strokeStyle = "#8d9aa6";
    ctx.lineWidth = 9.5;
    ctx.stroke();
    ctx.strokeStyle = "#3b454e";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-9 + pull, 0);
    ctx.lineTo(8 + pull, 0);
    ctx.moveTo(-3 + pull, 0);
    ctx.lineTo(-3 + pull, 8);
    ctx.stroke();
  }
  ctx.restore();
}

/** What each thing a trophy does looks like. Returns whether it was one of those. */
export function showTrophy(e: GameEvent, p: Particles): boolean {
  if (e.t === "tripped") {
    p.dust(e.x, e.y, "#e9d9b8", 6);
    p.shards(e.x, e.y - 4, ["#8d5a33", "#e0bd86"], 5, 2.6);
  } else if (e.t === "puffed") {
    p.feathers(e.x, e.y - 24, "#a9482b", 2, 1.8);
    p.dust(e.x, e.y, "#f4efe6", 4);
  } else if (e.t === "rattled") p.ring(e.x, e.y - 14, 34, BARN);
  else return false;
  return true;
}
