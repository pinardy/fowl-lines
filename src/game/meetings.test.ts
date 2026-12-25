import { describe, expect, it } from "vitest";
import { isGrazing } from "./goat";
import { doTricks } from "./foxflock";
import { newGame } from "./fresh";
import { newField, setFences } from "./fencing";
import { fenceBetween } from "./openfield";
import { bestRun, roll } from "./pumpkins";
import { step } from "./engine";
import { bare, bring, put, round, run, until } from "./testing";
import { YARDS, nearestLane, pathOf, pointAt } from "./yards";

// Where one new thing meets another, which none of their own tests know about.

/** A place beside a path, so far along it. */
const beside = (map: number, d: number, off: number) => {
  const { x, y, dx, dy } = pointAt(pathOf(map), d);
  return [Math.round(x - dy * off), Math.round(y + dx * off)] as const;
};

describe("Hector", () => {
  it("does not throw a pumpkin at a goat who has gone aside for some hay", () => {
    const g = round({ ...bare(0), corn: 1e6 });
    const bale = YARDS[0].bales[0];
    const { d } = nearestLane(0, bale.x, bale.y);
    const goat = bring(g, "goat", d - 20);
    until(g, () => isGrazing(goat));
    const b = put(g, "turkey", ...beside(0, goat.d + 60, 46));
    expect(bestRun(g, b, true)).toBeNull();
    bring(g, "fox", goat.d);
    expect(bestRun(g, b, true)).not.toBeNull();
  });

  it("has no pumpkin left rolling down a path that has been moved", () => {
    const g = { ...newField(), scarecrow: null, corn: 1e6 };
    const b = put(g, "turkey", ...beside(g.map, 500, 46));
    roll(g, b, { lane: 0, d: 500, far: 300 }, b.s, false);
    run(g, 5);
    expect(g.pumpkins).toHaveLength(1);
    expect(setFences(g, [0, 1, 2].map((row) => fenceBetween([5, row], [5, row + 1])), true)).toBe(true);
    expect(g.pumpkins).toHaveLength(0);
    step(g);
  });
});

describe("Wren", () => {
  it("does her trick by herself with two players, like everybody else", () => {
    const g = round({ ...newGame(0), way: "duel", scarecrow: null, corn: 1e6 });
    const [x, y] = beside(0, 700, 50);
    const hen = put(g, "henrietta", x, y);
    const wren = put(g, "wren", x, y, [3, 0]);
    expect(hen.rider).toBe(wren);
    for (let i = 0; i < 6; i++) bring(g, "badger", 690 + i * 4);
    for (let i = 0; i < 120 && !wren.power; i++) {
      g.tick++;
      doTricks(g);
    }
    expect(wren.power).toBeGreaterThan(0);
  });
});
