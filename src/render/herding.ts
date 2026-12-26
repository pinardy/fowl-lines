import type { Game, Point, Sheepdog } from "../game/types";
import { BREATHER, HERDS, dogOf, errandAt, isReady, isSwimming, minds, boundFor, type Errand } from "../game/dog";
import { dogRest } from "../game/trophies";
import { BALE, baleNear } from "../game/ground";
import { RAIDERS } from "../game/raiders";
import { HZ } from "../game/rounds";
import { HEIGHT, WIDTH, isAir, isLoft, nearestOn, pathOf, pathsOf, pointAt } from "../game/yards";
import { CREAM, STRAW } from "../palette";
import { DOG_SCALE, drawDog, drawSwimmer, type DogMood } from "./dog";
import { WALL } from "./scenery";
import { drawRipple, oval } from "./things";

// The sheepdog in the yard: where she is and what she looks like there, and while the player is about to send her, the
// paths lit up to be tapped and the ring she would herd.

type Ctx = CanvasRenderingContext2D;

const calm = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

/** Where she would be sent, with her in hand, if the pointer is anywhere to go by. */
export interface DogGhost {
  to: Errand | null;
}
export const dogGhost = (g: Game, x: number, y: number, show: boolean): DogGhost => ({ to: show ? errandAt(g, { x, y }) : null });

const bossBy = (g: Game, dog: Sheepdog): boolean => g.raiders.some((r) => RAIDERS[r.kind].boss && minds(g, r) && Math.hypot(r.x - dog.x, r.y - dog.y) <= HERDS);

function moodOf(g: Game, dog: Sheepdog): DogMood {
  // Not off yet, as the yard is stopped, or sitting at the crossing until a train has gone by.
  if (!dog.t && (dog.doing === "out" || dog.doing === "back")) return "ready";
  if (dog.doing === "out") return "runs";
  if (dog.doing === "back") return "trots";
  if (dog.doing === "herd" || dog.doing === "wait") return bossBy(g, dog) ? "cowers" : "crouches";
  return dog.rest > 0 ? "pants" : g.phase === "wave" ? "ready" : "rests";
}

/** From side to side in front of them, across the path. */
function weave(g: Game, dog: Sheepdog): Point {
  if (dog.doing !== "herd") return dog;
  const { dx, dy } = pointAt(pathOf(g.map, dog.lane), dog.d);
  const off = Math.sin(dog.t * 0.13) * 13;
  return { x: dog.x - dy * off, y: dog.y + dx * off };
}

/** How much of her breath she has back, round her on the ground. */
function breathRing(ctx: Ctx, dog: Sheepdog, whole: number) {
  const back = 1 - Math.min(1, dog.rest / (whole * HZ));
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(43,26,18,0.35)";
  ctx.beginPath();
  ctx.ellipse(dog.x, dog.y - 1, 40, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = STRAW;
  ctx.beginPath();
  ctx.ellipse(dog.x, dog.y - 1, 40, 13, 0, -Math.PI / 2, -Math.PI / 2 + back * Math.PI * 2);
  ctx.stroke();
}

/** Her, to go among everybody else, nearest the front last. `inHand` is while the player is showing her where to go. */
export function dogThings(ctx: Ctx, g: Game, tick: number, inHand: boolean): { y: number; draw(): void }[] {
  const dog = dogOf(g);
  if (!dog) return [];
  const at = weave(g, dog);
  return [
    {
      y: at.y,
      draw() {
        const mood = moodOf(g, dog);
        const lies = dog.doing === "home" || mood === "ready";
        const t = lies ? (calm?.matches ? 40 : tick) : dog.t;
        const wet = !lies && isSwimming(g, at);
        const lift = !wet && baleNear(g.map, at.x, at.y) ? BALE.lift : 0;
        if (mood === "pants") breathRing(ctx, dog, BREATHER * dogRest(g));
        if (inHand) {
          ctx.strokeStyle = CREAM;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(dog.x, dog.y - 1, 40, 13, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (!wet) oval(ctx, at.x, at.y - lift + 1, 25, 5.5, "rgba(20,8,2,0.24)");
        ctx.save();
        ctx.translate(at.x, at.y - lift + (wet ? 4 : 0));
        ctx.scale(dog.face * DOG_SCALE, DOG_SCALE);
        if (wet) drawSwimmer(ctx, dog.t, mood);
        else drawDog(ctx, mood, dog.doing === "wait" ? 20 + (dog.t % 8) : t);
        ctx.restore();
        if (wet) drawRipple(ctx, at.x, at.y + 4, 40, dog.t);
      },
    },
  ];
}

function pawPrint(ctx: Ctx, x: number, y: number, size: number, fill: string) {
  oval(ctx, x, y + size * 0.3, size * 0.55, size * 0.42, fill);
  for (const [dx, dy] of [[-0.62, -0.18], [-0.22, -0.52], [0.24, -0.52], [0.64, -0.18]]) oval(ctx, x + dx * size, y + dy * size, size * 0.19, size * 0.25, fill);
}

function ring(ctx: Ctx, at: Point, tick: number, print: boolean) {
  ctx.save();
  ctx.fillStyle = "rgba(255,246,227,0.2)";
  ctx.strokeStyle = "rgba(255,246,227,0.95)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = calm?.matches ? 0 : -tick * 0.3;
  ctx.beginPath();
  ctx.arc(at.x, at.y, HERDS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (print) pawPrint(ctx, at.x, at.y, 24, CREAM);
}

/** How far apart the prints are along a path. */
const APART = 84;
/** Every path there is to be tapped, with her prints going up it from the henhouse. */
function lightUp(ctx: Ctx, g: Game, now: number) {
  const t = calm?.matches ? 0 : now;
  const paths = pathsOf(g.map).filter((_, lane) => !isLoft(g.map, lane) && !isAir(g.map, lane));
  ctx.save();
  // Not up the henhouse wall.
  ctx.beginPath();
  ctx.rect(WALL, 0, WIDTH - WALL, HEIGHT);
  ctx.clip();
  ctx.lineCap = "butt";
  ctx.strokeStyle = CREAM;
  ctx.globalAlpha = 0.38 + Math.sin(t * 0.12) * 0.12;
  ctx.lineWidth = 46;
  ctx.beginPath();
  for (const { xs, ys, n } of paths) {
    ctx.moveTo(xs[0], ys[0]);
    for (let i = 3; i < n; i += 3) ctx.lineTo(xs[i], ys[i]);
  }
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  const print = (x: number, y: number) => pawPrint(ctx, x, y, 11, CREAM);
  paths.forEach((path, i) => {
    for (let d = path.length - 40 - ((t * 0.5) % APART); d > 0; d -= APART) {
      const { x, y } = pointAt(path, d);
      // Where two of them are the same path there is only one lot.
      if (!paths.slice(0, i).some((other) => nearestOn(other, x, y).gap < 30)) print(x, y);
    }
  });
  ctx.restore();
}

/** On the ground: the paths, for as long as one of them is to be tapped, and where she is off to. `now` goes on while the yard is stopped. */
export function drawErrand(ctx: Ctx, g: Game, ghost: DogGhost | null | undefined, now: number) {
  const dog = dogOf(g);
  if (!dog) return;
  if (ghost && isReady(g)) {
    lightUp(ctx, g, now);
    if (ghost.to) ring(ctx, ghost.to, now, true);
  }
  if (dog.doing === "out") ring(ctx, boundFor(g, { ...dog }), now, true);
  else if (dog.doing === "herd" || dog.doing === "wait") ring(ctx, dog, now, false);
}
