import type { Bird, FlockId, Game, GameEvent, Shot } from "../game/types";
import { ABILITIES } from "../game/abilities";
import { HZ } from "../game/rounds";
import { HEIGHT, WIDTH, YARDS } from "../game/yards";
import { BARN, CREAM, STRAW } from "../palette";
import type { Particles } from "./particles";
import { findSprite, makeSprite, type Sprite } from "./sprites";
import { text } from "./text";

// What a trick looks like: the burst when a bird does it, and what is seen while it lasts.

type Ctx = CanvasRenderingContext2D;

const COLOURS: Partial<Record<FlockId, string>> = { clover: "#f0b840", puddles: "#cfe8f2", rusty: CREAM, duke: BARN, ziggy: CREAM, peacock: "#8fe0d2" };

export function showTrick(p: Particles, e: Extract<GameEvent, { t: "trick" }>) {
  const colour = COLOURS[e.kind] ?? STRAW;
  p.word(e.x, e.y - 62, ABILITIES[e.kind]?.name ?? "", STRAW, 19);
  p.stars(e.x, e.y - 30, STRAW, 12);
  p.ring(e.x, e.y - 20, 34, colour);
  // Those that matter all over the yard have no edge to show.
  if (e.r < 400) p.ring(e.mid?.x ?? e.x, e.mid?.y ?? e.y, e.r, colour, 0, 24);
  if (e.kind === "rusty") p.ring(e.x, e.y, e.r * 0.6, STRAW, 0, 20);
}

/** The light of a flare over the whole yard, going down with it. */
export function drawFlare(ctx: Ctx, g: Game) {
  let left = 0;
  for (const b of g.towers) if (b.kind === "dot" && b.stunUntil <= g.tick) left = Math.max(left, b.power);
  if (!left) return;
  const strength = YARDS[g.map].time === "day" ? 0.24 : 0.3;
  ctx.fillStyle = `rgba(255,236,170,${strength * Math.min(1, left / (2 * HZ))})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

/** A ring on the ground round a bird whose trick is still going, which closes as it runs out. */
export function drawPower(ctx: Ctx, b: Bird, tick: number) {
  const lasts = (ABILITIES[b.kind]?.lasts ?? 0) * HZ;
  if (b.power <= 0 || !lasts) return;
  ctx.fillStyle = `rgba(255,226,140,${0.4 + Math.sin(tick * 0.2) * 0.12})`;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 1, 31, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = STRAW;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 1, 31, 13, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, b.power / lasts));
  ctx.stroke();
}

/** Duke's big one is a good deal bigger than the rest. */
export const bootSize = (shot: Shot): number => (shot.s.splash > 100 ? 13 : 5.2);

/** After every other sort of picture scene.ts keeps. */
const FRIGHT = 6 << 20;
/** An exclamation mark, for a raider with a fright. */
export const frightSprite = (): Sprite =>
  findSprite(FRIGHT) ?? makeSprite(FRIGHT, { left: 8, right: 8, up: 16, down: 6 }, (ctx) => text(ctx, "!", 0, 0, 18, "#ffb39f", "center", 700, 2));
