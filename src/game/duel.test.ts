import { describe, expect, it } from "vitest";
import { canMove, move, place, upgrade } from "./birds";
import { DUEL_RAIDS, DUEL_YARDS, EGGS, canGoBack, duelYards, goBack, goOn, gotIn, hoard, holderOf, newDuel, ownOf, partsOf, theirsOf, winnerOf, type Duel } from "./duel";
import { add, letGo, nightIn, packOf, raidOf, stepNight, type Night } from "./fox";
import { newGame } from "./fresh";
import { copy } from "./testing";
import { YARDS, nearestLane } from "./yards";

const MEADOW = YARDS.findIndex((yard) => yard.name === "Long Meadow");

/** Sends whatever there is the money for, `pick` of the pack, and sees it through. */
function raid(n: Night, pick: (i: number) => number = (i) => i) {
  const pack = packOf(n, raidOf(n));
  for (let i = 0; i < 40; i++) add(n, pack[pick(i) % pack.length].kind);
  expect(letGo(n)).toBe(true);
  for (let ticks = 0; n.g.phase === "wave" && ticks < 60 * 400; ticks++) {
    stepNight(n);
    n.g.events.length = 0;
  }
  expect(n.g.phase).not.toBe("wave");
}

/** Puts a hen in the first place there is for one beside the path. */
function hen(n: Night) {
  for (let x = 480; x < 900; x += 30) for (let y = 120; y < 650; y += 30) if (nearestLane(n.g.map, x, y).gap < 60 && place(n.g, "henrietta", x, y)) return n.g.towers[n.g.towers.length - 1];
  throw new Error("There is no room for her");
}

/** Plays it through, and says who did what. */
function play(d: Duel, guard: (n: Night) => void = () => {}): string[] {
  const did: string[] = [];
  while (d.part !== "end") {
    did.push(`${holderOf(d) ? "Blue" : "Red"} ${d.part}`);
    if (d.part === "raid") raid(theirsOf(d));
    if (d.part === "guard") guard(ownOf(d));
    goOn(d);
  }
  return did;
}

describe("two players", () => {
  it("have the same yard, corn, larder and eggs", () => {
    for (const map of duelYards()) {
      const { yards } = newDuel(map);
      expect(yards[0]).toEqual(yards[1]);
      expect(yards[0].g.eggs).toBe(EGGS);
      expect(yards[0].g.corn).toBeGreaterThan(400);
      expect(yards[0].g.way).toBe("duel");
    }
  });

  it("can pick from yards that there are", () => {
    expect(duelYards()).toHaveLength(Object.keys(DUEL_YARDS).length);
    // Nobody has a hand free for a gate.
    for (const map of duelYards()) expect(YARDS[map].gate).toBeUndefined();
  });

  it("take turns: a raid on theirs, then a look at their own, with the phone passed in between", { timeout: 60000 }, () => {
    const hens = (n: Night) => {
      while (n.g.corn >= 100) hen(n);
    };
    expect(play(newDuel(MEADOW), hens)).toEqual([
      "Red pass", "Red guard",
      "Blue pass", "Blue raid", "Blue guard",
      "Red pass", "Red raid", "Red guard",
      "Blue pass", "Blue raid", "Blue guard",
      "Red pass", "Red raid", "Red guard",
      "Blue pass", "Blue raid", "Blue guard",
      "Red pass", "Red raid",
    ]);
  });

  it("can be begun by Blue", () => {
    expect(holderOf(newDuel(MEADOW, 1))).toBe(1);
  });

  it("come out even if they do just the same", { timeout: 60000 }, () => {
    const d = newDuel(MEADOW);
    play(d, (n) => n.g.corn >= 100 && void hen(n));
    expect(hoard(d, 0)).toBe(hoard(d, 1));
    expect(hoard(d, 0)).toBeGreaterThan(0);
    expect(winnerOf(d)).toBeNull();
  });

  it("are done with a henhouse once there is nothing in it, and still have the other", { timeout: 60000 }, () => {
    const d = newDuel(MEADOW);
    let turns = 0;
    const did = play(d, (n) => {
      // Red has nobody, and Blue has a good many.
      if (turns++ % 2) while (n.g.corn >= 100) hen(n);
      if (n === d.yards[0]) Object.assign(n.g, { eggs: Math.min(n.g.eggs, 3) });
    });
    expect(d.yards[0].over).toBe(true);
    expect(did.filter((it) => it === "Blue raid")).toHaveLength(1);
    expect(did.filter((it) => it === "Red raid")).toHaveLength(DUEL_RAIDS);
    // There was no more to see to.
    expect(did.filter((it) => it === "Red guard")).toHaveLength(1);
  });
});

describe("a flock with a player to it", () => {
  const begun = () => {
    const d = newDuel(MEADOW);
    goOn(d);
    return d;
  };

  it("has its corn put away while somebody else is looking, and all of it back again, with more, and none for what was seen off", { timeout: 60000 }, () => {
    const d = begun();
    const n = ownOf(d);
    hen(n);
    const left = n.g.corn;
    goOn(d);
    expect(n.g.corn).toBe(0);
    goOn(d);
    expect(theirsOf(d)).toBe(n);
    raid(n);
    expect(n.g.seenOff).toBeGreaterThan(0);
    expect(n.g.corn).toBe(left + n.terms.corn![1]);
  });

  it("can be gone back to until the phone is taken", () => {
    const d = begun();
    const { corn } = ownOf(d).g;
    expect(canGoBack(d)).toBe(false);
    goOn(d);
    expect(goBack(d)).toBe(true);
    expect(d.part).toBe("guard");
    expect(holderOf(d)).toBe(0);
    expect(ownOf(d).g.corn).toBe(corn);
    goOn(d);
    goOn(d);
    expect(goBack(d)).toBe(false);
  });

  it("can be moved about between raids, for nothing", () => {
    const n = ownOf(begun());
    const b = hen(n);
    const { corn } = n.g;
    expect(canMove(n.g, b)).toBe(true);
    const spots = [];
    for (let x = 200; x < 900; x += 40) spots.push(x);
    expect(spots.some((x) => move(n.g, b.id, x, 600))).toBe(true);
    expect(n.g.corn).toBe(corn);
    add(n, "fox");
    letGo(n);
    expect(canMove(n.g, b)).toBe(false);
  });

  it("does not mend itself, and says who is new and who got in", { timeout: 60000 }, () => {
    const d = begun();
    goOn(d);
    goOn(d);
    raid(theirsOf(d));
    goOn(d);
    goOn(d);
    goOn(d);
    raid(theirsOf(d));
    goOn(d);
    expect(d.part).toBe("guard");
    const n = ownOf(d);
    expect(n.g.towers).toHaveLength(0);
    expect(gotIn(n).length).toBeGreaterThan(0);
    const b = hen(n);
    goOn(d);
    expect(n.news!.birds).toEqual([{ id: b.id, kind: "henrietta" }]);
  });

  it("does its tricks by itself when there is a crowd, which the flock in a fox's night does not", () => {
    const tricks = (corn: number[] | null) => {
      const g = { ...newGame(MEADOW), corn: 1e6 };
      const n = nightIn(g, { raids: 3, allowed: [400, 0, 0], like: [1, 1, 1], corn });
      const b = hen(n);
      upgrade(g, b.id, 1);
      upgrade(g, b.id, 1);
      for (let i = 0; i < 6; i++) add(n, "bucket");
      letGo(n);
      let done = 0;
      for (let i = 0; i < 60 * 60 && g.phase === "wave"; i++) {
        stepNight(n);
        done += g.events.filter((e) => e.t === "trick").length;
        g.events.length = 0;
      }
      return done;
    };
    expect(tricks([0, 0, 0])).toBeGreaterThan(0);
    expect(tricks(null)).toBe(0);
  });

  it("goes the same way from a copy", () => {
    const d = begun();
    hen(ownOf(d));
    goOn(d);
    goOn(d);
    const twin = copy(d);
    raid(theirsOf(d));
    raid(theirsOf(twin));
    expect(copy(twin)).toEqual(copy(d));
  });

  it("has nothing left to be done for it at the end", () => {
    const d = { ...newDuel(MEADOW), turn: DUEL_RAIDS * 2 };
    expect(partsOf(d)).toEqual(["raid"]);
  });
});
