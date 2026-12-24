import { describe, expect, it } from "vitest";
import { hurt, pays } from "./blows";
import { fordsOf } from "./river";
import { plightOf } from "./plight";
import { STEP, YARDS } from "./yards";
import { bring, rich, round } from "./testing";

describe("what has become of a raider", () => {
  it("is nothing much, to begin with", () => {
    const g = round(rich());
    expect(plightOf(g, bring(g, "fox", 200))).toEqual([]);
  });

  it("says who is stunned, in honey and on fire, for as long as they are", () => {
    const g = round(rich());
    const fox = bring(g, "fox", 200);
    fox.stunUntil = fox.slowUntil = fox.burnUntil = g.tick + 5;
    expect(plightOf(g, fox)).toEqual(["stunned", "honeyed", "burning"]);
    g.tick += 5;
    expect(plightOf(g, fox)).toEqual([]);
  });

  it("says when a mole is underground", () => {
    const g = round(rich());
    const mole = bring(g, "mole", 200);
    expect(plightOf(g, mole)).toEqual(["under"]);
    mole.shownUntil = g.tick + 5;
    expect(plightOf(g, mole)).toEqual([]);
  });

  it("has them slide on ice, where honey does not hold, unless they fly", () => {
    const map = YARDS.findIndex((y) => y.frost);
    const g = round(rich(map));
    const { from, lane } = YARDS[map].frost!.ice[0];
    const fox = bring(g, "fox", from + 5, { lane });
    fox.slowUntil = g.tick + 5;
    expect(plightOf(g, fox)).toEqual(["sliding"]);
    expect(plightOf(g, bring(g, "hawk", from + 5, { lane }))).toEqual([]);
  });

  it("has them wade when the river is up, and not before", () => {
    const map = YARDS.findIndex((y) => y.river);
    const g = round(rich(map));
    const fox = bring(g, "fox", fordsOf(map)[0].indexOf(1) * STEP + 10);
    expect(plightOf(g, fox)).toEqual([]);
    g.round = 3;
    g.sent = 4;
    expect(plightOf(g, fox)).toEqual(["wading"]);
  });
});

it("says what a raider pays, which is what is paid", () => {
  const g = round(rich(0, { rules: ["lean"] }));
  const stoat = bring(g, "stoat", 200);
  const had = g.corn;
  expect(pays(g, stoat)).toBe(4);
  hurt(g, stoat, 1e6);
  expect(g.corn - had).toBe(4);
  stoat.risen = true;
  expect(pays(g, stoat)).toBe(0);
});
