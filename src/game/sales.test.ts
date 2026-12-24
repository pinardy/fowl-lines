import { describe, expect, it } from "vitest";
import type { Brazier, Game } from "./types";
import { canTakeBack, letGo, place, sell, sellPrice, spotFor, takeBack, upgrade, type Sold } from "./birds";
import { EMBERS, brazierSpot, canRelight, douse, putBrazier, relight } from "./braziers";
import { sendEarly, sendRound } from "./engine";
import { FLOCK, FLOCK_ORDER, SCRATCHES, SELL_BACK } from "./flock";
import { newGame } from "./fresh";
import { isWinter } from "./frost";
import { FEW, isFull } from "./honours";
import { HZ } from "./rounds";
import { useAbility } from "./tricks";
import { BOUNDS, YARDS } from "./yards";
import { bring, copy, put, rich, round, run } from "./testing";

// Thinking better of a sale: she comes back just as she was, for just what was paid, or not at all.

/** By the first straight down in Long Meadow, and level with that along the path. */
const [X, Y] = [790, 330];
const LEVEL = 380;
/** Everything there is to a game but what has just happened in it. */
const asIs = (g: Game) => copy({ ...g, events: [] });
/** Sells somebody who can be sold. */
const part = (g: Game, id: number): Sold => {
  const sold = letGo(g, id);
  if (!sold) throw new Error("not sold");
  return sold;
};

describe("undoing a sale", () => {
  it("leaves every yard just as it was, whoever it was that was sold", () => {
    for (let map = 0; map < YARDS.length; map++) {
      const g = rich(map);
      for (const kind of FLOCK_ORDER) {
        let left = 3;
        for (let x = BOUNDS.x0; x < BOUNDS.x1 && left; x += 23) for (let y = BOUNDS.y0; y < BOUNDS.y1 && left; y += 19) if (place(g, kind, x, y)) left--;
      }
      for (const b of g.towers) if (FLOCK[b.kind].paths && b.id % 2) upgrade(g, b.id, b.id % 3 ? 0 : 1);
      sendRound(g);
      run(g, 900);
      g.corn = 0;
      expect(g.towers.length).toBeGreaterThan(20);
      for (const { id, kind } of [...g.towers]) {
        const before = asIs(g);
        const sold = letGo(g, id);
        expect(!sold).toBe(!!FLOCK[kind].once);
        if (!sold) continue;
        expect(g.corn).toBe(sold.paid);
        expect(takeBack(g, sold)).toBe(true);
        expect(asIs(g)).toEqual(before);
        // Only the once.
        expect(takeBack(g, sold)).toBe(false);
      }
    }
  });

  it("neither mends her, nor rests her, nor ends a trick, however long she was away", () => {
    const g = round(rich());
    const tom = put(g, "tom", 840, LEVEL - 60, [2, 0]);
    const pip = put(g, "pip", X, Y, [2, 0]);
    bring(g, "badger", LEVEL, { hp: 1e6 });
    expect(useAbility(g, pip.id)).toBe(true);
    expect(useAbility(g, tom.id)).toBe(true);
    run(g, 60);
    tom.hp = 3;
    pip.tally = 12;
    pip.aim = "strong";
    const were = copy([tom, pip]);
    const corn = g.corn;
    const sales = [part(g, tom.id), part(g, pip.id)];
    // Next to nothing for somebody in that state, and that is all it costs to have him back.
    expect(sales[0].paid).toBeLessThan(tom.spent * SELL_BACK * 0.1);
    run(g, 5 * HZ);
    for (const sold of sales) expect(takeBack(g, sold)).toBe(true);
    expect(copy(g.towers)).toEqual(were);
    expect(g.corn).toBe(corn);
  });

  it("makes no corn, whatever has got dearer or cheaper meanwhile", () => {
    const g = rich();
    const hen = put(g, "henrietta", X, Y, [2, 0]);
    const corn = g.corn;
    const sold = part(g, hen.id);
    g.perks.push("red", "faces");
    expect(takeBack(g, sold)).toBe(true);
    expect(g.corn).toBe(corn);
    expect(hen.spent).toBe(sold.bird.spent);
    expect(sellPrice(hen, g)).toBeLessThanOrEqual(sold.paid);
  });

  it("is refused once the corn is spent", () => {
    const g = rich(0, { corn: FLOCK.henrietta.cost });
    const sold = part(g, put(g, "henrietta", X, Y).id);
    expect(g.corn).toBe(sold.paid);
    g.corn--;
    const before = asIs(g);
    expect(canTakeBack(g, sold)).toBe(false);
    expect(takeBack(g, sold)).toBe(false);
    expect(asIs(g)).toEqual(before);
  });

  it("is refused if her place is taken: by a bird, by one a raccoon has, or by a brazier", () => {
    const g = round(rich());
    const sold = part(g, put(g, "henrietta", X, Y).id);
    const pip = put(g, "pip", X, Y + 8);
    expect(canTakeBack(g, sold)).toBe(false);
    const thief = bring(g, "raccoon", LEVEL);
    expect(thief.bird).toBe(pip);
    expect(g.towers).toEqual([]);
    expect(canTakeBack(g, sold)).toBe(false);
    thief.bird = null;
    expect(canTakeBack(g, sold)).toBe(true);

    // One on the path only minds who else is on it.
    const tom = part(g, put(g, "tom", 840, LEVEL - 60).id);
    const at = tom.bird;
    const other = put(g, "tom", at.x, at.y);
    expect(canTakeBack(g, tom)).toBe(false);
    sell(g, other.id);
    expect(canTakeBack(g, tom)).toBe(true);

    const [w, z] = winter();
    const gone = douse(w, z.id)!;
    const hen = part(w, put(w, "henrietta", z.x, z.y).id);
    expect(relight(w, gone)).toBe(true);
    expect(canTakeBack(w, hen)).toBe(false);
  });

  it("is refused in another game, and once this one is over", () => {
    const g = rich();
    const sold = part(g, put(g, "henrietta", X, Y).id);
    expect(canTakeBack({ ...newGame(0), corn: 1e6 }, sold)).toBe(false);
    for (const phase of ["won", "lost"] as const) {
      g.phase = phase;
      expect(takeBack(g, sold)).toBe(false);
    }
    g.phase = "build";
    expect(takeBack(g, sold)).toBe(true);
  });

  it("does not get round Two of a kind, and there is nothing to undo under For keeps", () => {
    const g = rich(0, { rules: ["pairs"] });
    put(g, "pip", X, Y);
    const sold = part(g, put(g, "pip", X, Y + 60).id);
    const third = put(g, "pip", X, Y - 60);
    expect(isFull(g, "pip")).toBe(true);
    expect(takeBack(g, sold)).toBe(false);
    sell(g, third.id);
    expect(takeBack(g, sold)).toBe(true);

    const keeps = rich(0, { rules: ["keeps"] });
    expect(letGo(keeps, put(keeps, "pip", X, Y).id)).toBeNull();
  });

  it("counts towards the most birds there have been", () => {
    const g = rich();
    for (let i = 0; i < FEW; i++) put(g, "pip", 100 + i * 45, 690);
    const sold = part(g, g.towers[0].id);
    expect(takeBack(g, sold)).toBe(true);
    expect(g.peak).toBe(FEW);
    const again = part(g, g.towers[0].id);
    put(g, "pip", X, Y);
    expect(g.peak).toBe(FEW);
    expect(takeBack(g, again)).toBe(true);
    expect(g.peak).toBe(FEW + 1);
  });

  it("gives her back her friend, who had found another", () => {
    const g = rich();
    const hen = put(g, "henrietta", X, Y);
    const pip = put(g, "pip", X, Y + 50);
    const dot = put(g, "dot", X, Y - 50);
    expect([hen.friend, pip.friend, dot.friend]).toEqual([pip.id, hen.id, 0]);
    const before = asIs(g);
    const sold = part(g, pip.id);
    expect([hen.friend, dot.friend]).toEqual([dot.id, hen.id]);
    g.events = [];
    expect(takeBack(g, sold)).toBe(true);
    expect(asIs(g)).toEqual(before);
    expect(g.events).toEqual([]);

    // Or none, if her friend has gone too.
    const first = part(g, pip.id);
    sell(g, hen.id);
    expect(takeBack(g, first)).toBe(true);
    expect(pip.friend).toBe(0);
  });

  it("does not leave Goldie idle for a round sent without her, nor give her more than there is", () => {
    const g = rich();
    const goldie = put(g, "goldie", X, Y);
    const sold = part(g, goldie.id);
    sendRound(g);
    expect(takeBack(g, sold)).toBe(true);
    expect(goldie.left).toBe(2);
    expect(goldie.left).toBeLessThan(SCRATCHES);

    // Sold with none left to do, she has none left to do.
    goldie.left = 0;
    expect(takeBack(g, part(g, goldie.id))).toBe(true);
    expect(goldie.left).toBe(0);

    // With more left than that, she carries on where she was.
    Object.assign(goldie, { left: 4, cd: 17 });
    const early = part(g, goldie.id);
    g.queue = [];
    bring(g, "fox", LEVEL);
    expect(sendEarly(g)).toBe(true);
    expect(takeBack(g, early)).toBe(true);
    expect(goldie).toMatchObject({ left: 4, cd: 17 });
  });
});

/** A winter yard with a brazier in it, and corn. */
function winter(): [Game, Brazier] {
  const g = rich(YARDS.findIndex((_, map) => isWinter(map)));
  for (let x = BOUNDS.x0; x < BOUNDS.x1; x += 9)
    for (let y = BOUNDS.y0; y < BOUNDS.y1; y += 9) {
      const z = brazierSpot(g, x, y).ok && spotFor(g, "henrietta", x, y).ok && putBrazier(g, x, y);
      if (z) return [g, z];
    }
  throw new Error("nowhere for a brazier");
}

describe("undoing a brazier", () => {
  it("puts it back where it was, for what was paid", () => {
    const [g, z] = winter();
    const before = asIs(g);
    const gone = douse(g, z.id)!;
    expect(g.corn).toBe(before.corn + EMBERS);
    expect(relight(g, gone)).toBe(true);
    expect(asIs(g)).toEqual(before);
    expect(relight(g, gone)).toBe(false);
  });

  it("is refused once the corn or the place has gone, or the game has", () => {
    const [g, z] = winter();
    const gone = douse(g, z.id)!;
    expect(canRelight({ ...g }, gone)).toBe(false);
    g.corn = EMBERS - 1;
    expect(canRelight(g, gone)).toBe(false);
    g.corn = 1e6;
    g.phase = "lost";
    expect(canRelight(g, gone)).toBe(false);
    g.phase = "wave";
    const hen = put(g, "henrietta", z.x, z.y);
    expect(relight(g, gone)).toBe(false);
    sell(g, hen.id);
    // Three is still the most.
    g.braziers = [1, 2, 3].map((i) => ({ id: 900 + i, x: 0, y: 0 }));
    expect(canRelight(g, gone)).toBe(false);
    g.braziers = [];
    expect(relight(g, gone)).toBe(true);
  });
});
