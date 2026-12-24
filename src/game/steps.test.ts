import { describe, expect, it } from "vitest";
import type { Bird, Game } from "./types";
import { upgrade } from "./birds";
import { FLOCK, FLOCK_ORDER, STEPS } from "./flock";
import { FRIEND_REACH, friendOf } from "./friends";
import { inDark, onBale } from "./ground";
import { canStep, stepCost } from "./market";
import { reachWith } from "./restat";
import { YARDS } from "./yards";
import { copy, put, rich, round } from "./testing";

// What the yard shows of the rosettes somebody could have next: who there is corn for, and how far she would reach.

const reachOf = (b: Bird): number => b.s.range || b.s.splash || 0;

/** Buys the step, and checks that it came to what was promised, and that asking changed nothing. */
function keepsWord(g: Game, b: Bird, path: number) {
  const before = copy(g);
  const now = reachOf(b);
  const said = reachWith(g, b, path);
  expect(g).toEqual(before);
  expect(upgrade(g, b.id, path)).toBe(true);
  expect(said || now).toBeCloseTo(reachOf(b));
  return said;
}

describe("who could have a next step", () => {
  it("takes exactly the corn for it", () => {
    const g = rich();
    const b = put(g, "henrietta", 500, 480);
    g.corn = stepCost(g, "henrietta", 0, 0);
    expect(canStep(g, b, 0)).toBe(true);
    g.corn--;
    expect(canStep(g, b, 0)).toBe(false);
  });

  it("goes by the price at the market", () => {
    const g = rich();
    const b = put(g, "henrietta", 500, 480);
    g.corn = stepCost(g, "henrietta", 0, 0) - 1;
    g.perks = ["red"];
    expect(canStep(g, b, 0)).toBe(true);
  });

  it("says the same as buying it does, for everybody and every step", () => {
    for (const kind of FLOCK_ORDER) {
      if (!FLOCK[kind].paths) continue;
      for (let red = 0; red <= STEPS; red++)
        for (let blue = 0; blue <= STEPS; blue++)
          for (const path of [0, 1]) {
            const g = rich();
            const b = { ...put(g, "henrietta", 500, 480), kind, up: [red, blue] } as Bird;
            g.towers = [b];
            const could = canStep(g, b, path);
            expect(upgrade(g, b.id, path)).toBe(could);
          }
    }
  });

  it("is nobody who has no rosettes to have", () => {
    const g = round(rich());
    const b = { ...put(g, "henrietta", 500, 480), kind: "pepper" } as Bird;
    expect(canStep(g, b, 0)).toBe(false);
    expect(reachWith(g, b, 0)).toBe(0);
  });
});

describe("how far she would reach", () => {
  it("is what she gets, on every step of either path", () => {
    for (const kind of FLOCK_ORDER) {
      if (!FLOCK[kind].paths || FLOCK[kind].ground !== "grass") continue;
      for (const path of [0, 1]) {
        const g = rich();
        const b = put(g, kind, 500, 480);
        for (let i = 0; i < STEPS; i++) keepsWord(g, b, path);
        expect(reachWith(g, b, path)).toBe(0);
      }
    }
  });

  it("is nothing for a step that makes no odds to it, or that she cannot have", () => {
    const g = rich();
    const b = put(g, "henrietta", 500, 480);
    expect(reachWith(g, b, 1)).toBe(0);
    expect(reachWith(g, put(g, "ziggy", 500, 540, [1, 2]), 0)).toBe(0);
  });

  it("does not ask whether there is corn for it", () => {
    const g = rich();
    const b = put(g, "henrietta", 500, 480);
    g.corn = 0;
    expect(reachWith(g, b, 0)).toBeCloseTo(FLOCK.henrietta.base.range! * 1.25);
  });

  it("counts in a neighbour's beacon", () => {
    const g = rich();
    const b = put(g, "henrietta", 500, 480);
    const alone = reachWith(g, b, 0);
    const dot = put(g, "dot", 560, 480, [2, 0]);
    expect(dot.s.beacon).toBeGreaterThan(0);
    expect(keepsWord(g, b, 0)).toBeCloseTo(alone * (1 + dot.s.beacon));
  });

  it("counts in the hay and the dark", () => {
    const night = YARDS.findIndex((y) => y.time === "night" && y.bales.length);
    const g = rich(night);
    const [bale] = YARDS[night].bales;
    const b = put(g, "henrietta", bale.x, bale.y);
    expect(onBale(g.map, b)).toBe(true);
    expect(inDark(g, b)).toBe(true);
    expect(keepsWord(g, b, 0)).toBeGreaterThan(0);
  });

  it("leaves her with the friend she has, and not a nearer one", () => {
    const g = rich();
    const b = put(g, "henrietta", 500, 480);
    const pip = put(g, "pip", 500 + FRIEND_REACH - 2, 480);
    put(g, "pip", 500, 480 + 46);
    keepsWord(g, b, 0);
    expect(friendOf(g, b)?.bird).toBe(pip);
  });
});
