import { describe, expect, it } from "vitest";
import type { Game, GameEvent, Raider } from "./types";
import { hurt } from "./blows";
import { step } from "./engine";
import { eggsOut } from "./mischief";
import { RAIDERS } from "./raiders";
import { beakful, mostIn } from "./rook";
import { firstRound, warnings } from "./scout";
import { heading, progress } from "./state";
import { YARDS, pathOf } from "./yards";
import { bring, rich, round, run, saved, until } from "./testing";

const END = pathOf(0).length;
const names = (all: readonly GameEvent[]) => all.map((e) => e.t);
const finish = (g: Game, r: Raider) => hurt(g, r, 1e9, { through: true });

/** A round with a rook in it who is as good as at the store. */
function yard(corn: number, sent = 1): { g: Game; r: Raider } {
  const g = round(rich(0, { round: sent - 1 }));
  const r = bring(g, "rook", END - 10, { hp: 1e6 });
  g.corn = corn;
  g.events = [];
  return { g, r };
}
const carrying = (g: Game) => g.raiders.some((r) => r.beak > 0);

describe("the rook", () => {
  it("takes a beakful of corn and no eggs, and goes back the way she came", () => {
    const { g, r } = yard(100);
    const all = until(g, carrying);
    expect(r.beak).toBe(mostIn(1));
    expect(all).toContainEqual({ t: "pinched", x: r.x, y: r.y, n: r.beak });
    expect(g).toMatchObject({ corn: 100 - r.beak, eggs: YARDS[0].eggs, eggsLost: 0 });
    expect(eggsOut(g)).toBe(0);
    expect(heading(r)).toBe(-1);
    expect(progress(g, r)).toBe(-r.d * 2);
    const from = r.d;
    run(g, 60);
    expect(from - r.d).toBeCloseTo(RAIDERS.rook.speed, 0);
  });

  it("gives it back when she is seen off, and pays as well", () => {
    const { g, r } = yard(100);
    until(g, carrying);
    const n = r.beak;
    g.events = [];
    finish(g, r);
    expect(g.corn).toBe(100 + RAIDERS.rook.corn);
    expect(g.events).toContainEqual({ t: "repaid", x: r.x, y: r.y, n });
  });

  it("holds the round up until she is over the hedge, and is gone with it then", () => {
    const { g, r } = yard(100);
    g.queue = [];
    until(g, carrying);
    const left = g.corn;
    r.d = 30;
    run(g, 5);
    expect(g.phase).toBe("wave");
    const all = until(g, (now) => now.phase !== "wave");
    expect(names(all)).toContain("flown");
    expect(names(all)).not.toContain("fled");
    expect(names(all)).not.toContain("in");
    expect(g).toMatchObject({ phase: "build", eggs: YARDS[0].eggs, eggsLost: 0, seenOff: 0 });
    // Nothing comes in but what is paid for the round.
    const held = all.find((e) => e.t === "held") as { bonus: number };
    expect(g.corn).toBe(left + held.bonus);
  });

  it("never takes more than there is, or takes it all from somebody with more than a handful", () => {
    for (const [corn, sent, takes] of [[0, 9, 0], [3, 9, 3], [20, 9, 5], [100, 9, 20], [1e6, 9, mostIn(9)], [1e6, 28, mostIn(28)]]) {
      const { g, r } = yard(corn, sent);
      expect(beakful(g, r)).toBe(takes);
      const all = until(g, (now) => carrying(now) || !now.raiders.length);
      expect(g.corn).toBe(corn - takes);
      expect(names(all).includes("pinched")).toBe(takes > 0);
      // With the store bare she goes off with nothing, and does no harm.
      expect(g.eggs).toBe(YARDS[0].eggs);
      expect(Number.isInteger(g.corn)).toBe(true);
    }
  });

  it("does not keep a lost game going, as a stoat with the last egg does", () => {
    const { g } = yard(100);
    until(g, carrying);
    g.eggs = 0;
    step(g);
    expect(g.phase).toBe("lost");
  });

  it("goes on with a chase that was written down", () => {
    const { g } = yard(100);
    until(g, carrying);
    const again = saved(g);
    for (const one of [g, again]) run(one, 400);
    expect({ ...again, events: [] }).toEqual({ ...g, events: [] });
  });

  it("comes with a word of warning", () => {
    YARDS.forEach((_, map) => {
      const first = firstRound("rook", map);
      if (!first) return;
      const g = rich(map, { round: first - 1 });
      expect(warnings(g, [], new Set()).find((w) => w.kind === "rook")).toMatchObject({ next: true, wait: false });
    });
  });
});
