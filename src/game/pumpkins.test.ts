import { describe, expect, it } from "vitest";
import type { Bird, Game } from "./types";
import { spotFor } from "./birds";
import { sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { newField } from "./fencing";
import { statsOf } from "./flock";
import { LOB, WHOPPER, bestRun, roll, runsFrom, whopper } from "./pumpkins";
import { DUE, PACE, crossingsOf } from "./railway";
import { HZ } from "./rounds";
import { bare, bring, copy, put, rich, round, run, saved, until } from "./testing";
import { revive } from "./revive";
import { YARDS, isAir, isLoft, pathOf, pathsOf, pointAt } from "./yards";

// Hector and his pumpkins.

/** Beside the first straight down in Long Meadow, near the foot of it, so that he looks all the way up it. */
const SPOT = [785, 520] as const;
const hector = (g: Game, up: [number, number] = [0, 0], [x, y]: readonly [number, number] = SPOT): Bird => put(Object.assign(g, { corn: 1e6 }), "turkey", x, y, up);
/** One of his runs, which he has to have. */
const runOf = (g: Game, b: Bird) => {
  const [r] = runsFrom(g.map, b, b.s);
  expect(r).toBeDefined();
  return r;
};

describe("Hector", () => {
  it("has to be near the path, and says so", () => {
    expect(spotFor(rich(), "turkey", 540, 480).why).toBe("Too far from the path");
    expect(spotFor(rich(), "henrietta", 540, 480).ok).toBe(true);
    expect(spotFor(rich(), "turkey", ...SPOT).ok).toBe(true);
    expect(LOB).toBeGreaterThan(60);
  });

  it("rolls towards the raiders, and hits each one in the way once", () => {
    const g = round(rich());
    const b = hector(g);
    const { d, far } = runOf(g, b);
    const them = [40, 100, 160].map((gone) => bring(g, "fox", d - gone, { hp: 500 }));
    b.cd = 0;
    const all = run(g, 3 * HZ);
    expect(all.filter((e) => e.t === "roll")).toHaveLength(1);
    expect(all.filter((e) => e.t === "bowl")).toHaveLength(3);
    for (const r of them) expect(r.hp).toBeCloseTo(500 - b.s.dmg);
    expect(all.filter((e) => e.t === "splat")).toHaveLength(1);
    expect(far).toBeGreaterThan(200);
  });

  it("waits for somebody, and does not turn round for one who has gone by", () => {
    const g = round(rich());
    const b = hector(g);
    const { d } = runOf(g, b);
    expect(run(g, 2 * HZ).some((e) => e.t === "roll")).toBe(false);
    bring(g, "fox", d + 80, { hp: 500 });
    expect(run(g, HZ).some((e) => e.t === "roll")).toBe(false);
    expect(b.cd).toBe(0);
  });

  it("gets no further than the first corner, until he has learned to go round it", () => {
    const g = rich();
    const near: readonly [number, number] = [785, 330];
    const plain = runOf(g, hector(g, [0, 0], near));
    const h = rich();
    const taught = runOf(h, hector(h, [0, 2], near));
    expect(taught.far).toBeGreaterThan(plain.far * 1.5);
    const path = pathOf(0, 0);
    const [from, to] = [pointAt(path, plain.d), pointAt(path, plain.d - plain.far)];
    expect(Math.abs(from.x - to.x)).toBeLessThan(40);
  });

  it("knocks them back towards the hedge, and gets them again on the way home, with the last step of each rosette", () => {
    const g = round(rich());
    const b = hector(g, [3, 0]);
    const r = bring(g, "fox", runOf(g, b).d - 60, { hp: 900 });
    const from = r.d;
    until(g, () => g.events.some((e) => e.t === "bowl"));
    expect(r.d).toBeLessThan(from - 30);
    const h = round(rich());
    const c = hector(h, [0, 3]);
    bring(h, "fox", runOf(h, c).d - 250, { hp: 900 });
    c.cd = 0;
    // One pumpkin is enough.
    expect(run(h, 5 * HZ, () => void (h.pumpkins.length && (c.cd = 1e9))).filter((e) => e.t === "bowl")).toHaveLength(2);
  });

  it("misses what is in the air or under the ground", () => {
    for (const kind of ["mole", "rook"] as const) {
      const g = round(rich());
      const b = hector(g);
      const r = bring(g, kind, runOf(g, b).d - 60, { hp: 200 });
      b.cd = 0;
      expect(run(g, 2 * HZ).some((e) => e.t === "bowl"), kind).toBe(false);
      expect(r.hp, kind).toBe(200);
    }
  });

  it("has a whopper that goes round every corner to the hedge, and keeps it if there is nobody for it", () => {
    const g = round(rich());
    const b = hector(g, [2, 0]);
    expect(whopper(g, b)).toBe(false);
    const { d } = runOf(g, b);
    const r = bring(g, "fox", 120, { hp: 5000 });
    expect(bestRun(g, b)).toBe(null);
    expect(d - 120).toBeGreaterThan(b.s.range);
    expect(whopper(g, b)).toBe(true);
    until(g, () => r.hp < 5000);
    expect(5000 - r.hp).toBeCloseTo(b.s.dmg * WHOPPER.dmg);
    until(g, () => !g.pumpkins.length);
  });

  it("ends under a train, if it gets to a crossing along with one", () => {
    const map = YARDS.findIndex((y) => y.rails);
    const middle = crossingsOf(map)[1];
    const g = round(rich(map));
    const b = put(g, "henrietta", 400, 150);
    g.train = Math.round(DUE + (middle.s / PACE) * HZ);
    const run1 = { lane: middle.lane, d: middle.d + 100, far: 400 };
    roll(g, b, run1, { ...statsOf("turkey", [0, 3]) }, false);
    until(g, () => !g.pumpkins.length);
    expect(g.events.some((e) => e.t === "splat")).toBe(true);
    expect(g.tick).toBeLessThan(2 * HZ);
  });

  it("is written down and read again in the middle of a roll", () => {
    const g = round(rich());
    const b = hector(g);
    bring(g, "fox", runOf(g, b).d - 200, { hp: 500 });
    b.cd = 0;
    run(g, 20);
    expect(g.pumpkins).toHaveLength(1);
    const h = saved(g);
    run(g, 3 * HZ);
    run(h, 3 * HZ);
    expect(copy(h.raiders)).toEqual(copy(g.raiders));
    // And a game from before there were any.
    const old = copy(newGame(0)) as Partial<Game>;
    delete old.pumpkins;
    expect(revive(old as Game).pumpkins).toEqual([]);
  });
});

/** Everywhere there is, and an open field, with him all over it and a late round coming. */
describe.each([...YARDS.map((y, map) => [y.name, map] as const), ["an open field", -1] as const])("in %s", (_, map) => {
  it("every pumpkin keeps to the ground, and comes to an end", () => {
    const g = map < 0 ? { ...newField(), scarecrow: null, corn: 1e6 } : rich(map);
    const spots: Bird[] = [];
    // The hedge is on the right, and whoever is nearest it has somebody to roll at first.
    for (let x = 936; x > 100; x -= 41) for (let y = 125; y < 700; y += 45) if (spots.length < 20 && spotFor(g, "turkey", x, y).ok) spots.push(put(g, "turkey", x, y, spots.length % 2 ? [1, 3] : [3, 1]));
    expect(spots.length).toBeGreaterThan(5);
    for (const b of spots)
      for (const { lane, d, far } of runsFrom(g.map, b, b.s)) {
        expect(isLoft(g.map, lane) || isAir(g.map, lane)).toBe(false);
        expect(d - far).toBeGreaterThanOrEqual(0);
      }
    // A round late enough for the river to be up, and the pond to be ice.
    g.round = g.sent = 14;
    g.eggs = 1e6;
    sendRound(g);
    let rolled = 0;
    let hit = 0;
    for (let i = 0; i < 20 * HZ; i++) {
      step(g);
      for (const e of g.events) {
        if (e.t === "roll") rolled++;
        if (e.t === "bowl") hit++;
      }
      g.events.length = 0;
      // Nobody is ever seen off, or it would soon be over.
      for (const r of g.raiders) r.hp = r.max = 1e6;
      for (const p of g.pumpkins) {
        expect(Number.isFinite(p.x + p.y + p.d + p.spin + p.left)).toBe(true);
        expect(p.d).toBeGreaterThanOrEqual(0);
        expect(p.d).toBeLessThanOrEqual(pathOf(g.map, p.lane).length);
      }
      expect(g.pumpkins.length).toBeLessThan(120);
    }
    expect(rolled).toBeGreaterThan(5);
    expect(hit).toBeGreaterThan(5);
    expect(pathsOf(g.map).length).toBeGreaterThan(0);
  }, 60000);
});

it("costs nobody anything to have none about", () => {
  const g = round(bare());
  expect(run(g, 60).some((e) => e.t === "roll")).toBe(false);
});
