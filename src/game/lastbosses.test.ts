import { describe, expect, it } from "vitest";
import type { Bird, Game, Raider, RaiderId } from "./types";
import { BUILDS, HOLDS, isBuilding } from "./beaver";
import { APPLE_STUN, PAWS, RUSH, RUSH_EVERY, SHAKEN, SHOWER, treeFor } from "./boar";
import { shove } from "./blows";
import { brazierSpot, putBrazier } from "./braziers";
import { step } from "./engine";
import { BRAZIER, stretchesOf, underfoot } from "./frost";
import { RAIDERS } from "./raiders";
import { revive } from "./revive";
import { atRisk, damNext, isRaining, isUp, isWading, onBank, wadeShare } from "./river";
import { HZ, headsIn, kindsIn } from "./rounds";
import { firstRound, warnings } from "./scout";
import { FREEZES, HOWLS, wake } from "./whitewolf";
import { canSee } from "./trees";
import { useAbility } from "./tricks";
import { ROUNDS, YARDS, pathOf, pathsOf, pointAt } from "./yards";
import { bring, copy, put, rich, round, run, saved, until } from "./testing";
import { spotFor } from "./birds";
import { newGame } from "./fresh";

const yard = (name: string) => YARDS.findIndex((one) => one.name === name);
const ORCHARD = yard("Old Orchard");
const FORD = yard("The Ford");
const WINTER = yard("Winter Yard");
const HOMES: readonly (readonly [RaiderId, number])[] = [
  ["boar", ORCHARD],
  ["beaver", FORD],
  ["whitewolf", WINTER],
];
const TOUGH = { hp: 1e6 };

/** The first place that will have a hen, of those that will do. */
function placeFor(g: Game, will: (x: number, y: number) => boolean): { x: number; y: number } {
  for (let y = 120; y < 700; y += 8) for (let x = 90; x < 930; x += 8) if (will(x, y) && spotFor(g, "henrietta", x, y).ok) return { x, y };
  throw new Error("Nowhere like that");
}

describe("the last bosses", () => {
  it("come last in their own yards and nowhere else, with the scout ahead of them", () => {
    for (const [kind, home] of HOMES) {
      YARDS.forEach((_, map) => expect(firstRound(kind, map)).toBe(map === home ? ROUNDS : undefined));
      expect(firstRound("bruin", home)).toBeUndefined();
      const g = newGame(home);
      g.round = ROUNDS - 1;
      expect(warnings(g, [], new Set()).find((w) => w.kind === kind)).toMatchObject({ next: true });
      g.round = ROUNDS - 3;
      expect(warnings(g, [], new Set()).find((w) => w.kind === kind)).toMatchObject({ next: false });
    }
  });

  it("are as tough as Bruin, and there are more of them as the endless rounds go on", () => {
    for (const [kind, home] of HOMES) {
      expect(RAIDERS[kind]).toMatchObject({ hp: RAIDERS.bruin.hp, eggs: RAIDERS.bruin.eggs, boss: true });
      const many = Array.from({ length: 40 }, (_, i) => headsIn(home, ROUNDS + i).find(([one]) => one === kind)?.[1] ?? 0);
      expect(Math.max(...many)).toBeGreaterThan(1);
    }
  });

  it("each do their trick with another of them about, and get to the coop", () => {
    for (const [kind, home] of HOMES) {
      const g = round(rich(home, { eggs: 1000 }));
      const [a, b] = [bring(g, kind, 60, TOUGH), bring(g, kind, 160, TOUGH)];
      const far = [a.id, b.id];
      const seen = until(g, (now) => !now.raiders.some((r) => far.includes(r.id)), HZ * 400);
      const trick = ({ boar: "shed", beaver: "dam", whitewolf: "freeze" } as Record<string, string>)[kind];
      expect(seen.filter((e) => e.t === trick).length).toBeGreaterThan(kind === "beaver" ? 0 : 1);
      expect(g.eggs).toBeLessThan(1000);
    }
  });

  it("load from a save made before there were any", () => {
    for (const [kind, home] of HOMES) {
      const g = round(rich(home));
      bring(g, kind, 200, TOUGH);
      const old = copy(g) as unknown as Record<string, unknown> & { raiders: Record<string, unknown>[] };
      delete old.dam;
      delete old.glaze;
      for (const r of old.raiders) {
        delete r.goal;
        delete r.astray;
      }
      const now = revive(old as unknown as Game);
      expect(now).toMatchObject({ dam: 0, glaze: [] });
      expect(now.raiders[0]).toMatchObject({ goal: -1, astray: 0 });
      run(now, 600);
      expect(Number.isFinite(now.raiders[0].x)).toBe(true);
    }
  });

  it("can be saved at any point in a trick and go on just the same", () => {
    for (const [kind, home] of HOMES) {
      const g = round(rich(home));
      bring(g, "fox", 20, TOUGH);
      const r = bring(g, kind, home === FORD ? toBank() : 150, TOUGH);
      r.wait = 0;
      for (let i = 0; i < 8; i++) {
        run(g, 25);
        const other = saved(g);
        g.events = [];
        other.events = [];
        run(g, 200);
        run(other, 200);
        expect(copy(other)).toEqual(copy(g));
      }
    }
  });
});

/** Somewhere along the path that a boar would go for a tree from. */
function byTree(g: Game): number {
  const path = pathOf(ORCHARD, 0);
  for (let d = 120; d < path.length; d += 10) if (treeFor(g, pointAt(path, d)) >= 0) return d;
  throw new Error("No trees");
}

const isOnPath = (r: Raider): boolean => {
  const { x, y } = pointAt(pathOf(ORCHARD, r.lane), r.d);
  return Math.hypot(r.x - x, r.y - y) < 1e-6;
};

describe("the wild boar", () => {
  function charging(): { g: Game; r: Raider } {
    const g = round(rich(ORCHARD));
    const r = bring(g, "boar", byTree(g), TOUGH);
    r.wait = 0;
    until(g, () => r.windup > 0, 60);
    return { g, r };
  }

  it("paws the ground, then runs at the nearest tree, and the apples stun whoever is near it", () => {
    const { g, r } = charging();
    const t = YARDS[ORCHARD].trees![r.goal];
    const near = put(g, "henrietta", ...at(placeFor(g, (x, y) => Math.hypot(x - t.x, y - t.y) < SHOWER - 5)));
    const off = put(g, "henrietta", ...at(placeFor(g, (x, y) => Math.hypot(x - t.x, y - t.y) > SHOWER + 5)));
    const d = r.d;
    const seen = until(g, () => r.astray === 1, PAWS + RUSH + 2);
    expect(seen).toContainEqual({ t: "shed", x: t.x, y: t.y, r: SHOWER });
    expect(near.stunUntil).toBeGreaterThan(g.tick + APPLE_STUN - 5);
    expect(off.stunUntil).toBeLessThanOrEqual(g.tick);
    expect(Math.hypot(r.x - t.x, r.y - t.y)).toBeLessThan(70);
    // And back to where he left the path.
    until(g, () => r.goal < 0, 2 * HZ);
    expect(r.d).toBeCloseTo(d, 0);
    expect(isOnPath(r)).toBe(true);
    expect(r.wait).toBeGreaterThan(RUSH_EVERY - 5 * HZ);
  });

  it("is knocked out of it by a stun, and has to begin again", () => {
    const { g, r } = charging();
    run(g, 20);
    r.stunUntil = g.tick + 30;
    const seen = run(g, 40);
    expect(r).toMatchObject({ windup: 0, dash: 0, goal: -1, astray: 0 });
    expect(r.wait).toBeGreaterThan(SHAKEN - 60);
    expect(seen.some((e) => e.t === "shed")).toBe(false);
  });

  it("trots back if he is stopped halfway there", () => {
    const { g, r } = charging();
    until(g, () => r.dash > 0 && r.dash < 8, PAWS + RUSH);
    r.stunUntil = g.tick + 60;
    run(g, 30);
    // He stays where he was stopped until his head clears.
    expect(r.astray).toBeGreaterThan(0.5);
    const seen = until(g, () => r.goal < 0, 3 * HZ);
    expect(seen.some((e) => e.t === "shed")).toBe(false);
    expect(isOnPath(r)).toBe(true);
  });

  it("can still be pushed back, and be hit where he is", () => {
    const { g, r } = charging();
    const d = r.d;
    shove(g, r, 40);
    expect(r.d).toBeLessThan(d);
    until(g, () => r.astray > 0.9, PAWS + RUSH);
    const hen = put(g, "ziggy", ...at(placeFor(g, (x, y) => Math.hypot(x - r.x, y - r.y) < 110 && Math.hypot(x - r.x, y - r.y) > 60)));
    hen.stunUntil = 0;
    const hp = r.hp;
    run(g, 60, () => (hen.stunUntil = 0));
    expect(r.hp).toBeLessThan(hp);
  });

  it("is stopped by Tom, bites him, and still runs at the tree", () => {
    const { g, r } = charging();
    const path = pathOf(ORCHARD, r.lane);
    const tom = put(g, "tom", ...at(pointAt(path, r.d + 40)));
    tom.hp = 1e6;
    until(g, () => r.goal < 0, 10 * HZ);
    const hp = tom.hp;
    r.wait = 1e6;
    run(g, 6 * HZ);
    expect(r.d).toBeLessThan(tom.d);
    expect(tom.hp).toBeLessThan(hp);
  });
});

const at = ({ x, y }: { x: number; y: number }): [number, number] => [x, y];

/** Just short of the river. */
function toBank(): number {
  let d = 0;
  while (!isWading(FORD, { lane: 0, d })) d += 4;
  return d - 60;
}

describe("the beaver", () => {
  function building(): { g: Game; r: Raider } {
    const g = round(rich(FORD));
    const r = bring(g, "beaver", toBank(), TOUGH);
    until(g, () => isBuilding(g), 20 * HZ);
    return { g, r };
  }

  it("stops short of the water, and brings the river up as the rain does, without the rain", () => {
    const { g, r } = building();
    expect(isUp(g)).toBe(false);
    const d = r.d;
    const seen = until(g, isUp, BUILDS + 2);
    expect(seen.some((e) => e.t === "dam")).toBe(true);
    expect(seen.some((e) => e.t === "rain")).toBe(false);
    expect(r.d).toBeCloseTo(d, -1);
    expect(isRaining(g)).toBe(false);
    run(g, HOLDS - 5);
    expect(isUp(g)).toBe(true);
    run(g, 10);
    expect(isUp(g)).toBe(false);
  });

  it("slows a hen on the bank and a fox in the water, but not herself", () => {
    const { g, r } = building();
    const wet = put(g, "henrietta", ...at(placeFor(g, (x, y) => onBank(FORD, { kind: "henrietta", x, y } as Bird))));
    expect(atRisk(g)).not.toContain(wet);
    const fox = bring(g, "fox", toBank() + 80, TOUGH);
    step(g);
    const dry = fox.v;
    until(g, isUp, BUILDS + 2);
    step(g);
    expect(fox.v).toBeLessThan(dry);
    expect(wadeShare(FORD, { ...r, d: toBank() + 80 })).toBe(1);
  });

  it("is only held up by a stun, and sees no need to build in the rain", () => {
    const { g, r } = building();
    r.stunUntil = g.tick + 60;
    run(g, 60);
    expect(isBuilding(g)).toBe(true);
    until(g, isUp, BUILDS + 2);
    const wet = rich(FORD);
    wet.round = wet.sent = 3;
    round(wet);
    expect(isRaining(wet)).toBe(true);
    bring(wet, "beaver", toBank(), TOUGH);
    expect(run(wet, 10 * HZ).some((e) => e.t === "gnaw")).toBe(false);
  });

  it("is told of between rounds, so that the bank can be cleared", () => {
    const g = rich(FORD);
    const hen = put(g, "henrietta", ...at(placeFor(g, (x, y) => onBank(FORD, { kind: "henrietta", x, y } as Bird))));
    g.round = g.sent = ROUNDS - 1;
    expect(kindsIn(FORD, ROUNDS)).toContain("beaver");
    expect(damNext(g)).toBe(true);
    expect(atRisk(g)).toEqual([hen]);
    for (const [map] of YARDS.entries()) if (map !== FORD) expect(damNext({ ...g, map })).toBe(false);
  });
});

describe("the white wolf", () => {
  /** Plain path behind him, with nothing on it. */
  const START = (() => {
    for (let lane = 0; lane < pathsOf(WINTER).length; lane++)
      for (let d = 300; d < pathOf(WINTER, lane).length - 100; d += 10) {
        const plain = [40, 60, 80].every((back) => underfoot(newGame(WINTER), lane, d - back) === null);
        if (plain && lane === 0) return d;
      }
    throw new Error("Ice everywhere");
  })();
  function howling(): { g: Game; r: Raider; fox: Raider } {
    const g = round(rich(WINTER));
    const fox = bring(g, "fox", START - 300, TOUGH);
    const r = bring(g, "whitewolf", START, TOUGH);
    r.wait = 0;
    until(g, () => r.windup > 0, 40);
    return { g, r, fox };
  }

  it("howls, and the path behind him is ice for a while", () => {
    const { g, r } = howling();
    const back = r.d - 60;
    expect(underfoot(g, 0, back)).toBeNull();
    expect(stretchesOf(g)).toEqual([]);
    const seen = until(g, () => g.glaze.length > 0, HOWLS + 2);
    expect(seen.some((e) => e.t === "freeze")).toBe(true);
    expect(g.glaze[0].to).toBeCloseTo(wake(r).to, -1);
    expect(g.glaze[0].from).toBeCloseTo(wake(r).from, -1);
    expect(underfoot(g, 0, back)).toBe("ice");
    expect(underfoot(g, 0, r.d + 30)).toBe(underfoot({ ...g, glaze: [] }, 0, r.d + 30));
    expect(stretchesOf(g).length).toBeGreaterThan(0);
    r.wait = 1e6;
    run(g, FREEZES + 1);
    expect(underfoot(g, 0, back)).toBeNull();
    expect(stretchesOf(g)).toEqual([]);
  });

  it("has whoever follows him slide, until a brazier melts it", () => {
    const { g, r, fox } = howling();
    until(g, () => g.glaze.length > 0, HOWLS + 2);
    r.wait = 1e6;
    fox.d = r.d - 60;
    const was = fox.d;
    step(g);
    const slid = fox.v;
    expect(slid).toBeGreaterThan((RAIDERS.fox.speed / HZ) * 1.3);
    const { x, y } = pointAt(pathOf(WINTER, 0), was);
    let lit = false;
    for (let a = 0; a < 6.3 && !lit; a += 0.3)
      for (let far = 45; far < BRAZIER.reach && !lit; far += 8) {
        const spot = brazierSpot(g, x + Math.cos(a) * far, y + Math.sin(a) * far);
        lit = spot.ok && !!putBrazier(g, spot.x, spot.y);
      }
    expect(lit).toBe(true);
    fox.d = was;
    step(g);
    expect(underfoot(g, 0, was)).toBe("slush");
    expect(fox.v).toBeLessThan(slid);
    expect(stretchesOf(g).some((m) => m.slush)).toBe(true);
  });

  it("does not howl alone, and is shut up by a stun", () => {
    const g = round(rich(WINTER));
    const r = bring(g, "whitewolf", START, TOUGH);
    r.wait = 0;
    expect(run(g, 5 * HZ).some((e) => e.t === "howl")).toBe(false);
    const { g: h, r: loud } = howling();
    loud.stunUntil = h.tick + 20;
    run(h, HOWLS + 10);
    expect(h.glaze).toEqual([]);
  });

});

describe("Ziggy's pin", () => {
  it("puts a stop to any of them, and the beaver goes back to work after it", () => {
    for (const [kind, home] of HOMES) {
      const g = round(rich(home));
      if (home === WINTER) bring(g, "fox", 200, { hp: 1000 });
      const r = bring(g, kind, home === FORD ? toBank() : home === ORCHARD ? byTree(g) : 500, TOUGH);
      const ziggy = put(g, "ziggy", ...at(placeFor(g, (x, y) => canSee(home, { kind: "ziggy", x, y, out: null }, r) && Math.hypot(x - r.x, y - r.y) > 150)), [2, 0]);
      r.wait = 0;
      until(g, () => r.windup > 0, 20 * HZ);
      expect(useAbility(g, ziggy.id)).toBe(true);
      expect(r.windup).toBe(0);
      const seen = run(g, 4 * HZ);
      expect(seen.some((e) => e.t === "shed" || e.t === "dam" || e.t === "freeze")).toBe(false);
      if (kind === "beaver") until(g, () => isBuilding(g), 2 * HZ);
    }
  });
});
