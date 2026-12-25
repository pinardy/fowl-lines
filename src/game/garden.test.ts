import { describe, expect, it } from "vitest";
import type { Game, GameEvent, Raider } from "./types";
import { move, spotFor } from "./birds";
import { hurt, shove, stun } from "./blows";
import { FASTER, GULP, LEAPS, SPIES } from "./burdock";
import { bedsOf, besideBeds, freshBeds, fullBed, halfBed, wholeBed } from "./beds";
import { sendEarly, sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { LEG, bedsMadeUp, legCorn, ownRound } from "./legs";
import { RAIDERS } from "./raiders";
import { revive } from "./revive";
import { HZ, bedPay, roundPay } from "./rounds";
import { USED_TO, hasMagpie, isGrass, standing } from "./scarecrow";
import { MEAL, MOUTHFUL, SEATS, isMinded } from "./supper";
import { bare, bring, copy, put, rich, round, run, saved, until } from "./testing";
import { PATH_HALF, ROUNDS, YARDS, nearestLane, pathOf } from "./yards";

const GARDEN = YARDS.findIndex((yard) => yard.name === "Kitchen Garden");
const BEDS = bedsOf(GARDEN);
const BESIDE = besideBeds(GARDEN);
/** Which bed is the first along the path, and one the scarecrow does not start beside. */
const FIRST = BESIDE.reduce((best, { at }, i) => (at < BESIDE[best].at ? i : best), 0);
const FULL = fullBed(BEDS[FIRST]);

/** A round in the garden with nobody in it yet. */
const quiet = (change: Partial<Game> = {}): Game => round(rich(GARDEN, change));
const eatenFrom = (g: Game): number => freshBeds(GARDEN).reduce((sum, n, i) => sum + n - g.beds[i], 0);
/** Sends the next round and has nobody turn up. */
function hold(g: Game): GameEvent[] {
  expect(sendRound(g)).toBe(true);
  g.queue = [];
  g.events = [];
  step(g);
  return g.events;
}

describe("the vegetable beds", () => {
  it("lie along the path, all different, and clear of it and of everything else", () => {
    expect(new Set(BEDS.map((bed) => bed.crop)).size).toBe(BEDS.length);
    BEDS.forEach((bed, i) => {
      const half = halfBed(bed);
      for (let dx = -half.x; dx <= half.x; dx += half.x / 6)
        for (let dy = -half.y; dy <= half.y; dy += half.y / 6) {
          const [x, y] = [bed.x + dx, bed.y + dy];
          expect(nearestLane(GARDEN, x, y).gap).toBeGreaterThan(PATH_HALF);
          for (const bale of YARDS[GARDEN].bales) expect(Math.hypot(bale.x - x, bale.y - y)).toBeGreaterThan(30);
          for (const pond of YARDS[GARDEN].ponds) expect(Math.hypot((pond.x - x) / pond.rx, (pond.y - y) / pond.ry)).toBeGreaterThan(1);
        }
      expect(BESIDE[i].from).toBeLessThan(BESIDE[i].at);
      expect(BESIDE[i].to).toBeGreaterThan(BESIDE[i].at);
    });
    // Nobody is beside two of them at once.
    const along = [...BESIDE].sort((a, b) => a.at - b.at);
    along.slice(1).forEach((b, i) => expect(b.from).toBeGreaterThan(along[i].to));
  });

  it("have no bird put on them, nor moved on to them, nor the scarecrow", () => {
    const g = rich(GARDEN);
    const hen = put(g, "henrietta", 560, 360);
    for (const { x, y } of BEDS) {
      expect(spotFor(g, "henrietta", x, y)).toMatchObject({ ok: false, why: "Not on the vegetables" });
      expect(move(g, hen.id, x, y)).toBeFalsy();
      expect(isGrass(GARDEN, { x, y })).toBe(false);
    }
  });

  it("are only in a yard that has them", () => {
    YARDS.forEach((yard, map) => expect(newGame(map).beds).toHaveLength(yard.beds?.length ?? 0));
    const g = rich(0);
    expect(hold(g).some((e) => e.t === "corn")).toBe(false);
  });

  it("pay for what is left when a round is held, and show it", () => {
    const g = bare(GARDEN);
    g.beds[0] = FULL / 2;
    g.beds[1] = 0;
    const { corn } = g;
    const paid = hold(g).filter((e) => e.t === "corn");
    const whole = bedPay(1);
    expect(paid).toEqual(BEDS.flatMap(({ x, y }, i) => (i === 1 ? [] : [{ t: "corn", x, y, n: i ? whole : Math.floor(whole / 2) }])));
    expect(g.corn).toBe(corn + roundPay(1) + paid.reduce((sum, e) => sum + (e.t === "corn" ? e.n : 0), 0));
  });

  it("pay half in a lean harvest", () => {
    const g = bare(GARDEN, ["lean"]);
    for (const e of hold(g)) if (e.t === "corn") expect(e.n).toBe(Math.floor(bedPay(1) / 2));
  });

  it("grow back in two rounds from nothing, and never past what they hold", () => {
    const g = bare(GARDEN);
    g.beds[0] = 0;
    hold(g);
    expect(g.beds[0]).toBe(FULL / 2);
    hold(g);
    expect(g.beds).toEqual(freshBeds(GARDEN));
    hold(g);
    expect(g.beds).toEqual(freshBeds(GARDEN));
  });

  it("wait for the first of two rounds to be held when the second is out already, and pay for both, once each", () => {
    const g = bare(GARDEN);
    sendRound(g);
    g.queue = [{ kind: "fox", at: 1e9, round: 1, lane: 0 }];
    sendEarly(g);
    g.queue = g.queue.filter((c) => c.at === 1e9);
    g.queue.push({ kind: "fox", at: 1e9, round: 2, lane: 0 });
    expect(g.sent).toBe(2);
    g.beds[0] = 0;
    const paidIn = () => run(g, 2).flatMap((e) => (e.t === "corn" && e.x === BEDS[0].x ? [e.n] : []));
    expect(paidIn()).toEqual([]);
    g.queue = g.queue.filter((c) => c.round === 2);
    expect(paidIn()).toEqual([]);
    expect(g.round).toBe(1);
    expect(g.beds[0]).toBe(FULL / 2);
    g.queue = [];
    expect(paidIn()).toEqual([Math.floor(bedPay(2) / 2)]);
    expect(g.beds[0]).toBe(FULL);
  });

  it("pay for each of two rounds that are held at the same moment, and are shown paying once", () => {
    const g = bare(GARDEN);
    sendRound(g);
    g.queue = [{ kind: "fox", at: 1e9, round: 1, lane: 0 }];
    sendEarly(g);
    g.queue = [];
    g.beds[0] = 0;
    g.events = [];
    step(g);
    expect(g.round).toBe(2);
    expect(g.events.filter((e) => e.t === "corn" && e.x === BEDS[0].x)).toEqual([{ t: "corn", x: BEDS[0].x, y: BEDS[0].y, n: Math.floor(bedPay(2) / 2) }]);
    expect(g.beds[0]).toBe(FULL);
  });

  it("make up for the rounds left out of a leg of a season, and pay a leg less than a whole yard", () => {
    const season = { route: [GARDEN, ...YARDS.keys()].slice(0, 5), leg: 0 };
    const g = { ...bare(GARDEN), season };
    let all = 0;
    for (let n = 1; n <= LEG; n++) all += wholeBed(g, n);
    expect(wholeBed(g, 1)).toBe(bedPay(ownRound(g, 1)) + bedsMadeUp(ownRound(g, 1) + 1, ownRound(g, 2) - 1));
    const whole = Array.from({ length: ROUNDS }, (_, i) => bedPay(i + 1)).reduce((a, b) => a + b, 0);
    expect(all).toBeGreaterThan(whole * 0.7);
    expect(all).toBeLessThan(whole);
    expect(legCorn(GARDEN, { ...season, leg: 4 })).toBeGreaterThan(legCorn(GARDEN, season));
  });
});

describe("whoever comes by a bed", () => {
  const START = BESIDE[FIRST].from - 6;

  it("stops for a meal if it is on foot, once, and goes by the rest", () => {
    const g = quiet();
    const r = bring(g, "fox", START, { hp: 1e6 });
    let still = 0;
    const seen = run(g, 60 * HZ, () => {
      if (r.table >= 0) {
        still++;
        expect(r.v).toBe(0);
      }
    });
    expect(seen.filter((e) => e.t === "munch")).toHaveLength(MEAL);
    expect(still).toBeGreaterThanOrEqual(MEAL * MOUTHFUL);
    expect(still).toBeLessThan(MEAL * MOUTHFUL + 5);
    expect(eatenFrom(g)).toBe(MEAL);
    expect(g.beds[FIRST]).toBe(FULL - MEAL);
  });

  it("goes straight by if it has wings, or is under the ground, or is a boss", () => {
    for (const kind of ["hawk", "rook", "magpie", "mole", "reynard", "bruin"] as const) {
      const g = quiet();
      bring(g, kind, START, { hp: 1e6 });
      run(g, 12 * HZ);
      expect([kind, eatenFrom(g)]).toEqual([kind, 0]);
    }
  });

  it("has to find room, so that a crowd does not all stop at once", () => {
    const g = quiet();
    for (let i = 0; i < 12; i++) bring(g, "fox", START - i * 3, { hp: 1e6 });
    let most = 0;
    let by = 0;
    run(g, 4 * HZ, () => {
      most = Math.max(most, g.raiders.filter((r) => r.table === FIRST).length);
      by = g.raiders.filter((r) => r.d > BESIDE[FIRST].to).length;
    });
    expect(most).toBe(SEATS);
    // Some of them are past it already, with nothing inside them.
    expect(by).toBeGreaterThan(2);
    expect(g.beds[FIRST]).toBeGreaterThan(0);
  });

  it("has nothing to stop for once a bed is bare", () => {
    const g = quiet();
    g.beds[FIRST] = 1;
    const r = bring(g, "fox", START, { hp: 1e6 });
    const seen = until(g, () => g.beds[FIRST] === 0);
    expect(seen.filter((e) => e.t === "bare")).toEqual([{ t: "bare", x: BEDS[FIRST].x, y: BEDS[FIRST].y }]);
    run(g, 2);
    expect(r.table).toBe(-1);
    expect(r.v).toBeGreaterThan(0);
  });

  it("does not eat beside the scarecrow, until they are all used to him", () => {
    const him = standing({ x: BEDS[FIRST].x, y: BEDS[FIRST].y + 60 });
    const shy = quiet({ scarecrow: him });
    expect(isMinded(shy, FIRST)).toBe(true);
    bring(shy, "fox", START - 120, { hp: 1e6 });
    run(shy, 8 * HZ);
    expect(shy.beds[FIRST]).toBe(FULL);
    const bold = quiet({ scarecrow: { ...him, rounds: USED_TO } });
    expect(hasMagpie(bold.scarecrow!)).toBe(true);
    bring(bold, "fox", START - 120, { hp: 1e6 });
    run(bold, 12 * HZ);
    expect(bold.beds[FIRST]).toBe(FULL - MEAL);
  });

  it("starts off with the scarecrow minding just one bed", () => {
    const g = newGame(GARDEN);
    expect(BEDS.filter((_, i) => isMinded(g, i))).toHaveLength(1);
  });

  it("stops eating while it is seeing stars, and when it is pushed away, and leaves its place to another", () => {
    const g = quiet();
    const r = bring(g, "fox", START, { hp: 1e6 });
    until(g, () => r.table === FIRST);
    stun(g, r, 3);
    run(g, 2 * HZ);
    expect(r.table).toBe(-1);
    expect(eatenFrom(g)).toBe(0);
    until(g, () => r.table === FIRST);
    shove(g, r, 200);
    step(g);
    expect(r.table).toBe(-1);
    until(g, () => eatenFrom(g) === MEAL);
  });

  it("is held by Mabel with its mouth empty, and its place at the bed is free", () => {
    const g = quiet();
    const mabel = put(g, "goose", BEDS[FIRST].x, 165);
    const r = bring(g, "badger", START, { hp: 1e6 });
    until(g, () => !!mabel.out?.held);
    let held = 0;
    run(g, HZ, () => {
      if (!mabel.out?.held || mabel.out.prey !== r.id) return;
      held++;
      // She may have got hold of it since it last had a turn.
      if (held > 1) expect(r).toMatchObject({ table: -1, bite: -1, v: 0 });
    });
    expect(held).toBeGreaterThan(20);
  });

  it("bites Tom before any cabbage", () => {
    const g = quiet();
    const { at } = BESIDE[FIRST];
    const { xs, ys } = pathOf(GARDEN);
    const tom = put(g, "tom", xs[Math.round((at - 20) / 4)], ys[Math.round((at - 20) / 4)]);
    const had = tom.hp;
    const r = bring(g, "fox", BESIDE[FIRST].from - 6, { hp: 1e6 });
    until(g, () => tom.hp < had);
    expect(r.table).toBe(-1);
    expect(r.bite).toBeGreaterThanOrEqual(0);
  });

  it("goes on as it was after being written down, half way through a mouthful", () => {
    const g = quiet();
    const r = bring(g, "fox", START, { hp: 1e6 });
    until(g, () => r.bite === 20);
    const kept = saved(g);
    run(g, 5 * HZ);
    run(kept, 5 * HZ);
    expect(copy(kept.raiders)).toEqual(copy(g.raiders));
    expect(kept.beds).toEqual(g.beds);
  });

  it("can be loaded from a game that knew nothing of beds", () => {
    for (const map of [0, GARDEN]) {
      const g = round(rich(map));
      bring(g, "fox", 100, { hp: 1e6 });
      const old = copy(g) as unknown as Record<string, unknown> & { raiders: Record<string, unknown>[] };
      delete old.beds;
      for (const r of old.raiders) {
        delete r.table;
        delete r.fed;
      }
      const back = revive(old as unknown as Game);
      expect(back.beds).toEqual(freshBeds(map));
      expect(back.raiders[0]).toMatchObject({ table: -1, fed: 0 });
      run(back, 5 * HZ);
    }
  });
});

describe("Burdock", () => {
  const out = (g: Game, hp = 1e6): Raider => bring(g, "burdock", BESIDE[FIRST].at - SPIES - 10, { hp });
  const inBedOf = (r: Raider) => r.astray > 0 && !r.leap;

  it("comes last, and in no other yard", () => {
    YARDS.forEach((_, map) => {
      const g = { ...bare(map), round: ROUNDS - 1, sent: ROUNDS - 1 };
      sendRound(g);
      expect(g.queue.some((c) => c.kind === "burdock")).toBe(map === GARDEN);
    });
    expect(RAIDERS.burdock.boss).toBe(true);
  });

  it("leaps into a bed, eats the lot, and leaps out again, faster", () => {
    const g = quiet();
    const r = out(g);
    const walks = r.v;
    until(g, () => inBedOf(r));
    expect([r.x, r.y]).toEqual([BEDS[FIRST].x, BEDS[FIRST].y + 6]);
    const seen = until(g, () => r.astray === 0);
    expect(g.beds[FIRST]).toBe(0);
    expect(r.fed).toBe(FULL);
    expect(seen.filter((e) => e.t === "gobbled")).toHaveLength(1);
    run(g, LEAPS + 2);
    expect(r.leap).toBeFalsy();
    expect(r.d).toBeGreaterThanOrEqual(BESIDE[FIRST].at);
    expect(r.v / walks).toBeCloseTo(1 + FASTER, 2);
    expect(Math.abs(r.y - pathOf(GARDEN).ys[Math.round(r.d / 4)])).toBeLessThan(2);
  });

  it("walks past a bed that somebody else has had, no faster than he was", () => {
    const g = quiet();
    g.beds = g.beds.map(() => 0);
    const r = out(g);
    const walks = r.v;
    until(g, () => r.d > BESIDE[FIRST].to + 20);
    expect(r).toMatchObject({ fed: 0, astray: 0 });
    expect(r.v).toBeCloseTo(walks);
  });

  it("takes no notice of the scarecrow", () => {
    const g = quiet({ scarecrow: standing({ x: BEDS[FIRST].x, y: BEDS[FIRST].y + 60 }) });
    const r = out(g);
    until(g, () => r.fed === FULL);
  });

  it("is put off by a daze while he crouches, but not pushed out of a bed", () => {
    const g = quiet();
    const r = out(g);
    until(g, () => r.windup > 0);
    stun(g, r, 0.5);
    step(g);
    expect(r).toMatchObject({ windup: 0, goal: -1, astray: 0 });
    until(g, () => inBedOf(r) && r.fed > 2);
    const { x, y } = r;
    shove(g, r, 300);
    run(g, GULP);
    expect([r.x, r.y]).toEqual([x, y]);
  });

  it("can be seen off in the middle of a bed, and the rest of it is left", () => {
    const g = quiet();
    const r = out(g);
    until(g, () => inBedOf(r) && r.fed === 3);
    hurt(g, r, 1e9);
    run(g, 5);
    expect(g.raiders).not.toContain(r);
    expect(g.beds[FIRST]).toBe(FULL - 3);
  });

  it("goes on as he was after being written down, crouching, in the air or eating", () => {
    for (const when of [(r: Raider) => r.windup === 20, (r: Raider) => !!r.leap && r.leap.t === 12, (r: Raider) => inBedOf(r) && r.fed === 5]) {
      const g = quiet();
      const r = out(g);
      until(g, () => when(r));
      const kept = saved(g);
      run(g, 9 * HZ);
      run(kept, 9 * HZ);
      expect(copy(kept.raiders)).toEqual(copy(g.raiders));
      expect(kept.beds).toEqual(g.beds);
    }
  });
});
