import { describe, expect, it } from "vitest";
import type { FlockId, Game, Raider, RaiderId } from "./types";
import { place, sell, spotFor, upgrade } from "./birds";
import { sendRound, step } from "./engine";
import { FLOCK, statsOf } from "./flock";
import { newGame } from "./fresh";
import { BALE, BOSS_MUD, DARK, HAY, MUD, inDark, liftOf, onBale } from "./ground";
import { RAIDERS } from "./raiders";
import { statsAt } from "./restat";
import { revive } from "./revive";
import { HZ, queueFor } from "./rounds";
import { BIRD_ROOM, BOUNDS, PATH_HALF, ROUNDS, YARDS, nearestLane, nearestOn, pathOf, pathsOf, pointAt } from "./yards";

const NIGHT = YARDS.findIndex((yard) => yard.time === "night");
const GAPS = YARDS.findIndex((yard) => yard.lanes.length > 1);
const own = (kind: FlockId) => statsOf(kind, [0, 0]).range;
const rich = (map: number): Game => ({ ...newGame(map), corn: 99999 });

/** Puts a bird down, and insists on it. */
function put(g: Game, kind: FlockId, x: number, y: number) {
  const b = place(g, kind, x, y);
  if (!b) throw new Error(`${kind} cannot go at ${x}, ${y}: ${spotFor(g, kind, x, y).why}`);
  return b;
}

/** A round with one raider in it, already some way along a path. */
function lone(g: Game, kind: RaiderId, lane: number, d: number): Raider {
  sendRound(g);
  g.queue = [{ kind, at: g.tick + 1, round: 1, lane }];
  step(g);
  const r = g.raiders[0];
  r.d = d;
  return r;
}

describe("range at night", () => {
  // In Short Cut: a bale, a place for a Dot who lights it, and plain grass inside and outside her light.
  const [bale] = YARDS[NIGHT].bales;
  const LAMP = [560, 260] as const;
  const NEAR = [500, 260] as const;
  const FAR = [800, 300] as const;

  it("is shorter in the dark, and whole in a lantern's light", () => {
    const g = rich(NIGHT);
    const far = put(g, "henrietta", ...FAR);
    const near = put(g, "henrietta", ...NEAR);
    expect(near.s.range).toBeCloseTo(own("henrietta") * (1 - DARK));
    const dot = put(g, "dot", ...LAMP);
    expect(near.s.range).toBeCloseTo(own("henrietta"));
    expect(inDark(g, near)).toBe(false);
    expect(far.s.range).toBeCloseTo(own("henrietta") * (1 - DARK));
    expect(inDark(g, far)).toBe(true);
    sell(g, dot.id);
    expect(near.s.range).toBeCloseTo(own("henrietta") * (1 - DARK));
  });

  it("does not trouble Dot, Rusty, or anybody without a range", () => {
    const g = rich(NIGHT);
    expect(put(g, "dot", ...FAR).s.range).toBe(own("dot"));
    expect(put(g, "rusty", 330, 330).s.range).toBe(own("rusty"));
    const goldie = put(g, "goldie", 200, 200);
    expect(goldie.s.range).toBe(0);
    expect(inDark(g, goldie)).toBe(false);
  });

  it("is only shorter at night", () => {
    YARDS.forEach((yard, map) => {
      if (yard.time !== "night") expect(statsAt(newGame(map), "henrietta", { x: 200, y: 330 }).dark).toBe(false);
    });
  });

  it("counts hay on top, for her and for how far a lantern shines", () => {
    const g = rich(NIGHT);
    const ziggy = put(g, "ziggy", bale.x, bale.y);
    expect(ziggy.s.range).toBeCloseTo(own("ziggy") * (1 + HAY) * (1 - DARK));
    const dot = put(g, "dot", ...LAMP);
    expect(ziggy.s.range).toBeCloseTo(own("ziggy") * (1 + HAY));
    upgrade(g, dot.id, 0);
    upgrade(g, dot.id, 0);
    expect(ziggy.s.range).toBeCloseTo(own("ziggy") * (1 + HAY) * (1 + dot.s.beacon));

    // From the ground she does not light a bird 165 away. From the bale she does.
    const h = rich(NIGHT);
    const edge = put(h, "henrietta", bale.x - 165, bale.y);
    const up = put(h, "dot", bale.x, bale.y);
    expect(own("dot")).toBeLessThan(165);
    expect(up.s.range).toBeCloseTo(own("dot") * (1 + HAY));
    expect(inDark(h, edge)).toBe(false);
  });

  it("does not depend on who was put down first", () => {
    const birds: [FlockId, number, number][] = [["dot", ...LAMP], ["henrietta", ...NEAR], ["ziggy", bale.x, bale.y], ["pip", ...FAR], ["rusty", 330, 330]];
    const ranges = (order: typeof birds) => {
      const g = rich(NIGHT);
      for (const [kind, x, y] of order) {
        const b = put(g, kind, x, y);
        if (kind === "dot") for (let i = 0; i < 2; i++) upgrade(g, b.id, 0);
      }
      return Object.fromEntries(g.towers.map((b) => [b.kind, b.s.range]));
    };
    expect(ranges([...birds].reverse())).toEqual(ranges(birds));
  });

  it("is foretold by the ring, and leaves the game alone", () => {
    const g = rich(NIGHT);
    put(g, "dot", ...LAMP);
    for (const [kind, x, y] of [["henrietta", ...NEAR], ["henrietta", ...FAR], ["ziggy", bale.x, bale.y], ["rusty", 330, 330]] as [FlockId, number, number][]) {
      const before = JSON.stringify(g);
      const told = statsAt(g, kind, { x, y }).s;
      expect(JSON.stringify(g)).toBe(before);
      const h: Game = JSON.parse(before);
      expect(put(h, kind, x, y).s).toEqual(told);
    }
  });

  it("still lets the first rounds be held with what there is to start with", () => {
    const LAST = 5;
    for (const plan of [
      [["henrietta", 660, 250], ["henrietta", 470, 250], ["henrietta", 470, 300], ["henrietta", 780, 330], ["henrietta", 470, 440]],
      [["dot", ...LAMP], ["henrietta", bale.x, bale.y], ["henrietta", 470, 250], ["henrietta", 470, 300], ["henrietta", 780, 330]],
    ] as [FlockId, number, number][][]) {
      const g = newGame(NIGHT);
      while (g.round < LAST) {
        while (plan.length && g.corn >= FLOCK[plan[0][0]].cost) put(g, ...plan.shift()!);
        sendRound(g);
        while (g.phase === "wave") step(g);
      }
      expect(g.eggs).toBe(YARDS[NIGHT].eggs);
    }
  });
});

describe("hay bales", () => {
  const [bale] = YARDS[0].bales;

  it("take a grass bird who is put down near one, on to the middle", () => {
    const g = rich(0);
    const spot = spotFor(g, "ziggy", bale.x + 25, bale.y - 20);
    expect(spot).toMatchObject({ ok: true, x: bale.x, y: bale.y });
    const b = put(g, "ziggy", bale.x + 25, bale.y - 20);
    expect(b).toMatchObject({ x: bale.x, y: bale.y });
    expect(b.s.range).toBeCloseTo(own("ziggy") * (1 + HAY));
    expect(liftOf(0, b)).toBe(BALE.lift);
    expect(onBale(0, put(g, "henrietta", bale.x + BIRD_ROOM * 2 + 1, bale.y))).toBe(false);
  });

  it("hold one bird each, and nobody can be put in the way of an empty one", () => {
    const g = rich(0);
    put(g, "henrietta", bale.x + BIRD_ROOM * 2 + 1, bale.y);
    put(g, "ziggy", bale.x, bale.y);
    expect(spotFor(g, "pip", bale.x + 10, bale.y)).toMatchObject({ ok: false, why: "Somebody is there already" });
    sell(g, g.towers[1].id);
    expect(spotFor(g, "pip", bale.x + 10, bale.y).ok).toBe(true);
  });

  it("are clear of the paths, the ponds, the hedge and each other", () => {
    YARDS.forEach((yard, map) => {
      expect(yard.bales.length).toBeGreaterThan(0);
      for (const b of yard.bales) {
        expect(spotFor(newGame(map), "henrietta", b.x, b.y)).toMatchObject({ ok: true, x: b.x, y: b.y });
        for (const other of yard.bales) if (other !== b) expect(Math.hypot(other.x - b.x, other.y - b.y)).toBeGreaterThan(BIRD_ROOM * 4);
        for (const x of [b.x - BALE.half, b.x, b.x + BALE.half])
          for (const y of [b.y - BALE.back, b.y, b.y + BALE.front]) {
            expect(nearestLane(map, x, y).gap).toBeGreaterThan(PATH_HALF + 6);
            for (const p of yard.ponds) expect(((x - p.x) / (p.rx + 5)) ** 2 + ((y - p.y) / (p.ry + 5)) ** 2).toBeGreaterThan(1);
          }
      }
    });
  });
});

it("keeps the ponds off the paths", () => {
  YARDS.forEach((yard, map) => {
    for (const path of pathsOf(map))
      for (let i = 0; i < path.n; i++)
        for (const p of yard.ponds)
          expect(((path.xs[i] - p.x) / (p.rx + PATH_HALF)) ** 2 + ((path.ys[i] - p.y) / (p.ry + PATH_HALF)) ** 2).toBeGreaterThan(1);
  });
});

describe("mud", () => {
  const [mud] = YARDS[0].mud;
  /** How far a raider gets in one tick from the middle of the mud, as a share of its usual speed. */
  const pace = (kind: RaiderId, change: Partial<Raider> = {}, d: number = (mud.from + mud.to) / 2) => {
    const g = newGame(0);
    const r = lone(g, kind, mud.lane, d);
    Object.assign(r, change);
    step(g);
    return r.v / (RAIDERS[kind].speed / HZ);
  };

  it("lies on a path of its own yard, clear of both ends", () => {
    YARDS.forEach((yard, map) => {
      for (const m of yard.mud) {
        expect(m.from).toBeGreaterThan(150);
        expect(m.to).toBeGreaterThan(m.from);
        expect(m.to).toBeLessThan(pathOf(map, m.lane).length - 110);
      }
    });
  });

  it("slows walkers, and bosses less, and only while they are in it", () => {
    expect(pace("fox")).toBeCloseTo(1 - MUD);
    expect(pace("bruin")).toBeCloseTo(1 - BOSS_MUD);
    expect(pace("fox", {}, mud.from - 10)).toBeCloseTo(1);
    expect(pace("fox", {}, mud.to + 10)).toBeCloseTo(1);
  });

  it("does nothing to what flies or tunnels, until it is on its feet", () => {
    expect(pace("magpie")).toBeCloseTo(1);
    expect(pace("mole")).toBeCloseTo(1);
    expect(pace("mole", { shownUntil: 99999 })).toBeCloseTo(1 - MUD);
    expect(pace("magpie", { shownUntil: 99999 })).toBeCloseTo(0.6 * (1 - MUD));
  });

  it("takes its share of what honey leaves, and nothing from a run", () => {
    const both = pace("fox", { slow: 0.67, slowUntil: 99999 });
    expect(both).toBeCloseTo((1 - 0.67) * (1 - MUD));
    expect(both).toBeGreaterThan(0.2);
    expect(pace("reynard", { dash: 50 })).toBeCloseTo(4);
  });
});

describe("a yard with two paths", () => {
  const paths = pathsOf(GAPS);

  it("stays where it is in the list, as do the rest, so that what was kept about them still fits", () => {
    expect(YARDS.map((yard) => yard.name)).toEqual(["Long Meadow", "Mill Pond", "Short Cut", "Two Gaps", "Old Orchard", "The Ford", "Winter Yard"]);
  });

  it("brings both of them to the one door, and keeps them apart until then", () => {
    const door = [paths[0].xs[paths[0].n - 1], paths[0].ys[paths[0].n - 1]];
    for (const path of paths) {
      expect(path.xs[path.n - 1]).toBeCloseTo(door[0], -1);
      expect(path.ys[path.n - 1]).toBeCloseTo(door[1], -1);
      const other = paths.find((p) => p !== path)!;
      for (let d = 0; d <= path.length - 110; d += 4) {
        const at = pointAt(path, d);
        // Wide enough apart that the paths themselves do not touch.
        expect(nearestOn(other, at.x, at.y).gap).toBeGreaterThanOrEqual(PATH_HALF * 2 - 1);
      }
    }
  });

  it("gives Tom and Shelly the path they are put on", () => {
    paths.forEach((path, lane) => {
      for (let d = 160; d < path.length - 115; d += 20) {
        const at = pointAt(path, d);
        if (at.y < BOUNDS.y0) continue;
        const spot = spotFor(newGame(GAPS), "tom", at.x, at.y);
        expect(spot).toMatchObject({ ok: true, lane });
        expect(Math.abs(spot.d - d)).toBeLessThan(6);
      }
    });
    const g = rich(GAPS);
    const at = pointAt(paths[0], 400);
    const tom = put(g, "tom", at.x, at.y);
    const r = lone(g, "fox", 1, 400);
    for (let i = 0; i < 120; i++) step(g);
    expect(tom.hp).toBe(tom.s.hp);
    expect(r.d).toBeGreaterThan(450);
  });

  it("has raiders on both paths in every round, and the quick ones on another path from the slow ones in most", () => {
    let parted = 0;
    for (let round = 1; round <= ROUNDS + 10; round++) {
      const queue = queueFor(GAPS, round, 0);
      expect(queueFor(GAPS, round, 0)).toEqual(queue);
      const there = [0, 1].map((lane) => queue.filter((c) => c.lane === lane));
      for (const some of there) expect(some.length > 2 || some.some((c) => RAIDERS[c.kind].boss)).toBe(true);
      const pace = there.map((some) => some.reduce((sum, c) => sum + RAIDERS[c.kind].speed, 0) / some.length);
      if (Math.abs(pace[0] - pace[1]) > 12) parted++;
    }
    expect(parted).toBeGreaterThan(20);
  });

  it("does not let a boss who comes alone take the same path every time", () => {
    const alone = new Set<number>();
    for (let round = 1; round <= ROUNDS; round++)
      for (const boss of ["reynard", "bruin"]) {
        const these = queueFor(GAPS, round, 0).filter((c) => c.kind === boss);
        if (these.length === 1) alone.add(these[0].lane);
      }
    expect([...alone].sort()).toEqual([0, 1]);
  });

  it("is lost by minding only one of them", () => {
    const g = rich(GAPS);
    for (const [x, y] of [[650, 250], [700, 250], [750, 250], [760, 200], [870, 240], [870, 120]]) put(g, "henrietta", x, y);
    while (g.round < 10 && g.phase !== "lost") {
      sendRound(g);
      while (g.phase === "wave") step(g);
    }
    expect(g.phase).toBe("lost");
  });

  it("has whoever is nearest the henhouse aimed at first, whichever path that is on", () => {
    const g = rich(GAPS);
    const longer = paths[0].length > paths[1].length ? 0 : 1;
    const b = put(g, "ziggy", 200, 400);
    const ahead = lone(g, "badger", 1 - longer, paths[1 - longer].length - 120);
    g.raiders.push({ ...ahead, id: 999, lane: longer, d: paths[longer].length - 130 });
    expect(g.raiders[1].d).toBeGreaterThan(g.raiders[0].d);
    b.cd = 0;
    b.face = 1;
    step(g);
    expect(g.shots).toHaveLength(1);
    const [shot] = g.shots;
    expect(Math.sign(shot.vy)).toBe(ahead.y < b.y ? -1 : 1);
  });
});

it("carries on with a night yard from before there was a dark, with the dark in it", () => {
  const g = rich(NIGHT);
  const [bale] = YARDS[NIGHT].bales;
  put(g, "henrietta", 800, 300);
  put(g, "henrietta", bale.x, bale.y);
  const old: Game = JSON.parse(JSON.stringify(g));
  // Beside where the middle of the bale is now, with the range she had then.
  Object.assign(old.towers[1], { x: bale.x + 12, y: bale.y - 9 });
  for (const b of old.towers) b.s.range = own("henrietta");
  const now = revive(old);
  expect(now.towers[0].s.range).toBeCloseTo(own("henrietta") * (1 - DARK));
  expect(now.towers[1].s.range).toBeCloseTo(own("henrietta") * (1 - DARK) * (1 + HAY));
});
