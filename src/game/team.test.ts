import { describe, expect, it } from "vitest";
import type { FlockId, Game, Side } from "./types";
import { canTakeBack, letGo, place, salePrice, spotFor, takeBack, upgrade } from "./birds";
import { canRelight, douse, putBrazier, relight } from "./braziers";
import { sendEarly, sendRound, step } from "./engine";
import { sendChick, seeHome } from "./chick";
import { REWARD, disguisedIn, pullOff } from "./disguise";
import { FLOCK, FLOCK_ORDER } from "./flock";
import { newGame } from "./fresh";
import { birdCost, canBuy, canStep } from "./market";
import { GIFT, cornFor, cornOf, give, ownerOf, pay, together, turnTo } from "./purse";
import { revive } from "./revive";
import { stormsNext } from "./storm";
import { deal, mendTeam, newTeam } from "./team";
import { bring, copy, put, saved, upTo, until, yardOf } from "./testing";
import { bring as chooseTrophy } from "./trophies";
import { BOUNDS, YARDS } from "./yards";

const all = (g: Game): number => g.corn + (g.team?.other ?? 0);
/** A game for two with the same birds each time: whoever the first of these belong to is Red. */
const two = (map: number = 0, corn: number = 5000): Game => {
  const g = newTeam([], 1, map);
  Object.assign(g, { corn, scarecrow: null, golden: false });
  Object.assign(g.team!, { other: corn, flocks: [FLOCK_ORDER.filter((_, i) => i % 2 === 0), FLOCK_ORDER.filter((_, i) => i % 2)] });
  return g;
};
/** Somewhere a kind of bird can go. */
function seat(g: Game, kind: FlockId) {
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 20) for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 20) if (spotFor(g, kind, x, y).ok) return { x, y };
  return null;
}
const buy = (g: Game, kind: FlockId) => {
  const at = seat(g, kind);
  return at && place(g, kind, at.x, at.y);
};

describe("the deal", () => {
  const opens = (kind: FlockId) => ["henrietta", "pip"].includes(kind);

  it("gives every kind to one of them, and shares them fairly, whatever the seed and the yard", () => {
    YARDS.forEach((_, map) => {
      for (const seed of upTo(60)) {
        const [red, blue] = deal(seed * 7717, map);
        expect([...red, ...blue].sort()).toEqual([...FLOCK_ORDER].sort());
        expect(Math.abs(red.length - blue.length)).toBeLessThanOrEqual(1);
        for (const flock of [red, blue]) {
          expect(flock.filter(opens)).toHaveLength(1);
          // Two or more of the strong ones, and somebody who helps.
          expect(flock.filter((kind) => !FLOCK[kind].once && FLOCK[kind].cost >= 200 && FLOCK[kind].base.dmg).length).toBeGreaterThanOrEqual(2);
          expect(flock.filter((kind) => !FLOCK[kind].once && !FLOCK[kind].base.dmg).length).toBeGreaterThanOrEqual(2);
        }
        const worth = (flock: FlockId[]) => flock.reduce((sum, kind) => sum + FLOCK[kind].cost, 0);
        expect(Math.abs(worth(red) - worth(blue))).toBeLessThan(420);
      }
    });
  });

  it("works for any number of kinds", () => {
    for (let n = 0; n <= FLOCK_ORDER.length; n++)
      for (const seed of upTo(25)) {
        const kinds = FLOCK_ORDER.slice(0, n);
        const [red, blue] = deal(seed, 0, kinds);
        expect([...red, ...blue].sort()).toEqual([...kinds].sort());
        expect(Math.abs(red.length - blue.length)).toBeLessThanOrEqual(1);
        if (n >= 2) for (const flock of [red, blue]) expect(flock.some(opens)).toBe(true);
      }
  });

  it("is the same for the same seed, and not for every other", () => {
    expect(deal(5, 0)).toEqual(deal(5, 0));
    expect(new Set(upTo(40).map((seed) => deal(seed, 0)[0].slice().sort().join())).size).toBeGreaterThan(12);
    // Nor is it always the same one of them who has Henrietta.
    expect(new Set(upTo(40).map((seed) => deal(seed, 0)[0].includes("henrietta"))).size).toBe(2);
  });

  it("leaves each of them with corn for somebody to begin with, in every yard", () => {
    YARDS.forEach((_, map) => {
      for (const seed of upTo(20)) {
        const g = newTeam([], seed, map);
        for (const side of [0, 1] as Side[]) {
          const mine = g.team!.flocks[side].filter(opens);
          expect(cornOf(g, side)).toBeGreaterThanOrEqual(FLOCK[mine[0]].cost);
          expect(canBuy(g, mine[0])).toBe(true);
        }
      }
    });
  });
});

describe("the corn", () => {
  it("is still all there when the hand changes, or some is given", () => {
    const g = two(0, 100);
    pay(g, "pip", 30);
    expect([g.corn, g.team!.other]).toEqual([100, 130]);
    turnTo(g, 1);
    turnTo(g, 1);
    expect([g.corn, g.team!.other]).toEqual([130, 100]);
    expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([100, 130]);
    expect([give(g), give(g), give(g)]).toEqual([true, true, false]);
    expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([100 + 2 * GIFT, 30]);
  });

  it("pays for a bird out of her owner's, whichever hand is up", () => {
    for (const hand of [0, 1] as Side[]) {
      const g = two();
      turnTo(g, hand);
      const b = put(g, "pip", 540, 400);
      expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([5000, 5000 - FLOCK.pip.cost]);
      expect(upgrade(g, b.id, 0)).toBe(true);
      expect(cornOf(g, 0)).toBe(5000);
      expect(cornOf(g, 1)).toBe(5000 - b.spent);
      const price = salePrice(g, b);
      const sold = letGo(g, b.id)!;
      expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([5000, 5000 - b.spent + price]);
      turnTo(g, hand ? 0 : 1);
      expect(takeBack(g, sold)).toBe(true);
      expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([5000, 5000 - b.spent]);
    }
  });

  it("does not let one of them buy with what the other has", () => {
    const g = two();
    g.corn = 0;
    expect(cornFor(g, "henrietta")).toBe(0);
    expect(canBuy(g, "henrietta")).toBe(false);
    expect(buy(g, "henrietta")).toBeNull();
    const pip = buy(g, "pip")!;
    g.team!.other = 0;
    g.corn = 5000;
    expect(canStep(g, pip, 0)).toBe(false);
    expect(upgrade(g, pip.id, 0)).toBe(false);
    expect(all(g)).toBe(5000);
  });

  it("pays each for their own when a pair is sold together, and takes it back from each", () => {
    const g = two();
    expect(ownerOf(g.team!, "wren")).toBe(1);
    const host = put(g, "henrietta", 540, 400);
    put(g, "wren", 540, 400);
    const before = [cornOf(g, 0), cornOf(g, 1)];
    const sold = letGo(g, host.id)!;
    expect(sold.back).toBeGreaterThan(0);
    expect([cornOf(g, 0) - before[0], cornOf(g, 1) - before[1]]).toEqual([sold.paid - sold.back, sold.back]);
    // Blue has spent hers since.
    const had = g.team!.other;
    g.team!.other = 0;
    expect(canTakeBack(g, sold)).toBe(false);
    g.team!.other = had;
    expect(takeBack(g, sold)).toBe(true);
    expect([cornOf(g, 0), cornOf(g, 1)]).toEqual(before);
  });

  it("takes a brazier back from whoever was paid for it", () => {
    const g = two(yardOf("Winter Yard"));
    let z = null;
    for (let x = BOUNDS.x0; x < BOUNDS.x1 && !z; x += 20) for (let y = BOUNDS.y0; y < BOUNDS.y1 && !z; y += 20) z = putBrazier(g, x, y);
    const before = [cornOf(g, 0), cornOf(g, 1)];
    expect(before[1]).toBe(5000);
    turnTo(g, 1);
    const doused = douse(g, z!.id)!;
    turnTo(g, 0);
    expect(canRelight(g, doused)).toBe(true);
    expect(relight(g, doused)).toBe(true);
    expect([cornOf(g, 0), cornOf(g, 1)]).toEqual(before);
  });

  it("shares out what comes in, with the odd grain by turns", () => {
    for (const hand of [0, 1] as Side[]) {
      const g = two(0, 10);
      turnTo(g, hand);
      together(g, () => (g.corn += 5));
      expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([13, 12]);
      together(g, () => (g.corn += 5));
      expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([15, 15]);
      together(g, () => (g.corn += 4));
      expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([17, 17]);
    }
  });

  it("robs both of them, but nobody of more than they have", () => {
    const g = two(0, 40);
    g.team!.other = 3;
    together(g, () => (g.corn -= 20));
    expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([23, 0]);
  });

  it("gives what comes back for a bird who was carried off to whoever she belonged to", () => {
    const g = two(0, 0);
    together(g, () => {
      g.corn += 80;
      g.events.push({ t: "taken", x: 0, y: 0, kind: "pip", corn: 80 });
      g.corn += 10;
    });
    expect([cornOf(g, 0), cornOf(g, 1)]).toEqual([5, 85]);
  });

  it("shares the corn for a round sent early", () => {
    const g = two(0, 100);
    sendRound(g);
    step(g);
    const before = all(g);
    expect(sendEarly(g)).toBe(true);
    const more = all(g) - before;
    expect(more).toBeGreaterThan(0);
    expect(Math.abs(cornOf(g, 0) - cornOf(g, 1))).toBeLessThanOrEqual(1);
  });
});

const brief = (g: Game) => [g.tick, g.eggs, all(g), g.towers.length, ...g.raiders.map((r) => `${r.kind}${r.d.toFixed(2)}/${r.hp}`)].join(" ");
/** Plays so many rounds by the same plan, for one player or for two. `each` is asked before every tick. */
function play(g: Game, rounds: number, each?: (g: Game) => void): string[] {
  const seen: string[] = [];
  for (let n = 0; n < rounds && g.phase === "build"; n++) {
    for (const kind of ["henrietta", "pip", "dot", "goldie", "ziggy", "goose"] as FlockId[]) if (canBuy(g, kind) && g.towers.length < 14) buy(g, kind);
    sendRound(g);
    for (let t = 0; t < 60 * 120 && g.round === g.sent - 1; t++) {
      each?.(g);
      step(g);
      if (t % 200 === 0) seen.push(brief(g));
      g.events = [];
    }
    if (g.offer.length) g.offer = [];
    g.owed = 0;
  }
  return seen;
}

describe("a game", () => {
  it("goes tick for tick as it would for one player with all of the corn", () => {
    const one = newGame(1, [], 9);
    one.corn = 100000;
    const team = Object.assign(newTeam([], 9, 1), { corn: 50000 });
    team.team!.other = 50000;
    // Nobody is short of corn, so it makes no odds whose it is.
    const [a, b] = [play(one, 3), play(team, 3)];
    expect(a.length).toBeGreaterThan(20);
    expect(b).toEqual(a);
  });

  it("goes the same whoever has their hand up, and however often it changes", () => {
    const begin = () => newTeam([], 4, yardOf("Mill Pond"));
    const still = begin();
    const busy = begin();
    const seen = play(still, 4);
    let i = 0;
    expect(play(busy, 4, (g) => ++i % 7 === 0 && turnTo(g, g.team!.hand ? 0 : 1))).toEqual(seen);
    expect([cornOf(busy, 0), cornOf(busy, 1)]).toEqual([cornOf(still, 0), cornOf(still, 1)]);
  });

  it("is carried on with from the middle of a round, with either hand up", () => {
    for (const hand of [0, 1] as Side[]) {
      const g = newTeam([], 12, 0);
      play(g, 2);
      buy(g, "henrietta");
      sendRound(g);
      for (let i = 0; i < 400; i++) step(g);
      turnTo(g, hand);
      g.events = [];
      const again = saved(g);
      expect(again).toEqual(g);
      for (let i = 0; i < 600; i++) {
        step(g);
        step(again);
      }
      expect(copy(again)).toEqual(copy(g));
    }
  });

  it("counts whose birds see raiders off, even those who are sold", () => {
    const g = two();
    put(g, "henrietta", 540, 400);
    put(g, "pip", 540, 460);
    sendRound(g);
    until(g, (g) => g.phase === "build");
    const [red, blue] = g.team!.off;
    expect(red + blue).toBe(g.towers.reduce((sum, b) => sum + b.tally, 0));
    expect(red + blue).toBeGreaterThan(0);
    letGo(g, g.towers[0].id);
    expect(g.team!.off).toEqual([red, blue]);
  });

  it("wins no medals, and has a dog and a golden egg like any yard", () => {
    const g = newTeam(["lean"], 3, 0);
    expect(g.rules).toEqual([]);
    g.round = g.sent = 29;
    sendRound(g);
    g.queue = [];
    step(g);
    expect(g.phase).toBe("won");
    expect(g.medals).toEqual([]);
  });

  it("has storms, a lost chick and foxes dressed as hens in it, but no trophy", () => {
    const g = two();
    expect(chooseTrophy(copy(g), "scarf").trophy).toBeNull();
    const rounds = upTo(30).map((n) => n + 1);
    const yards = YARDS.map((_, map) => map);
    for (const map of yards) for (const n of rounds) expect(disguisedIn({ ...g, map }, n)).toEqual(disguisedIn(newGame(map), n));
    const stormy = yards.flatMap((map) => rounds.filter((n) => stormsNext({ ...g, map, round: n - 1, sent: n - 1 })));
    expect(stormy.length).toBeGreaterThan(5);
    sendChick(g, 5);
    expect(g.chick).not.toBeNull();
    seeHome(g);
    expect(g.gift).toBe("pip");
    // She is free for whoever has that kind, whichever hand is up.
    const had = [cornOf(g, 0), cornOf(g, 1)];
    expect(buy(g, "pip")).toBeTruthy();
    expect([cornOf(g, 0), cornOf(g, 1)]).toEqual(had);
  });

  it("shares what is got for pulling a costume off", () => {
    const g = two();
    const r = bring(g, "fox", 400);
    r.hen = true;
    expect(pullOff(g, r.id)).toBe(true);
    expect([g.corn, g.team!.other]).toEqual([5000 + REWARD / 2, 5000 + REWARD / 2]);
  });

  it("is not a team's unless it says so", () => {
    const g = newGame(0);
    expect(g.team).toBeNull();
    expect(give(g)).toBe(false);
    turnTo(g, 1);
    expect(g).toEqual(newGame(0));
    const old = copy(g) as Partial<Game>;
    delete old.team;
    expect(revive(old as Game).team).toBeNull();
    expect(revive({ ...copy(g), team: newTeam().team }).team).toBeNull();
  });
});

describe("a saved game that makes no sense", () => {
  it("is mended", () => {
    for (const team of [null, undefined, 7, {}, { flocks: "no" }, { flocks: [["cow"], 3], other: -5, hand: 9 }, { flocks: [["pip", "pip"], ["pip", "duke"]], other: "x", off: 1 }]) {
      const g = { ...newTeam([], 2, 0), team } as unknown as Game;
      mendTeam(g);
      const { flocks, other, hand, off } = g.team!;
      expect([...flocks[0], ...flocks[1]].sort()).toEqual([...FLOCK_ORDER].sort());
      expect(Math.abs(flocks[0].length - flocks[1].length)).toBeLessThanOrEqual(1);
      expect(other).toBeGreaterThanOrEqual(0);
      expect([0, 1]).toContain(hand);
      expect(off).toEqual([0, 0]);
    }
  });

  it("gives a kind there was not when it began to whoever has fewer, and leaves the rest alone", () => {
    const g = newTeam([], 2, 0);
    const [red, blue] = copy(g.team!.flocks);
    const gone = red.pop()!;
    g.team!.flocks = [red, blue];
    mendTeam(g);
    expect(ownerOf(g.team!, gone)).toBe(0);
    expect(g.team!.flocks[1].slice().sort()).toEqual(blue.slice().sort());
  });
});

it("a raccoon pays whoever he robbed", () => {
  const g = two(0, 0);
  g.team!.other = 1000;
  const pip = put(g, "pip", 540, 400);
  g.team!.other = 0;
  const spent = pip.spent;
  sendRound(g);
  g.queue = [];
  const r = bring(g, "raccoon", 500, { hp: 1e6 });
  g.towers = [];
  Object.assign(r, { bird: pip, d: 40 });
  until(g, (g) => !g.raiders.length);
  expect(cornOf(g, 1) - cornOf(g, 0)).toBeGreaterThanOrEqual(Math.floor(spent / 2) - 1);
  expect(birdCost(g, "pip")).toBe(FLOCK.pip.cost);
});
