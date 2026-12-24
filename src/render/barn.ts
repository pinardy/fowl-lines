import type { Game, Point, Pond, Raider } from "../game/types";
import { FLOCK } from "../game/flock";
import { lightOf, liftOf } from "../game/ground";
import { LIFT, RAMP, heightOf } from "../game/loft";
import { isOn } from "../game/overlap";
import { springTo } from "../game/queenie";
import { RAIDERS } from "../game/raiders";
import { HEIGHT, PATH_HALF, WIDTH, YARDS, pathOf } from "../game/yards";
import { CREAM, CREAM_DEEP } from "../palette";
import { paintBale } from "./ground";
import { HEDGE, HORIZON, WALL, henhouse, onPath, rect, scatter } from "./scenery";
import { blank, fillRound, oval } from "./things";

// The barn: a floor of boards with straw on it, a wall with stalls where the sky would be, lanterns, and a stack of hay
// for the raiders to come out from behind. Then the beams, which go over the heads of whoever is on the floor. They are
// painted on a sheet of their own that lets a bird show through wherever there is one behind it.

type Ctx = CanvasRenderingContext2D;

const BOARDS = ["#a97d55", "#a3774f", "#ae835b", "#9f7349"];
const SEAM = "#86603d";
const TIMBER = "#e0b077";
const TIMBER_DEEP = "#8a5730";
const OUTLINE = "#4b2c19";
/** Where the wall meets the floor. */
const SKIRTING = HORIZON + 12;
/** Half as wide as a beam is, from above, and how thick it is from the side. */
const HALF = 8;
const THICK = 7;
/** The lanterns along the wall. */
const LANTERNS: readonly Point[] = [
  { x: 306, y: 30 },
  { x: 668, y: 30 },
  { x: 940, y: 30 },
];
/** What holds the beams up. */
const POSTS = [110, 295, 530, 700];

/** Straw lying about: a stalk here and there, bent whichever way it fell. */
function straw(ctx: Ctx, x: number, y: number, long: number, rnd: () => number) {
  const a = rnd() * Math.PI;
  ctx.strokeStyle = rnd() > 0.5 ? "#e3bd6a" : "#cfa24c";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(a) * long, y - Math.sin(a) * long * 0.6);
  ctx.quadraticCurveTo(x + rnd() * 4, y - rnd() * 4, x + Math.cos(a) * long, y + Math.sin(a) * long * 0.6);
  ctx.stroke();
}

/** Runs a line along a path, `up` off the floor at each step, and `over` to the right of it as one walks. */
function trace(ctx: Ctx, map: number, lane: number, up: (d: number) => number = () => 0, over: number = 0) {
  const { xs, ys, n, length } = pathOf(map, lane);
  ctx.beginPath();
  for (let i = 0; i < n; i += 2) {
    const j = Math.min(n - 2, i);
    const dx = xs[j + 1] - xs[j];
    const dy = ys[j + 1] - ys[j];
    const long = Math.hypot(dx, dy) || 1;
    ctx.lineTo(xs[i] - (dy / long) * over, ys[i] + (dx / long) * over - up((i / (n - 1)) * length));
  }
}

/** The back wall, with the last of the evening in its windows and somebody at home in two of the stalls. */
function backWall(ctx: Ctx, rnd: () => number) {
  rect(ctx, 0, 0, WIDTH, SKIRTING, "#6d4530");
  for (let x = WALL; x < WIDTH; x += 17) {
    rect(ctx, x, 0, 16, SKIRTING, rnd() > 0.5 ? "#744b34" : "#694130");
    rect(ctx, x + 16, 0, 1.4, SKIRTING, "#4d2e20");
  }
  rect(ctx, WALL, 4, WIDTH, 6, "#53321f");
  for (const x of [196, 500, 830]) {
    fillRound(ctx, x - 35, 7, 70, 38, 3, "#c89a63");
    const sky = ctx.createLinearGradient(0, 10, 0, 42);
    sky.addColorStop(0, "#5a5a9a");
    sky.addColorStop(0.6, "#e8845c");
    sky.addColorStop(1, "#fbd58c");
    rect(ctx, x - 31, 11, 62, 30, sky);
    rect(ctx, x - 2, 11, 4, 30, "#c89a63");
    rect(ctx, x - 31, 24, 62, 3, "#c89a63");
    rect(ctx, x - 38, 43, 76, 4, "#a87a48");
  }
  rect(ctx, WALL, SKIRTING - 5, WIDTH, 5, "#4d2e20");
}

/** A stall against the wall: a post at each side, a half door with a cross on it, and whoever lives there looking over the top. */
function stall(ctx: Ctx, x: number, who: "cow" | "horse", rnd: () => number) {
  const wide = 92;
  const top = 48;
  const foot = 92;
  oval(ctx, x, foot + 1, wide / 2 + 10, 6, "rgba(40,18,6,0.3)");
  rect(ctx, x - wide / 2, 14, wide, foot - 14, "#3a2117");
  if (who === "cow") {
    oval(ctx, x - 24, 30, 9, 4.4, "#5d3a28", 0.35);
    oval(ctx, x + 24, 30, 9, 4.4, "#5d3a28", -0.35);
    oval(ctx, x, 34, 17, 16, "#7b5138");
    oval(ctx, x, 31, 6, 12, "#f1e3cb");
    oval(ctx, x, 47, 13, 9, "#e9b9a4");
    for (const side of [-1, 1]) {
      oval(ctx, x + side * 5, 47, 1.8, 2.4, "#8b4d43");
      oval(ctx, x + side * 10, 32, 2.2, 2.6, "#20120c");
      ctx.strokeStyle = CREAM_DEEP;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + side * 12, 22);
      ctx.quadraticCurveTo(x + side * 21, 20, x + side * 20, 12);
      ctx.stroke();
    }
  } else {
    // Side on, with a dark mane.
    ctx.fillStyle = "#c98a4d";
    ctx.beginPath();
    ctx.moveTo(x + 26, 60);
    ctx.quadraticCurveTo(x + 24, 24, x + 4, 17);
    ctx.lineTo(x - 21, 38);
    ctx.quadraticCurveTo(x - 25, 47, x - 15, 48);
    ctx.lineTo(x + 2, 42);
    ctx.lineTo(x + 4, 60);
    ctx.fill();
    ctx.strokeStyle = "#4a2a1b";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 7, 18);
    ctx.quadraticCurveTo(x + 27, 27, x + 28, 54);
    ctx.stroke();
    ctx.fillStyle = "#c98a4d";
    ctx.beginPath();
    ctx.moveTo(x + 1, 20);
    ctx.lineTo(x + 5, 7);
    ctx.lineTo(x + 9, 20);
    ctx.fill();
    oval(ctx, x - 1, 28, 2, 2.4, "#20120c");
    oval(ctx, x - 18, 41, 1.6, 1.2, "#6d4120");
  }
  rect(ctx, x - wide / 2, top + 4, wide, foot - top - 4, "#9a6638");
  ctx.strokeStyle = "#c48d52";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - wide / 2 + 4, foot - 4);
  ctx.lineTo(x + wide / 2 - 4, top + 8);
  ctx.moveTo(x - wide / 2 + 4, top + 8);
  ctx.lineTo(x + wide / 2 - 4, foot - 4);
  ctx.stroke();
  rect(ctx, x - wide / 2, top, wide, 6, "#c48d52");
  rect(ctx, x - wide / 2, foot - 5, wide, 5, "#c48d52");
  for (const side of [-1, 1]) rect(ctx, x + (side * wide) / 2 - 4, 8, 8, foot - 6, TIMBER_DEEP);
  for (let i = 0; i < 12; i++) straw(ctx, x + (rnd() - 0.5) * wide, foot + 1 + rnd() * 6, 6, rnd);
}

function lantern(ctx: Ctx, { x, y }: Point, lit: boolean) {
  ctx.strokeStyle = "#2a1a12";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, y - 13);
  ctx.stroke();
  fillRound(ctx, x - 9, y - 10, 18, 24, 5, lit ? "#ffe39a" : "#39302f");
  if (lit) {
    oval(ctx, x, y + 3, 4, 7.4, "#f08a2c");
    oval(ctx, x, y + 5, 2.2, 4.4, "#fff6d8");
  }
  rect(ctx, x - 11, y - 13, 22, 4, "#2a1a12");
  rect(ctx, x - 11, y + 13, 22, 4, "#2a1a12");
}

/** A drinking trough, for whoever likes to be on the water. */
function trough(ctx: Ctx, { x, y, rx, ry }: Pond) {
  oval(ctx, x + 3, y + ry + 10, rx + 10, 10, "rgba(40,18,6,0.35)");
  fillRound(ctx, x - rx - 5, y - ry + 12, (rx + 5) * 2, ry * 2 + 2, 7, "#6d4529");
  for (const at of [-0.6, 0, 0.6]) rect(ctx, x + at * rx - 1, y + ry - 8, 2, 20, "#51311c");
  fillRound(ctx, x - rx - 7, y - ry - 6, (rx + 7) * 2, ry * 2 + 9, 9, "#c08c56");
  fillRound(ctx, x - rx + 1, y - ry + 1, rx * 2 - 2, ry * 2 - 5, 6, "#2f6d8c");
  fillRound(ctx, x - rx + 1, y - ry + 7, rx * 2 - 2, ry * 2 - 11, 6, "#4f9cbd");
  ctx.strokeStyle = "rgba(230,245,251,0.55)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (const [dx, dy] of [
    [-34, -10],
    [26, -16],
    [38, 12],
    [-18, 17],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx - 8, y + dy);
    ctx.quadraticCurveTo(x + dx, y + dy - 4, x + dx + 8, y + dy);
    ctx.stroke();
  }
}

/** Paints the whole barn, all but the hay at the right: `paintYard` hands over to this. */
export function paintBarn(ctx: Ctx, map: number) {
  const yard = YARDS[map];
  const rnd = scatter(77 + map * 13);
  backWall(ctx, rnd);
  // The floor: long boards, with a joint in each here and there.
  for (let y = SKIRTING, row = 0; y < HEIGHT; y += 24, row++) {
    rect(ctx, WALL, y, WIDTH - WALL, 24, BOARDS[Math.floor(rnd() * BOARDS.length)]);
    for (let x = WALL + rnd() * 180; x < WIDTH; x += 150 + rnd() * 160) {
      rect(ctx, x, y, 90, 24, BOARDS[Math.floor(rnd() * BOARDS.length)]);
      rect(ctx, x, y, 1.6, 24, SEAM);
      for (const dy of [6, 17]) oval(ctx, x + 5, y + dy, 1.2, 1.2, "#5f4128");
    }
    rect(ctx, WALL, y, WIDTH - WALL, 1.6, SEAM);
  }
  // The way across it, worn pale by a great many feet, with the boards still showing.
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  trace(ctx, map, 0);
  for (const [fill, wide] of [
    ["#7d5838", PATH_HALF * 2 + 10],
    ["#d2a878", PATH_HALF * 2 + 3],
    ["#dcb688", PATH_HALF * 1.5],
    ["#e4c298", PATH_HALF * 0.8],
  ] as const) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide;
    ctx.stroke();
  }
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  for (let y = SKIRTING + 24; y < HEIGHT; y += 24) rect(ctx, WALL, y, HEDGE - WALL, 1.6, "rgba(150,108,70,0.55)");
  ctx.restore();
  // Light from the windows, lying across the boards.
  for (const x of [196, 500, 830]) {
    const light = ctx.createLinearGradient(0, SKIRTING, 0, 330);
    light.addColorStop(0, "rgba(255,205,140,0.34)");
    light.addColorStop(1, "rgba(255,205,140,0)");
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(x - 30, SKIRTING);
    ctx.lineTo(x + 30, SKIRTING);
    ctx.lineTo(x - 10, 330);
    ctx.lineTo(x - 120, 330);
    ctx.fill();
  }
  const path = pathOf(map);
  ctx.lineCap = "round";
  for (let i = 0; i < 330; i++) {
    const x = WALL + 30 + rnd() * (HEDGE - WALL - 40);
    const y = SKIRTING + 44 + rnd() * (HEIGHT - SKIRTING - 50);
    if (!onPath(path, x, y) || i % 6 === 0) straw(ctx, x, y, 4 + rnd() * 5, rnd);
  }
  // Drifts of it by the henhouse and the hay.
  for (let i = 0; i < 150; i++) straw(ctx, (i % 2 ? WALL + 4 : HEDGE - 16) + rnd() * 22, SKIRTING + rnd() * (HEIGHT - SKIRTING), 7, rnd);
  for (const p of yard.ponds) trough(ctx, p);
  for (const at of LANTERNS) {
    const glow = ctx.createRadialGradient(at.x, at.y, 6, at.x, at.y, 170);
    glow.addColorStop(0, "rgba(255,214,120,0.5)");
    glow.addColorStop(1, "rgba(255,214,120,0)");
    rect(ctx, at.x - 170, 0, 340, 200, glow);
  }
  stall(ctx, 594, "cow", rnd);
  stall(ctx, 742, "horse", rnd);
  for (const at of LANTERNS) lantern(ctx, at, true);
  // What the beams stand on, and their shadow.
  const { loft } = yard;
  if (loft !== undefined) {
    ctx.lineCap = "butt";
    trace(ctx, map, loft);
    ctx.strokeStyle = "rgba(40,16,4,0.26)";
    ctx.lineWidth = HALF * 2 + 6;
    ctx.stroke();
    const beams = pathOf(map, loft);
    for (const d of POSTS) {
      const i = Math.round((d / beams.length) * (beams.n - 1));
      post(ctx, beams.xs[i], beams.ys[i]);
    }
  }
  const loose = scatter(501 + map * 31);
  for (const bale of yard.bales) paintBale(ctx, bale, loose);
  henhouse(ctx, path.ys[path.n - 1]);
}

function post(ctx: Ctx, x: number, y: number) {
  oval(ctx, x + 2, y + 2, 12, 5, "rgba(40,16,4,0.35)");
  rect(ctx, x - 6, y - LIFT, 12, LIFT + 2, OUTLINE);
  rect(ctx, x - 4.4, y - LIFT, 8.8, LIFT + 0.6, "#a56c3d");
  rect(ctx, x - 4.4, y - LIFT, 3, LIFT + 0.6, "#c38a54");
}

/** The stack of hay the raiders come out from behind: `paintHedge` hands over to this. */
export function paintHay(ctx: Ctx) {
  const rnd = scatter(1234);
  rect(ctx, HEDGE + 14, 0, WIDTH - HEDGE, HEIGHT, "#8d6420");
  for (let y = -8, row = 0; y < HEIGHT; y += 46, row++) {
    const x = HEDGE - 6 + (row % 2) * 12;
    fillRound(ctx, x, y, 120, 45, 6, "#94691f");
    fillRound(ctx, x + 1.5, y + 1.5, 118, 41, 5, "#d6a845");
    fillRound(ctx, x + 1.5, y + 1.5, 118, 13, 5, "#eec86f");
    ctx.lineCap = "round";
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 26; i++) {
      const sx = x + 3 + rnd() * 100;
      const sy = y + 4 + rnd() * 36;
      ctx.strokeStyle = rnd() > 0.5 ? "#b38528" : "#f3d993";
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 5 + rnd() * 5, sy + (rnd() - 0.5) * 3);
      ctx.stroke();
    }
    rect(ctx, x + 24, y + 2, 2.4, 41, "#7d4f1c");
    rect(ctx, x + 72, y + 2, 2.4, 41, "#7d4f1c");
    // Coming loose at the end.
    for (let i = 0; i < 6; i++) straw(ctx, x, y + 6 + rnd() * 34, 5, rnd);
  }
}

/** How high the beams are at a place along them. */
const climb = (map: number) => {
  const { length } = pathOf(map, YARDS[map].loft);
  return (d: number) => LIFT * Math.min(1, (length - d) / RAMP);
};

/** How far up off the floor the way in is: the beams have theirs higher up the hay. */
export const doorLift = (map: number, lane: number): number => (YARDS[map].loft === lane ? LIFT : 0);

/** The beams by themselves, with a ramp at the end. */
export function paintBeams(ctx: Ctx, map: number) {
  const { loft } = YARDS[map];
  if (loft === undefined) return;
  const up = climb(map);
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  const stroke = (down: number, wide: number, fill: string, over: number = 0) => {
    trace(ctx, map, loft, (d) => up(d) - down * Math.min(1, up(d) / 12), over);
    ctx.strokeStyle = fill;
    ctx.lineWidth = wide;
    ctx.stroke();
  };
  stroke(THICK, HALF * 2 + 3, OUTLINE);
  stroke(0, HALF * 2 + 3, OUTLINE);
  stroke(THICK, HALF * 2, TIMBER_DEEP);
  stroke(0, HALF * 2, TIMBER);
  stroke(0, 1.2, "#bd8950", 3);
  stroke(0, 2, "#f0c891", -5);
  // The grain, a bolt over each post, and slats on the ramp to get a grip on.
  const { xs, ys, n, length } = pathOf(map, loft);
  const at = (d: number) => {
    const i = Math.min(n - 1, Math.round((d / length) * (n - 1)));
    return { x: xs[i], y: ys[i] - up(d) };
  };
  ctx.setLineDash([26, 17]);
  stroke(0, 1.2, "#bd8950", -1);
  ctx.setLineDash([]);
  for (const d of POSTS) {
    const { x, y } = at(d);
    oval(ctx, x, y, 3, 2.6, OUTLINE);
    oval(ctx, x - 0.6, y - 0.8, 1.8, 1.5, "#d8c7ac");
  }
  for (let d = length - RAMP + 8; d < length; d += 13) {
    const { x, y } = at(d);
    rect(ctx, x - 1.6, y - HALF - 1, 3.2, HALF * 2 + 2, OUTLINE);
  }
}

const sheets = new Map<string, HTMLCanvasElement>();
let fitted: { key: string; c: HTMLCanvasElement } | null = null;

/** Where the beams go among everybody else: over whoever is on the floor beneath, and under whoever is on them. */
export const BEAMS_AT = 505;

/** The beams, thin as mist in front of a bird, and in the dark with the lanterns out. Painted again only when that changes. */
export function drawBeams(ctx: Ctx, g: Game, k: number, tick: number) {
  const dark = isOn(g, "lamps");
  let key = `${g.map}:${k}:${dark ? 1 : 0}`;
  for (const b of g.towers) key += `;${b.x},${b.y}${b.kind === "dot" ? `,${lightOf(b)}` : ""}`;
  if (fitted?.key !== key) {
    const whole = `${g.map}:${k}`;
    let plain = sheets.get(whole);
    if (!plain) {
      const sheet = blank(Math.round(WIDTH * k), Math.round(HEIGHT * k));
      sheet.setTransform(k, 0, 0, k, 0, 0);
      paintBeams(sheet, g.map);
      // Another size of screen will not be wanted at the same time.
      sheets.clear();
      sheets.set(whole, (plain = sheet.canvas));
    }
    const c = fitted && fitted.c.width === plain.width && fitted.c.height === plain.height ? fitted.c : blank(plain.width, plain.height).canvas;
    const sheet = c.getContext("2d")!;
    sheet.setTransform(1, 0, 0, 1, 0, 0);
    sheet.globalCompositeOperation = "copy";
    sheet.drawImage(plain, 0, 0);
    sheet.setTransform(k, 0, 0, k, 0, 0);
    if (dark) {
      sheet.globalCompositeOperation = "source-atop";
      rect(sheet, 0, 0, WIDTH, HEIGHT, "rgba(9,12,40,0.42)");
    }
    sheet.globalCompositeOperation = "destination-out";
    for (const b of g.towers) {
      const { size, breed } = FLOCK[b.kind];
      const tall = (breed === "chick" ? 40 : 58) * size;
      const y = b.y - liftOf(g.map, b) - tall / 2;
      const hole = sheet.createRadialGradient(b.x, y, 0, b.x, y, 44);
      hole.addColorStop(0, "rgba(0,0,0,0.78)");
      hole.addColorStop(0.65, "rgba(0,0,0,0.7)");
      hole.addColorStop(1, "rgba(0,0,0,0)");
      rect(sheet, b.x - 44, y - 44, 88, 88, hole);
    }
    sheet.globalCompositeOperation = "source-over";
    fitted = { key, c };
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Only the strip with beams in it.
  const { ys } = pathOf(g.map, YARDS[g.map].loft);
  const top = Math.floor((Math.min(...ys) - LIFT - 20) * k);
  const tall = Math.ceil((Math.max(...ys) + 20) * k) - top;
  ctx.drawImage(fitted.c, 0, top, fitted.c.width, tall, 0, top, fitted.c.width, tall);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  for (const r of g.raiders) if (r.kind === "queenie") drawMark(ctx, g, r, tick);
}

/** With the lanterns out, the wall and the glass in them go dark as well. */
export function drawOut(ctx: Ctx, g: Game) {
  if (!isOn(g, "lamps")) return;
  for (const at of LANTERNS) lantern(ctx, at, false);
  rect(ctx, WALL + 8, 0, WIDTH, HORIZON + 10, "rgba(9,12,40,0.5)");
}

/** Where a cat who is crouching will come down: a paw mark, with a ring closing in on it. */
function drawMark(ctx: Ctx, g: Game, r: Raider, tick: number) {
  const to = r.windup > 0 && springTo(g, r);
  if (!to) return;
  const y = to.y - (to.lane === YARDS[g.map].loft ? climb(g.map)(to.d) : 0);
  const near = 25 + r.windup * 0.35;
  ctx.lineWidth = 7;
  ctx.strokeStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(to.x, y, near, near * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "rgb(181,57,44)";
  ctx.stroke();
  ctx.globalAlpha = 0.75 + Math.sin(tick * 0.3) * 0.25;
  oval(ctx, to.x, y + 3, 8, 5.6, "#b5392c");
  for (const [dx, dy] of [
    [-9, -4],
    [-3.4, -8],
    [3.4, -8],
    [9, -4],
  ])
    oval(ctx, to.x + dx, y + dy, 2.9, 3, "#b5392c");
  ctx.globalAlpha = 1;
}

/** How far up from its place on the floor to draw a raider. What has wings goes over a beam and not along it, but no higher than that. */
export function raised(g: Game, r: Raider): number {
  const up = heightOf(g, r);
  return RAIDERS[r.kind].flies && r.shownUntil <= g.tick ? up * 0.45 : up;
}
