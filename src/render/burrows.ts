import type { Game, Raider } from "../game/types";
import { burrowOf, type Burrow } from "../game/burrows";
import { risingAt } from "../game/ferret";
import { waysIn } from "../game/fork";
import { ownRound } from "../game/legs";
import { latestRound } from "../game/overlap";
import { queueFor } from "../game/rounds";
import { pathsOf } from "../game/yards";
import { CREAM } from "../palette";
import { calm } from "./steps";
import { oval } from "./things";

// The ferret's two holes. They are there to be seen from the moment she is next to come until the last of them has gone,
// with a line of dots from the one to the other, so that it is plain where she will be up again. While one is on her way
// the far hole shakes, and earth flies out of it.

type Ctx = CanvasRenderingContext2D;

const SOIL = "#7a5233";
const LOOSE = "#96703f";
const DARK = "#2a1a10";

/** Who comes in the next round, for as long as it is the next: which paths there will be ferrets on. */
let asked = { map: 0, round: 0, lanes: [] as number[] };
function comingOn(map: number, round: number): readonly number[] {
  if (asked.map !== map || asked.round !== round) asked = { map, round, lanes: queueFor(map, round, 0).flatMap((c) => (c.kind === "ferret" ? c.lane : [])) };
  return asked.lanes;
}

/** Whether a path's burrow is of any interest just now. */
export function isOpen(g: Game, lane: number): boolean {
  // Where there is only the one way in, a gate can still send her down any of the paths.
  const only = waysIn(g.map) === 1;
  if (g.phase === "build") {
    const lanes = g.way === "yard" || g.way === "field" ? comingOn(g.map, ownRound(g, latestRound(g) + 1)) : [];
    return lanes.includes(lane) || (only && lanes.length > 0);
  }
  const mine = (r: Pick<Raider, "kind" | "lane">) => r.kind === "ferret" && (r.lane === lane || only);
  return g.raiders.some(mine) || g.queue.some(mine);
}

/** One hole: a heap of earth behind it, the dark, and a lip in front. `shake` is how hard something is coming up it. */
function hole(ctx: Ctx, x: number, y: number, shake: number, tick: number, out: boolean) {
  const jog = shake && !calm.matches ? Math.sin(tick * 1.4) * shake * 1.6 : 0;
  ctx.save();
  ctx.translate(x + jog, y);
  // More of it is thrown up round the one she comes out of.
  const z = out ? 1.12 : 1;
  oval(ctx, 0, 1, 20 * z, 9.6 * z, SOIL);
  oval(ctx, -9 * z, -4, 7 * z, 4.6 * z, LOOSE);
  oval(ctx, 1, -6, 9 * z, 4.8 * z, LOOSE);
  oval(ctx, 10 * z, -3.6, 6.6 * z, 4.2 * z, SOIL);
  oval(ctx, 0, 0.6, 13.4, 6.6, DARK);
  oval(ctx, 0, 2, 11, 4.6, "#120a06");
  ctx.fillStyle = LOOSE;
  ctx.beginPath();
  ctx.ellipse(0, 3.6, 15, 6.4, 0, 0.2, Math.PI - 0.2);
  ctx.ellipse(0, 1.6, 13, 5.4, 0, Math.PI - 0.2, 0.2, true);
  ctx.closePath();
  ctx.fill();
  for (const [dx, dy, r] of [[-17, 7, 2.2], [16, 7, 2.6], [-22, 1, 1.6], [21, -1, 1.8]] as const) oval(ctx, dx * z, dy, r, r * 0.7, SOIL);
  ctx.restore();
}

/** The dots from one hole to the other, going the way she goes. */
function drawTunnel(ctx: Ctx, { from, to, long }: Burrow, now: number) {
  ctx.save();
  ctx.strokeStyle = CREAM;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.setLineDash([0.1, 13]);
  ctx.lineDashOffset = calm.matches ? 0 : -((now * 0.3) % 13.1);
  const [dx, dy] = [(to.x - from.x) / long, (to.y - from.y) / long];
  ctx.beginPath();
  ctx.moveTo(from.x + dx * 26, from.y + dy * 20);
  ctx.lineTo(to.x - dx * 26, to.y - dy * 20);
  ctx.stroke();
  ctx.restore();
}

/** Every burrow that anybody is going to use, on the ground, under everybody. */
export function drawBurrows(ctx: Ctx, g: Game, tick: number, now: number) {
  pathsOf(g.map).forEach((_, lane) => {
    const burrow = burrowOf(g.map, lane);
    if (!burrow || !isOpen(g, lane)) return;
    const left = risingAt(g, lane);
    drawTunnel(ctx, burrow, now);
    hole(ctx, burrow.from.x, burrow.from.y, 0, tick, false);
    // It begins as she gets near, and is at its worst as she comes out.
    const shake = left === null ? 0 : Math.max(0.35, 1 - left);
    hole(ctx, burrow.to.x, burrow.to.y, shake, tick, true);
    if (!shake || calm.matches) return;
    for (let i = 0; i < 4; i++) {
      const t = ((tick * 0.045 + i / 4) % 1) * shake;
      oval(ctx, burrow.to.x + (i - 1.5) * 8 * (0.5 + t), burrow.to.y - 3 - Math.sin(t * Math.PI) * 17 * shake, 2.1, 1.8, i % 2 ? SOIL : LOOSE);
    }
  });
}

/** How far down a hole a ferret is, from 0 at the top to 1 out of sight, and whether it is the first one. Only at the very ends of the tunnel is there anything of her to see. */
const TAIL = 26;
export function dipOf(g: Game, r: Raider): { part: number; going: boolean } | null {
  const burrow = burrowOf(g.map, r.lane);
  if (!burrow) return null;
  const gone = r.d - (burrow.lands - burrow.long);
  const left = burrow.lands - r.d;
  if (gone < TAIL) return { part: gone / TAIL, going: true };
  return left < TAIL ? { part: left / TAIL, going: false } : null;
}

/** A ferret with some of her down a hole. `draw` draws her standing at the hole. */
export function drawDip(ctx: Ctx, g: Game, r: Raider, draw: (as: Raider) => void) {
  const dip = dipOf(g, r);
  const burrow = burrowOf(g.map, r.lane);
  if (!dip || !burrow) return;
  const { x, y } = dip.going ? burrow.from : burrow.to;
  ctx.save();
  // Nothing of her shows below the lip.
  ctx.beginPath();
  ctx.rect(x - 60, y - 90, 120, 93);
  ctx.clip();
  // Head first either way: over she tips, or up she comes.
  ctx.translate(x, y + 3);
  ctx.rotate(r.face * (dip.going ? 0.35 + dip.part * 0.75 : -0.35 - dip.part * 0.75));
  ctx.translate(-x, -y - 3 + dip.part * 34);
  draw({ ...r, x: x - r.face * (dip.going ? 4 : -4), y: y + 2 });
  ctx.restore();
}
