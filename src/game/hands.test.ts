import { expect, it } from "vitest";
import { hurt } from "./blows";
import { letGo, takeBack } from "./birds";
import { step } from "./engine";
import { PRACTICE, STARS, starsOf } from "./hands";
import { reachWith, statsAt } from "./restat";
import { bring, copy, put, rich, round, saved } from "./testing";

// Old hands: birds who are quicker for having seen a good many raiders off.

const [X, Y] = [790, 330];
const LEVEL = 380;

it("a bird earns a star at each count, and is quicker from the next tick on", () => {
  const g = round(rich());
  const hen = put(g, "henrietta", X, Y);
  const { rate, range } = hen.s;
  const reach = reachWith(g, hen, 0);
  for (const [i, n] of STARS.entries()) {
    hen.tally = n - 1;
    hen.cd = 1e6;
    step(g);
    expect(hen.s.stars).toBe(i);
    const fox = bring(g, "fox", LEVEL);
    g.events = [];
    hurt(g, fox, 1e6, { from: hen.id });
    expect(hen.tally).toBe(n);
    expect(g.events).toContainEqual({ t: "star", x: hen.x, y: hen.y, n: i + 1 });
    step(g);
    expect(hen.s.stars).toBe(i + 1);
    expect(hen.s.rate).toBeCloseTo(rate * (1 + PRACTICE * (i + 1)));
    // Nothing the yard shows beforehand is any different.
    expect(hen.s.range).toBe(range);
    expect(reachWith(g, hen, 0)).toBe(reach);
    g.events = [];
  }
  expect(statsAt(g, "henrietta", { x: 500, y: 650 }).s.stars).toBe(0);
});

it("the stars are kept through a sale undone, a raccoon and a saved game", () => {
  const g = round(rich());
  const hen = put(g, "henrietta", X, Y);
  hen.tally = STARS[1];
  step(g);
  const { rate } = hen.s;
  const sold = letGo(g, hen.id)!;
  expect(takeBack(g, sold)).toBe(true);
  expect([hen.s.stars, hen.s.rate]).toEqual([2, rate]);
  const back = saved(g).towers[0];
  expect([back.s.stars, back.s.rate]).toEqual([2, rate]);

  const thief = bring(g, "raccoon", LEVEL);
  expect(thief.bird).toBe(hen);
  // She earns another from under his arm.
  hen.tally = STARS[2];
  thief.hp = 0;
  step(g);
  expect(g.towers).toEqual([hen]);
  expect(hen.s.stars).toBe(3);
});

it("Rusty crows sooner for them, and those who see nobody off have none", () => {
  const g = rich();
  const rusty = put(g, "rusty", X, Y);
  const { every } = rusty.s;
  rusty.tally = STARS[0];
  step(g);
  expect(rusty.s.every).toBeCloseTo(every / (1 + PRACTICE));
  expect(starsOf({ tally: 0 })).toBe(0);
  expect(copy(rusty.s).stars).toBe(1);
});
