import type { Path, PathPoint, Yard } from "./types";

// The three yards, and the path through each of them.

/** The size of a yard, in units. */
export const WIDTH = 1040;
export const HEIGHT = 720;
/** The part of it birds can stand in. */
export const BOUNDS = { x0: 92, y0: 100, x1: 948, y1: 704 };
/** Half the width of the path, and the room a bird takes up. */
export const PATH_HALF = 27;
export const BIRD_ROOM = 21;

export const YARDS: readonly Yard[] = [
  {
    name: "Long Meadow",
    grade: "Easy",
    time: "day",
    corn: 320,
    eggs: 20,
    blurb: "A long way round, with plenty of corners to stand on.",
    lanes: [
      [
        [1070, 160],
        [840, 160],
        [840, 610],
        [640, 610],
        [640, 260],
        [440, 260],
        [440, 610],
        [240, 610],
        [240, 260],
        [40, 260],
      ],
    ],
    ponds: [
      { x: 540, y: 150, rx: 78, ry: 40 },
      { x: 740, y: 470, rx: 44, ry: 60 },
    ],
  },
  {
    name: "Mill Pond",
    grade: "Medium",
    time: "dusk",
    corn: 320,
    eggs: 20,
    blurb: "Three sides of a pond. Puddles has the run of the middle.",
    lanes: [
      [
        [1070, 620],
        [800, 620],
        [800, 190],
        [250, 190],
        [250, 620],
        [40, 620],
      ],
    ],
    ponds: [{ x: 525, y: 440, rx: 170, ry: 110 }],
  },
  {
    name: "Short Cut",
    grade: "Hard",
    time: "night",
    corn: 340,
    eggs: 20,
    blurb: "The quick way to the henhouse, after dark.",
    lanes: [
      [
        [1070, 380],
        [720, 380],
        [720, 200],
        [420, 200],
        [420, 540],
        [40, 540],
      ],
    ],
    ponds: [{ x: 570, y: 420, rx: 62, ry: 48 }],
  },
];

/** Rounds to hold to win a yard. */
export const ROUNDS = 30;
/** The gap between a path's points, and how far from a corner it starts to turn. */
const STEP = 4;
const BEND = 46;

/** Rounds off a path's corners, then lays points along the result an even step apart. */
function layPath(corners: Yard["lanes"][number]): Path {
  const pts: [number, number][] = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const [ax, ay] = corners[i - 1];
    const [bx, by] = corners[i];
    const [cx, cy] = corners[i + 1];
    const before = Math.hypot(bx - ax, by - ay);
    const after = Math.hypot(cx - bx, cy - by);
    const r = Math.min(BEND, before / 2, after / 2);
    const x0 = bx - ((bx - ax) / before) * r;
    const y0 = by - ((by - ay) / before) * r;
    const x1 = bx + ((cx - bx) / after) * r;
    const y1 = by + ((cy - by) / after) * r;
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const u = 1 - t;
      pts.push([u * u * x0 + 2 * u * t * bx + t * t * x1, u * u * y0 + 2 * u * t * by + t * t * y1]);
    }
  }
  pts.push(corners[corners.length - 1]);
  const xs = [pts[0][0]];
  const ys = [pts[0][1]];
  let over = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const len = Math.hypot(bx - ax, by - ay);
    let at = STEP - over;
    while (at <= len) {
      xs.push(ax + ((bx - ax) * at) / len);
      ys.push(ay + ((by - ay) * at) / len);
      at += STEP;
    }
    over = len - (at - STEP);
  }
  return { xs: Float32Array.from(xs), ys: Float32Array.from(ys), n: xs.length, length: (xs.length - 1) * STEP };
}

const paths = new Map<number, Path[]>();
/** Every path through a yard. */
export function pathsOf(map: number): Path[] {
  let all = paths.get(map);
  if (!all) paths.set(map, (all = YARDS[map].lanes.map(layPath)));
  return all;
}
export const pathOf = (map: number, lane: number = 0): Path => pathsOf(map)[lane];

/** Fills in `out` with the place `d` units along a path. */
export function pointAt(path: Path, d: number, out: PathPoint) {
  const at = Math.max(0, Math.min(path.n - 1.001, d / STEP));
  const i = Math.floor(at);
  const part = at - i;
  const dx = path.xs[i + 1] - path.xs[i];
  const dy = path.ys[i + 1] - path.ys[i];
  out.x = path.xs[i] + dx * part;
  out.y = path.ys[i] + dy * part;
  out.dx = dx / STEP;
  out.dy = dy / STEP;
}

/** The nearest place on a path: how far off it is, and how far along. */
export function nearestOn(path: Path, x: number, y: number) {
  let best = Infinity;
  let at = 0;
  for (let i = 0; i < path.n; i++) {
    const gap = (path.xs[i] - x) ** 2 + (path.ys[i] - y) ** 2;
    if (gap < best) {
      best = gap;
      at = i;
    }
  }
  return { gap: Math.sqrt(best), d: at * STEP };
}

/** The nearest place on any of a yard's paths, and which path that is. */
export function nearestLane(map: number, x: number, y: number) {
  return pathsOf(map)
    .map((path, lane) => ({ lane, ...nearestOn(path, x, y) }))
    .reduce((a, b) => (b.gap < a.gap ? b : a));
}
