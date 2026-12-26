import type { Point, Tree } from "../game/types";
import { outlook } from "../game/trees";
import { isWinter } from "../game/frost";
import { YARDS } from "../game/yards";
import { CREAM } from "../palette";
import { blit, findSprite, makeSprite } from "./sprites";
import { blank, oval } from "./things";

// Apple trees, and the shade they throw across a bird's ring. A tree is painted into the backdrop, and copied over the
// top of whoever is behind it. Where they are planted (yards.ts) keeps their crowns off the path.

type Ctx = CanvasRenderingContext2D;

/** How far a crown reaches from the foot of its trunk, for a tree a unit wide: up, down and to each side. */
export const CROWN = { up: 2.35, down: 0.25, side: 1.36 };

/** Clumps of leaves, from the back to the front: where, how big, and how much in the light. */
const CLUMPS: readonly [x: number, y: number, r: number, light: 0 | 1 | 2][] = [
  [0, -1.2, 0.98, 0],
  [-0.74, -0.86, 0.6, 0],
  [0.76, -0.84, 0.58, 0],
  [0, -0.74, 0.66, 0],
  [-0.62, -1.14, 0.62, 1],
  [0.62, -1.1, 0.6, 1],
  [-0.14, -1.52, 0.72, 1],
  [0.06, -0.98, 0.7, 1],
  [-0.46, -1.52, 0.5, 2],
  [0.3, -1.72, 0.42, 2],
  [-0.74, -1.12, 0.32, 2],
  [0.02, -1.18, 0.4, 2],
  [0.66, -1.26, 0.34, 2],
];
const LEAVES = ["#2f7a43", "#439350", "#5cab5c"];
const APPLES: readonly [x: number, y: number][] = [
  [-0.86, -0.72],
  [-0.4, -0.9],
  [0.3, -0.62],
  [0.84, -0.94],
  [-0.24, -1.42],
  [0.42, -1.34],
  [-0.66, -1.56],
  [0.14, -1.86],
  [0.02, -0.4],
];

/** The snow on a tree, on top of each clump that sticks out. */
function paintSnow(ctx: Ctx, r: number, way: number) {
  for (const [dy, size, fill] of [
    [-0.28, 0.8, "#b9cbdc"],
    [-0.36, 0.72, "#f1f7fb"],
  ] as const)
    for (const [x, y, wide, light] of CLUMPS) if (light) oval(ctx, x * r * way, (y + dy * wide) * r, size * wide * r, size * wide * r * 0.5, fill);
}

/** One apple tree, the foot of its trunk on the origin. `n` turns it about, so that no two next to each other match. */
function paintTree(ctx: Ctx, r: number, n: number, snowy: boolean = false) {
  const way = n % 2 ? -1 : 1;
  // Its shade on the grass, which is the part that stops a throw.
  oval(ctx, 0, 0, r * 1.16, r * 0.62, "rgba(16,44,24,0.2)");
  oval(ctx, 0, 0, r, r * 0.5, "rgba(16,44,24,0.24)");
  // Windfalls.
  for (const [x, y] of [
    [0.72, 0.2],
    [-0.6, 0.3],
    [-0.9, 0.04],
  ].slice(0, 1 + (n % 3)))
    apple(ctx, x * r * way, y * r, 2.6);
  // The trunk, and two boughs going up into the leaves.
  ctx.fillStyle = "#6b4a30";
  ctx.beginPath();
  ctx.moveTo(-r * 0.26, r * 0.1);
  ctx.quadraticCurveTo(-r * 0.1, -r * 0.2, -r * 0.15, -r * 0.8);
  ctx.lineTo(r * 0.17, -r * 0.8);
  ctx.quadraticCurveTo(r * 0.1, -r * 0.2, r * 0.28, r * 0.1);
  ctx.quadraticCurveTo(0, r * 0.2, -r * 0.26, r * 0.1);
  ctx.fill();
  ctx.fillStyle = "#85603f";
  ctx.fillRect(-r * 0.09 * way - 1.5, -r * 0.7, 3, r * 0.68);
  for (const [x, y, size, light] of CLUMPS) oval(ctx, x * r * way, y * r, size * r, size * r * 0.86, LEAVES[light]);
  // Leaves that catch the light, and the apples.
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + n;
    const out = 0.24 + ((i * 37) % 60) / 100;
    oval(ctx, Math.cos(a) * out * r * 0.95, -r * 1.3 + Math.sin(a) * out * r * 0.8, 3, 1.5, i % 3 ? "#79c06c" : "#2f7a43", a);
  }
  if (snowy) paintSnow(ctx, r, way);
  APPLES.forEach(([x, y], i) => (i + n) % 5 !== 0 && apple(ctx, x * r * way, y * r, 3.5));
}

export function apple(ctx: Ctx, x: number, y: number, size: number) {
  oval(ctx, x, y + 0.6, size, size * 0.96, "#a52c22");
  oval(ctx, x - 0.3, y, size * 0.86, size * 0.82, "#d9432f");
  oval(ctx, x - size * 0.34, y - size * 0.32, size * 0.3, size * 0.24, "#ffd9c2");
}

/** All of a yard's trees, for the backdrop, the furthest away first. */
export function paintTrees(ctx: Ctx, map: number) {
  [...(YARDS[map].trees ?? [])]
    .map((t, i) => ({ t, i }))
    .sort((a, b) => a.t.y - b.t.y)
    .forEach(({ t, i }) => {
      ctx.save();
      ctx.translate(t.x, t.y);
      paintTree(ctx, t.r, i, isWinter(map));
      ctx.restore();
    });
}

/** Where the trees are kept among the sprites, clear of the numbers scene.ts and reek.ts use. */
const TREE = 25 << 20;

/** What has ever been laid over a picture, so that each can be told from the others by a number: 0 for nothing, 1 for the first there was. */
const murks: string[] = [];
export function murkNo(murk: string | null): number {
  if (!murk) return 0;
  if (!murks.includes(murk)) murks.push(murk);
  return murks.indexOf(murk) + 1;
}

/** Puts a picture in the same light as the backdrop, which has had `wash` multiplied over it, and `murk` laid on top in fog. */
export function inLight(ctx: Ctx, wash: string | null, murk: string | null) {
  const { canvas } = ctx;
  const plain = blank(canvas.width, canvas.height);
  plain.drawImage(canvas, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = wash ?? "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (murk) {
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = murk;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  // Only as much of that as is tree.
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(plain.canvas, 0, 0);
}

/** A tree over the top of whoever is behind it, `k` pixels to the unit, in the light the yard is in. */
export function drawTree(ctx: Ctx, t: Tree, n: number, k: number, wash: string | null, murk: string | null, snowy: boolean = false) {
  const { up, down, side } = CROWN;
  // The light a yard is in only ever changes for a full moon.
  const key = TREE + (n * 3 + murkNo(murk) + (snowy ? 1000 : 0)) * 1000 + (wash ? parseInt(wash.slice(1), 16) % 997 : 999);
  const sprite =
    findSprite(key) ??
    makeSprite(key, { left: t.r * side, right: t.r * side, up: t.r * up, down: t.r * (down + 0.4) }, (c) => {
      paintTree(c, t.r, n, snowy);
      if (wash || murk) inLight(c, wash, murk);
    });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  blit(ctx, sprite, Math.round(t.x * k), Math.round(t.y * k));
  ctx.setTransform(k, 0, 0, k, 0, 0);
}

/**
 * The inside of a bird's ring among trees: bright where she can see the ground, and dark where she cannot. Whatever is in the
 * air she can hit anywhere in it.
 */
export function drawOutlook(ctx: Ctx, map: number, from: Point, range: number) {
  const shape = outlook(map, from, range);
  const trace = () => shape.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.beginPath();
  ctx.arc(from.x, from.y, range, 0, Math.PI * 2);
  ctx.closePath();
  trace();
  ctx.closePath();
  ctx.fillStyle = "rgba(24,18,48,0.42)";
  ctx.fill("evenodd");
  ctx.beginPath();
  trace();
  ctx.closePath();
  ctx.fillStyle = "rgba(255,246,227,0.26)";
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
