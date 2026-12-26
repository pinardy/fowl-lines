import { describe, expect, it } from "vitest";
import type { FlockId, Game, Raider, RaiderId } from "./types";
import { place, sell } from "./birds";
import { ROOM, loadOf } from "./cart";
import { sendEarly, sendRound, step } from "./engine";
import { statsOf } from "./flock";
import { waysIn } from "./fork";
import { newGame } from "./fresh";
import { DARK, inDark } from "./ground";
import { earlyCorn, headsLeft, isOn, shareLeft } from "./overlap";
import { RAIDERS, RAIDER_ORDER } from "./raiders";
import { statsAt } from "./restat";
import { revive } from "./revive";
import { HZ, headsIn, kindsIn, queueFor, roundPay } from "./rounds";
import { firstRound, warnings } from "./scout";
import { HEAD_START, type SetPieceId, cartLane, moonPace, setPieceOf } from "./setpieces";
import { heading } from "./state";
import { ROUNDS, YARDS, pathOf } from "./yards";
import { bring, run, saved, upTo, yardOf } from "./testing";

const MAPS = YARDS.map((_, map) => map);
const [, MILL, SHORT, GAPS, ORCHARD, FORD, WINTER] = MAPS;
/** There is no moon indoors. */
const OUTDOORS = MAPS.filter((map) => YARDS[map].loft === undefined);
const isBoss = (map: number, round: number) => kindsIn(map, round).some((kind) => RAIDERS[kind].boss);
/** The first round of a yard with this going on. */
const when = (map: number, piece: SetPieceId, from: number = 1) => {
  for (let round = from; round <= ROUNDS; round++) if (setPieceOf(map, round) === piece) return round;
  throw new Error(`no ${piece} in yard ${map}`);
};
/** A yard about to have a round, with corn to spare. */
const before = (map: number, round: number, rules: Game["rules"] = []): Game => Object.assign(newGame(map, rules), { round: round - 1, corn: 1e6 });
/** Takes every raider of a round out of the game. */
function clear(g: Game, round: number) {
  g.queue = g.queue.filter((c) => c.round !== round);
  g.raiders = g.raiders.filter((r) => r.round !== round);
}

describe("the rounds of each yard", () => {
  it("are the same every time, in order, and never empty", () => {
    for (const map of MAPS)
      for (const round of upTo(ROUNDS + 30)) {
        const queue = queueFor(map, round, 100);
        expect(queue.length).toBeGreaterThan(3);
        expect(queue).toEqual(queueFor(map, round, 100));
        for (const [i, c] of queue.entries()) {
          expect(Number.isInteger(c.at) && c.at > 100).toBe(true);
          expect(c.at).toBeGreaterThanOrEqual(queue[Math.max(0, i - 1)].at);
          expect(pathOf(map, c.lane)).toBeDefined();
          expect(c.kind).not.toBe("piglet");
        }
      }
  });

  it("bring new raiders one at a time, on a round with nothing else odd about it, and with a warning", () => {
    for (const map of MAPS) {
      expect(kindsIn(map, 1)).toEqual(["fox"]);
      const firsts = RAIDER_ORDER.filter((kind) => kind !== "piglet").flatMap((kind) => firstRound(kind, map) ?? []);
      expect(new Set(firsts).size).toBe(firsts.length);
      for (const round of firsts) expect(setPieceOf(map, round)).toBeNull();
      for (const kind of RAIDER_ORDER) {
        const round = firstRound(kind, map);
        if (!round || kind === "fox" || kind === "piglet") continue;
        expect(warnings(before(map, round), [], new Set()).find((w) => w.kind === kind)).toMatchObject({ round, next: true });
      }
    }
  });

  it("have their bosses at the same places, and one of their own last, or Bruin", () => {
    for (const map of MAPS) {
      expect(upTo(ROUNDS).filter((round) => isBoss(map, round))).toEqual([20, 25, 29, 30]);
      const last = kindsIn(map, ROUNDS).filter((kind) => RAIDERS[kind].boss && kind !== "reynard");
      expect(last).toHaveLength(1);
      expect(firstRound(last[0], map)).toBe(ROUNDS);
      expect(kindsIn(map, ROUNDS + 5)).toContain(last[0]);
    }
  });

  it("give each yard a character of its own, before the last round and after it", () => {
    /** Of all the raiders in some rounds, or all their health, the share that are one of these kinds. */
    const share = (map: number, kinds: RaiderId[], rounds: number[], worth: (kind: RaiderId) => number = () => 1) => {
      const all = rounds.flatMap((round) => queueFor(map, round, 0).map((c) => c.kind));
      const sum = (some: RaiderId[]) => some.reduce((n, kind) => n + worth(kind), 0);
      return sum(all.filter((kind) => kinds.includes(kind))) / sum(all);
    };
    const health = (kind: RaiderId) => RAIDERS[kind].hp;
    const known: [number, RaiderId[], ((kind: RaiderId) => number)?][] = [
      [MILL, ["magpie", "hawk"]],
      [SHORT, ["mole", "weasel"]],
      [ORCHARD, ["stoat", "skunk", "raccoon"]],
      [FORD, ["badger", "sow", "bucket"], health],
      [WINTER, ["wolf", "fox"]],
    ];
    for (const rounds of [upTo(ROUNDS).slice(2), upTo(ROUNDS + 20).slice(ROUNDS)])
      for (const [map, kinds, worth] of known) {
        const mine = share(map, kinds, rounds, worth);
        for (const other of MAPS) if (other !== map) expect(mine).toBeGreaterThan(share(other, kinds, rounds, worth) * 1.15);
      }
    expect(share(WINTER, ["mole"], upTo(ROUNDS))).toBeLessThan(0.02);
  });

  it("are worth all of themselves when they are sent, for the early bonus", () => {
    for (const map of MAPS)
      for (const round of [3, 12, 19, 24, 27]) {
        const g = before(map, round);
        sendRound(g);
        expect(shareLeft(g, round)).toBe(1);
        expect(Math.abs(earlyCorn(g) - roundPay(round + 1) * 0.6)).toBeLessThanOrEqual(2.5);
        g.queue.length = Math.floor(g.queue.length / 2);
        expect(shareLeft(g, round)).toBeLessThan(1);
      }
  });
});

describe("set piece rounds", () => {
  it("come a few times in each yard, never early and never with a boss, and go on after the last round", () => {
    const seen = new Set<string>();
    for (const map of MAPS) {
      const rounds = upTo(ROUNDS).filter((round) => setPieceOf(map, round));
      expect(rounds.length).toBeGreaterThanOrEqual(3);
      expect(rounds.length).toBeLessThanOrEqual(5);
      expect(rounds[0]).toBeGreaterThanOrEqual(6);
      seen.add(rounds.join());
      const later = upTo(ROUNDS + 60).filter((round) => setPieceOf(map, round));
      expect(later.length).toBeGreaterThan(rounds.length + 8);
      for (const [i, round] of later.entries()) {
        expect(isBoss(map, round)).toBe(false);
        if (i) expect(round - later[i - 1]).toBeGreaterThanOrEqual(3);
      }
      for (const piece of ["cart", OUTDOORS.includes(map) ? "moon" : "lamps"] as const) expect(rounds.map((round) => setPieceOf(map, round))).toContain(piece);
    }
    expect(seen.size).toBe(MAPS.length);
  });

  it("are not fog where it is dark already", () => {
    expect(upTo(ROUNDS + 60).some((round) => setPieceOf(SHORT, round) === "fog")).toBe(false);
  });

  it("leave a game from before there were any as it was", () => {
    const old = JSON.parse(JSON.stringify(newGame(0)));
    delete old.cart;
    expect(revive(old).cart).toBeNull();
  });
});

describe("fog", () => {
  const FOGGY = yardOf("The Ford");
  const FOG = when(FOGGY, "fog");
  const whole = statsOf("henrietta", [0, 0]).range;
  /** A Henrietta by a Dot, one on her own, and a Rusty, with a foggy round next. */
  function yard() {
    const g = before(FOGGY, FOG);
    const [dot, near, far, rusty] = (
      [["dot", 800, 300], ["henrietta", 740, 270], ["henrietta", 200, 400], ["rusty", 300, 420]] as [FlockId, number, number][]
    ).map(([kind, x, y]) => place(g, kind, x, y)!);
    return { g, dot, near, far, rusty };
  }

  it("shortens what can be seen while it lasts, but not by a lantern, nor for Rusty", () => {
    const { g, dot, near, far, rusty } = yard();
    expect(far.s.range).toBe(whole);
    const crow = rusty.s.range;
    sendRound(g);
    expect(isOn(g, "fog")).toBe(true);
    expect(far.s.range).toBeCloseTo(whole * (1 - DARK));
    expect(inDark(g, far)).toBe(true);
    expect([near.s.range, rusty.s.range]).toEqual([whole, crow]);
    expect(statsAt(g, "henrietta", { x: 500, y: 480 }).dark).toBe(true);
    sell(g, dot.id);
    expect(near.s.range).toBeCloseTo(whole * (1 - DARK));
    clear(g, FOG);
    step(g);
    expect(g.phase).toBe("build");
    expect([near.s.range, far.s.range]).toEqual([whole, whole]);
  });

  it("stays until its own round is held, whatever else is out", () => {
    const { g, far } = yard();
    sendRound(g);
    sendEarly(g);
    clear(g, FOG + 1);
    step(g);
    expect(far.s.range).toBeLessThan(whole);
    const other = yard();
    other.g.round--;
    sendRound(other.g);
    expect(other.far.s.range).toBe(whole);
    sendEarly(other.g);
    expect(other.far.s.range).toBeLessThan(whole);
    sendEarly(other.g);
    clear(other.g, FOG - 1);
    clear(other.g, FOG);
    step(other.g);
    expect(other.g).toMatchObject({ phase: "wave", round: FOG });
    expect(other.far.s.range).toBe(whole);
  });

  it("is still there after a save", () => {
    const { g } = yard();
    sendRound(g);
    for (let i = 0; i < 300; i++) step(g);
    const other = saved(g);
    expect(other).toEqual({ ...g, events: [] });
    expect(isOn(other, "fog")).toBe(true);
    for (const game of [g, other]) for (let i = 0; i < HZ * 400 && game.phase === "wave"; i++) step(game);
    expect({ ...other, events: [] }).toEqual({ ...g, events: [] });
  });
});

describe("a full moon", () => {
  it("is mostly wolves, in packs, down every path there is", () => {
    for (const map of OUTDOORS) {
      const queue = queueFor(map, when(map, "moon"), 0);
      const wolves = queue.filter((c) => c.kind === "wolf");
      expect(new Set(queue.map((c) => c.kind))).toEqual(new Set(["wolf", "fox"]));
      expect(wolves.length).toBeGreaterThanOrEqual(4);
      expect(wolves.length * RAIDERS.wolf.hp).toBeGreaterThan(queue.length * RAIDERS.fox.hp);
      expect(wolves.some((c, i) => i > 0 && c.at - wolves[i - 1].at < HZ / 2)).toBe(true);
      expect(new Set(wolves.map((c) => c.lane)).size).toBe(waysIn(map));
    }
  });

  it("hurries the wolves who came with it, and nobody else", () => {
    const round = when(0, "moon");
    expect(moonPace(0, { kind: "wolf", round })).toBeGreaterThan(1);
    expect(moonPace(0, { kind: "fox", round })).toBe(1);
    expect(moonPace(0, { kind: "wolf", round: round + 1 })).toBe(1);
    const g = before(0, round);
    sendRound(g);
    for (let i = 0; i < 120; i++) step(g);
    expect(g.raiders[0].v).toBeCloseTo((RAIDERS.wolf.speed / HZ) * moonPace(0, { kind: "wolf", round }));
  });

  it("lights a night yard from end to end, until it goes down", () => {
    const g = before(SHORT, when(SHORT, "moon"));
    const b = place(g, "henrietta", 800, 300)!;
    const dark = b.s.range;
    sendRound(g);
    expect(b.s.range).toBeCloseTo(dark / (1 - DARK));
    expect(saved(g).towers[0].s.range).toBeCloseTo(b.s.range);
    clear(g, g.sent);
    step(g);
    expect(b.s.range).toBeCloseTo(dark);
  });
});

describe("the corn cart", () => {
  const CART = when(0, "cart");
  const LOAD = loadOf(CART);
  /** A cart round with nobody in it but these, each so far ahead of the cart. */
  function yard(raiders: [kind: RaiderId, ahead: number, change?: Partial<Raider>][], map = 0, rules: Game["rules"] = []) {
    const g = before(map, when(map, "cart"), rules);
    sendRound(g);
    const cart = g.cart!;
    g.queue = raiders.map(([kind]) => ({ kind, at: 0, round: g.sent, lane: cart.lane }));
    // One who never comes, or the cart would hurry.
    g.queue.push({ kind: "fox", at: 1e9, round: g.sent, lane: cart.lane });
    cart.d = 500;
    step(g);
    raiders.forEach(([, ahead, change], i) => Object.assign(g.raiders[i], { d: cart.d + ahead, hp: 1e5, max: 1e5 }, change));
    g.events = [];
    return g;
  }
  const run = (g: Game, ticks: number) => {
    const all: Game["events"] = [];
    for (let i = 0; i < ticks; i++) {
      g.events = [];
      step(g);
      all.push(...g.events);
    }
    return all;
  };

  it("goes down the path to the henhouse, and what is on it there is the player's", () => {
    for (const map of MAPS) {
      const g = before(map, when(map, "cart"));
      sendRound(g);
      const { full } = g.cart!;
      const corn = g.corn;
      g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
      const all = run(g, HZ * 100);
      expect(g.cart).toBeNull();
      expect(g.corn).toBe(corn + full);
      expect(all.filter((e) => e.t === "cart")).toHaveLength(1);
    }
  });

  // One yard to a test, as there is a lot of it.
  it.each(MAPS.map((map) => [YARDS[map].name, map] as const))("has a little time to itself in %s, and then somebody on its path who can catch it up", (_, map) => {
    for (const round of upTo(ROUNDS + 60)) {
      if (setPieceOf(map, round) !== "cart") continue;
      const queue = queueFor(map, round, 0);
      expect(queue[0].at).toBeGreaterThan(HEAD_START * HZ);
      const lane = cartLane(map, round);
      const g = before(map, round);
      g.onward = true;
      sendRound(g);
      expect(g.cart).toMatchObject({ lane, load: loadOf(round) });
      // With nobody to defend it, some of it goes.
      const { full } = g.cart!;
      g.eggs = 1e6;
      const corn = g.corn;
      for (let i = 0; i < HZ * 120 && g.cart; i++) step(g);
      expect(g.cart).toBeNull();
      expect(g.corn - corn).toBeLessThan(full);
    }
  });

  it("is robbed by whoever is beside it on foot, who get no further than it does", () => {
    const g = yard([["badger", 30], ["fox", -60]]);
    run(g, HZ * 8);
    expect(g.cart!.load).toBeLessThan(LOAD);
    for (const r of g.raiders) expect(Math.abs(r.d - g.cart!.d)).toBeLessThan(40);
    // Seen off, they leave what is left alone.
    const { load } = g.cart!;
    g.raiders = [];
    const corn = g.corn;
    run(g, HZ * 100);
    expect(g.corn).toBe(corn + load);
  });

  it("has room for only so many, and the rest walk by", () => {
    const g = yard(Array.from({ length: ROOM + 3 }, () => ["fox", 0]));
    run(g, HZ * 6);
    expect(g.raiders.filter((r) => r.d > g.cart!.d + 100)).toHaveLength(3);
  });

  it("costs nothing but the corn when it is emptied, and then they walk on", () => {
    const g = yard([["wolf", 0], ["wolf", 0], ["wolf", 0]]);
    const { corn, eggs } = g;
    const all = run(g, HZ * 20);
    expect(all.map((e) => e.t)).toContain("emptied");
    expect(g).toMatchObject({ cart: null, corn, eggs, eggsLost: 0 });
    for (const r of g.raiders) expect(r.v).toBeCloseTo(RAIDERS.wolf.speed / HZ);
  });

  it("is nothing to what flies, digs, or leads, or to somebody on the way out", () => {
    const g = yard([["magpie", 0], ["mole", 0], ["reynard", 0], ["stoat", 0, { loot: 1 }]]);
    const bird = place(g, "henrietta", 200, 400)!;
    g.towers = [];
    const [raccoon] = yard([["raccoon", 0]]).raiders;
    g.raiders.push({ ...raccoon, id: 900, bird, d: g.cart!.d });
    expect(heading(g.raiders[4])).toBe(-1);
    run(g, HZ * 3);
    expect(g.cart!.load).toBe(LOAD);
    expect(g.raiders[4].d).toBeLessThan(g.cart!.d - 60);
    const lit = yard([["mole", 0, { shownUntil: 1e9 }]]);
    run(lit, HZ * 12);
    expect(lit.cart!.load).toBeLessThan(LOAD);
  });

  it("does not keep a rat king from his lid, and those he gets up are as hungry as anybody", () => {
    const g = yard([["ratking", 0, { windup: 50, wait: 1e6 }], ["badger", 30, { risen: true }]]);
    const [king, risen] = g.raiders;
    step(g);
    expect(king).toMatchObject({ windup: 49, bite: -1 });
    expect(risen.bite).toBeGreaterThanOrEqual(0);
    expect(run(g, 60).map((e) => e.t)).toContain("roused");
    expect(king.windup).toBe(0);
  });

  it("goes past Tom, who still stops everybody else", () => {
    const g = yard([]);
    const tom = place(g, "tom", 840, 400)!;
    g.cart!.d = tom.d - 60;
    run(g, HZ * 4);
    expect(g.cart!.d).toBeGreaterThan(tom.d + 60);
  });

  it("goes on into the quiet after the round, in a hurry, and pays half in a lean harvest", () => {
    const g = before(0, CART, ["lean"]);
    sendRound(g);
    clear(g, CART);
    step(g);
    expect(g.phase).toBe("build");
    expect(g.cart).not.toBeNull();
    const corn = g.corn;
    for (let i = 0; i < HZ * 25; i++) step(g);
    expect(g.cart).toBeNull();
    expect(g.corn).toBe(corn + LOAD / 2);
  });

  it("is brought straight home if there is another behind it", () => {
    const map = yardOf("Old Orchard");
    const first = when(map, "cart");
    const g = before(map, first);
    sendRound(g);
    clear(g, first);
    step(g);
    g.round = when(map, "cart", first + 1) - 1;
    const corn = g.corn;
    sendRound(g);
    expect(g.corn).toBe(corn + loadOf(first));
    expect(g.cart).toMatchObject({ round: g.sent, d: 0 });
  });

  it("is where it was after a save, and plays out the same, down either path of a yard with two", () => {
    const lanes = new Set<number>();
    for (const map of [0, GAPS])
      for (let round = 6; round <= ROUNDS; round++) {
        if (setPieceOf(map, round) !== "cart") continue;
        const g = before(map, round);
        g.eggs = 1e6;
        for (const [x, y] of map ? [[650, 250], [700, 250], [600, 540], [660, 540], [600, 420]] : [[800, 300], [880, 300], [800, 345], [600, 350]]) expect(place(g, "ziggy", x, y)).not.toBeNull();
        sendRound(g);
        sendEarly(g);
        for (let i = 0; i < HZ * 12; i++) step(g);
        expect(g.cart).not.toBeNull();
        if (map) lanes.add(g.cart!.lane);
        const other = saved(g);
        expect(other).toEqual({ ...g, events: [] });
        for (const game of [g, other]) for (let i = 0; i < HZ * 300 && game.phase === "wave"; i++) step(game);
        expect({ ...other, events: [] }).toEqual({ ...g, events: [] });
      }
    expect([...lanes].sort()).toEqual([0, 1]);
  });
});

describe("how many are coming", () => {
  const total = (heads: ReturnType<typeof headsIn>) => heads.reduce((n, [, count]) => n + count, 0);

  it("is what comes out of the hedge, with each kind once", () => {
    for (const map of MAPS)
      for (const round of upTo(ROUNDS + 30)) {
        const heads = headsIn(map, round);
        const queue = queueFor(map, round, 0);
        expect(heads.map(([kind]) => kind).sort()).toEqual([...kindsIn(map, round)].sort());
        for (const [kind, count] of heads) expect(count).toBe(queue.filter((c) => c.kind === kind).length);
      }
  });

  it("puts the bosses first, and leaves the rest in the order they turn up", () => {
    expect(headsIn(0, 30).map(([kind]) => kind)).toEqual(["bruin", "reynard", "wolf", "hawk", "badger"]);
    expect(headsIn(0, 3)).toEqual([["fox", 10], ["weasel", 4]]);
  });

  it("starts as the whole round, and goes down as they are seen off", () => {
    const g = before(0, 4);
    sendRound(g);
    expect(headsLeft(g)).toEqual(headsIn(0, 4));
    run(g, 60);
    expect(g.raiders.length).toBeGreaterThan(0);
    expect(headsLeft(g)).toEqual(headsIn(0, 4));
    g.raiders = [];
    expect(total(headsLeft(g))).toBe(g.queue.length);
    clear(g, 4);
    expect(headsLeft(g)).toEqual([]);
  });

  it("counts every round that is out, and piglets once they are", () => {
    const g = before(0, 3);
    sendRound(g);
    expect(sendEarly(g)).toBe(true);
    expect(headsLeft(g)).toEqual([["fox", 20], ["weasel", 14]]);
    clear(g, 3);
    clear(g, 4);
    bring(g, "sow", 300, { hp: 1 }).hp = 0;
    expect(headsLeft(g).some(([kind]) => kind === "piglet")).toBe(false);
    step(g);
    expect(headsLeft(g)).toEqual([["piglet", RAIDERS.sow.litter!.count]]);
  });
});
