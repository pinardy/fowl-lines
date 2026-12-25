import { describe, expect, it } from "vitest";
import { YARDS } from "../game/yards";
import { readStore } from "./store";

describe("what is kept about being the fox", () => {
  it("starts at nothing for somebody who played before there was a fox", () => {
    const old = readStore({ best: [12], stars: [1] });
    expect(old.stolen).toEqual(YARDS.map(() => 0));
    expect(old.foxed).toBe(false);
  });

  it("keeps the eggs, for as many yards as there are now", () => {
    const store = readStore({ stolen: [YARDS[0].eggs], foxed: true });
    expect(store.stolen).toHaveLength(YARDS.length);
    expect(store.foxed).toBe(true);
    expect(store.stolen[0]).toBe(YARDS[0].eggs);
  });
});
