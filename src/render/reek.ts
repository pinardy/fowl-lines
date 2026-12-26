import type { Bird, Raider } from "../game/types";
import { FLOCK } from "../game/flock";
import { RAIDERS } from "../game/raiders";
import { INK } from "../palette";
import { blit, findSprite, makeSprite } from "./sprites";
import { oval } from "./things";

// What a skunk smells like, as far as that can be drawn.

type Ctx = CanvasRenderingContext2D;

/** Where the haze is kept among the sprites, well clear of the numbers scene.ts uses. */
const HAZE = 24 << 20;
/** Puffs drifting about in it. */
const PUFFS = 7;

/** The haze round a skunk, as wide as the smell reaches. It goes on the ground, under everybody. */
export function drawHaze(ctx: Ctx, r: Raider, tick: number, k: number) {
  const { reek } = RAIDERS[r.kind];
  if (!reek) return;
  const wide = reek.reach;
  const haze =
    findSprite(HAZE) ??
    makeSprite(HAZE, { left: wide, right: wide, up: wide, down: wide }, (c) => {
      const fog = c.createRadialGradient(0, 0, 0, 0, 0, wide);
      fog.addColorStop(0, "rgba(214,206,60,0.42)");
      fog.addColorStop(0.7, "rgba(206,204,70,0.26)");
      fog.addColorStop(0.93, "rgba(206,204,70,0.2)");
      fog.addColorStop(1, "rgba(206,204,70,0)");
      oval(c, 0, 0, wide, wide, "transparent");
      c.fillStyle = fog;
      c.fill();
    });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  blit(ctx, haze, Math.round(r.x * k), Math.round(r.y * k));
  ctx.setTransform(k, 0, 0, k, 0, 0);
  for (let i = 0; i < PUFFS; i++) {
    // Each one wanders out from the skunk, swells, and fades before it gets to the edge.
    const t = ((tick * 0.006 + i / PUFFS + r.id * 0.13) % 1 + 1) % 1;
    const a = i * 2.4 + tick * 0.004;
    const out = 16 + t * (wide - 34);
    const size = 5 + t * 9;
    ctx.globalAlpha = 0.5 * Math.sin(t * Math.PI);
    oval(ctx, r.x + Math.cos(a) * out, r.y - 8 + Math.sin(a) * out * 0.8, size * 1.25, size * 0.85, "#dfe07a");
  }
  ctx.globalAlpha = 1;
}

export const TALL = { rooster: 72, hen: 62, chick: 44, goose: 66, owl: 62, turkey: 74, wren: 34, peacock: 66 };

/** Three wavy lines over a bird who has caught a whiff of it. */
export function drawWhiff(ctx: Ctx, b: Bird, tick: number) {
  const def = FLOCK[b.kind];
  const y = b.y - TALL[def.breed] * def.size;
  const line = () => {
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      const x = b.x + i * 8;
      const up = i ? 0 : 3;
      ctx.moveTo(x, y - up);
      for (let s = 1; s <= 6; s++) ctx.lineTo(x + Math.sin(s * 1.15 - tick * 0.12 + i) * 2.4, y - up - s * 2.3);
    }
    ctx.stroke();
  };
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  line();
  ctx.strokeStyle = "#dfe35a";
  ctx.lineWidth = 2.6;
  line();
}
