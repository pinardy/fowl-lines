import type { Bird, Game } from "../game/types";
import { FLOCK } from "../game/flock";
import { liftOf } from "../game/ground";
import { canStep } from "../game/market";
import { reachWith } from "../game/restat";
import { HZ } from "../game/rounds";
import { birdOf, withRiders } from "../game/state";
import { needsSight } from "../game/trees";
import { ringAt } from "../game/wind";
import { hostOf } from "../game/wren";
import { YARDS } from "../game/yards";
import { BARN, CREAM } from "../palette";
import { calm } from "./calm";
import { drawFurther, isHector } from "./pumpkins";
import { seatOn } from "./rider";
import { whereabouts } from "./sorties";
import { drawOutlook } from "./trees";

// What there is to see of the rosettes a bird could have next: a small arrow over whoever there is corn for, and how far
// the one who is picked would reach with a step that is being thought about.

type Ctx = CanvasRenderingContext2D;
export { calm };

const TURN = Math.PI * 2;

/** The red rosette and the blue one, and a breath of each for the ground she would gain. */
const RIBBONS = [BARN, "#3a6ea5"] as const;
const GAINS = ["rgba(255,218,205,0.36)", "rgba(208,226,255,0.4)"] as const;

/** An arrow pointing up with its middle at a place, `z` from there to its tip. */
function traceArrow(ctx: Ctx, x: number, y: number, z: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - z);
  ctx.lineTo(x + z, y + z * 0.1);
  ctx.lineTo(x + z * 0.42, y + z * 0.1);
  ctx.lineTo(x + z * 0.42, y + z * 0.9);
  ctx.lineTo(x - z * 0.42, y + z * 0.9);
  ctx.lineTo(x - z * 0.42, y + z * 0.1);
  ctx.lineTo(x - z, y + z * 0.1);
  ctx.closePath();
}

/** One arrow: red or blue for the rosette it stands for, or half of each. */
function drawArrow(ctx: Ctx, x: number, y: number, z: number, red: boolean, blue: boolean) {
  traceArrow(ctx, x, y, z);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = z * 0.5;
  ctx.stroke();
  ctx.fillStyle = RIBBONS[red ? 0 : 1];
  ctx.fill();
  if (!red || !blue) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y - z, z, z * 2);
  ctx.clip();
  traceArrow(ctx, x, y, z);
  ctx.fillStyle = RIBBONS[1];
  ctx.fill();
  ctx.restore();
}

/** How long it is quiet before the arrows come up, so that they do not flicker between rounds that send themselves, how
    long they stay, and how long they take to come and go, in ticks. */
const WAIT = 70;
const STAY = 6 * HZ;
const FADE = 25;

/** When the yard last went quiet, and when there was last something new to say. */
let quiet = -1;
let fresh = 0;
let last = "";

/** How plain the arrows are just now. Late in a game they would be over nearly everybody, so they show for a while and go,
    and come back when somebody is tapped, or corn is spent. */
function plainness(g: Game, { marks, selected, now }: { marks: boolean; selected: number; now: number }): number {
  if (!marks) quiet = -1;
  // A clock that has gone back is another yard's.
  else if (quiet < 0 || now < quiet) quiet = fresh = now;
  if (quiet < 0) return 0;
  const says = `${Math.floor(g.corn)}|${selected}`;
  if (says !== last) fresh = now;
  last = says;
  const up = (now - quiet - WAIT) / FADE;
  const down = (Math.max(fresh, quiet + WAIT) + STAY - now) / FADE;
  return Math.max(0, Math.min(1, up, down));
}

/** Where the middle of her arrow goes: clear of her comb, and of the bar over a hurt Tom. */
function overHead(g: Game, b: Bird, z: number): { x: number; y: number } {
  const { goes, breed, size } = FLOCK[b.kind];
  // Two of them one above the other have theirs side by side.
  const host = hostOf(g, b);
  if (host || b.rider) {
    const at = seatOn(g, host ?? b);
    return { x: at.x + (host ? z : -z) * 1.25, y: at.y - 24 - z * 0.6 };
  }
  const { x, y } = goes ? whereabouts(g, b) : { x: b.x, y: b.y - liftOf(g.map, b) };
  return { x, y: y - (breed === "chick" ? 52 : 66) * size - z * 0.6 - (b.kind === "tom" && b.hp < b.s.hp ? 14 : 0) };
}

/** An arrow over everybody who has a next step there is corn for. The one who is picked goes without: her panel says it. */
export function drawArrows(ctx: Ctx, g: Game, view: { marks: boolean; selected: number; now: number; words: number }) {
  const plain = plainness(g, view);
  if (!plain) return;
  const z = view.words > 1 ? 9.5 : 7.5;
  ctx.globalAlpha = plain;
  for (const b of withRiders(g.towers)) {
    if (b.id === view.selected) continue;
    const red = canStep(g, b, 0);
    const blue = canStep(g, b, 1);
    if (!red && !blue) continue;
    const { x, y } = overHead(g, b, z);
    drawArrow(ctx, x, y + (calm.matches ? 0 : Math.sin(view.now * 0.05 + b.id) * 1.5), z, red, blue);
  }
  ctx.globalAlpha = 1;
}

/** How far whoever is picked would reach with the step being thought about, if that is any different: a plain ring in the
    rosette's colour, and between there and how far she reaches now, the ground she would gain, less what a tree is in the way of. */
export function drawTrying(ctx: Ctx, g: Game, view: { trying: number | null; selected: number }) {
  const her = birdOf(g, view.selected);
  if (!her || view.trying === null) return;
  // What a Wren learns is for the bird she is on.
  const b = hostOf(g, her) ?? her;
  if (isHector(b.kind)) return drawFurther(ctx, g, her, b, view.trying, RIBBONS[view.trying], GAINS[view.trying]);
  const reach = reachWith(g, her, view.trying);
  if (!reach) return;
  const now = b.s.range || b.s.splash || 0;
  const [mid, was] = [ringAt(g, b, reach), ringAt(g, b, now)];
  ctx.save();
  ctx.beginPath();
  ctx.arc(mid.x, mid.y, reach, 0, TURN);
  ctx.closePath();
  ctx.arc(was.x, was.y, now, 0, TURN);
  ctx.clip("evenodd");
  if (YARDS[g.map].trees?.length && needsSight(b.kind)) drawOutlook(ctx, g.map, b, reach);
  else {
    ctx.fillStyle = GAINS[view.trying];
    ctx.fillRect(mid.x - reach, mid.y - reach, reach * 2, reach * 2);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(mid.x, mid.y, reach, 0, TURN);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.strokeStyle = RIBBONS[view.trying];
  ctx.lineWidth = 3.5;
  ctx.stroke();
}
