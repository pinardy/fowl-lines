import type { Bird, Game } from "../game/types";
import { isAsleep, lineOn } from "../game/dared";
import { FLOCK } from "../game/flock";
import { PATH_HALF, isLoft, pathOf, pathsOf, pointAt } from "../game/yards";
import { BARN, BARN_DEEP, CREAM, INK } from "../palette";
import { doorLift } from "./barn";
import { calm } from "./steps";
import { text } from "./text";
import { oval } from "./things";

// What there is to see of a dare in the yard: the tape nobody is to get past, and whoever has nodded off. The rest of it is
// round the yard (ui/Dare.tsx).

type Ctx = CanvasRenderingContext2D;

/** Half of the tape's width, and how wide it is on a beam. */
const TAPE = 5;
const ON_BEAM = 13;
/** How tall the posts at the ends of it are. */
const POST = 21;

/** A little post with a flag on it. */
function post(ctx: Ctx, x: number, y: number, wave: number) {
  oval(ctx, x, y + 1, 6, 2.6, "rgba(20,8,2,0.25)");
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - POST);
  ctx.stroke();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = BARN;
  ctx.strokeStyle = BARN_DEEP;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 1.6, y - POST - 1);
  ctx.quadraticCurveTo(x + 9, y - POST - 1 + wave, x + 17, y - POST + 5 + wave);
  ctx.quadraticCurveTo(x + 9, y - POST + 8 - wave, x + 1.6, y - POST + 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** The tape across each path, on the floor or, for `loft`, up on a beam. It is paler while it is only on offer, and hardly there once somebody has got past. */
export function drawLine(ctx: Ctx, g: Game, tick: number, loft: boolean) {
  const { dare } = g;
  if (dare?.id !== "line") return;
  const done: { x: number; y: number }[] = [];
  const wave = calm.matches ? 1 : Math.sin(tick * 0.07) * 1.6;
  ctx.save();
  ctx.globalAlpha = dare.state === "taken" ? 1 : dare.state === "open" ? 0.75 : 0.3;
  for (const lane of pathsOf(g.map).keys()) {
    if (isLoft(g.map, lane) !== loft) continue;
    const at = pointAt(pathOf(g.map, lane), lineOn(g.map, lane, dare.line));
    // Where two of them are one path, it wants only one.
    if (done.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < PATH_HALF)) continue;
    done.push(at);
    const long = Math.hypot(at.dx, at.dy) || 1;
    const half = loft ? ON_BEAM : PATH_HALF + 5;
    const nx = (-at.dy / long) * half;
    const ny = (at.dx / long) * half;
    const y = at.y - doorLift(g.map, lane);
    const ends = [
      { x: at.x - nx, y: y - ny },
      { x: at.x + nx, y: y + ny },
    ].sort((a, b) => a.y - b.y);
    ctx.lineCap = "butt";
    for (const [width, color, dash] of [
      [TAPE * 2 + 3, INK, []],
      [TAPE * 2, CREAM, []],
      [TAPE * 2, BARN, [8, 8]],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash([...dash]);
      ctx.beginPath();
      ctx.moveTo(ends[0].x, ends[0].y);
      ctx.lineTo(ends[1].x, ends[1].y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineCap = "round";
    for (const end of ends) post(ctx, end.x, end.y, wave);
  }
  ctx.restore();
}

/** The z's over the head of a bird who is asleep. */
export function drawSnores(ctx: Ctx, g: Game, b: Bird, y: number, tick: number) {
  if (!isAsleep(g, b)) return;
  const top = y - 50 * FLOCK[b.kind].size;
  for (let i = 0; i < 2; i++) {
    const part = calm.matches ? (i + 1) / 3 : (((tick * 0.008 + i / 2 + b.id * 0.37) % 1) + 1) % 1;
    ctx.globalAlpha = Math.min(1, part * 5, (1 - part) * 3);
    text(ctx, "z", b.x + 11 + part * 20 + Math.sin(part * 7) * 3, top + 3 - part * 36, 15 + part * 12, CREAM);
  }
  ctx.globalAlpha = 1;
}
