import type { ChickenDef, Game, GameEvent, LostChick, Raider } from "../game/types";
import { FLOCK } from "../game/flock";
import { isSliding } from "../game/frost";
import { isUp, isWading } from "../game/river";
import { CARROT, CREAM, INK, STRAW } from "../palette";
import { calm } from "./calm";
import { REST, RIGS, drawChicken, type Pose } from "./chicken";
import { raiderHeight } from "./critters";
import type { Particles } from "./particles";
import { BIRD_SCALE, RAIDER_SCALE, breathing, isBlinking } from "./pose";
import { findSprite, makeSprite, type Sprite } from "./sprites";
import { oval } from "./things";

// The lost chick: Pip as she was before she had found her way anywhere, with a spotted neckerchief and all she owns in a
// bundle on a stick. Nothing else in the yard is blue, so that is what to look for. She wanders, has a look at a butterfly,
// runs with her wings out, rides on the back of whoever has her, and hops about when she is home.

type Ctx = CanvasRenderingContext2D;

const BLUE = "#2f74c4";
const BLUE_DEEP = "#1d4a86";
const WAIF: ChickenDef = {
  ...FLOCK.pip,
  id: "waif",
  colors: { ...FLOCK.pip.colors, body: "#ffe272", belly: "#fff3b8", wing: "#f3bd3f", comb: "#f3bd3f" },
};
/** Her size, next to Pip's. */
const SIZE = 0.94;
const { hipY, bodyUp, rx, headX } = RIGS.chick;

/** Her bundle, on a stick over her far shoulder, `swing` from side to side. Drawn from the middle of her body. */
function drawBundle(ctx: Ctx, swing: number) {
  ctx.lineCap = "round";
  ctx.strokeStyle = "#8a5a34";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(13, 1);
  ctx.lineTo(-27, -23);
  ctx.stroke();
  ctx.save();
  ctx.translate(-26, -22);
  ctx.rotate(swing);
  // The knot, with its two ears, and then the bundle.
  ctx.fillStyle = BLUE_DEEP;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9, -5);
  ctx.lineTo(-5, 4);
  ctx.lineTo(5, 4);
  ctx.lineTo(8, -6);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 0, 12, 12, 10.5, BLUE);
  for (const [x, y] of [
    [-5, 8],
    [4, 9],
    [-1, 15],
    [7, 15],
    [-8, 14],
  ])
    oval(ctx, x, y, 1.9, 1.9, CREAM);
  ctx.restore();
}

/** Round her neck, over everything but her head. */
function drawScarf(ctx: Ctx, lift: number) {
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.moveTo(-9, -6 - lift);
  ctx.quadraticCurveTo(4, 1 - lift, 16, -6 - lift);
  ctx.lineTo(12, -0.5 - lift);
  ctx.lineTo(7, 10);
  ctx.lineTo(-2, 1 - lift);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 6, 2, 1.7, 1.7, CREAM);
  oval(ctx, 0.5, -1.4 - lift, 1.4, 1.4, CREAM);
  oval(ctx, 11.4, -1.8 - lift, 1.4, 1.4, CREAM);
}

/** All of her, between her feet and facing right, at the size of a bird before it is scaled. `bundle` is how her bundle swings, if she has it on her shoulder. */
export function drawWaif(ctx: Ctx, p: Pose, bundle: number | null = 0) {
  const onHer = (draw: () => void) => {
    ctx.save();
    ctx.translate(p.bx, -(hipY + p.by));
    ctx.rotate(p.rot);
    ctx.translate(0, -bodyUp);
    draw();
    ctx.restore();
  };
  if (bundle !== null) onHer(() => drawBundle(ctx, bundle - p.rot));
  drawChicken(ctx, WAIF, p);
  onHer(() => {
    ctx.translate(rx * 0.1 + p.hx * 0.4 + headX * 0.3, -3);
    drawScarf(ctx, p.hy * 0.5);
  });
}

/** Her feet, going. `far` is how far she has gone, and `long` how long her steps are. */
function stepping(far: number, long: number): Partial<Pose> {
  const a = far / long;
  return { f1x: Math.sin(a) * 7, f1y: Math.max(0, Math.cos(a)) * 5, f2x: -Math.sin(a) * 7, f2y: Math.max(0, -Math.cos(a)) * 5, by: 1 + Math.abs(Math.sin(a)) * 1.6 };
}

/** What she is doing now, and how her bundle hangs. */
function poseNow(g: Game, c: LostChick, tick: number): [pose: Pose, bundle: number] {
  const still = calm.matches;
  const wave = (speed: number) => (still ? 0 : Math.sin(tick * speed));
  const base = breathing(wave(0.11));
  if (isBlinking(tick, 4)) base.eye = "closed";
  // Between rounds and frames she is where the game left her, so her feet go by how far she has got.
  const moving = c.v > 0;
  const lane = { lane: c.lane, d: c.d } as Raider;
  if (moving && isSliding(g, lane)) return [{ ...base, rot: -0.12, f1x: 6, f2x: -2, wing: 0.9 + wave(0.5) * 0.4, wingExt: 1.65, beak: 0.5 }, 0.3];
  if (c.doing === "home") {
    // Up and down, as pleased as anything.
    const hop = still ? 0.4 : Math.abs(Math.sin(c.t * 0.16));
    return [{ ...base, by: hop * 13, f1y: hop * 11, f2y: hop * 11, wing: 0.8 + hop * 0.8, wingExt: 1.55, beak: hop > 0.5 ? 0.8 : 0, hrot: -0.2, eye: "happy" }, -hop * 0.5];
  }
  if (c.doing === "run") {
    // Leaning into it with her wings out, or shaking on the spot if there is no way past.
    const shake = moving ? 0 : wave(1.4) * 1.2;
    return [{ ...base, ...(moving ? stepping(c.d, 5) : {}), rot: 0.2, bx: shake, hx: 5, hrot: -0.12, wing: 0.8 + wave(0.7) * 0.6, wingExt: 1.65, beak: 0.8, eye: "open" }, -0.7 + wave(0.35) * 0.3];
  }
  if (c.doing === "skip") return [{ ...base, ...stepping(c.d, 11), rot: 0.08, hrot: -0.12, wing: 0.5 + wave(0.35) * 0.5, wingExt: 1.4, beak: 0.3, eye: "happy" }, -0.3 + wave(0.3) * 0.3];
  if (c.doing === "look" || !moving) {
    // Her head on one side, and then the other, following whatever it is.
    const tilt = still ? -0.3 : Math.sin(c.t * 0.07);
    return [{ ...base, rot: 0.1, hx: 4 + tilt * 2, hy: 2 - tilt * 3, hrot: tilt * 0.34, beak: tilt < -0.7 ? 0.35 : 0 }, 0];
  }
  return [{ ...base, ...stepping(c.d, 5.5), rot: 0.06, hx: 2 + Math.cos(c.d / 5.5) * 1.6, wing: -0.3 }, Math.sin(c.d / 11) * 0.22];
}

/** What there is to look at: a butterfly, a little way in front of her nose. */
function drawButterfly(ctx: Ctx, x: number, y: number, tick: number) {
  const still = calm.matches;
  const open = still ? 0.8 : 0.25 + Math.abs(Math.sin(tick * 0.28)) * 0.75;
  ctx.save();
  ctx.translate(x + (still ? 0 : Math.sin(tick * 0.055) * 6), y + (still ? 0 : Math.sin(tick * 0.11) * 4));
  for (const side of [-1, 1]) {
    oval(ctx, side * 3.6 * open, -2.4, 4.4 * open, 4.2, "#ffffff", side * 0.5);
    oval(ctx, side * 2.8 * open, 2.6, 3 * open, 2.8, "#f6b8d0", side * -0.4);
  }
  oval(ctx, 0, 0, 1.1, 4, INK);
  ctx.restore();
}

/** Under her feet, so that she is easy to find: a ring that breathes, over whatever the ground is. */
function drawFound(ctx: Ctx, x: number, y: number, tick: number) {
  const k = calm.matches ? 0.5 : (Math.sin(tick * 0.08) + 1) / 2;
  ctx.fillStyle = "rgba(255,246,227,0.34)";
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 21 + k * 3, 9 + k * 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** Her on the path, wherever she has got to by herself. */
export function drawLost(ctx: Ctx, g: Game, c: LostChick, tick: number) {
  const [pose, bundle] = poseNow(g, c, tick);
  const z = BIRD_SCALE * SIZE;
  const wet = isUp(g) && isWading(g.map, c);
  drawFound(ctx, c.x, c.y, tick);
  oval(ctx, c.x, c.y + 1, 13, 4.5, "rgba(20,8,2,0.3)");
  ctx.save();
  // Put down out of breath, she comes the last of the way in a hop.
  ctx.translate(c.x, c.y - Math.min(10, Math.hypot(c.ox, c.oy) * 0.5) + (wet ? 4 : 0));
  ctx.scale(c.face * z, z);
  drawWaif(ctx, pose, bundle);
  ctx.restore();
  if (wet) oval(ctx, c.x, c.y + 3, 16, 5, "rgba(66,130,164,0.72)");
  if (c.doing === "look") drawButterfly(ctx, c.x + c.face * 25, c.y - 33, tick);
}

/** How far over the ground she sits, on somebody's back. */
const seatOn = (r: Raider): number => raiderHeight(r.kind) * RAIDER_SCALE * (r.kind === "raccoon" ? 0.66 : 0.72);

/** On the back of whoever has her, looking the way she wanted to go. */
export function drawOnHisBack(ctx: Ctx, r: Raider, tick: number) {
  const z = BIRD_SCALE * SIZE * 0.86;
  const wave = (speed: number) => (calm.matches ? 0 : Math.sin(tick * speed));
  ctx.save();
  ctx.translate(r.x - r.face * 4, r.y - seatOn(r) + wave(0.3) * 1.2 + 4);
  ctx.rotate(wave(0.22) * 0.07);
  ctx.scale(-r.face * z, z);
  drawWaif(ctx, { ...REST, by: -5, rot: -0.06, hx: 3, hrot: -0.14 + wave(0.17) * 0.12, beak: 0.5 + wave(0.35) * 0.4, wing: 1 + wave(0.6) * 0.6, wingExt: 1.6, f1x: 4, f1y: 4, f2x: -3, f2y: 4, eye: "open" }, null);
  ctx.restore();
}

/** Well clear of the numbers the other pictures are kept under. */
const ARROW = 46 << 20;
const arrowSprite = (): Sprite =>
  findSprite(ARROW) ??
  makeSprite(ARROW, { left: 13, right: 13, up: 15, down: 4 }, (ctx) => {
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-8.5, -10);
    ctx.lineTo(8.5, -10);
    ctx.closePath();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = BLUE;
    ctx.fill();
  });

/** A small blue arrow over her, above everybody else, for as long as she is on her own. Whoever has her has a big red one (see aftermath.ts). */
export function drawChickMark(g: Game, tick: number, stamp: (sprite: Sprite, x: number, y: number) => void) {
  const c = g.chick;
  if (!c || c.by || c.doing === "home") return;
  stamp(arrowSprite(), c.x, c.y - 47 + (calm.matches ? 0 : Math.sin(tick * 0.13) * 2.5));
}

/** Her by herself, for the board across a gap and for the panel of whoever has her. */
export function drawWaifPicture(ctx: Ctx, scale: number) {
  ctx.save();
  ctx.scale(scale, scale);
  drawWaif(ctx, { ...REST, rot: 0.05, hx: 2 });
  ctx.restore();
}

/** What becomes of her, as it happens. */
export function showChick(e: GameEvent, p: Particles) {
  if (e.t === "caught") {
    p.feathers(e.x, e.y - 24, WAIF.colors.body, 9, 2.4);
    p.ring(e.x, e.y - 16, 40, CARROT);
  } else if (e.t === "letGo") {
    p.feathers(e.x, e.y - 24, WAIF.colors.body, 5, 1.8);
    p.ring(e.x, e.y - 14, 38, CREAM);
  } else if (e.t === "chickHome") {
    p.word(e.x + 70, e.y - 66, e.n ? `Home: +${e.n}` : "Home: free Pip", STRAW, 24);
    p.hearts(e.x, e.y - 44, 3, 9);
    p.stars(e.x, e.y - 20, STRAW, 10);
  }
}
