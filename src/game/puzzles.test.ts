import { describe, expect, it } from "vitest";
import type { Aim, Bird, FlockId, Game, Point } from "./types";
import { tricksIn } from "./abilities";
import { place, setAim, spotFor, upgrade } from "./birds";
import { brazierSpot, putBrazier } from "./braziers";
import { sendRound, step } from "./engine";
import { FLOCK, statsOf } from "./flock";
import { newGame } from "./fresh";
import { BRAZIER } from "./frost";
import { swing } from "./gate";
import { birdCost, canStep } from "./market";
import { moveHim, strawSpot } from "./moving";
import { PUZZLES, findPuzzle, isOpen, solvedOf, yardOf, type Puzzle } from "./puzzles";
import { canPickUp, newPuzzle, pickUp } from "./puzzling";
import { revive } from "./revive";
import { HZ } from "./rounds";
import { useKind } from "./tricks";
import { BOUNDS, YARDS, isLoft, nearestLane, pathOf, pathsOf, pointAt } from "./yards";
import { readStore, record, slotOf } from "../ui/store";

// Whether the puzzles are puzzles: each has an answer, which is written down here, and neither doing nothing, nor spending
// it all in the obvious places, nor putting things down anyhow will do instead.

/** Something done at a tick. At 0 it is done before they are sent. */
type Move =
  | [at: number, what: "put", kind: FlockId, x: number, y: number]
  | [at: number, what: "step", bird: number, path: number]
  | [at: number, what: "aim", bird: number, aim: Aim]
  | [at: number, what: "him" | "fire", x: number, y: number]
  | [at: number, what: "trick", kind: FlockId]
  | [at: number, what: "gate"];

const ANSWERS: Record<string, Move[]> = {
  bend: [[0, "put", "pip", 332, 268]],
  hay: [[0, "put", "henrietta", 740, 316]],
  wall: [[0, "put", "tom", 786, 190]],
  pals: [[0, "put", "dot", 716, 364]],
  flood: [[0, "put", "puddles", 534, 236]],
  straw: [[0, "him", 572, 124]],
  mud: [
    [0, "put", "shelly", 440, 400],
    [0, "put", "shelly", 440, 460],
  ],
  rosette: [
    [0, "step", 2, 0],
    [0, "step", 2, 0],
  ],
  drift: [[0, "fire", 92, 474]],
  beam: [[0, "put", "dot", 476, 316]],
  tip: [[0, "put", "rusty", 364, 338]],
  lamp: [[0, "put", "dot", 364, 420]],
  bait: [[0, "put", "pip", 380, 340]],
  swerve: [[0, "him", 548, 244]],
  flight: [[2700, "trick", "owl"]],
  dig: [[990, "trick", "tom"]],
  thief: [[1650, "put", "pepper", 140, 570]],
  litter: [[1896, "trick", "duke"]],
  gate: [
    [300, "gate"],
    [1080, "gate"],
    [1740, "gate"],
  ],
  lunch: [
    [0, "put", "goldie", 860, 412],
    [720, "trick", "tom"],
  ],
};

function act(g: Game, m: Move): boolean {
  switch (m[1]) {
    case "put":
      return !!place(g, m[2], m[3], m[4]);
    case "step":
      return upgrade(g, g.towers[m[2]]?.id, m[3]);
    case "aim":
      setAim(g, g.towers[m[2]].id, m[3]);
      return true;
    case "him":
      return moveHim(g, m[2], m[3]);
    case "fire":
      return !!putBrazier(g, m[2], m[3]);
    case "trick":
      return useKind(g, m[2]);
    case "gate":
      return swing(g);
  }
}

/** Plays a puzzle with these moves, and says whether it was solved. `strict` is for when every one of them has to work. */
function solves(p: Puzzle, moves: Move[], strict = false): boolean {
  const g = newPuzzle(p);
  const left = [...moves].sort((a, b) => a[0] - b[0]);
  const until = (tick: number) => {
    while (left.length && left[0][0] <= tick) {
      const done = act(g, left.shift()!);
      if (strict) expect(done).toBe(true);
    }
  };
  until(0);
  sendRound(g);
  for (let t = 0; g.phase === "wave" && t < 200 * HZ; t++) {
    until(t);
    step(g);
    g.events.length = 0;
  }
  return g.phase === "won";
}

/** The same numbers every time, from 0 to 1. */
function dice(seed: number): () => number {
  let s = seed * 7919 + 13;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Anywhere she could go with some of the path in reach. */
function anywhere(g: Game, kind: FlockId, r: () => number): Point | null {
  const { ground } = FLOCK[kind];
  const reach = Math.min(170, (statsOf(kind, [0, 0]).range || 130) * 0.85);
  for (let i = 0; i < 400; i++) {
    let at: Point = { x: BOUNDS.x0 + r() * (BOUNDS.x1 - BOUNDS.x0), y: BOUNDS.y0 + r() * (BOUNDS.y1 - BOUNDS.y0) };
    if (ground === "path") {
      const lanes = pathsOf(g.map).flatMap((_, lane) => (isLoft(g.map, lane) ? [] : [lane]));
      const path = pathOf(g.map, lanes[Math.floor(r() * lanes.length)]);
      at = pointAt(path, 150 + r() * (path.length - 260));
    } else if (ground === "grass" && nearestLane(g.map, at.x, at.y).gap > reach) continue;
    const spot = spotFor(g, kind, at.x, at.y);
    if (spot.ok) return { x: Math.round(spot.x), y: Math.round(spot.y) };
  }
  return null;
}

/** Everything there is to do, done anyhow: whoever there is put wherever, the corn spent on whatever, and tricks and the gate at any time. */
function anyhow(p: Puzzle, seed: number): Move[] {
  const r = dice(seed);
  const g = newPuzzle(p);
  const moves: Move[] = [];
  const someTime = () => 1 + Math.round(r() * 45 * HZ);
  const add = (m: Move) => {
    if (act(g, m)) moves.push(m);
  };
  /** One of the places a thing can go. */
  const spot = (ok: (x: number, y: number) => boolean): Point => {
    for (;;) {
      const x = Math.round(92 + r() * 856);
      const y = Math.round(100 + r() * 604);
      if (ok(x, y)) return { x, y };
    }
  };
  const put = (kind: FlockId) => {
    const at = anywhere(g, kind, r);
    if (!at) return;
    add([0, "put", kind, at.x, at.y]);
    // She does not wait to be sent for, so she is not put down until they have been.
    if (kind === "pepper") {
      moves[moves.length - 1][0] = someTime();
      g.towers.pop();
    }
  };
  for (let n = 0; n < 40; n++) {
    const could: (() => void)[] = [];
    for (const kind of new Set([...g.puzzle!.hand, ...(p.shop ?? [])])) if (birdCost(g, kind) <= g.corn) could.push(() => put(kind));
    if (p.steps) g.towers.forEach((b, i) => [0, 1].forEach((path) => canStep(g, b, path) && could.push(() => add([0, "step", i, path]))));
    if (p.fires && g.corn >= BRAZIER.cost)
      could.push(() => {
        const at = spot((x, y) => brazierSpot(g, x, y).ok);
        add([0, "fire", at.x, at.y]);
      });
    if (!could.length) break;
    could[Math.floor(r() * could.length)]();
  }
  if (p.straw) {
    const at = spot((x, y) => nearestLane(g.map, x, y).gap < 95 && strawSpot(g, x, y).ok);
    add([0, "him", at.x, at.y]);
  }
  g.towers.forEach((b, i) => {
    if ((FLOCK[b.kind].shot || FLOCK[b.kind].goes) && r() < 0.35) add([0, "aim", i, (["first", "last", "strong", "close"] as const)[Math.floor(r() * 4)]]);
  });
  for (const { kind } of tricksIn(g)) moves.push([someTime(), "trick", kind]);
  if (g.gate) for (let n = Math.floor(r() * 5); n > 0; n--) moves.push([someTime(), "gate"]);
  return moves;
}

/** Where the most of the path is in reach of her, with a little more for hay. */
function best(g: Game, kind: FlockId): Point | null {
  const stats = statsOf(kind, [0, 0]);
  if (FLOCK[kind].ground === "path") {
    const path = pathOf(g.map);
    for (let share = 0.6; share > 0.1; share -= 0.06) {
      const at = pointAt(path, path.length * share);
      if (spotFor(g, kind, at.x, at.y).ok) return at;
    }
    return null;
  }
  const { bales } = YARDS[g.map];
  const spots: Point[] = [...bales];
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 22) for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 22) spots.push({ x, y });
  let top = -1;
  let found: Point | null = null;
  for (const { x, y } of spots) {
    const s = spotFor(g, kind, x, y);
    if (!s.ok) continue;
    const reach = (stats.range || stats.splash || 80) * 1.1 * (bales.some((b) => b.x === s.x && b.y === s.y) ? 1.2 : 1);
    let seen = 0;
    for (const path of pathsOf(g.map)) for (let i = 0; i < path.n; i += 6) if (Math.hypot(path.xs[i] - s.x, path.ys[i] - s.y) < reach) seen++;
    if (seen > top) {
      top = seen;
      found = { x: s.x, y: s.y };
    }
  }
  return found;
}

/** The obvious thing: everybody in hand where they see the most, then all the corn on the dearest there is, or on the cheapest. */
function obvious(p: Puzzle, dearest: boolean): Move[] {
  const g = newPuzzle(p);
  const moves: Move[] = [];
  const add = (m: Move) => {
    if (act(g, m)) moves.push(m);
  };
  const put = (kind: FlockId | undefined): boolean => {
    const at = kind && best(g, kind);
    if (at) add([0, "put", kind, at.x, at.y]);
    return !!at;
  };
  for (const kind of [...g.puzzle!.hand]) put(kind);
  const shop = [...(p.shop ?? [])].sort((a, b) => (FLOCK[b].cost - FLOCK[a].cost) * (dearest ? 1 : -1));
  while (put(shop.find((kind) => birdCost(g, kind) <= g.corn)));
  if (p.steps) for (const path of dearest ? [1, 0] : [0, 1]) g.towers.forEach((b, i) => [1, 2, 3].forEach(() => canStep(g, b, path) && add([0, "step", i, path])));
  return moves;
}

/** The first few are there to be got right. */
const EASY = 3;
/** How many times each is played anyhow, and how many of those may come off. Over hundreds it is from none to one in nine. */
const GOES = 12;
const LUCKY = 3;

describe("every puzzle", () => {
  it("has an id of its own, a yard there is, and few words", () => {
    expect(PUZZLES).toHaveLength(20);
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(PUZZLES.length);
    expect(new Set(PUZZLES.map((p) => p.name)).size).toBe(PUZZLES.length);
    expect(Object.keys(ANSWERS)).toEqual(PUZZLES.map((p) => p.id));
    for (const p of PUZZLES) {
      expect(yardOf(p)).toBeGreaterThanOrEqual(0);
      expect(p.name.length).toBeLessThanOrEqual(18);
      expect(p.want.length).toBeLessThanOrEqual(40);
      expect(p.hint.length).toBeLessThanOrEqual(75);
    }
  });

  it("is in every yard there was when they were made", () => {
    expect(new Set(PUZZLES.map((p) => p.yard)).size).toBeGreaterThanOrEqual(9);
  });
});

describe.each(PUZZLES.map((p, i) => ({ p, i, name: p.name })))("$name", ({ p, i }) => {
  it("has an answer", () => expect(solves(p, ANSWERS[p.id], true)).toBe(true));

  it("does not solve itself", () => expect(solves(p, [])).toBe(false));

  if (i >= EASY) {
    it("is not solved by the obvious thing", () => {
      expect(solves(p, obvious(p, true))).toBe(false);
      expect(solves(p, obvious(p, false))).toBe(false);
    });

    it("is hardly ever solved by luck", () => {
      let won = 0;
      for (let seed = 1; seed <= GOES; seed++) if (solves(p, anyhow(p, seed))) won++;
      expect(won).toBeLessThanOrEqual(LUCKY);
    });
  }
});

describe("a puzzle being played", () => {
  const hay = findPuzzle("hay")!;

  it("is over as soon as one egg has gone", () => {
    const g = newPuzzle(hay);
    sendRound(g);
    while (g.phase === "wave") step(g);
    expect(g.phase).toBe("lost");
    expect(g.eggsLost).toBeGreaterThan(0);
    expect(g.eggs).toBeGreaterThan(0);
    expect(g.raiders.length + g.queue.length).toBeGreaterThan(0);
  });

  it("pays nothing", () => {
    const g = newPuzzle(hay);
    act(g, ANSWERS.hay[0]);
    sendRound(g);
    while (g.phase === "wave") step(g);
    expect(g).toMatchObject({ phase: "won", corn: 0, offer: [] });
  });

  it("gives back whoever is taken up, and all she cost", () => {
    const g = newPuzzle(findPuzzle("lunch")!);
    const bird = place(g, "goldie", 860, 412) as Bird;
    expect(g.corn).toBeLessThan(220);
    expect(pickUp(g, bird.id)).toBe(true);
    expect(g.corn).toBe(220);
    expect(g.puzzle!.hand).toEqual([]);

    const h = newPuzzle(hay);
    const hen = place(h, "henrietta", 740, 316) as Bird;
    expect(h.puzzle!.hand).toEqual([]);
    expect(place(h, "henrietta", 300, 330)).toBeFalsy();
    pickUp(h, hen.id);
    expect(h).toMatchObject({ corn: 0, towers: [], puzzle: { hand: ["henrietta"] } });
  });

  it("leaves those who were there, and everybody once a round is on", () => {
    const g = newPuzzle(findPuzzle("wall")!);
    expect(canPickUp(g, g.towers[0].id)).toBe(false);
    const tom = place(g, "tom", 786, 190) as Bird;
    expect(canPickUp(g, tom.id)).toBe(true);
    sendRound(g);
    expect(pickUp(g, tom.id)).toBe(false);
  });

  it("goes the same from a copy, which is what another try is", () => {
    const p = findPuzzle("pals")!;
    const g = newPuzzle(p);
    act(g, ANSWERS.pals[0]);
    const copy = JSON.parse(JSON.stringify(g)) as Game;
    for (const h of [g, copy]) {
      sendRound(h);
      while (h.phase === "wave") step(h);
    }
    expect(copy).toEqual(JSON.parse(JSON.stringify(g)));
  });

  it("is not written down anywhere, as a game or as a record", () => {
    const g = newPuzzle(hay);
    expect(slotOf(g)).toBeNull();
    expect(record(readStore({}), { ...g, phase: "won", round: 1 })).toEqual({});
  });

  it("is nothing to a yard, or to a game from before there were any", () => {
    const old = JSON.parse(JSON.stringify(newGame(0))) as Partial<Game>;
    delete old.puzzle;
    expect(revive(old as Game).puzzle).toBeNull();
  });
});

describe("which are open", () => {
  const open = (solved: string[]) => PUZZLES.flatMap((_, i) => (isOpen(i, solved) ? [i] : []));

  it("is the first three, and three more after any that is solved", () => {
    expect(open([])).toEqual([0, 1, 2]);
    expect(open([PUZZLES[0].id])).toEqual([0, 1, 2, 3]);
    expect(open([PUZZLES[2].id])).toEqual([0, 1, 2, 3, 4, 5]);
    expect(open([PUZZLES[10].id])).toEqual([0, 1, 2, 10, 11, 12, 13]);
    expect(open(PUZZLES.map((p) => p.id))).toHaveLength(PUZZLES.length);
  });

  it("does not mind an id there is no puzzle for", () => {
    expect(open(["gone"])).toEqual([0, 1, 2]);
    expect(solvedOf(["gone", PUZZLES[0].id, PUZZLES[0].id])).toBe(1);
    expect(findPuzzle("gone")).toBeUndefined();
  });
});
