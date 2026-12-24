import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game, PerkId, Raider, RaiderId, Up } from "./types";
import { tricksIn } from "./abilities";
import { pickTarget } from "./aim";
import { move, moveSpot, place, sell, sellPrice, spotFor, upgrade } from "./birds";
import { hurt } from "./blows";
import { EMBERS, putBrazier, takeUp } from "./braziers";
import { playOn, sendEarly, sendRound, step } from "./engine";
import { FLOCK, FLOCK_ORDER, SHELLY_DIG, statsOf } from "./flock";
import { newGame } from "./fresh";
import { FRIENDSHIPS, FRIEND_REACH, friendOf, friendsFor, friendship } from "./friends";
import { BRAZIER } from "./frost";
import { birdCost, drawOffer, isMarketRound, openMarket, stepCost, takePerk } from "./market";
import { earlyCorn } from "./overlap";
import { ELBOWS, PERKS, perkOf } from "./perks";
import { CONSOLATION } from "./raccoon";
import { RAIDERS } from "./raiders";
import { restat, statsAt } from "./restat";
import { revive } from "./revive";
import { inFlood } from "./river";
import { HZ } from "./rounds";
import { has, isFlying } from "./state";
import { useAbility } from "./tricks";
import { ROUNDS, YARDS, pathOf } from "./yards";

// Market day, and best friends.

const rich = (map = 0, perks: PerkId[] = []): Game => Object.assign(newGame(map), { corn: 1e6, perks });
const again = (g: Game): Game => revive(JSON.parse(JSON.stringify(g)));
const run = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(g);
};
function put(g: Game, kind: FlockId, x: number, y: number, up: Up = [0, 0]): Bird {
  const b = place(g, kind, x, y)!;
  expect(b, `${kind} at ${x}, ${y}`).not.toBeNull();
  for (const path of [0, 1]) for (let i = 0; i < up[path]; i++) expect(upgrade(g, b.id, path)).toBe(true);
  return b;
}
/** A round with nobody in it but somebody who never turns up. */
function round(g: Game): Game {
  sendRound(g);
  g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
  return g;
}
function bring(g: Game, kind: RaiderId, d: number): Raider {
  const had = new Set(g.raiders.map((r) => r.id));
  g.queue.unshift({ kind, at: g.tick, round: g.sent, lane: 0 });
  step(g);
  const r = g.raiders.find((one) => !had.has(one.id))!;
  r.d = d;
  r.hp = r.max = 1000;
  step(g);
  return r;
}
/** Sends a round, and has everybody in it off home at once. */
function hold(g: Game) {
  sendRound(g);
  g.queue = [];
  step(g);
}
/** Along the first straight down of Long Meadow, level with (800, 300). */
const NEAR = 350;

describe("when the market comes", () => {
  it("comes after every fifth round up to the last, and every tenth after that", () => {
    expect(Array.from({ length: 61 }, (_, i) => i).filter(isMarketRound)).toEqual([5, 10, 15, 20, 25, 40, 50, 60]);
    const g = rich();
    const open: number[] = [];
    while (g.round < 50) {
      hold(g);
      if (g.phase === "won") playOn(g);
      if (!g.offer.length) continue;
      open.push(g.round);
      expect(g.events.at(-1)).toEqual({ t: "market" });
      expect(takePerk(g, g.offer[0])).toBe(true);
      expect(g).toMatchObject({ owed: 0, offer: [] });
    }
    expect(open).toEqual([5, 10, 15, 20, 25, 40, 50]);
    expect(new Set(g.perks).size).toBe(7);
  });

  it("waits for quiet when rounds overlap, and gives two one after the other if two are owed", () => {
    const g = rich();
    for (let i = 0; i < 4; i++) hold(g);
    // Rounds 5 to 10, each sent while there is still somebody from the next one about.
    sendRound(g);
    while (g.sent < 10) {
      expect(sendEarly(g)).toBe(true);
      g.queue = g.queue.filter((c) => c.round === g.sent);
      step(g);
      expect(g).toMatchObject({ phase: "wave", offer: [] });
    }
    expect(g.owed).toBe(1);
    g.queue = [];
    g.raiders = [];
    step(g);
    expect(g).toMatchObject({ phase: "build", round: 10, owed: 2 });
    const [first] = g.offer;
    takePerk(g, first);
    expect(g.owed).toBe(1);
    expect(g.offer).toHaveLength(3);
    expect(g.offer).not.toContain(first);
    takePerk(g, g.offer[1]);
    expect(g).toMatchObject({ owed: 0, offer: [] });
  });

  it("loses nothing if the next round is sent with something still on the stall", () => {
    const g = rich();
    for (let i = 0; i < 5; i++) hold(g);
    const offer = [...g.offer];
    for (let i = 0; i < 5; i++) {
      hold(g);
      expect(g.offer).toEqual(offer);
      expect(g.events.at(-1)).toEqual({ t: "market" });
    }
    expect(g.owed).toBe(2);
    // It can be had in the middle of a round too, but the next stall is set out in the quiet.
    sendRound(g);
    expect(takePerk(g, offer[2])).toBe(true);
    expect(g).toMatchObject({ owed: 1, offer: [] });
    g.queue = [];
    step(g);
    expect(g.offer).toHaveLength(3);
  });

  it("takes nothing that is not on the stall", () => {
    const g = rich();
    expect(takePerk(g, "red")).toBe(false);
    for (let i = 0; i < 5; i++) hold(g);
    const other = PERKS.find((p) => !g.offer.includes(p.id))!;
    expect(takePerk(g, other.id)).toBe(false);
    expect(g.perks).toEqual([]);
  });

  it("stops coming when there is nothing left to have", () => {
    const g = rich(0, PERKS.map((p) => p.id));
    g.owed = 1;
    openMarket(g);
    expect(g).toMatchObject({ owed: 0, offer: [] });
  });
});

describe("what is on the stall", () => {
  const at = (seed: number, map = 0, change: Partial<Game> = {}): Game => Object.assign(newGame(map, [], seed), { round: 5, ...change });

  it("hangs on the seed alone, and differs from one to the next", () => {
    expect(newGame(0).seed).toBe(1);
    const all = Array.from({ length: 40 }, (_, seed) => drawOffer(at(seed + 1)));
    all.forEach((offer, seed) => {
      expect(offer).toEqual(drawOffer(at(seed + 1)));
      expect(new Set(offer).size).toBe(3);
      expect(new Set(offer.map((id) => perkOf(id).sort)).size).toBe(3);
    });
    expect(new Set(all.map((offer) => offer.join())).size).toBeGreaterThan(30);
    // Everything turns up sooner or later.
    const seen = new Set([0, 6].flatMap((map) => Array.from({ length: 300 }, (_, seed) => drawOffer(at(seed, map, { towers: rosette() })))).flat());
    expect(seen.size).toBe(PERKS.length);
  });
  const rosette = () => {
    const g = rich();
    put(g, "henrietta", 800, 300, [2, 0]);
    return g.towers;
  };

  it("is never anything useless, or taken already", () => {
    const offered = (map: number, change: Partial<Game> = {}) => new Set(Array.from({ length: 200 }, (_, seed) => drawOffer(at(seed, map, change))).flat());
    YARDS.forEach((yard, map) => {
      const all = offered(map);
      expect(all.has("mud")).toBe(yard.mud.length > 0);
      expect(all.has("hay")).toBe(yard.bales.length > 0);
      expect(all.has("warm")).toBe(!!yard.frost);
      expect(all.has("encore")).toBe(false);
    });
    expect(offered(0, { had: [...FLOCK_ORDER] }).has("faces")).toBe(false);
    // Puddles does not count where there is no water. A river will do.
    const dry = YARDS.findIndex((yard) => !yard.ponds.length && !yard.river);
    const had = FLOCK_ORDER.filter((kind) => kind !== "puddles").slice(3);
    if (dry >= 0) expect(offered(dry, { had }).has("faces")).toBe(false);
    expect(offered(0, { had }).has("faces")).toBe(true);
    expect(offered(5, { had }).has("faces")).toBe(true);
    expect(offered(0, { round: 27 }).has("hurry")).toBe(false);
    const after = offered(0, { perks: ["red", "bounce"] });
    for (const id of ["red", "blue", "bounce"] as const) expect(after.has(id)).toBe(false);
  });

  it("has a short name and one short sentence for each", () => {
    for (const { name, text } of PERKS) {
      expect(name.split(" ").length, name).toBeGreaterThanOrEqual(2);
      expect(name.split(" ").length, name).toBeLessThanOrEqual(3);
      expect(text.length, text).toBeLessThanOrEqual(64);
      expect(text.match(/\./g), text).toHaveLength(1);
    }
  });
});

describe("saves", () => {
  it("keep the same three things on the stall, whatever has happened in the yard", () => {
    const g = Object.assign(newGame(0, [], 77), { corn: 1e6 });
    for (let i = 0; i < 10; i++) hold(g);
    const { offer } = g;
    for (const [i, kind] of (["henrietta", "ziggy", "duke", "rusty", "clover"] as const).entries()) put(g, kind, 120 + i * 60, 690, kind === "ziggy" ? [2, 0] : undefined);
    const back = again(g);
    expect(back).toMatchObject({ offer, owed: 2, seed: 77, had: ["henrietta", "ziggy", "duke", "rusty", "clover"] });
    takePerk(g, offer[0]);
    takePerk(back, offer[0]);
    expect(back.offer).toEqual(g.offer);
    expect(again(back).perks).toEqual([offer[0]]);
  });

  it("from before there were markets start from the round they are at", () => {
    const g = rich();
    put(g, "henrietta", 800, 300);
    put(g, "goldie", 120, 560);
    g.round = g.sent = 17;
    const old = JSON.parse(JSON.stringify(g));
    for (const key of ["perks", "owed", "offer", "had"]) delete old[key];
    for (const b of old.towers) for (const key of ["friend", "encore"]) delete b[key];
    const back = revive(old);
    expect(back).toMatchObject({ perks: [], owed: 0, offer: [], had: ["henrietta", "goldie"], events: [] });
    expect(back.towers[0]).toMatchObject({ friend: 0, encore: 0 });
    hold(back);
    hold(back);
    expect(back.offer).toEqual([]);
    hold(back);
    expect(back).toMatchObject({ round: 20, owed: 1 });
    expect(back.offer).toHaveLength(3);
  });

  it("with nonsense in them are put right", () => {
    const back = revive({ ...newGame(0), perks: ["red", "red", "gold"], offer: ["red", "teapot"], owed: 1 } as unknown as Game);
    expect(back.perks).toEqual(["red"]);
    expect(back.offer).toHaveLength(3);
    expect(back.offer).not.toContain("red");
    expect(revive({ ...newGame(0), perks: null, offer: 4, owed: "x", had: {} } as unknown as Game)).toMatchObject({ perks: [], offer: [], owed: 0, had: [] });
  });

  it("are plain JSON with every perk held and friends in the yard", () => {
    const g = rich(0, PERKS.map((p) => p.id));
    for (const { pair } of FRIENDSHIPS.slice(0, 3)) for (const kind of pair) for (let x = 100; x < 900 && !g.towers.some((b) => b.kind === kind); x += 50) place(g, kind, x, 690);
    round(g);
    bring(g, "wolf", NEAR);
    run(g, 120);
    const { events: _, ...rest } = g;
    expect(JSON.parse(JSON.stringify(rest))).toEqual(rest);
  });
});

describe("prices", () => {
  it("are what is paid, and what is shown", () => {
    const g = rich(0, ["faces", "red"]);
    const was = g.corn;
    expect(birdCost(g, "duke")).toBe(170);
    const duke = put(g, "duke", 800, 300);
    expect(was - g.corn).toBe(170);
    expect(birdCost(g, "duke")).toBe(340);
    expect(stepCost(g, "duke", 0, 0)).toBe(160);
    expect(stepCost(g, "duke", 1, 0)).toBe(180);
    upgrade(g, duke.id, 0);
    upgrade(g, duke.id, 1);
    expect(was - g.corn).toBe(170 + 160 + 180);
    expect(duke.spent).toBe(170 + 160 + 180);
    // With just enough for the lower price.
    g.corn = birdCost(g, "rusty");
    expect(place(g, "rusty", 700, 320)).not.toBeNull();
    expect(g.corn).toBe(0);
  });

  it("leave no way to make corn by selling", () => {
    for (const perks of [["faces"], ["red"], ["blue"], ["faces", "red"], ["faces", "blue"]] as PerkId[][])
      for (const kind of FLOCK_ORDER) {
        if (FLOCK[kind].once) continue;
        const spot: [number, number] = FLOCK[kind].ground === "water" ? [540, 150] : FLOCK[kind].ground === "path" ? [840, 400] : [800, 300];
        const g = rich();
        // Bought and brought on before the perk, sold after it, and then the same all over again.
        let b = put(g, kind, ...spot, [2, 1]);
        g.perks = [...perks];
        const before = g.corn;
        for (let i = 0; i < 2; i++) {
          const price = sellPrice(b, g);
          const had = g.corn;
          expect(sell(g, b.id)).toBe(true);
          expect(g.corn - had).toBe(price);
          b = put(g, kind, ...spot, [2, 1]);
        }
        expect(g.corn, `${kind} with ${perks}`).toBeLessThanOrEqual(before);
      }
  });

  it("are half for a new face once only, sold or not", () => {
    const g = rich(0, ["faces"]);
    const b = put(g, "ziggy", 800, 300);
    expect(b.spent).toBe(130);
    sell(g, b.id);
    expect(birdCost(g, "ziggy")).toBe(260);
  });
});

describe("each perk", () => {
  it("money: pays for the eggs that are left", () => {
    const [a, b] = [rich(), rich(0, ["money"])];
    a.eggs = b.eggs = 11;
    hold(a);
    hold(b);
    expect(b.corn - a.corn).toBe(22);
    const lean = Object.assign(rich(0, ["money"]), { rules: ["lean"] });
    const corn = lean.corn;
    hold(lean);
    expect(lean.corn - corn).toBe(22 + 20);
  });

  it("nests: brings back a lost egg a round, and no more than there were", () => {
    const g = rich(0, ["nests"]);
    hold(g);
    expect(g.eggs).toBe(20);
    g.eggs = 18;
    hold(g);
    expect(g.eggs).toBe(19);
    hold(g);
    hold(g);
    expect(g.eggs).toBe(20);
    expect(g.eggsLost).toBe(0);
  });

  it("door: pays double near the henhouse, and not further off", () => {
    const g = round(rich(0, ["door"]));
    const pay = (d: number) => {
      const r = bring(g, "badger", d);
      const corn = g.corn;
      hurt(g, r, 1e6);
      return g.corn - corn;
    };
    expect(pay(400)).toBe(RAIDERS.badger.corn);
    expect(pay(pathOf(0).length - 100)).toBe(RAIDERS.badger.corn * 2);
  });

  it("door: pays nothing for somebody a rat king has got up", () => {
    const g = round(rich(0, ["door"]));
    const r = bring(g, "fox", pathOf(0).length - 100);
    r.risen = true;
    const { corn } = g;
    hurt(g, r, 1e6);
    expect(g.corn).toBe(corn);
  });

  it("hurry: doubles the corn for a round sent early", () => {
    const g = rich();
    sendRound(g);
    const corn = earlyCorn(g);
    g.perks = ["hurry"];
    expect(earlyCorn(g)).toBe(corn * 2);
    const had = g.corn;
    sendEarly(g);
    expect(g.corn - had).toBe(corn * 2);
  });

  it("hay: reaches further and throws faster on a bale, and nowhere else", () => {
    const g = rich(0, ["hay"]);
    const [on, off] = [put(g, "henrietta", 740, 350), put(g, "henrietta", 540, 460)];
    expect(on.s.range).toBeCloseTo(135 * 1.5);
    expect(on.s.rate).toBeCloseTo(1.05 * 1.15);
    expect(off.s).toMatchObject({ range: 135, rate: 1.05 });
  });

  it("mud: all but stops raiders on foot in it", () => {
    const { from, to } = YARDS[0].mud[0];
    const pace = (perks: PerkId[], kind: RaiderId, d = (from + to) / 2) => bring(round(rich(0, perks)), kind, d).v * HZ;
    expect(pace(["mud"], "fox")).toBeCloseTo(RAIDERS.fox.speed * 0.35);
    expect(pace(["mud"], "bruin")).toBeCloseTo(RAIDERS.bruin.speed * 0.65);
    expect(pace(["mud"], "hawk")).toBeCloseTo(RAIDERS.hawk.speed);
    expect(pace(["mud"], "fox", 300)).toBeCloseTo(RAIDERS.fox.speed);
    expect(pace([], "fox")).toBeCloseTo(RAIDERS.fox.speed * 0.7);
  });

  it("elbow: speeds up whoever has nobody near, until somebody comes", () => {
    const g = rich(0, ["elbow"]);
    const b = put(g, "ziggy", 800, 300);
    const rusty = put(g, "rusty", 300, 400);
    expect(b.s.rate).toBeCloseTo(0.75 * 1.3);
    expect(rusty.s.every).toBeCloseTo(5.5 / 1.3);
    const other = put(g, "duke", 800 - ELBOWS + 5, 300);
    expect(b.s.rate).toBeCloseTo(0.75);
    expect(other.s.rate).toBeCloseTo(0.5);
    sell(g, other.id);
    expect(b.s.rate).toBeCloseTo(0.75 * 1.3);
    expect(statsAt(g, "duke", { x: 500, y: 650 }).s.rate).toBeCloseTo(0.5 * 1.3);
  });

  it("warm: speeds up whoever is by a brazier, for as long as it stands, and makes no corn", () => {
    const g = rich(6, ["warm"]);
    const spots: [number, number][] = [];
    for (let x = 100; x < 960; x += 20) for (let y = 120; y < 680; y += 20) spots.push([x, y]);
    let z = null;
    for (const [x, y] of spots) if ((z ??= putBrazier(g, x, y))) break;
    const by = spots.filter(([x, y]) => spotFor(g, "henrietta", x, y).ok);
    const far = ([x, y]: [number, number]) => Math.hypot(x - z!.x, y - z!.y);
    const near = put(g, "henrietta", ...by.find((at) => far(at) < BRAZIER.reach - 30)!);
    const off = put(g, "henrietta", ...by.find((at) => far(at) > BRAZIER.reach + 60)!);
    const { rate } = statsOf("henrietta", [0, 0]);
    expect(near.s.rate).toBeCloseTo(rate * 1.25);
    expect(off.s.rate).toBeCloseTo(rate);
    const { corn } = g;
    expect(takeUp(g, z!.id)).toBe(true);
    expect(g.corn).toBe(corn + EMBERS);
    expect(EMBERS).toBeLessThan(BRAZIER.cost);
    expect(near.s.rate).toBeCloseTo(rate);
  });

  it("honey: sticks to what is flying", () => {
    for (const perks of [[], ["honey"]] as PerkId[][]) {
      const g = round(rich(0, perks));
      const clover = put(g, "clover", 800, 300, [2, 0]);
      const hawk = bring(g, "hawk", NEAR - 60);
      expect(isFlying(g, hawk)).toBe(true);
      expect(pickTarget(g, clover)).toBe(perks.length ? hawk : null);
      expect(useAbility(g, clover.id)).toBe(perks.length > 0);
      run(g, 90);
      expect(hawk.slowUntil > g.tick).toBe(perks.length > 0);
      if (perks.length) expect(hawk.v * HZ).toBeLessThan(RAIDERS.hawk.speed * 0.5);
    }
  });

  it("bounce: takes eggs on to one more raider, and nothing but eggs", () => {
    const g = rich(0, ["bounce"]);
    expect(put(g, "henrietta", 800, 300).s.skips).toBe(1);
    expect(put(g, "pip", 540, 460, [0, 3]).s.skips).toBe(3);
    expect(put(g, "ziggy", 340, 400).s.skips).toBe(0);
    expect(put(g, "dot", 340, 340).s.skips).toBe(0);
    round(g);
    const a = bring(g, "fox", NEAR);
    const b = bring(g, "fox", NEAR + 70);
    a.stunUntil = b.stunUntil = 1e9;
    for (let i = 0; i < 200 && (a.hp === 1000 || b.hp === 1000); i++) step(g);
    expect(a.hp).toBeLessThan(1000);
    expect(b.hp).toBeLessThan(1000);
  });

  it("light: hurts more in a lantern's light, and only there", () => {
    const g = round(rich(0, ["light"]));
    put(g, "dot", 800, 300).stunUntil = 0;
    g.towers[0].cd = 1e9;
    const [near, far] = [bring(g, "wolf", NEAR), bring(g, "wolf", 1200)];
    hurt(g, near, 100);
    hurt(g, far, 100);
    expect(near.hp).toBeCloseTo(880);
    expect(far.hp).toBeCloseTo(900);
  });

  it("twice: Shelly and Pepper go off again, and then are gone", () => {
    const g = round(rich());
    const early = put(g, "shelly", 840, 500);
    g.owed = 1;
    g.offer = ["twice"];
    takePerk(g, "twice");
    expect(early.left).toBe(1);
    const pepper = put(g, "pepper", 800, 300);
    const booms = () => g.events.filter((e) => e.t === "boom").length;
    run(g, 61);
    expect(booms()).toBe(1);
    expect(g.towers).toContain(pepper);
    run(g, 61);
    expect(booms()).toBe(2);
    expect(g.towers).not.toContain(pepper);
    run(g, SHELLY_DIG * HZ);
    for (const left of [1, 0]) {
      g.events = [];
      const fox = bring(g, "fox", early.d - 10);
      run(g, 40);
      expect(booms()).toBe(1);
      expect(g.towers.includes(early)).toBe(left === 1);
      g.raiders = g.raiders.filter((r) => r !== fox);
      run(g, SHELLY_DIG * HZ);
    }
  });

  it("encore: a trick can be done twice, and then she rests for longer", () => {
    const g = round(rich(0, ["encore"]));
    const b = put(g, "henrietta", 800, 300, [2, 0]);
    const fox = bring(g, "fox", NEAR);
    fox.hp = fox.max = 1e9;
    fox.stunUntil = 1e9;
    expect(tricksIn(g)[0].ready).toBe(2);
    expect(useAbility(g, b.id)).toBe(true);
    expect(useAbility(g, b.id)).toBe(false);
    run(g, HZ);
    expect(tricksIn(g)[0].ready).toBe(1);
    expect(useAbility(g, b.id)).toBe(true);
    run(g, HZ);
    expect(tricksIn(g)[0]).toMatchObject({ ready: 0, wait: 59 });
    run(g, 59 * HZ);
    expect(tricksIn(g)[0].ready).toBe(2);
  });

  it("tom: gets up once a round, and twice with a rosette for it", () => {
    for (const [up, times] of [[[0, 0], 1], [[0, 3], 2]] as const) {
      const g = round(rich(0, ["tom"]));
      const tom = put(g, "tom", 840, 400, [...up]);
      for (let i = 0; i < times; i++) {
        tom.hp = 0;
        step(g);
        expect(tom.hp).toBe(tom.s.hp);
      }
      tom.hp = 0;
      step(g);
      expect(g.towers).not.toContain(tom);
    }
  });

  it("friends: lets them stand further apart, and throw faster", () => {
    const g = rich();
    const [hen, pip] = [put(g, "henrietta", 800, 300), put(g, "pip", 800, 300 + FRIEND_REACH + 20)];
    expect(hen.friend).toBe(0);
    g.owed = 1;
    g.offer = ["friends"];
    takePerk(g, "friends");
    expect(hen.friend).toBe(pip.id);
    expect(hen.s.rate).toBeCloseTo(1.05 * 1.15 * 1.15);
  });

  it("can be won with, handicaps and all, without upsetting the medals", () => {
    const g = Object.assign(rich(0, ["nests", "encore"]), { rules: ["lean", "pairs"] as Game["rules"] });
    while (g.phase !== "won") hold(g);
    expect(g.round).toBe(ROUNDS);
    expect(g.medals).toEqual(["held", "eggs", "goldie", "few"]);
    expect(has(again(g), "nests")).toBe(true);
  });
});

describe("best friends", () => {
  it("are pairs of two different birds, each pair written once, and leave nobody out", () => {
    const keys = FRIENDSHIPS.map(({ pair }) => [...pair].sort().join());
    expect(new Set(keys).size).toBe(keys.length);
    for (const kind of FLOCK_ORDER) expect(FRIENDSHIPS.some(({ pair }) => pair.includes(kind)), kind).toBe(true);
    for (const { pair: [a, b], says } of FRIENDSHIPS) {
      expect(a).not.toBe(b);
      expect(friendship(a, b)).toBe(friendship(b, a));
      expect(says.length).toBeLessThanOrEqual(24);
      // Something comes of it, for one of them at least.
      const change = ([me, other]: readonly [FlockId, FlockId]) => {
        const s = statsOf(me, [0, 0]);
        friendship(me, other)!.gives(s, me, statsOf(other, [0, 0]));
        return JSON.stringify(s) !== JSON.stringify(statsOf(me, [0, 0]));
      };
      expect(change([a, b]) || change([b, a])).toBe(true);
    }
  });

  it("come and go with the birds, whoever was first", () => {
    for (const order of [["henrietta", "pip"], ["pip", "henrietta"]] as const) {
      const g = rich();
      const a = put(g, order[0], 800, 300);
      g.events = [];
      const b = put(g, order[1], 750, 300);
      expect(g.events.filter((e) => e.t === "friends")).toHaveLength(1);
      expect([a.friend, b.friend]).toEqual([b.id, a.id]);
      expect(friendOf(g, a)).toEqual({ bird: b, says: "Both throw faster" });
      expect(a.s.rate).toBeCloseTo(statsOf(a.kind, [0, 0]).rate * 1.15);
      g.events = [];
      restat(g);
      expect(again(g).events).toEqual([]);
      expect(g.events).toEqual([]);
      sell(g, b.id);
      expect(a.friend).toBe(0);
      expect(a.s.rate).toBeCloseTo(statsOf(a.kind, [0, 0]).rate);
    }
  });

  it("have to be near, have one friend at a time, and are not parted by a third", () => {
    const g = rich();
    const hen = put(g, "henrietta", 800, 300);
    put(g, "pip", 800, 300 + FRIEND_REACH + 5);
    expect(hen.friend).toBe(0);
    const pip = put(g, "pip", 730, 300);
    expect(hen.friend).toBe(pip.id);
    const dot = put(g, "dot", 800, 250);
    expect(dot.friend).toBe(0);
    expect(friendsFor(g, "dot", { x: 800, y: 250 }).could).toEqual([]);
    sell(g, pip.id);
    expect(hen.friend).toBe(dot.id);
    expect(hen.s.flyer).toBe(2);
  });

  it("are pointed out before a bird is put down, and nothing is changed by asking", () => {
    const g = rich();
    const [dot, far] = [put(g, "dot", 800, 300), put(g, "dot", 300, 400)];
    const near = friendsFor(g, "ziggy", { x: 750, y: 300 });
    expect(near.could).toEqual([dot, far]);
    expect(near).toMatchObject({ would: dot, says: "Quills catch fire" });
    expect(friendsFor(g, "ziggy", { x: 600, y: 400 })).toMatchObject({ would: undefined, says: "" });
    g.events = [];
    expect(statsAt(g, "ziggy", { x: 750, y: 300 }).s.burn).toBeGreaterThan(0);
    expect(g.events).toEqual([]);
    expect(dot.friend).toBe(0);
    expect(put(g, "ziggy", 750, 300).friend).toBe(dot.id);
  });

  it("Ziggy's quills burn for three seconds, through a bucket", () => {
    const g = round(rich());
    put(g, "dot", 800, 250).stunUntil = 1e9;
    const ziggy = put(g, "ziggy", 800, 300);
    const r = bring(g, "bucket", NEAR);
    r.stunUntil = 1e9;
    while (r.burnUntil <= g.tick) step(g);
    ziggy.stunUntil = 1e9;
    g.shots = [];
    const [hp, bucket] = [r.hp, r.bucket];
    run(g, 5 * HZ);
    expect(hp - r.hp).toBe(6);
    expect(r.bucket).toBe(bucket);
  });

  it("Clover gives the chicks honey of her own sort", () => {
    const g = round(rich());
    const clover = put(g, "clover", 790, 300, [2, 0]);
    clover.stunUntil = 1e9;
    const pepper = put(g, "pepper", 745, 300);
    expect(pepper.s).toMatchObject({ slow: 0.67, slowFor: 5, sting: 2 });
    const r = bring(g, "wolf", NEAR);
    r.stunUntil = 1e9;
    run(g, HZ);
    expect(r).toMatchObject({ slow: 0.67, sting: 2 });
    expect(r.slowUntil).toBeGreaterThan(g.tick);
    expect(clover.friend).toBe(0);
    expect(put(g, "shelly", 840, 300).s.slow).toBe(0.67);
    // By herself, she leaves nothing behind.
    expect(put(g, "pepper", 300, 400).s.slow).toBe(0);
  });

  it("Goldie feeds Tom when she scratches", () => {
    const g = rich();
    const tom = put(g, "tom", 840, 400);
    const goldie = put(g, "goldie", 790, 400);
    expect(tom.friend).toBe(goldie.id);
    round(g);
    tom.hp = 10;
    while (goldie.left === 4) step(g);
    expect(tom.hp).toBe(10 + 30);
    tom.hp = 110;
    while (goldie.left === 3) step(g);
    expect(tom.hp).toBe(120);
  });

  it("Duke's splash is bigger by the pond, and Rusty crows sooner with Pip", () => {
    const g = rich();
    const duke = put(g, "duke", 540, 210);
    put(g, "puddles", 540, 160);
    expect(duke.s.splash).toBeCloseTo(54 * 1.35);
    const rusty = put(g, "rusty", 800, 300);
    put(g, "pip", 750, 300);
    expect(rusty.s.every).toBeCloseTo(5.5 * 0.7);
  });

  it("Olive grounds flyers with Dot, and Mabel hauls with Tom", () => {
    const g = rich();
    const owl = put(g, "owl", 790, 300);
    expect(owl.s.ground).toBe(0);
    put(g, "dot", 740, 300);
    expect(owl.s.ground).toBe(2);
    round(g);
    const hawk = bring(g, "hawk", NEAR);
    hawk.stunUntil = 1e9;
    expect(isFlying(g, hawk)).toBe(true);
    for (let i = 0; i < 10 * HZ && isFlying(g, hawk); i++) step(g);
    expect(isFlying(g, hawk)).toBe(false);

    const far = (friend: boolean) => {
      const h = rich();
      if (friend) put(h, "tom", 840, 420).stunUntil = 1e9;
      const goose = put(h, "goose", 790, 400);
      expect(goose.friend > 0).toBe(friend);
      round(h);
      const fox = bring(h, "fox", NEAR);
      fox.hp = fox.max = 1e6;
      while (!goose.out?.held) step(h);
      const { d } = fox;
      run(h, 2 * HZ);
      return fox.d - d;
    };
    expect(far(true)).toBeLessThan(-10);
    expect(far(false)).toBeCloseTo(0, 0);
  });

  it("are parted while a raccoon has one of them, and friends again when she is back", () => {
    const g = round(rich(0, ["red"]));
    const ziggy = put(g, "ziggy", 790, 300, [1, 0]);
    const dot = put(g, "dot", 740, 300);
    expect(ziggy.friend).toBe(dot.id);
    const r = bring(g, "raccoon", 380);
    while (!r.bird) step(g);
    expect(r.bird.id).toBe(ziggy.id);
    expect([ziggy.friend, dot.friend]).toEqual([0, 0]);
    const back = again(g);
    expect(back.had).toContain("ziggy");
    expect(back.raiders[0].bird).toMatchObject({ friend: 0, encore: 0 });
    // What comes back if he gets away is never more than was paid.
    expect(Math.floor(ziggy.spent * CONSOLATION)).toBeLessThan(ziggy.spent);
    hurt(g, r, 1e6);
    step(g);
    expect([ziggy.friend, dot.friend]).toEqual([dot.id, ziggy.id]);
    expect(g.events.some((e) => e.t === "friends")).toBe(true);
  });

  it("are lost and made when a bird is moved off the bank, and nobody else's are taken", () => {
    const g = rich(5);
    const spots: [number, number][] = [];
    for (let x = 100; x < 940; x += 10) for (let y = 110; y < 700; y += 10) spots.push([x, y]);
    const gap = (a: { x: number; y: number }, [x, y]: [number, number]) => Math.hypot(a.x - x, a.y - y);
    const wet = spots.find(([x, y]) => inFlood(5, x, y) && spotFor(g, "henrietta", x, y).ok)!;
    const hen = put(g, "henrietta", ...wet);
    const first = put(g, "pip", ...spots.find(([x, y]) => gap(hen, [x, y]) < 60 && spotFor(g, "pip", x, y).ok)!);
    expect(hen.friend).toBe(first.id);
    // A pair a long way off, and then somebody by herself.
    const dry = (kind: FlockId, ok: (at: [number, number]) => boolean) => spots.find((at) => !inFlood(5, ...at) && ok(at) && spotFor(g, kind, ...at).ok)!;
    const other = put(g, "henrietta", ...dry("henrietta", (at) => gap(hen, at) > 250));
    const pip = put(g, "pip", ...dry("pip", (at) => gap(other, at) < 80 && gap(other, at) > 60));
    const dot = put(g, "dot", ...dry("dot", (at) => gap(hen, at) > 250 && gap(other, at) > 200));
    expect(pip.friend).toBe(other.id);

    // Nearer to Pip than her friend is, and bought before either.
    const by = spots.find((at) => gap(pip, at) < gap(pip, [other.x, other.y]) && moveSpot(g, hen, ...at).ok)!;
    expect(friendsFor(g, "henrietta", { x: by[0], y: by[1] }, hen)).toMatchObject({ would: undefined, says: "" });
    expect(friendsFor(g, "henrietta", { x: by[0], y: by[1] }, hen).could).toContain(first);
    expect(move(g, hen.id, ...by)).toBe(true);
    expect([hen.friend, first.friend, pip.friend, other.friend]).toEqual([0, 0, other.id, pip.id]);
    expect(first.s.rate).toBeCloseTo(statsOf("pip", [0, 0]).rate);

    sell(g, hen.id);
    const again = put(g, "henrietta", ...spots.find(([x, y]) => inFlood(5, x, y) && gap(first, [x, y]) > 90 && spotFor(g, "henrietta", x, y).ok)!);
    const near = spots.find((at) => gap(dot, at) < 80 && moveSpot(g, again, ...at).ok)!;
    expect(friendsFor(g, "henrietta", { x: near[0], y: near[1] }, again)).toMatchObject({ would: { id: dot.id }, says: "Eggs hit flyers harder" });
    g.events = [];
    expect(move(g, again.id, ...near)).toBe(true);
    expect([again.friend, dot.friend]).toEqual([dot.id, again.id]);
    expect(again.s.flyer).toBe(2);
    expect(g.events.filter((e) => e.t === "friends")).toHaveLength(1);
  });

  it("can all be put side by side somewhere", () => {
    const g = rich(1);
    for (const { pair: [a, b] } of FRIENDSHIPS) {
      let met = false;
      for (let x = 100; x < 940 && !met; x += 20)
        for (let y = 110; y < 700 && !met; y += 20) {
          const one = spotFor(g, a, x, y);
          for (let i = 0; one.ok && !met && i < 8; i++) {
            const two = spotFor(g, b, x + Math.cos(i * 0.8) * 60, y + Math.sin(i * 0.8) * 60);
            const gap = Math.hypot(two.x - one.x, two.y - one.y);
            met = two.ok && gap >= 42 && gap <= FRIEND_REACH;
          }
        }
      expect(met, `${a} and ${b}`).toBe(true);
    }
  });
});
