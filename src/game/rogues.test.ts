import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game, GameEvent, Raider, RaiderId } from "./types";
import { heldBack, tricksIn } from "./abilities";
import { place, sell, sellPrice, setAim, spotFor, upgrade } from "./birds";
import { hurt, stick, stun } from "./blows";
import { sendEarly, sendRound, step } from "./engine";
import { SCRATCHES } from "./flock";
import { newGame } from "./fresh";
import { inDark } from "./ground";
import { FEW, medalsFor } from "./honours";
import { eggsOut, toGo } from "./mischief";
import { isAbout, shareLeft } from "./overlap";
import { ARM, CONSOLATION, LADEN, NO_SNATCH, cryFor } from "./raccoon";
import { RAIDERS } from "./raiders";
import { BANG_EVERY, HALF_WELL, HEARD, LIFT_SPOON, MOST_FALLEN, SITS_FOR, WAKES } from "./ratking";
import { revive } from "./revive";
import { kindsIn, roundPay } from "./rounds";
import { firstRound, warnings } from "./scout";
import { carried, heading, progress } from "./state";
import { useAbility } from "./tricks";
import { ROUNDS, YARDS, nearestLane, pathOf, pointAt } from "./yards";

/** A round under way with nobody in it but these, each so far along a path. */
function yard(map: number, ...raiders: [kind: RaiderId, d: number, lane?: number][]): Game {
  const g = newGame(map);
  g.corn = 1e6;
  sendRound(g);
  g.queue = raiders.map(([kind, , lane = 0]) => ({ kind, at: 0, round: 1, lane }));
  step(g);
  raiders.forEach(([, d], i) => (g.raiders[i].d = d));
  g.events = [];
  return g;
}

/** Runs a game on until something is so, and returns everything that happened on the way. */
function until(g: Game, done: () => boolean, most: number = 60 * 200): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < most && !done(); i++) {
    g.events = [];
    step(g);
    all.push(...g.events);
  }
  expect(done()).toBe(true);
  return all;
}
const run = (g: Game, ticks: number): GameEvent[] => {
  let n = 0;
  return until(g, () => n++ >= ticks, ticks + 1);
};
const names = (all: GameEvent[]) => all.map((e) => e.t);
const out = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Puts a bird beside the path, as near as she can go, level with a place on it. She does not throw, unless told to. */
function beside(g: Game, kind: FlockId, d: number, { gap = 44, lane = 0, idle = true } = {}): Bird {
  const p = pointAt(pathOf(g.map, lane), d);
  for (const side of [1, -1]) {
    const b = place(g, kind, p.x - p.dy * gap * side, p.y + p.dx * gap * side);
    if (!b) continue;
    if (idle) b.cd = 1e9;
    return b;
  }
  throw new Error("no room for her");
}
/** Sees a raider off, all at once. */
const finish = (g: Game, r: Raider) => hurt(g, r, 1e9, { through: true });
const has = (g: Game) => carried(g).length > 0;

describe("the raccoon", () => {
  const taken = (kind: FlockId = "ziggy", map = 0) => {
    const g = yard(map, ["raccoon", 520]);
    const b = beside(g, kind, 600);
    const [r] = g.raiders;
    r.hp = r.max = 1e6;
    until(g, () => has(g));
    return { g, b, r };
  };

  it("takes a bird from beside the path, turns round, and is slower with her", () => {
    const { g, b, r } = taken();
    expect(r.bird).toBe(b);
    expect(g.towers).toEqual([]);
    expect(heading(r)).toBe(-1);
    expect(progress(g, r)).toBeCloseTo(-r.d / 2);
    const from = r.d;
    run(g, 60);
    expect(from - r.d).toBeCloseTo(RAIDERS.raccoon.speed * LADEN, 0);
    expect(cryFor(g)).toBe("A raccoon has Ziggy! See him off before the hedge.");
    expect(toGo(g)).toBe(1);
  });

  it("leaves alone whoever is out of reach, near the hedge, on the path, on the pond, or about to go off", () => {
    const g = yard(0, ["raccoon", 0]);
    g.raiders[0].hp = g.raiders[0].max = 1e6;
    beside(g, "henrietta", 200);
    beside(g, "ziggy", 600, { gap: ARM + 4 });
    const tom = place(g, "tom", 840, 500)!;
    tom.hp = 1;
    place(g, "shelly", 640, 500);
    expect(place(g, "puddles", 540, 150)).not.toBeNull();
    const all = names(until(g, () => g.phase !== "wave"));
    expect(all).not.toContain("snatched");
    expect(all).toContain("in");
    expect(g).toMatchObject({ phase: "build", eggs: 20 - RAIDERS.raccoon.eggs });
    // Pepper, for as long as she is there.
    const hot = yard(0, ["raccoon", 595]);
    hot.raiders[0].hp = 1e6;
    beside(hot, "pepper", 600);
    expect(names(run(hot, 120))).not.toContain("snatched");
    expect(NO_SNATCH).toBeGreaterThan(200);
  });

  it("does not take anybody while he is seeing stars", () => {
    const g = yard(0, ["raccoon", 595]);
    beside(g, "ziggy", 600);
    g.raiders[0].stunUntil = g.tick + 60;
    run(g, 58);
    expect(has(g)).toBe(false);
    run(g, 10);
    expect(has(g)).toBe(true);
  });

  it("puts her back just as she was when he is seen off, and a little dizzy", () => {
    const g = yard(0, ["raccoon", 520]);
    const first = beside(g, "henrietta", 1000);
    const b = beside(g, "ziggy", 600);
    const last = beside(g, "clover", 1100);
    upgrade(g, b.id, 0);
    upgrade(g, b.id, 0);
    setAim(g, b.id, "strong");
    Object.assign(b, { rest: 500, tally: 7, streak: 2 });
    g.raiders[0].hp = g.raiders[0].max = 1e6;
    until(g, () => has(g));
    const before = out(b);
    run(g, 200);
    const corn = g.corn;
    finish(g, g.raiders[0]);
    const all = until(g, () => !has(g), 2);
    expect(all).toContainEqual({ t: "returned", x: b.x, y: b.y, kind: "ziggy" });
    expect(g.towers.map((t) => t.id)).toEqual([first.id, b.id, last.id]);
    const { stunUntil, ...now } = out(b);
    const { stunUntil: _, ...then } = before;
    expect(now).toEqual(then);
    expect(stunUntil).toBeGreaterThan(g.tick);
    expect(stunUntil).toBeLessThanOrEqual(g.tick + 120);
    expect(g.corn).toBe(corn + RAIDERS.raccoon.corn + roundPay(1));
    expect(g.phase).toBe("build");
  });

  it("gets away with her for good, and half of all that was spent comes back", () => {
    const { g, b, r } = taken();
    upgrade(g, b.id, 0);
    expect(b.up).toEqual([0, 0]);
    b.spent = 1001;
    r.d = 5;
    const corn = g.corn;
    const all = until(g, () => g.phase !== "wave");
    expect(all.find((e) => e.t === "taken")).toMatchObject({ kind: "ziggy", corn: Math.floor(1001 * CONSOLATION) });
    expect(names(all)).not.toContain("fled");
    expect(g).toMatchObject({ phase: "build", towers: [], eggs: 20, eggsLost: 0, seenOff: 0, corn: corn + 500 + roundPay(1) });
    expect(spotFor(g, "henrietta", b.x, b.y).ok).toBe(true);
  });

  it("keeps her place for her, and she cannot be sold, upgraded, aimed or asked for a trick", () => {
    const { g, b, r } = taken();
    const corn = g.corn;
    expect(spotFor(g, "henrietta", b.x, b.y)).toMatchObject({ ok: false, why: "That is Ziggy's place" });
    expect(place(g, "pepper", b.x + 10, b.y)).toBeNull();
    expect(sellPrice(b)).toBeGreaterThan(0);
    expect(sell(g, b.id)).toBe(false);
    expect(upgrade(g, b.id, 0)).toBe(false);
    b.up = [2, 0];
    expect(useAbility(g, b.id)).toBe(false);
    expect(tricksIn(g)).toEqual([]);
    expect(g.corn).toBe(corn);
    finish(g, r);
    step(g);
    expect(heldBack(g, b)).toBe("between");
    expect(sell(g, b.id)).toBe(true);
  });

  it("takes a Dot's light with her, and a Rusty's rally, and gives them back", () => {
    const dark = yard(2, ["raccoon", 520]);
    const dot = beside(dark, "dot", 560);
    const h = place(dark, "henrietta", dot.x, dot.y - 45)!;
    h.cd = 1e9;
    const lit = h.s.range;
    dark.raiders[0].hp = dark.raiders[0].max = 1e6;
    expect(inDark(dark, h)).toBe(false);
    // She is the nearer of the two to him.
    until(dark, () => has(dark));
    const [gone] = carried(dark);
    expect(gone).toBe(dot);
    expect(inDark(dark, h)).toBe(true);
    expect(h.s.range).toBeLessThan(lit);
    finish(dark, dark.raiders[0]);
    step(dark);
    expect(h.s.range).toBe(lit);

    const g = yard(0, ["raccoon", 520]);
    const rusty = beside(g, "rusty", 600);
    upgrade(g, rusty.id, 1);
    upgrade(g, rusty.id, 1);
    expect(rusty.s.rally).toBeGreaterThan(0);
    const other = beside(g, "henrietta", 600, { gap: 100 });
    const rate = other.s.rate;
    g.raiders[0].hp = g.raiders[0].max = 1e6;
    until(g, () => has(g));
    expect(carried(g)).toEqual([rusty]);
    expect(other.s.rate).toBeLessThan(rate);
    finish(g, g.raiders[0]);
    step(g);
    expect(other.s.rate).toBe(rate);
  });

  it("costs a Goldie nothing if she is got back, a round sent meanwhile included", () => {
    const { g, b, r } = taken("goldie");
    const { left } = b;
    const corn = g.corn;
    run(g, 600);
    expect(b.left).toBe(left);
    expect(g.corn).toBe(corn);
    expect(sendEarly(g)).toBe(true);
    expect(b.left).toBe(left + SCRATCHES);
    finish(g, r);
    step(g);
    b.stunUntil = 0;
    b.cd = 1;
    expect(names(run(g, 3))).toContain("corn");
  });

  it("is one of a pair after the same bird: the first has her, and the other goes on", () => {
    const g = yard(0, ["raccoon", 540], ["raccoon", 540]);
    const b = beside(g, "ziggy", 600);
    for (const r of g.raiders) r.hp = r.max = 1e6;
    until(g, () => has(g));
    const [first, second] = g.raiders;
    expect([first.bird, second.bird]).toEqual([b, null]);
    run(g, 60);
    expect(heading(second)).toBe(1);
    // Back in her place in front of him, she is there to be taken again.
    second.d = 540;
    finish(g, first);
    step(g);
    expect(g.towers).toEqual([b]);
    until(g, () => has(g));
    expect(second.bird).toBe(b);
    expect(g.towers).toEqual([]);
    const h = beside(g, "henrietta", 900);
    second.d = 900;
    run(g, 5);
    expect(g.towers).toEqual([h]);
  });

  it("does it on either path", () => {
    for (const lane of [0, 1]) {
      const g = yard(3, ["raccoon", 560, lane]);
      const b = beside(g, "ziggy", 640, { lane });
      expect(nearestLane(3, b.x, b.y).lane).toBe(lane);
      g.raiders[0].hp = 1e6;
      until(g, () => has(g));
      expect(g.raiders[0]).toMatchObject({ lane, bird: { id: b.id } });
      expect(names(until(g, () => g.phase !== "wave"))).toContain("taken");
      expect(g.eggs).toBe(20);
    }
  });

  it("is slowed by honey, shoved and held by Tom in both directions", () => {
    const { g, r } = taken();
    const steps = (n: number) => {
      const from = r.d;
      run(g, n);
      return r.d - from;
    };
    const free = steps(30);
    stick(g, r, { slow: 0.5, slowFor: 5, sting: 0, swarm: 0 });
    expect(steps(30)).toBeCloseTo(free / 2, 1);
    r.slowUntil = 0;
    r.bird = null;
    stick(g, r, { slow: 0.5, slowFor: 5, sting: 0, swarm: 0 });
    expect(steps(30)).toBeGreaterThan(0);

    for (const laden of [true, false]) {
      const t = taken();
      if (!laden) t.r.bird = null;
      const rusty = place(t.g, "rusty", 740, 350)!;
      Object.assign(rusty, { x: t.r.x, y: t.r.y + 100, cd: 1 });
      const from = t.r.d;
      step(t.g);
      step(t.g);
      expect(Math.sign(t.r.d - from)).toBe(laden ? 1 : -1);
    }

    const held = taken();
    const tom = place(held.g, "tom", 840, 400)!;
    until(held.g, () => held.r.bite >= 0);
    expect(held.r.d).toBeGreaterThan(tom.d);
    run(held.g, 100);
    expect(held.r.d).toBeGreaterThan(tom.d);
    expect(tom.hp).toBeLessThan(tom.s.hp);
  });

  it("counts her in the flock all the while, for the medal and the handicap", () => {
    const { g } = taken();
    for (let x = 100; g.towers.length < FEW; x += 45) for (const y of [670, 700]) if (g.towers.length < FEW) place(g, "goldie", x, y);
    expect(g.peak).toBe(FEW + 1);
    expect(medalsFor(g)).not.toContain("few");
    const pairs = taken();
    pairs.g.rules = ["pairs"];
    expect(beside(pairs.g, "ziggy", 900)).toBeTruthy();
    expect(spotFor(pairs.g, "ziggy", 300, 400).why).toContain("Two of");
  });

  it("holds up the round it came with, and no other", () => {
    const { g, r } = taken();
    sendEarly(g);
    g.queue = [];
    step(g);
    expect(g).toMatchObject({ phase: "wave", round: 0 });
    finish(g, r);
    const all = until(g, () => g.phase !== "wave", 5);
    expect(names(all).filter((t) => t === "held")).toHaveLength(2);
  });
});

describe("the rat king", () => {
  /** A king who stands still, with these seen off so far from him, oldest first. */
  function court(...fallen: [kind: RaiderId, off: number][]) {
    const g = yard(0, ["ratking", 600], ...fallen.map(([kind, off]): [RaiderId, number] => [kind, 600 + off]));
    const [king, ...rest] = g.raiders;
    Object.assign(king, { hp: 1e6, max: 1e6, slow: 1, slowUntil: 1e9, wait: 5 });
    step(g);
    for (const r of rest) finish(g, r);
    step(g);
    g.events = [];
    return { g, king, rest };
  }

  it("lifts his spoon, bangs, and has the last few up again where they fell, half well and worth nothing", () => {
    const { g, king } = court(["badger", 20], ["fox", 10], ["wolf", -30], ["bucket", 40]);
    expect(g.fallen.map((f) => f.kind)).toEqual(["badger", "fox", "wolf", "bucket"]);
    const all = until(g, () => king.windup > 0);
    expect(names(all)).toEqual(["spoon"]);
    const stood = king.d;
    const fell = g.fallen[1].d;
    expect(run(g, LIFT_SPOON)).toContainEqual(expect.objectContaining({ t: "roused", n: WAKES, r: HEARD }));
    expect(king.d).toBe(stood);
    expect(g.fallen.map((f) => f.kind)).toEqual(["badger"]);
    expect(g.raiders.map((r) => r.kind)).toEqual(["ratking", "fox", "wolf", "bucket"]);
    const [, fox, wolf, bucket] = g.raiders;
    expect(fox.d).toBeCloseTo(fell, 5);
    expect(wolf.hp).toBe(Math.round(RAIDERS.wolf.hp * HALF_WELL));
    expect(bucket).toMatchObject({ bucket: 0, bucketMax: 0, round: 1, risen: true, loot: 0 });
    const { corn, seenOff } = g;
    finish(g, wolf);
    step(g);
    expect(g).toMatchObject({ corn, seenOff });
    // Nor does he get up a second time.
    expect(g.fallen.map((f) => f.kind)).toEqual(["badger"]);
    g.events = [];
    until(g, () => names(g.events).includes("roused"), BANG_EVERY + LIFT_SPOON + 5);
    expect(g.raiders.filter((r) => r.kind === "wolf")).toEqual([]);
    expect(g.raiders.filter((r) => r.kind === "badger")).toHaveLength(1);
  });

  it("is stopped by being stunned with his spoon in the air, and has to wait all over again", () => {
    const { g, king } = court(["fox", 10]);
    until(g, () => king.windup > 0);
    run(g, 20);
    stun(g, king, 0.5);
    run(g, LIFT_SPOON + 40);
    expect(king.windup).toBe(0);
    expect(king.wait).toBeGreaterThan(BANG_EVERY - LIFT_SPOON - 60);
    expect(g.raiders).toHaveLength(1);
    expect(g.fallen).toHaveLength(1);
    // The same goes for a pin.
    king.wait = 0;
    const ziggy = beside(g, "ziggy", 700);
    ziggy.up = [2, 0];
    until(g, () => king.windup > 0);
    expect(useAbility(g, ziggy.id)).toBe(true);
    run(g, 200);
    expect(g.raiders).toHaveLength(1);
  });

  it("does nothing for those too far off, bosses, other rat kings, or after they have gone home", () => {
    const far = court(["fox", HEARD + 60], ["reynard", 10], ["ratking", 10]);
    expect(far.g.fallen.map((f) => f.kind)).toEqual(["fox"]);
    expect(names(run(far.g, 300))).toEqual([]);
    run(far.g, SITS_FOR);
    expect(far.g.fallen).toEqual([]);

    // Nor does it get anybody up once he has been seen off himself.
    const { g, king } = court(["fox", 10]);
    until(g, () => king.windup > 0);
    finish(g, king);
    expect(names(run(g, 3))).toContain("held");
    expect(g).toMatchObject({ phase: "build", fallen: [], raiders: [] });
  });

  it("remembers no more than so many, and nobody who got in", () => {
    const g = yard(0, ...Array.from({ length: MOST_FALLEN + 5 }, (_, i): [RaiderId, number] => ["fox", 300 + i]));
    const ids = g.raiders.map((r) => r.id);
    for (const r of g.raiders) finish(g, r);
    expect(g.fallen.map((f) => f.id)).toEqual(ids.slice(5));
    const inside = yard(0, ["fox", pathOf(0).length - 1], ["badger", 100]);
    until(inside, () => inside.raiders.length === 1);
    expect(inside.fallen).toEqual([]);
  });

  it("gets a sow up without another litter, and a stoat without another egg", () => {
    const { g } = court(["sow", 0]);
    expect(g.raiders.filter((r) => r.kind === "piglet")).toHaveLength(5);
    g.raiders = g.raiders.filter((r) => r.kind !== "piglet");
    until(g, () => g.raiders.some((r) => r.kind === "sow"));
    const sow = g.raiders.find((r) => r.kind === "sow")!;
    expect(toGo(g)).toBe(2);
    finish(g, sow);
    expect(names(run(g, 2))).not.toContain("burst");
    expect(toGo(g)).toBe(1);

    const t = court(["badger", 0]);
    t.g.fallen = [];
    const thief = yard(0, ["stoat", pathOf(0).length - 1], ["ratking", 1200]);
    const [stoat, king] = thief.raiders;
    Object.assign(king, { hp: 1e6, max: 1e6, slow: 1, slowUntil: 1e9 });
    until(thief, () => eggsOut(thief) > 0);
    stoat.d = 1210;
    step(thief);
    finish(thief, stoat);
    step(thief);
    expect(thief.eggs).toBe(20);
    king.wait = 0;
    until(thief, () => thief.raiders.length === 2, 300);
    expect(thief.raiders[1]).toMatchObject({ kind: "stoat", loot: 0, risen: true });
    expect(heading(thief.raiders[1])).toBe(1);
    finish(thief, thief.raiders[1]);
    step(thief);
    expect(thief).toMatchObject({ eggs: 20, eggsLost: 0 });
  });

  it("gets a raccoon up with nothing under his arm", () => {
    const g = yard(0, ["raccoon", 595], ["ratking", 620]);
    const b = beside(g, "ziggy", 600);
    until(g, () => has(g));
    finish(g, g.raiders[0]);
    step(g);
    expect(g.towers).toEqual([b]);
    // Out of his reach, so that he is not at it again at once.
    b.y -= 200;
    Object.assign(g.raiders[0], { hp: 1e6, max: 1e6, wait: 0 });
    until(g, () => g.raiders.length === 2, 200);
    expect(g.raiders[1]).toMatchObject({ kind: "raccoon", bird: null });
    expect(g.towers).toEqual([b]);
  });

  it("holds up the rounds as it should, pays for each once, and does not fill one up again for more corn", () => {
    const g = yard(0, ["fox", 600], ["ratking", 600]);
    const [fox, king] = g.raiders;
    king.round = 2;
    Object.assign(king, { hp: 1e6, max: 1e6, slow: 1, slowUntil: 1e9, wait: 3 });
    g.sent = 2;
    step(g);
    finish(g, fox);
    const first = until(g, () => g.round === 1);
    expect(first).toContainEqual({ t: "held", n: 1, bonus: roundPay(1) });
    until(g, () => g.raiders.length === 2);
    // Back from a round that is over and paid for: the one after it waits for him, and nothing is paid again.
    expect(g.raiders[1]).toMatchObject({ kind: "fox", round: 1, risen: true });
    expect(isAbout(g, 2)).toBe(true);
    expect(shareLeft(g, 1)).toBe(0);
    finish(g, king);
    run(g, 5);
    expect(g).toMatchObject({ phase: "wave", round: 1 });
    finish(g, g.raiders[0]);
    const { corn } = g;
    const all = until(g, () => g.phase !== "wave", 3);
    expect(all.filter((e) => e.t === "held")).toEqual([{ t: "held", n: 2, bonus: roundPay(2) }]);
    expect(g).toMatchObject({ round: 2, corn: corn + roundPay(2), fallen: [] });
  });
});

it("both can be written down in the middle of it, and carried on with", () => {
  const g = yard(0, ["raccoon", 540], ["ratking", 700], ["fox", 710], ["badger", 690]);
  const b = beside(g, "ziggy", 600);
  g.raiders[0].hp = g.raiders[0].max = 200;
  beside(g, "henrietta", 760, { idle: false });
  until(g, () => has(g));
  finish(g, g.raiders[2]);
  finish(g, g.raiders[3]);
  g.raiders[1].hp = 1e4;
  until(g, () => g.raiders.some((r) => r.windup > 0));
  const written = out({ ...g, events: [] });
  const copy = revive(out(written));
  expect(out({ ...copy, events: [] })).toEqual(written);
  for (let i = 0; i < 900; i++) {
    step(g);
    step(copy);
  }
  expect(g.raiders.some((r) => r.risen)).toBe(true);
  expect(out({ ...copy, events: [] })).toEqual(out({ ...g, events: [] }));
  expect(b.kind).toBe("ziggy");

  // From before there was either.
  const old = out(yard(0, ["fox", 300]));
  delete (old as Partial<Game>).fallen;
  for (const r of old.raiders as Partial<Raider>[]) {
    delete r.bird;
    delete r.risen;
  }
  const back = revive(old);
  expect(back.fallen).toEqual([]);
  expect(back.raiders[0]).toMatchObject({ bird: null, risen: false });
  until(back, () => back.phase !== "wave");
  expect(back.eggs).toBe(YARDS[0].eggs - 1);
});

it("come in at a round of their own, are warned of, and turn up again afterwards", () => {
  expect([firstRound("raccoon", 0), firstRound("ratking", 0)]).toEqual([13, 18]);
  for (const kind of ["raccoon", "ratking"] as const) {
    const g = newGame(0);
    g.round = firstRound(kind, 0)! - 1;
    expect(warnings(g, [], new Set()).find((w) => w.kind === kind)).toMatchObject({ next: true, wait: false });
    expect([1, 2, 3, 4, 5].some((past) => kindsIn(0, ROUNDS + past).includes(kind))).toBe(true);
    expect([21, 22, 23, 24, 25, 26, 27].some((round) => kindsIn(0, round).includes(kind))).toBe(true);
  }
});
