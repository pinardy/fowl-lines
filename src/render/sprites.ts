// Pictures kept between frames. Drawing a bird takes a few dozen strokes, and a late round has hundreds of things
// on the go, so each pose is drawn once on a small canvas of its own and copied from there afterwards.
//
// They are kept in two lots. When the newer one is full the older is thrown away and the newer takes its place, so
// whatever is still in use is carried over and the rest is let go.

type Ctx = CanvasRenderingContext2D;

export interface Sprite {
  c: HTMLCanvasElement;
  /** Where the thing's own origin is on the canvas, in pixels. */
  ox: number;
  oy: number;
}

/** How far a picture reaches from its origin, in units. */
export interface Box {
  left: number;
  right: number;
  up: number;
  down: number;
}

/** Pixels to a lot. */
const BUDGET = 6000000;
let newer = new Map<number, Sprite>();
let older = new Map<number, Sprite>();
let used = 0;
let scale = 0;

/** Shrinks each canvas to nothing first, since some browsers are slow to give the memory back. */
function empty(lot: Map<number, Sprite>) {
  for (const s of lot.values()) s.c.width = s.c.height = 0;
  lot.clear();
}

export function clearSprites() {
  empty(newer);
  empty(older);
  used = 0;
}

/** Sets how many pixels there are to a unit. Everything is drawn again if that has changed. */
export function setSpriteScale(k: number) {
  if (k !== scale) {
    scale = k;
    clearSprites();
  }
}

function store(key: number, s: Sprite) {
  used += s.c.width * s.c.height;
  if (used > BUDGET) {
    empty(older);
    const lot = older;
    older = newer;
    newer = lot;
    used = s.c.width * s.c.height;
  }
  newer.set(key, s);
}

/** The picture kept under a key, if there is one. */
export function findSprite(key: number): Sprite | undefined {
  const s = newer.get(key);
  if (s) return s;
  const old = older.get(key);
  if (old) {
    older.delete(key);
    store(key, old);
  }
  return old;
}

/** Draws a picture and keeps it. `shift` is a part of a pixel to move it along by. */
export function makeSprite(key: number, box: Box, draw: (ctx: Ctx) => void, shift: number = 0): Sprite {
  const ox = Math.ceil(box.left * scale) + 1;
  const oy = Math.ceil(box.up * scale) + 1;
  const canvas = document.createElement("canvas");
  canvas.width = ox + Math.ceil(box.right * scale) + 2;
  canvas.height = oy + Math.ceil(box.down * scale) + 1;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, ox + shift, oy);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  draw(ctx);
  const sprite = { c: canvas, ox, oy };
  store(key, sprite);
  return sprite;
}

/** Copies a picture to a place in pixels, facing either way. */
export function blit(ctx: Ctx, s: Sprite, x: number, y: number, flip: boolean = false) {
  if (flip) {
    ctx.setTransform(-1, 0, 0, 1, x, y);
    ctx.drawImage(s.c, -s.ox, -s.oy);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  } else ctx.drawImage(s.c, x - s.ox, y - s.oy);
}
