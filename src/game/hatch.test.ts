import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game } from "./types";
import { canTakeBack, letGo, move, place, sellPrice, spotFor, takeBack, upgrade } from "./birds";
import { sendRound } from "./engine";
import { FLOCK, FLOCK_ORDER, SELL_BACK } from "./flock";
import { newGame } from "./fresh";
import { KEEPS, SETTLED, SIT_FOR, canSit, hatchling, isHatching, isSitter, sit, warmEggs } from "./hatch";
import { SITTING } from "./hands";
import { PAIR, isFull, medalsFor } from "./honours";
import { birdCost, pricesIn } from "./market";
import { perkPay } from "./perks";
import { onBank } from "./river";
import { ROUNDS, YARDS } from "./yards";
import { bring, copy, put, rich, round, saved, until } from "./testing";

// An egg under a hen, and whoever comes out of it.

const [X, Y] = [790, 330];
const LEVEL = 380;
const ready = (map: number = 0, change: Partial<Game> = {}): Game => rich(map, { round: SETTLED, sent: SETTLED, ...change });
/** Holds a round with nobody in it. */
const hold = (g: Game) => {
  sendRound(g);
  g.queue = [];
  return until(g, () => g.phase !== "wave");
};
const sitting = (change: Partial<Game> = {}): { g: Game; hen: Bird } => {
  const g = ready(0, change);
  const hen = put(g, "henrietta", X, Y);
  expect(sit(g, hen.id)).toBe(true);
  return { g, hen };
};

describe("an egg under a hen", () => {
  it("is for a hen on the grass who throws, and nobody else", () => {
    expect(FLOCK_ORDER.filter(isSitter)).toEqual(["henrietta", "dot", "clover"]);
  });

  it("leaves the henhouse at once, without being lost, and slows her down until it hatches", () => {
    const g = ready();
    const hen = put(g, "henrietta", X, Y);
    const { rate, range } = hen.s;
    const eggs = g.eggs;
    expect(sit(g, hen.id)).toBe(true);
    expect([g.eggs, g.eggsLost]).toEqual([eggs - 1, 0]);
    expect(hen.s.rate).toBeCloseTo(rate * SITTING);
    expect(hen.s.range).toBe(range);
    for (let i = 1; i < SIT_FOR; i++) {
      hold(g);
      expect(hen.sits).toBe(SIT_FOR - i);
      expect(g.gift).toBeNull();
    }
    const events = hold(g);
    expect(events).toContainEqual({ t: "hatched", x: hen.x, y: hen.y, kind: g.gift });
    expect(hen.sits).toBe(0);
    expect(hen.s.rate).toBeCloseTo(rate);
    expect(g.eggs).toBe(eggs - 1);
    expect(medalsFor(g)).toContain("eggs");
  });

  it("is only given between rounds, once the game is under way, and one at a time", () => {
    const g = ready();
    const [hen, dot] = [put(g, "henrietta", X, Y), put(g, "dot", 500, 650)];
    expect(canSit({ ...g, round: SETTLED - 1 }, hen)).toBe(false);
    expect(canSit({ ...g, phase: "wave" }, hen)).toBe(false);
    expect(sit(g, hen.id)).toBe(true);
    expect([canSit(g, hen), canSit(g, dot)]).toEqual([false, false]);
    // Nor while there is somebody waiting to be put down.
    for (let i = 0; i < SIT_FOR; i++) hold(g);
    expect(canSit(g, dot)).toBe(false);
    g.gift = null;
    expect(canSit(g, dot)).toBe(true);
  });

  it("is never one of the last few, nor one that would be too late", () => {
    const g = ready();
    const hen = put(g, "henrietta", X, Y);
    expect(canSit({ ...g, eggs: KEEPS + 1 }, hen)).toBe(true);
    expect(canSit({ ...g, eggs: KEEPS }, hen)).toBe(false);
    expect(canSit({ ...g, round: ROUNDS - SIT_FOR }, hen)).toBe(false);
    expect(canSit({ ...g, round: ROUNDS - SIT_FOR - 1 }, hen)).toBe(true);
    expect(canSit({ ...g, round: ROUNDS, onward: true }, hen)).toBe(true);
  });

  it("does not come back with full nests, but one that was lost does", () => {
    const { g } = sitting({ perks: ["nests"] });
    const eggs = g.eggs;
    perkPay(g);
    expect(g.eggs).toBe(eggs);
    g.eggs -= 2;
    for (let i = 0; i < 4; i++) perkPay(g);
    expect(g.eggs).toBe(eggs);
  });

  it("goes with her if she is sold, and comes back with her if that is undone", () => {
    const { g, hen } = sitting();
    const before = copy({ ...g, events: [] });
    const eggs = g.eggs;
    const sold = letGo(g, hen.id)!;
    expect(isHatching(g)).toBe(false);
    expect(g.eggs).toBe(eggs);
    expect(takeBack(g, sold)).toBe(true);
    expect(copy({ ...g, events: [] })).toEqual(before);
    // Not if somebody else has been given one since, or there would be two.
    const again = letGo(g, hen.id)!;
    const dot = put(g, "dot", 500, 650);
    expect(sit(g, dot.id)).toBe(true);
    expect(canTakeBack(g, again)).toBe(false);
  });

  it("waits while a raccoon has her, and is gone if he gets away", () => {
    const { g, hen } = sitting();
    round(g);
    const thief = bring(g, "raccoon", LEVEL);
    expect(thief.bird).toBe(hen);
    expect(isHatching(g)).toBe(true);
    warmEggs(g);
    expect(hen.sits).toBe(SIT_FOR);
    const back = copy(g);
    back.raiders[0].hp = 0;
    until(back, () => back.towers.length === 1, 5);
    expect(back.towers[0].sits).toBe(SIT_FOR);
    expect(back.towers[0].s.rate).toBeCloseTo(FLOCK.henrietta.base.rate! * SITTING);

    thief.d = 1;
    until(g, () => !g.raiders.length);
    expect(isHatching(g)).toBe(false);
    expect(g.eggsLost).toBe(0);
  });

  it("is not given to a hen where the river floods, until she has been moved", () => {
    const map = YARDS.findIndex((y) => y.river);
    const g = ready(map);
    const scan = (fits: (x: number, y: number) => boolean) => {
      for (let x = 100; x < 900; x += 10) for (let y = 100; y < 680; y += 10) if (fits(x, y)) return [x, y];
      throw new Error("nowhere");
    };
    const [x, y] = scan((x, y) => spotFor(g, "henrietta", x, y).ok && onBank(map, { kind: "henrietta", x, y }));
    const hen = put(g, "henrietta", x, y);
    expect(canSit(g, hen)).toBe(false);
    scan((x, y) => move(g, hen.id, x, y));
    expect(sit(g, hen.id)).toBe(true);
  });
});

describe("whoever hatches", () => {
  const from = (seed: number, change: Partial<Game> = {}, map = 0) => hatchling({ ...newGame(map), seed, sat: 1, ...change });

  it("hangs on the game's seed and nothing else, so that reading it again changes nothing", () => {
    const { g } = sitting({ seed: 4242 });
    const again = saved(g);
    for (let i = 0; i < SIT_FOR; i++) [g, again].forEach(hold);
    expect(g.gift).not.toBeNull();
    expect(again.gift).toBe(g.gift);
    expect(saved(g).gift).toBe(g.gift);
    expect(birdCost(saved(g), g.gift!)).toBe(0);
  });

  it("is worth it on the whole, and is no jackpot", () => {
    const got = new Map<FlockId, number>();
    const all = 4000;
    for (let seed = 1; seed <= all; seed++) for (const kind of [from(seed)]) got.set(kind, (got.get(kind) ?? 0) + 1);
    let worth = 0;
    for (const [kind, n] of got) worth += (FLOCK[kind].cost * n) / all;
    expect(worth).toBeGreaterThan(160);
    expect(worth).toBeLessThan(195);
    for (const kind of ["pip", "shelly", "pepper", "goldie"] as const) expect(got.has(kind)).toBe(false);
    expect(got.get("owl")! / all).toBeLessThan(0.07);
    // One game's eggs are not all alike.
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((sat) => from(7, { sat }))).size).toBeGreaterThan(3);
  });

  it("is always somebody there is a place for", () => {
    const dry = YARDS.findIndex((y) => !y.ponds.length && !y.river && !y.sea);
    if (dry >= 0) for (let seed = 1; seed < 400; seed++) expect(from(seed, {}, dry)).not.toBe("puddles");
    const g = ready(0, { rules: ["pairs"] });
    for (const kind of ["henrietta", "ziggy", "duke"] as const) for (let x = 200; x < 900 && !isFull(g, kind); x += 20) for (let y = 100; y < 680 && !isFull(g, kind); y += 20) place(g, kind, x, y);
    expect(g.towers.length).toBe(3 * PAIR);
    for (let seed = 1; seed < 400; seed++) expect(isFull(g, hatchling({ ...g, seed, sat: 1 }))).toBe(false);
  });

  it("is free, once, and is worth no corn when sold", () => {
    const g = rich(0, { gift: "duke", corn: 0 });
    expect(birdCost(g, "duke")).toBe(0);
    expect(pricesIn(g).split(",")[FLOCK_ORDER.indexOf("duke")]).toBe("0");
    const duke = put(g, "duke", X, Y);
    expect([g.corn, g.gift, duke.spent, g.peak]).toEqual([0, null, 0, 1]);
    expect(birdCost(g, "duke")).toBe(FLOCK.duke.cost);
    expect(place(g, "duke", 500, 650)).toBeNull();
    expect(sellPrice(duke, g)).toBe(0);
    // What is spent on him afterwards counts like anybody's.
    g.corn = 1000;
    upgrade(g, duke.id, 0);
    expect(sellPrice(duke, g)).toBe(Math.floor(FLOCK.duke.paths![0][0].cost * SELL_BACK));
  });

  it("makes nobody else like him any cheaper to sell", () => {
    const g = rich();
    const duke = put(g, "duke", X, Y);
    const price = sellPrice(duke, g);
    g.gift = "duke";
    expect(sellPrice(duke, g)).toBe(price);
  });

  it("is the first of a kind, for new faces", () => {
    const g = rich(0, { perks: ["faces"], gift: "duke" });
    expect(birdCost(g, "duke")).toBe(0);
    put(g, "duke", X, Y);
    expect(birdCost(g, "duke")).toBe(FLOCK.duke.cost);
    expect(birdCost(saved(g), "duke")).toBe(FLOCK.duke.cost);
  });
});

it("an old saved game has nobody sitting", () => {
  const g = ready();
  put(g, "henrietta", X, Y);
  const old = copy(g) as Partial<Game>;
  delete old.sat;
  delete old.gift;
  for (const b of old.towers!) {
    delete (b as Partial<Bird>).sits;
    delete (b.s as Partial<Bird["s"]>).stars;
  }
  const back = saved(old as Game);
  expect([back.sat, back.gift, back.towers[0].sits, back.towers[0].s.stars]).toEqual([0, null, 0, 0]);
  expect(back.towers[0].s.rate).toBeCloseTo(FLOCK.henrietta.base.rate!);
  expect(canSit(back, back.towers[0])).toBe(true);
});
