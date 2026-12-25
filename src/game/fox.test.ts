import { describe, expect, it } from "vitest";
import { MOST, RAIDS, RESTS, WAIT, add, bestBoo, boo, costNow, drop, eggsOf, goals, howl, letGo, newNight, packFor, raidOf, starsFor, stepNight, type Night } from "./fox";
import { mend } from "./foxflock";
import { copy } from "./testing";
import { YARDS, isLoft, pathsOf } from "./yards";

const named = (name: string) => YARDS.findIndex((yard) => yard.name === name);

/** Lines up whoever there is the money for, `pick` of the pack, and sees the raid through. */
function raid(n: Night, pick: (i: number) => number = (i) => i, each?: () => void) {
  const pack = packFor(raidOf(n));
  for (let i = 0; i < 40; i++) add(n, pack[pick(i) % pack.length].kind);
  expect(letGo(n)).toBe(true);
  let ticks = 0;
  for (; n.g.phase === "wave" && ticks < 60 * 400; ticks++) {
    stepNight(n);
    each?.();
    n.g.events.length = 0;
  }
  expect(n.g.phase).not.toBe("wave");
  return ticks;
}

const night = (map: number, each?: (n: Night) => void) => {
  const n = newNight(map);
  while (!n.over) raid(n, undefined, () => each?.(n));
  return n;
};

/** One bird on her own, with a raider right in front of her. */
function face(map = 0) {
  const n = newNight(map);
  add(n, "fox");
  letGo(n);
  while (!n.g.raiders.length) stepNight(n);
  const [b] = n.g.towers;
  const path = pathsOf(map)[0];
  const d = [...path.xs].reduce((best, _, i) => (Math.hypot(path.xs[i] - b.x, path.ys[i] - b.y) < Math.hypot(path.xs[best] - b.x, path.ys[best] - b.y) ? i : best), 0);
  n.g.raiders[0].x = path.xs[d];
  n.g.raiders[0].y = path.ys[d];
  return { n, b };
}

describe("the flock a fox has to get past", () => {
  it("is there in every yard, and in none of them awake to being paid", () => {
    for (const map of YARDS.keys()) {
      const { g } = newNight(map);
      expect(g.towers.length).toBeGreaterThanOrEqual(2);
      expect(g.corn).toBe(0);
      expect(g.way).toBe("fox");
    }
  });

  it("is the same one every time", () => {
    for (const map of YARDS.keys()) expect(newNight(map)).toEqual(newNight(map));
  });

  it("brings a lantern when it is moles that did it", () => {
    const n = newNight(named("Mill Pond"));
    expect(n.g.towers.some((b) => b.kind === "dot" || b.kind === "rusty")).toBe(false);
    mend(n.g, 1, ["mole"], 8, 200);
    expect(n.g.towers.some((b) => b.kind === "dot" || b.kind === "rusty")).toBe(true);
  });

  it("does more about it, the more eggs went", () => {
    const after = (lost: number) => {
      const { g } = newNight(0);
      const { left } = mend(g, 1, ["bucket"], lost, 0);
      return g.towers.reduce((sum, b) => sum + 1 + b.up[0] + b.up[1], 0) * 1000 + left;
    };
    expect(after(10)).toBeGreaterThan(after(0));
  });

  it("does nothing between raids that costs it corn it has not got", () => {
    const { g } = newNight(0);
    const { left } = mend(g, 1, [], 0, 0);
    expect(left).toBeGreaterThan(0);
    expect(g.corn).toBe(0);
  });
});

describe("lining up a raid", () => {
  it("takes what it costs, and gives all of it back", () => {
    const n = newNight(0);
    const had = n.purse;
    const cost = costNow(n, "fox");
    add(n, "fox");
    expect(n.purse).toBe(had - cost);
    expect(costNow(n, "fox")).toBeGreaterThan(cost);
    add(n, "weasel");
    add(n, "fox");
    expect(n.line.map((lot) => lot.kind)).toEqual(["fox", "weasel", "fox"]);
    // With the weasels gone the foxes are all one lot.
    drop(n, 1);
    expect(n.line).toEqual([{ kind: "fox", n: 2 }]);
    drop(n, 0);
    drop(n, 0);
    expect(n.line).toEqual([]);
    expect(n.purse).toBe(had);
    expect(drop(n, 0)).toBe(false);
  });

  it("puts more of a kind in with the rest of them once it is full", () => {
    const n = newNight(0);
    n.purse = 1000;
    for (let i = 0; i < MOST; i++) add(n, i % 2 ? "weasel" : "fox");
    expect(n.line).toHaveLength(MOST);
    expect(add(n, "magpie")).toBe(false);
    expect(add(n, "weasel")).toBe(true);
    expect(n.line).toHaveLength(MOST);
    expect(n.line[MOST - 2]).toEqual({ kind: "weasel", n: 2 });
  });

  it("is for whoever is out of bed yet, and can be paid", () => {
    const n = newNight(0);
    expect(add(n, "ratking")).toBe(false);
    n.purse = 1;
    expect(add(n, "fox")).toBe(false);
    expect(letGo(n)).toBe(false);
  });

  it("leaves a gap where there is a wait, but does not begin with one", () => {
    const n = newNight(0);
    expect(add(n, null)).toBe(false);
    add(n, "bucket");
    add(n, null);
    add(n, "weasel");
    letGo(n);
    const at = n.g.queue.map((c) => c.at);
    expect(n.g.queue.map((c) => c.kind)).toEqual(["bucket", "bucket", "weasel", "weasel", "weasel"]);
    expect(at[2] - at[1]).toBe(at[1] - at[0] + WAIT);
    expect(n.line).toEqual([]);
    expect(add(n, "fox")).toBe(false);
  });

  it("sends the ones with wings over the beams, and the rest by every way in", () => {
    const barn = YARDS.findIndex((yard) => yard.loft !== undefined);
    const n = newNight(barn);
    add(n, "magpie");
    add(n, "fox");
    letGo(n);
    for (const c of n.g.queue) expect(isLoft(barn, c.lane)).toBe(c.kind === "magpie");
    const two = newNight(named("Two Gaps"));
    add(two, "fox");
    letGo(two);
    expect(new Set(two.g.queue.map((c) => c.lane)).size).toBe(2);
  });
});

describe("what a fox can do about it", () => {
  it("has everybody run at a howl, and then not for a while", () => {
    const { n } = face();
    const [r] = n.g.raiders;
    const go = (ticks: number) => {
      const from = r.d;
      for (let i = 0; i < ticks; i++) stepNight(n);
      return r.d - from;
    };
    const walk = go(30);
    expect(howl(n)).toBe(true);
    expect(go(30)).toBeGreaterThan(walk * 2);
    expect(howl(n)).toBe(false);
    go(90);
    expect(r.dash).toBe(0);
    n.rest.howl = 1;
    stepNight(n);
    expect(howl(n)).toBe(true);
  });

  it("makes a bird jump, and picks one who is busy if nobody is named", () => {
    const { n, b } = face();
    expect(bestBoo(n)?.kind).toBe(b.kind);
    expect(boo(n, b)).toBeTruthy();
    expect(b.stunUntil).toBeGreaterThan(n.g.tick);
    expect(n.rest.boo).toBe(RESTS.boo);
    expect(boo(n, b)).toBeNull();
  });

  it("does not frighten Tom, and is not used up on him", () => {
    const { n } = face(named("Crossroads"));
    const tom = n.g.towers.find((b) => b.kind === "tom")!;
    expect(boo(n, tom)).toBeNull();
    expect(n.rest.boo).toBe(0);
  });

  it("is only for while they are out", () => {
    const n = newNight(0);
    expect(howl(n)).toBe(false);
    expect(boo(n, n.g.towers[0])).toBeNull();
  });
});

describe("a night", () => {
  it("is five raids in every yard, or fewer if there is not an egg left", { timeout: 60000 }, () => {
    for (const map of YARDS.keys()) {
      const n = night(map);
      expect(n.g.round === RAIDS || n.g.eggs <= 0).toBe(true);
      expect(eggsOf(n)).toBeGreaterThanOrEqual(0);
      expect(eggsOf(n)).toBeLessThanOrEqual(YARDS[map].eggs);
      expect(letGo(n)).toBe(false);
    }
  });

  it("goes the same way twice, and the same if it is a copy", () => {
    const a = newNight(0);
    raid(a);
    const b = copy(a);
    raid(a);
    raid(b);
    expect(copy(b)).toEqual(copy(a));
  });

  it("pays for how far they got, and keeps what was not spent", () => {
    const n = newNight(0);
    add(n, "fox");
    letGo(n);
    const { purse } = n;
    while (n.g.phase === "wave") stepNight(n);
    expect(n.news!.won).toBeGreaterThan(0);
    expect(n.purse).toBeGreaterThan(purse + n.news!.won);
  });

  it("is over, and well done, when the henhouse is empty", () => {
    const n = newNight(0);
    n.g.towers = [];
    n.g.eggs = 1;
    n.g.eggsLost = YARDS[0].eggs - 1;
    add(n, "fox");
    letGo(n);
    for (let i = 0; i < 60 * 200 && !n.over; i++) stepNight(n);
    expect(n.over).toBe(true);
    expect(raidOf(n)).toBeLessThan(RAIDS);
    expect(starsFor(0, eggsOf(n))).toBe(3);
  });

  it("has a star for each of three goals", () => {
    for (const map of YARDS.keys()) {
      const [one, two, three] = goals(map);
      expect(one).toBeGreaterThan(0);
      expect(two).toBeGreaterThan(one);
      expect(three).toBeLessThanOrEqual(YARDS[map].eggs);
      expect([0, one - 1, one, two, three].map((eggs) => starsFor(map, eggs))).toEqual([0, 0, 1, 2, 3]);
    }
  });
});
