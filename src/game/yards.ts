import type { Path, PathPoint, Point, Yard } from "./types";

// The yards, and the paths through each of them.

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
    scarecrow: { x: 906, y: 400 },
    ponds: [
      { x: 540, y: 150, rx: 78, ry: 40 },
      { x: 740, y: 470, rx: 44, ry: 60 },
    ],
    bales: [
      { x: 740, y: 350 },
      { x: 540, y: 400 },
      { x: 340, y: 480 },
    ],
    mud: [{ lane: 0, from: 1420, to: 1600 }],
  },
  {
    name: "Mill Pond",
    grade: "Medium",
    time: "dusk",
    corn: 380,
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
    scarecrow: { x: 868, y: 500 },
    ponds: [{ x: 525, y: 440, rx: 170, ry: 110 }],
    bales: [
      { x: 732, y: 556 },
      { x: 332, y: 268 },
    ],
    mud: [{ lane: 0, from: 1330, to: 1500 }],
  },
  {
    name: "Short Cut",
    grade: "Hard",
    time: "night",
    corn: 360,
    eggs: 20,
    blurb: "The quick way to the henhouse, after dark. Bring a lantern.",
    tip: "Chickens see less far in the dark, unless they stand in Dot's lantern light.",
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
    scarecrow: { x: 850, y: 446 },
    ponds: [{ x: 570, y: 420, rx: 62, ry: 48 }],
    bales: [
      { x: 636, y: 284 },
      { x: 332, y: 448 },
    ],
    mud: [{ lane: 0, from: 930, to: 1080 }],
  },
  {
    name: "Two Gaps",
    grade: "Hard",
    time: "dusk",
    corn: 600,
    eggs: 20,
    blurb: "Two gaps in the hedge, and one henhouse. Mind both.",
    tip: "Look by each gap to see who is coming that way. A chicken in the middle can reach both paths.",
    // Side by side through the middle, or half the flock would never have anything to do.
    lanes: [
      [
        [1070, 170],
        [820, 170],
        [820, 310],
        [330, 310],
        [330, 170],
        [120, 170],
        [120, 400],
        [40, 400],
      ],
      [
        [1070, 640],
        [720, 640],
        [720, 480],
        [230, 480],
        [230, 640],
        [120, 640],
        [120, 400],
        [40, 400],
      ],
    ],
    scarecrow: { x: 888, y: 262 },
    ponds: [
      { x: 575, y: 192, rx: 92, ry: 46 },
      { x: 475, y: 595, rx: 84, ry: 44 },
    ],
    bales: [
      { x: 480, y: 397 },
      { x: 800, y: 555 },
      { x: 254, y: 246 },
    ],
    mud: [
      { lane: 0, from: 1000, to: 1130 },
      { lane: 1, from: 640, to: 790 },
    ],
  },
  {
    name: "Old Orchard",
    grade: "Medium",
    time: "day",
    corn: 400,
    eggs: 20,
    blurb: "Apple trees stop throws. Pick your spot.",
    tip: "Trees stop throws. She can't see into the dark part of her ring.",
    lanes: [
      [
        [1070, 650],
        [850, 650],
        [850, 190],
        [650, 190],
        [650, 600],
        [450, 600],
        [450, 210],
        [250, 210],
        [250, 560],
        [40, 560],
      ],
    ],
    scarecrow: { x: 918, y: 520 },
    ponds: [{ x: 550, y: 400, rx: 46, ry: 50 }],
    bales: [
      { x: 750, y: 400 },
      { x: 350, y: 420 },
    ],
    mud: [
      { lane: 0, from: 1000, to: 1130 },
      { lane: 0, from: 2000, to: 2140 },
    ],
    // Each is far enough below the path above it not to hide who is on it.
    trees: [
      { x: 750, y: 290, r: 26 },
      { x: 750, y: 510, r: 26 },
      { x: 550, y: 170, r: 26 },
      { x: 550, y: 520, r: 26 },
      { x: 350, y: 310, r: 26 },
      { x: 350, y: 540, r: 26 },
      { x: 150, y: 320, r: 26 },
      { x: 910, y: 340, r: 26 },
      { x: 150, y: 660, r: 26 },
      { x: 330, y: 665, r: 26 },
      { x: 150, y: 155, r: 26 },
    ],
  },
  {
    name: "The Ford",
    grade: "Medium",
    time: "dusk",
    corn: 320,
    eggs: 20,
    blurb: "The river floods in the rain. The best spots get wet.",
    tip: "It rains every fourth round, and the marked bank floods.",
    lanes: [
      [
        [1070, 190],
        [620, 190],
        [620, 450],
        [420, 450],
        [420, 190],
        [160, 190],
        [160, 430],
        [40, 430],
      ],
    ],
    scarecrow: { x: 860, y: 258 },
    ponds: [],
    bales: [
      { x: 720, y: 330 },
      { x: 290, y: 340 },
    ],
    mud: [{ lane: 0, from: 1440, to: 1560 }],
    river: {
      line: [
        [540, 20],
        [540, 170],
        [510, 310],
        [520, 450],
        [525, 570],
        [610, 760],
      ],
      half: 25,
      flood: 74,
    },
  },
  {
    name: "Winter Yard",
    grade: "Hard",
    time: "day",
    corn: 400,
    eggs: 20,
    blurb: "Ice on the path. Melt it, or mind it.",
    tip: "Raiders slide fast on ice. A brazier melts it.",
    lanes: [
      [
        [1070, 520],
        [860, 520],
        [860, 180],
        [640, 180],
        [330, 590],
        [170, 590],
        [170, 330],
        [40, 330],
      ],
    ],
    // Not frozen over: Puddles has seen to that.
    scarecrow: { x: 872, y: 588 },
    ponds: [
      { x: 690, y: 440, rx: 84, ry: 52 },
    ],
    bales: [
      { x: 740, y: 270 },
      { x: 330, y: 440 },
    ],
    mud: [],
    frost: {
      ice: [
        { lane: 0, from: 260, to: 470 },
        { lane: 0, from: 800, to: 1190 },
      ],
      snow: [
        { lane: 0, from: 560, to: 690 },
        { lane: 0, from: 1290, to: 1360 },
        { lane: 0, from: 1450, to: 1590 },
      ],
    },
  },
  {
    name: "The Barn",
    grade: "Medium",
    time: "dusk",
    corn: 400,
    eggs: 20,
    blurb: "Some raiders take the short way, along the beams.",
    tip: "Dot and Rusty knock raiders off the beams.",
    // Up and down the floor, and nearly straight across overhead.
    lanes: [
      [
        [1070, 570],
        [880, 570],
        [880, 190],
        [670, 190],
        [670, 600],
        [410, 600],
        [410, 230],
        [200, 230],
        [200, 470],
        [40, 470],
      ],
      [
        [1070, 300],
        [560, 300],
        [560, 430],
        [200, 430],
      ],
    ],
    loft: 1,
    scarecrow: { x: 812, y: 540 },
    // A drinking trough.
    ponds: [{ x: 776, y: 452, rx: 66, ry: 36 }],
    bales: [
      { x: 776, y: 350 },
      { x: 540, y: 520 },
      { x: 304, y: 340 },
      { x: 300, y: 600 },
    ],
    mud: [],
  },
  {
    name: "Crossroads",
    grade: "Medium",
    time: "day",
    corn: 380,
    eggs: 20,
    blurb: "The path forks. The gate decides which way they go.",
    tip: "Tap the gate to send them the long way, until it wears out.",
    // The short way and the long way. They are one path up to the fork, and again at the henhouse (see fork.ts).
    lanes: [
      [
        [1070, 360],
        [700, 360],
        [700, 210],
        [150, 210],
        [150, 400],
        [40, 400],
      ],
      [
        [1070, 360],
        [700, 360],
        [700, 500],
        [870, 500],
        [870, 630],
        [150, 630],
        [150, 400],
        [40, 400],
      ],
    ],
    scarecrow: { x: 872, y: 428 },
    ponds: [
      { x: 835, y: 262, rx: 84, ry: 48 },
      { x: 440, y: 530, rx: 84, ry: 48 },
    ],
    bales: [
      { x: 785, y: 432 },
      { x: 440, y: 296 },
      { x: 236, y: 540 },
    ],
    mud: [{ lane: 0, from: 760, to: 920 }],
    gate: { x: 642, y: 360, post: 44 },
  },
  {
    name: "Kitchen Garden",
    grade: "Medium",
    time: "day",
    corn: 260,
    eggs: 20,
    blurb: "Vegetables pay corn, if nobody eats them.",
    tip: "Raiders stop to eat from the beds. What is left pays corn.",
    lanes: [
      [
        [1070, 230],
        [270, 230],
        [270, 415],
        [800, 415],
        [800, 600],
        [40, 600],
      ],
    ],
    // Beside a bed, to show what he is for.
    scarecrow: { x: 700, y: 492 },
    ponds: [{ x: 898, y: 480, rx: 48, ry: 60 }],
    bales: [
      { x: 636, y: 322 },
      { x: 350, y: 322 },
      { x: 440, y: 506 },
    ],
    mud: [],
    // Low ones below the path and tall ones above it, so that nobody on it is hidden.
    beds: [
      { crop: "cabbage", x: 806, y: 298, across: 4, down: 3 },
      { crop: "strawberry", x: 476, y: 298, across: 4, down: 3 },
      { crop: "pumpkin", x: 184, y: 330, across: 3, down: 4 },
      { crop: "carrot", x: 606, y: 483, across: 4, down: 3 },
      { crop: "bean", x: 290, y: 536, across: 4, down: 3 },
    ],
  },
  {
    name: "Windmill Hill",
    grade: "Hard",
    time: "day",
    corn: 380,
    eggs: 20,
    blurb: "The wind turns every round, and carries throws with it.",
    tip: "The wind carries throws, and turns every round.",
    // Down off the hill, along the foot of it in front of the mill, and up again to the henhouse.
    lanes: [
      [
        [1070, 240],
        [880, 240],
        [880, 610],
        [570, 610],
        [570, 510],
        [300, 510],
        [300, 290],
        [40, 290],
      ],
    ],
    scarecrow: { x: 802, y: 330 },
    ponds: [
      { x: 420, y: 625, rx: 86, ry: 44 },
      { x: 166, y: 440, rx: 62, ry: 48 },
    ],
    bales: [
      { x: 800, y: 470 },
      { x: 420, y: 412 },
      { x: 200, y: 196 },
    ],
    mud: [{ lane: 0, from: 640, to: 780 }],
    mill: { x: 640, y: 430 },
    // Never the same twice running, not even in a season, where only ten of them turn up.
    winds: [
      "up", "right", "down", "left", "down", "right", "up", "left", "up", "right",
      "down", "right", "left", "right", "down", "up", "down", "left", "right", "left",
      "up", "left", "up", "down", "up", "left", "right", "up", "down", "left",
    ],
  },
  {
    name: "The Railway",
    grade: "Medium",
    time: "dusk",
    corn: 340,
    eggs: 20,
    blurb: "The train knocks raiders off the crossings.",
    tip: "Hold raiders on a crossing when the train comes.",
    // Over the line three times, once each way and once more.
    lanes: [
      [
        [1070, 205],
        [430, 205],
        [430, 400],
        [690, 400],
        [690, 600],
        [40, 600],
      ],
    ],
    rails: [
      { x: 731, y: 118 },
      { x: 327, y: 724 },
    ],
    scarecrow: { x: 884, y: 288 },
    ponds: [
      { x: 588, y: 503, rx: 54, ry: 35 },
      { x: 186, y: 402, rx: 70, ry: 44 },
    ],
    bales: [
      { x: 762, y: 306 },
      { x: 510, y: 304 },
      { x: 384, y: 502 },
      { x: 800, y: 500 },
    ],
    mud: [{ lane: 0, from: 1370, to: 1490 }],
  },
  {
    name: "The Island",
    grade: "Hard",
    time: "day",
    corn: 380,
    eggs: 20,
    blurb: "They row to one of three beaches.",
    tip: "A boat waits off the beach where they will land next.",
    // From the north, the east and the south. The first two join in the middle, the third a little further on.
    lanes: [
      [
        [640, 128],
        [640, 220],
        [380, 220],
        [380, 480],
        [180, 480],
        [180, 270],
        [40, 270],
      ],
      [
        [858, 300],
        [740, 300],
        [740, 480],
        [180, 480],
        [180, 270],
        [40, 270],
      ],
      [
        [790, 640],
        [790, 580],
        [270, 580],
        [270, 480],
        [180, 480],
        [180, 270],
        [40, 270],
      ],
    ],
    scarecrow: { x: 806, y: 386 },
    // A lagoon, that the sea has got into. There is not much room round it.
    ponds: [{ x: 555, y: 350, rx: 104, ry: 58 }],
    bales: [
      { x: 440, y: 290 },
      { x: 806, y: 486 },
      { x: 118, y: 390 },
    ],
    mud: [{ lane: 1, from: 330, to: 450 }],
    sea: {
      shore: [
        [-40, 118],
        [60, 116],
        [140, 112],
        [196, 122],
        [217, 170],
        [215, 250],
        [215, 340],
        [220, 402],
        [244, 434],
        [282, 441],
        [318, 434],
        [342, 402],
        [345, 330],
        [343, 240],
        [346, 170],
        [370, 126],
        [430, 112],
        [510, 104],
        [580, 116],
        [640, 132],
        [700, 114],
        [780, 108],
        [842, 134],
        [872, 190],
        [868, 246],
        [856, 300],
        [872, 354],
        [890, 430],
        [886, 520],
        [872, 590],
        [840, 632],
        [790, 640],
        [736, 634],
        [660, 648],
        [560, 654],
        [460, 642],
        [360, 654],
        [274, 650],
        [234, 622],
        [226, 566],
        [204, 526],
        [150, 519],
        [70, 524],
        [-40, 520],
      ],
      // The north is 0, the east 1 and the south 2. By the full moon they come from all sides.
      lands: [[1], [2], [0], [2], [0], [1], [0], [1], [2], [1], [2], [0], [2], [0, 1], [1], [0], [0, 2], [2], [1, 2], [0], [1, 0], [0, 1, 2], [1, 2], [1], [0, 1], [2, 1], [0], [0, 2], [1, 2], [2, 0]],
    },
  },
];

/** Rounds to hold to win a yard. */
export const ROUNDS = 30;
/** The gap between a path's points, and how far from a corner it starts to turn. */
export const STEP = 4;
const BEND = 46;

/** Rounds off a path's corners, then lays points along the result an even step apart. */
export function layPath(corners: Yard["lanes"][number]): Path {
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
/** The open field's yard is a new one for each lot of fences (see openfield.ts), with its paths laid already. They go by numbers below 0, so that nothing that counts or lists YARDS ever comes across one. From -1000 down are the boss rush's (see rush.ts). */
export const isField = (map: number): boolean => map < 0 && map > -1000;
export function putYard(map: number, yard: Yard, laid?: Path[]) {
  Object.defineProperty(YARDS, map, { value: yard, configurable: true });
  if (laid) paths.set(map, laid);
}
export function forgetYard(map: number) {
  delete (YARDS as Yard[])[map];
  paths.delete(map);
}

export const pathOf = (map: number, lane: number = 0): Path => pathsOf(map)[lane];

/** The place `d` units along a path, and which way the path goes there. */
export function pointAt(path: Path, d: number): PathPoint {
  const at = Math.max(0, Math.min(path.n - 1.001, d / STEP));
  const i = Math.floor(at);
  const part = at - i;
  const dx = path.xs[i + 1] - path.xs[i];
  const dy = path.ys[i + 1] - path.ys[i];
  return { x: path.xs[i] + dx * part, y: path.ys[i] + dy * part, dx: dx / STEP, dy: dy / STEP };
}

/** Which way to face going along a path: `way` is 1 for the henhouse and -1 for the hedge. Where the path runs up or down the yard, whichever way it was. */
export const faceAlong = ({ dx }: PathPoint, way: 1 | -1, was: 1 | -1): 1 | -1 => (Math.abs(dx) > 0.35 ? (dx * way > 0 ? 1 : -1) : was);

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

/** Which way a bird looks from a place that is not on a path: towards the nearest one. */
export function faceAt(map: number, { x, y }: Point): 1 | -1 {
  const near = nearestLane(map, x, y);
  return pathOf(map, near.lane).xs[Math.round(near.d / STEP)] >= x ? 1 : -1;
}

/** Whether a lane is the one along the beams, where nobody can be put down and nothing lies about. */
export const isLoft = (map: number, lane: number): boolean => YARDS[map].loft === lane;

/** Whether a lane is only for what flies, and nothing on the ground is ever on it. */
export const isAir = (map: number, lane: number): boolean => YARDS[map].air === lane;

const feet = new Map<number, number>();
/** How far along the floor the beams come down. */
export function footOf(map: number): number {
  let foot = feet.get(map);
  if (foot === undefined) {
    const { xs, ys, n } = pathOf(map, YARDS[map].loft);
    feet.set(map, (foot = nearestOn(pathOf(map), xs[n - 1], ys[n - 1]).d));
  }
  return foot;
}

/** How far there is still to go from a place on a path. From the end of the beams there is a bit of floor as well. */
export const toHenhouse = (map: number, lane: number, d: number): number => pathOf(map, lane).length - d + (isLoft(map, lane) ? pathOf(map).length - footOf(map) : 0);

/** The nearest place on any of a yard's paths, and which path that is. The beams are over everybody's heads, so they do not count. */
export function nearestLane(map: number, x: number, y: number) {
  return pathsOf(map)
    .map((path, lane) => ({ lane, ...nearestOn(path, x, y) }))
    .filter(({ lane }) => !isLoft(map, lane) && !isAir(map, lane))
    .reduce((a, b) => (b.gap < a.gap ? b : a));
}
