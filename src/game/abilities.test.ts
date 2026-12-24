import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game, Raider, RaiderId, Up } from "./types";
import { ABILITIES, heldBack, tricksIn } from "./abilities";
import { place, upgrade } from "./birds";
import { sendRound, step } from "./engine";
import { FLOCK, FLOCK_ORDER, STEPS, canUpgrade, statsOf } from "./flock";
import { newGame } from "./fresh";
import { revive } from "./revive";
import { HZ } from "./rounds";
import { isFlying, isUnder } from "./state";
import { useAbility, useKind } from "./tricks";

// Tricks, and the third step of a rosette.

const WITH_PATHS = FLOCK_ORDER.filter((kind) => FLOCK[kind].paths);
/** Somewhere each sort of bird can go in Long Meadow, all near the first straight down. */
const SPOTS = { grass: [800, 300], path: [840, 400], water: [740, 460] } as const;

function put(g: Game, kind: FlockId, up: Up, at: readonly [number, number] = SPOTS[FLOCK[kind].ground]): Bird {
  g.corn = 100000;
  const b = place(g, kind, at[0], at[1])!;
  expect(b).not.toBeNull();
  for (const path of [0, 1]) for (let i = 0; i < up[path]; i++) expect(upgrade(g, b.id, path)).toBe(true);
  return b;
}

/** A round with nobody in it yet, and somebody who never turns up so that it does not end. */
function round(): Game {
  const g = newGame(0);
  sendRound(g);
  g.queue = [{ kind: "fox", at: 1e9, round: 1, lane: 0 }];
  return g;
}

/** Brings a raider out, `d` along the path, by way of the queue. */
function bring(g: Game, kind: RaiderId, d: number): Raider {
  const had = new Set(g.raiders.map((r) => r.id));
  g.queue.unshift({ kind, at: g.tick, round: 1, lane: 0 });
  step(g);
  const r = g.raiders.find((one) => !had.has(one.id))!;
  r.d = d;
  step(g);
  return r;
}
const run = (g: Game, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(g);
};
/** Along the first straight down, level with the spots above. */
const NEAR = 350;

describe("the third step", () => {
  it("comes after the other two, and only on the rosette she wears", () => {
    expect(canUpgrade([2, 1], 0)).toBe(true);
    expect(canUpgrade([3, 0], 0)).toBe(false);
    expect(canUpgrade([3, 0], 1)).toBe(true);
    expect(canUpgrade([3, 1], 1)).toBe(false);
    expect(canUpgrade([0, 2], 0)).toBe(true);
    expect(canUpgrade([1, 2], 0)).toBe(false);
    const g = newGame(0);
    const b = put(g, "henrietta", [2, 1]);
    expect(upgrade(g, b.id, 1)).toBe(false);
    expect(upgrade(g, b.id, 0)).toBe(true);
    expect(upgrade(g, b.id, 0)).toBe(false);
    expect(b.up).toEqual([3, 1]);
  });

  it("costs what it says, and is refused without the corn", () => {
    const g = newGame(0);
    const b = put(g, "duke", [2, 0]);
    const { cost } = FLOCK.duke.paths![0][2];
    g.corn = cost - 1;
    expect(upgrade(g, b.id, 0)).toBe(false);
    g.corn = cost;
    expect(upgrade(g, b.id, 0)).toBe(true);
    expect(g.corn).toBe(0);
  });

  it.each(WITH_PATHS.flatMap((kind) => [0, 1].map((path) => [kind, path] as const)))("%s, path %i: changes her, and plays a round with real numbers all through", (kind, path) => {
    const paths = FLOCK[kind].paths!;
    expect(paths[path]).toHaveLength(STEPS);
    const { cost } = paths[path][2];
    expect(cost).toBeGreaterThanOrEqual(900);
    expect(cost).toBeLessThanOrEqual(2500);
    const up: Up = path ? [1, 3] : [3, 1];
    const before = statsOf(kind, path ? [1, 2] : [2, 1]);
    const after = statsOf(kind, up);
    expect(after).not.toEqual(before);
    for (const n of Object.values(after)) expect(Number.isFinite(n)).toBe(true);
    // Among the others, in a mixed round late enough to have a bit of everything.
    const g = newGame(0);
    put(g, "rusty", [0, 3], [780, 200]);
    put(g, "goldie", [3, 0], [900, 260]);
    put(g, "dot", [3, 0], [900, 460]);
    const b = put(g, kind, up);
    g.round = 23;
    g.eggs = 1e6;
    sendRound(g);
    for (let i = 0; i < 40 * HZ; i++) {
      if (i % 60 === 0) for (const t of g.towers) useAbility(g, t.id);
      step(g);
      g.events.length = 0;
    }
    // JSON turns NaN and Infinity to null, so this finds one anywhere.
    expect(JSON.parse(JSON.stringify(g))).toEqual(g);
    expect(b.s).toHaveProperty("range");
  });
});

describe("what a third step does", () => {
  it("Goldie gives up her own eggs first, the same number each round", () => {
    const g = round();
    put(g, "goldie", [0, 3]);
    g.eggs = 20;
    for (let i = 0; i < 3; i++) bring(g, "bucket", 1e6);
    expect(g.eggs).toBe(18);
    expect(g.events.filter((e) => e.t === "spared")).toHaveLength(2);
  });

  it("Tom gets up once a round, and not twice", () => {
    const g = round();
    const tom = put(g, "tom", [0, 3]);
    tom.hp = -5;
    step(g);
    expect(tom.hp).toBe(tom.s.hp);
    tom.hp = 0;
    step(g);
    expect(g.towers).toHaveLength(0);
  });

  it("Pip does more the longer she keeps at one raider", () => {
    const g = round();
    const pip = put(g, "pip", [3, 0]);
    const bear = bring(g, "bruin", NEAR);
    run(g, 130);
    expect(pip.streak).toBe(8);
    const { hp } = bear;
    while (bear.hp === hp) step(g);
    expect(hp - bear.hp).toBe(pip.s.dmg + 8);
  });

  it("Henrietta throws at five raiders at once", () => {
    const g = round();
    for (let i = 0; i < 5; i++) bring(g, "badger", NEAR + 50 + i * 15);
    put(g, "henrietta", [0, 3]);
    run(g, 20);
    const shots = g.shots.filter((s) => s.kind === "egg");
    expect(shots).toHaveLength(5);
    expect(new Set(shots.map((s) => Math.atan2(s.vy, s.vx).toFixed(3))).size).toBe(5);
  });

  it("bees go on to the next raider", () => {
    const g = round();
    put(g, "clover", [3, 0]);
    const [a, b] = [bring(g, "badger", NEAR), bring(g, "badger", NEAR + 60)];
    Object.assign(a, { hp: 1, slow: 0.5, slowUntil: g.tick + 600, sting: 6, swarm: 1 });
    for (let i = 0; i < HZ && a.hp > 0; i++) step(g);
    expect(a.hp).toBeLessThanOrEqual(0);
    expect(b).toMatchObject({ sting: 6, swarm: 1 });
  });

  it("Duke's boot bounces twice, and reaches flyers only with the other rosette", () => {
    const g = round();
    const duke = put(g, "duke", [3, 0]);
    bring(g, "bruin", NEAR);
    for (let i = 0; i < 110; i++) step(g);
    expect(g.events.filter((e) => e.t === "land")).toHaveLength(3);
    g.raiders = [];
    const hawk = bring(g, "hawk", NEAR);
    run(g, 60);
    expect(hawk.hp).toBe(hawk.max);
    duke.up = [0, 2];
    expect(upgrade(g, duke.id, 1)).toBe(true);
    hawk.d = NEAR;
    run(g, 60);
    expect(hawk.hp).toBeLessThan(hawk.max);
  });
});

describe("tricks", () => {
  it("belong to every bird with rosettes, and rest for 25 to 60 seconds", () => {
    expect(Object.keys(ABILITIES).sort()).toEqual([...WITH_PATHS].sort());
    for (const kind of WITH_PATHS) {
      expect(ABILITIES[kind]!.rest).toBeGreaterThanOrEqual(25);
      expect(ABILITIES[kind]!.rest).toBeLessThanOrEqual(60);
    }
  });

  it.each(WITH_PATHS)("%s does hers, and then has to rest", (kind) => {
    const g = round();
    const b = put(g, kind, [2, 0]);
    bring(g, "wolf", kind === "puddles" ? NEAR + 150 : NEAR);
    g.events.length = 0;
    expect(useAbility(g, b.id)).toBe(true);
    expect(g.events.filter((e) => e.t === "trick")).toMatchObject([{ kind }]);
    expect(b.rest).toBe(ABILITIES[kind]!.rest * HZ);
    expect(useAbility(g, b.id)).toBe(false);
    g.raiders = [];
    run(g, b.rest - 1);
    expect(b.rest).toBe(1);
    expect(heldBack(g, b)).toBe("resting");
    step(g);
    expect(heldBack(g, b)).toBeNull();
  });

  it("are refused when not earned, between rounds, to the dizzy, and with nobody there", () => {
    const g = newGame(0);
    const b = put(g, "henrietta", [1, 1]);
    expect(heldBack(g, b)).toBe("unearned");
    upgrade(g, b.id, 1);
    expect(heldBack(g, b)).toBe("between");
    expect(useAbility(g, b.id)).toBe(false);
    sendRound(g);
    g.queue = [{ kind: "fox", at: 1e9, round: 1, lane: 0 }];
    expect(heldBack(g, b)).toBeNull();
    expect(useAbility(g, b.id)).toBe(false);
    expect(b.rest).toBe(0);
    bring(g, "fox", NEAR);
    b.stunUntil = g.tick + 10;
    expect(heldBack(g, b)).toBe("dizzy");
    expect(useAbility(g, b.id)).toBe(false);
    b.stunUntil = 0;
    expect(useAbility(g, b.id)).toBe(true);
    expect(useAbility(g, 999)).toBe(false);
  });

  it("neither rest nor run out between rounds", () => {
    const g = round();
    const b = put(g, "dot", [2, 0]);
    const r = bring(g, "fox", NEAR);
    useAbility(g, b.id);
    g.queue = [];
    r.hp = 0;
    step(g);
    expect(g.phase).toBe("build");
    const { rest, power } = b;
    expect(power).toBeGreaterThan(0);
    run(g, 600);
    expect(b).toMatchObject({ rest, power });
  });

  it("last as long as they should whatever is bought meanwhile, through a save, and no longer", () => {
    let g = round();
    const slow = statsOf("pip", [2, 0]).rate;
    put(g, "pip", [2, 0]);
    bring(g, "bruin", NEAR);
    useKind(g, "pip");
    expect(g.towers[0].s.rate).toBeCloseTo(slow * 2.5);
    put(g, "henrietta", [1, 0], [880, 420]);
    expect(g.towers[0].s.rate).toBeCloseTo(slow * 2.5);
    run(g, 100);
    g = revive(JSON.parse(JSON.stringify(g)));
    expect(g.towers[0].s.rate).toBeCloseTo(slow * 2.5);
    expect(g.towers[0].power).toBe(200);
    run(g, 200);
    expect(g.towers[0].s.rate).toBeCloseTo(slow);
    // And then she has to sit down.
    expect(heldBack(g, g.towers[0])).toBe("dizzy");
  });

  it("Dot's flare shows every mole and grounds every hawk, however far off", () => {
    const g = round();
    const b = put(g, "dot", [0, 2]);
    const [mole, hawk] = [bring(g, "mole", 1800), bring(g, "hawk", 1700)];
    expect([isUnder(g, mole), isFlying(g, hawk)]).toEqual([true, true]);
    useAbility(g, b.id);
    run(g, 2);
    expect([isUnder(g, mole), isFlying(g, hawk)]).toEqual([false, false]);
    run(g, 8 * HZ);
    expect([isUnder(g, mole), isFlying(g, hawk)]).toEqual([true, true]);
  });

  it("nothing hurts Tom or gets under him while he is dug in", () => {
    const g = round();
    const tom = put(g, "tom", [2, 0]);
    const mole = bring(g, "mole", tom.d - 20);
    const wolf = bring(g, "wolf", tom.d - 20);
    mole.hp = wolf.hp = 1e6;
    const { hp } = tom;
    expect(useAbility(g, tom.id)).toBe(true);
    run(g, 8 * HZ - 2);
    expect(tom.hp).toBe(hp);
    expect(mole.d).toBeLessThan(tom.d);
    run(g, 3 * HZ);
    expect(tom.hp).toBeLessThan(hp);
    expect(mole.d).toBeGreaterThan(tom.d);
  });

  it("Goldie's harvest pays double, and Ziggy pins even a boss for the full time", () => {
    const g = round();
    const goldie = put(g, "goldie", [2, 0]);
    const ziggy = put(g, "ziggy", [2, 0], [880, 300]);
    const bear = bring(g, "bruin", NEAR);
    const fox = bring(g, "fox", 1500);
    useAbility(g, goldie.id);
    expect(useAbility(g, ziggy.id)).toBe(true);
    const { d } = bear;
    fox.slowUntil = 1e9;
    fox.sting = 100;
    const { corn } = g;
    goldie.left = 0;
    run(g, 61);
    expect(g.corn).toBe(corn + 8);
    run(g, 200);
    expect(bear.d).toBe(d);
  });

  it("Rusty's third step halves the rest of those about him", () => {
    const g = round();
    put(g, "rusty", [0, 3], [780, 200]);
    const b = put(g, "henrietta", [2, 0]);
    bring(g, "fox", NEAR);
    useAbility(g, b.id);
    run(g, 100);
    expect(b.rest).toBe(40 * HZ - 200);
  });

  it("the button uses the bird with the most to do, and says how many are left", () => {
    const g = round();
    const far = put(g, "henrietta", [2, 0], [300, 300]);
    const near = put(g, "henrietta", [2, 0]);
    put(g, "henrietta", [1, 0], [880, 420]);
    expect(tricksIn(g)).toMatchObject([{ kind: "henrietta", ready: 2, wait: 0 }]);
    bring(g, "fox", NEAR);
    expect(useKind(g, "henrietta")).toBe(true);
    expect([far.rest, near.rest]).toEqual([0, 40 * HZ]);
    expect(tricksIn(g)[0].ready).toBe(1);
    expect(useKind(g, "henrietta")).toBe(false);
    far.rest = 90;
    expect(tricksIn(g)[0]).toMatchObject({ ready: 0, wait: 2 });
  });
});

it("carries on with a game written down before there were tricks", () => {
  const g = newGame(0);
  put(g, "henrietta", [2, 0]);
  sendRound(g);
  run(g, 200);
  const old = JSON.parse(JSON.stringify(g));
  for (const b of old.towers) for (const key of ["rest", "power", "mark", "streak", "used"]) delete b[key];
  for (const r of old.raiders) for (const key of ["spookUntil", "swarm"]) delete r[key];
  for (const shot of old.shots) for (const key of ["apart", "focus", "gather", "fresh", "spook", "swarm", "high", "guard", "lives", "feed", "brisk", "haste"]) delete shot.s[key];
  expect(old.raiders.length).toBeGreaterThan(0);
  expect(revive(old)).toEqual({ ...g, events: [] });
});
