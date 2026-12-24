import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game, Raider, RaiderId, Up } from "./types";
import { ABILITIES } from "./abilities";
import { place, sell, sellPrice, setAim, spotFor, upgrade } from "./birds";
import { sendRound, step } from "./engine";
import { FLOCK, FLOCK_ORDER } from "./flock";
import { newGame } from "./fresh";
import { inDark } from "./ground";
import { reekOn } from "./mischief";
import { RAIDERS } from "./raiders";
import { revive } from "./revive";
import { HZ } from "./rounds";
import { warnings } from "./scout";
import { feetOf, isFlying, isUnder } from "./state";
import { useAbility } from "./tricks";
import { pathOf } from "./yards";

// The two who go to the raiders: Mabel the goose, on foot, and Olive the owl, from the air.

/** By the first straight down in Long Meadow. */
const SPOT = [790, 330] as const;
/** Level with that, along the path. */
const LEVEL = 380;

function put(g: Game, kind: FlockId, up: Up = [0, 0], [x, y]: readonly [number, number] = SPOT): Bird {
  g.corn = 1e6;
  const b = place(g, kind, x, y)!;
  expect(b).not.toBeNull();
  for (const path of [0, 1]) for (let i = 0; i < up[path]; i++) expect(upgrade(g, b.id, path)).toBe(true);
  return b;
}
/** A round with nobody in it yet, and somebody who never turns up so that it does not end. */
function round(map = 0): Game {
  const g = newGame(map);
  sendRound(g);
  g.queue = [{ kind: "fox", at: 1e9, round: 1, lane: 0 }];
  return g;
}
function bring(g: Game, kind: RaiderId, d: number, { hp = 0, lane = 0 } = {}): Raider {
  const had = new Set(g.raiders.map((r) => r.id));
  g.queue.unshift({ kind, at: g.tick, round: 1, lane });
  step(g);
  const r = g.raiders.find((one) => !had.has(one.id))!;
  r.d = d;
  if (hp) r.hp = r.max = hp;
  return r;
}
const run = (g: Game, ticks: number, each?: () => void) => {
  for (let i = 0; i < ticks; i++) {
    step(g);
    each?.();
  }
};

it("stand at the end of the shop, with rosettes and a trick each", () => {
  expect(FLOCK_ORDER.slice(-2)).toEqual(["goose", "owl"]);
  for (const kind of ["goose", "owl"] as const) {
    expect(ABILITIES[kind]).toBeDefined();
    for (const steps of FLOCK[kind].paths!) {
      expect(steps).toHaveLength(3);
      expect(steps[2].cost).toBeGreaterThanOrEqual(900);
      expect(steps[2].cost).toBeLessThanOrEqual(2400);
    }
  }
});

describe("Mabel", () => {
  it("runs out, holds a raider where it stands, sees it off and goes home", () => {
    const g = round();
    const b = put(g, "goose");
    const badger = bring(g, "badger", LEVEL);
    run(g, 90);
    expect(b.out).toMatchObject({ prey: badger.id, held: true });
    const { d } = badger;
    run(g, 60);
    expect(badger.d).toBe(d);
    expect(badger.hp).toBeLessThan(badger.max);
    run(g, 60 * 12);
    expect(g.raiders).toHaveLength(0);
    expect(b).toMatchObject({ tally: 1, x: SPOT[0], y: SPOT[1], out: null });
  });

  it("holds one, and the rest go by", () => {
    const g = round();
    put(g, "goose");
    const held = bring(g, "badger", LEVEL + 20, { hp: 900 });
    const other = bring(g, "badger", LEVEL, { hp: 900 });
    run(g, 60 * 5);
    expect(other.d).toBeGreaterThan(held.d + 60);
  });

  it("only slows a boss, and stops him dead when she sees red", () => {
    const moved = (up: Up, red: boolean, goose = true) => {
      const g = round();
      const b = goose ? put(g, "goose", up) : null;
      const boss = bring(g, "bruin", LEVEL - 40, { hp: 1e6 });
      boss.wait = 1e6;
      run(g, 90);
      if (red) expect(useAbility(g, b!.id)).toBe(true);
      const from = boss.d;
      run(g, 60);
      return boss.d - from;
    };
    const free = moved([0, 0], false, false);
    expect(moved([0, 0], false)).toBeCloseTo(free * 0.65, 3);
    expect(moved([2, 0], false)).toBeCloseTo(free * 0.4, 3);
    expect(moved([2, 0], true)).toBe(0);
  });

  it("lets a running Reynard go", () => {
    const g = round();
    put(g, "goose");
    const fox = bring(g, "reynard", LEVEL - 40, { hp: 1e6 });
    run(g, 80);
    fox.dash = 30;
    const { d } = fox;
    run(g, 20);
    expect(fox.d - d).toBeCloseTo((RAIDERS.reynard.speed * 4 * 20) / HZ, 0);
  });

  it("gives up on one who gets too far from her nest", () => {
    const g = round();
    const b = put(g, "goose");
    const boss = bring(g, "bruin", LEVEL, { hp: 1e6 });
    boss.wait = 1e6;
    let furthest = 0;
    run(g, 60 * 40, () => (furthest = Math.max(furthest, Math.hypot(feetOf(b).x - b.x, feetOf(b).y - b.y))));
    expect(boss.d).toBeGreaterThan(LEVEL + 250);
    expect(furthest).toBeLessThan(b.s.range * 1.3 + 50);
    expect(b.out).toBeNull();
  });

  it("leaves alone what flies, what is underground and what is still in the hedge", () => {
    const g = round();
    const b = put(g, "goose", [0, 0], [930, 215]);
    bring(g, "hawk", LEVEL);
    bring(g, "mole", LEVEL);
    bring(g, "badger", 0);
    run(g, 20);
    expect(b.out).toBeNull();
  });

  it("goes for a mole in Dot's light, and keeps it up once she has it", () => {
    const g = round();
    put(g, "goose");
    const dot = put(g, "dot", [0, 0], [900, 330]);
    const mole = bring(g, "mole", LEVEL, { hp: 900 });
    run(g, 60);
    sell(g, dot.id);
    run(g, 120);
    expect(isUnder(g, mole)).toBe(false);
    expect(g.towers[0].out).toMatchObject({ prey: mole.id, held: true });
  });

  it("stops a thief on its way back with an egg", () => {
    const g = round();
    put(g, "goose");
    const stoat = bring(g, "stoat", LEVEL + 90, { hp: 20 });
    stoat.loot = 1;
    g.eggs = 19;
    run(g, 60 * 14);
    expect(g).toMatchObject({ eggs: 20, eggsLost: 0, seenOff: 1 });
  });

  it("lets go while she is dizzy, and where she stands is what a bear can reach", () => {
    const g = round();
    const b = put(g, "goose");
    const badger = bring(g, "badger", LEVEL, { hp: 900 });
    run(g, 90);
    const { d } = badger;
    b.stunUntil = g.tick + 60;
    run(g, 50);
    expect(badger.d).toBeGreaterThan(d + 20);
    run(g, 120);
    expect(b.out!.held).toBe(true);
    // Her nest is out of the smell, and she is in it.
    const skunk = bring(g, "skunk", badger.d + 90);
    step(g);
    expect(Math.hypot(skunk.x - b.x, skunk.y - b.y)).toBeGreaterThan(RAIDERS.skunk.reek!.reach);
    expect(reekOn(g, b)).toBeGreaterThan(0);
  });

  it("keeps her place while she is out, and can be sold from anywhere", () => {
    const g = round();
    const b = put(g, "goose", [2, 0]);
    const badger = bring(g, "badger", LEVEL, { hp: 900 });
    run(g, 90);
    expect(spotFor(g, "henrietta", SPOT[0], SPOT[1]).ok).toBe(false);
    const corn = g.corn;
    const price = sellPrice(b);
    expect(sell(g, b.id)).toBe(true);
    expect(g.corn).toBe(corn + price);
    const { d } = badger;
    run(g, 60);
    expect(badger.d).toBeGreaterThan(d + 25);
    expect(spotFor(g, "henrietta", SPOT[0], SPOT[1]).ok).toBe(true);
  });

  it("is saved out on the path, and carries on from there", () => {
    const g = round();
    put(g, "goose", [0, 3]);
    for (const d of [LEVEL, LEVEL - 20, LEVEL - 40]) bring(g, "badger", d, { hp: 300 });
    run(g, 120);
    expect(g.towers[0].out!.held).toBe(true);
    g.events = [];
    const kept: Game = JSON.parse(JSON.stringify(g));
    expect(kept).toEqual(g);
    const again = revive(kept);
    run(g, 600);
    run(again, 600);
    expect(again.raiders).toEqual(g.raiders);
    expect(again.towers).toEqual(g.towers);
  });

  it("is at home in a game from before there was anywhere else to be", () => {
    const g = newGame(0);
    put(g, "henrietta");
    const old = JSON.parse(JSON.stringify(g));
    for (const b of old.towers) {
      delete b.out;
      for (const k of ["grip", "haul", "brood", "calls", "daunt"]) delete b.s[k];
    }
    const now = revive(old);
    expect(now.towers[0].out).toBeNull();
    expect(now.towers[0].s.brood).toBe(0);
    sendRound(now);
    run(now, 600);
  });

  it("minds both paths where there are two", () => {
    for (const lane of [0, 1]) {
      const g = round(3);
      const b = put(g, "goose", [0, 1], [560, 397]);
      const { d } = nearest(3, lane, b);
      const badger = bring(g, "badger", d, { hp: 900, lane });
      run(g, 90);
      expect(b.out).toMatchObject({ prey: badger.id, held: true });
    }
  });

  it("does not go for one another goose has, if there is somebody else", () => {
    const g = round();
    const a = put(g, "goose");
    const b = put(g, "goose", [0, 0], [900, 330]);
    bring(g, "badger", LEVEL, { hp: 900 });
    run(g, 60);
    bring(g, "badger", LEVEL - 40, { hp: 900 });
    b.out = null;
    run(g, 90);
    expect(a.out!.prey).not.toBe(b.out!.prey);
  });

  it("hauls them back up the path with the last red step, but never past her range", () => {
    const g = round();
    const b = put(g, "goose", [3, 0]);
    const badger = bring(g, "badger", LEVEL + 40, { hp: 1e5 });
    run(g, 90);
    const { d } = badger;
    run(g, 60);
    expect(badger.d).toBeLessThan(d - 15);
    run(g, 60 * 30);
    expect(b.out!.held).toBe(true);
    expect(Math.hypot(badger.x - b.x, badger.y - b.y)).toBeLessThan(b.s.range + 5);
  });

  it("brings goslings with the last blue step, who hold one each", () => {
    const g = round();
    const b = put(g, "goose", [0, 3]);
    const all = [0, 25, 50, 75].map((back) => bring(g, "badger", LEVEL + 30 - back, { hp: 900 }));
    run(g, 150);
    const before = all.map((r) => r.d);
    run(g, 30);
    expect(all.filter((r, i) => r.d === before[i])).toHaveLength(3);
    expect(b.out!.brood.every((one) => one.prey > 0)).toBe(true);
  });

  it("takes them first, last, strongest or closest", () => {
    const pick = (aim: "first" | "last" | "strong" | "close") => {
      const g = round();
      const b = put(g, "goose");
      setAim(g, b.id, aim);
      const near = bring(g, "fox", LEVEL - 20);
      const last = bring(g, "fox", LEVEL - 100);
      const first = bring(g, "fox", LEVEL + 70);
      const strong = bring(g, "wolf", LEVEL - 60);
      b.out = null;
      step(g);
      return new Map([[near.id, "close"], [last.id, "last"], [first.id, "first"], [strong.id, "strong"]]).get(b.out!.prey);
    };
    // She is quick off the mark, and they come in one at a time, so she is sent home before she picks.
    for (const aim of ["first", "last", "strong", "close"] as const) expect(pick(aim)).toBe(aim);
  });
});

describe("Olive", () => {
  it("swoops on one raider, hits it once and flies back to her post", () => {
    const g = round();
    const b = put(g, "owl");
    const badger = bring(g, "badger", LEVEL, { hp: 900 });
    let away = 0;
    run(g, 100, () => (away += b.out ? 1 : 0));
    expect(badger.hp).toBe(900 - b.s.dmg);
    expect(away).toBeGreaterThan(10);
    expect(b.out).toBeNull();
    expect(b).toMatchObject({ x: SPOT[0], y: SPOT[1] });
  });

  it("hits what flies hardest, and the dark is nothing to her", () => {
    const g = round();
    const b = put(g, "owl");
    const hawk = bring(g, "hawk", LEVEL, { hp: 900 });
    run(g, 90);
    expect(hawk.hp).toBe(900 - b.s.dmg * 2);
    const night = round(2);
    expect(inDark(night, put(night, "owl", [0, 0], [600, 300]))).toBe(false);
    expect(inDark(night, put(night, "goose", [0, 0], [300, 300]))).toBe(true);
  });

  it("goes for somebody else if hers has gone, and has not used up her turn if there is nobody", () => {
    const g = round();
    const b = put(g, "owl");
    const fox = bring(g, "fox", LEVEL + 100);
    run(g, 60, () => b.out && (fox.hp = 0));
    run(g, 60);
    expect(b.out).toBeNull();
    expect(b.cd).toBe(0);
  });

  it("carries them back up the path, and has the last word with the last red step", () => {
    const g = round();
    put(g, "owl", [2, 0]);
    const badger = bring(g, "badger", LEVEL, { hp: 900 });
    let back = 0;
    let was = badger.d;
    run(g, 60, () => ((back = Math.max(back, was - badger.d)), (was = badger.d)));
    expect(back).toBeGreaterThan(50);
    const h = round();
    const b = put(h, "owl", [3, 0]);
    bring(h, "badger", LEVEL, { hp: b.s.dmg * 1.9 });
    const boss = bring(h, "reynard", LEVEL, { hp: b.s.dmg * 1.9 });
    run(h, 45);
    expect(h.raiders).toEqual([boss]);
    expect(b.tally).toBe(1);
  });

  it("calls on more than one with the blue steps, and grounds what flies", () => {
    for (const [up, hits] of [
      [[0, 2], 2],
      [[0, 3], 4],
    ] as [Up, number][]) {
      const g = round();
      const b = put(g, "owl", up);
      const hawks = [0, 20, 40, 60, 80, 100].map((back) => bring(g, "hawk", LEVEL - back, { hp: 900 }));
      b.cd = 0;
      for (const r of hawks) r.hp = 900;
      b.out = null;
      run(g, 70);
      expect(hawks.filter((r) => r.hp < 900)).toHaveLength(hits);
      expect(hawks.some((r) => !isFlying(g, r))).toBe(hits === 4);
    }
  });

  it("comes down on her post when she is stunned in the air, and stays there", () => {
    const g = round();
    const b = put(g, "owl");
    bring(g, "badger", LEVEL, { hp: 900 });
    run(g, 22);
    expect(b.out).not.toBeNull();
    b.stunUntil = g.tick + 240;
    run(g, 200);
    expect(b.out).toBeNull();
  });

  it("flies the whole path on her night flight, and hits everybody on it once", () => {
    for (const lane of [0, 1]) {
      const g = round(3);
      const b = put(g, "owl", [2, 0], [560, 397]);
      const far = pathOf(3, lane).length;
      const all = [far - 200, 1000, 700, 400].map((d) => bring(g, "badger", d, { hp: 5000, lane }));
      const mole = bring(g, "mole", 900, { hp: 5000, lane });
      b.out = null;
      b.cd = 1e6;
      for (const r of all) r.hp = 5000;
      expect(useAbility(g, b.id)).toBe(true);
      run(g, 60 * 7);
      expect(all.map((r) => r.hp)).toEqual(all.map(() => 5000 - b.s.dmg));
      expect(mole.hp).toBe(5000);
      expect(b.out).toBeNull();
    }
  });

  it("has nothing to fly for in an empty yard", () => {
    const g = round();
    const b = put(g, "owl", [2, 0]);
    expect(useAbility(g, b.id)).toBe(false);
    expect(b.rest).toBe(0);
  });

  it("is saved in the air", () => {
    const g = round();
    put(g, "owl", [0, 2]);
    for (const d of [LEVEL, LEVEL - 40]) bring(g, "wolf", d, { hp: 900 });
    run(g, 20);
    expect(g.towers[0].out).not.toBeNull();
    const again = revive(JSON.parse(JSON.stringify(g)));
    run(g, 500);
    run(again, 500);
    expect(again.raiders).toEqual(g.raiders);
  });
});

it("hold the first rounds of the first yard on what there is to start with", () => {
  const g = newGame(0);
  place(g, "goose", ...SPOT);
  for (let round = 1; round <= 3; round++) {
    expect(sendRound(g)).toBe(true);
    for (let i = 0; i < 60 * 90 && g.phase === "wave"; i++) step(g);
    expect(g.phase).toBe("build");
    if (round === 1) place(g, "henrietta", 900, 330);
  }
  expect(g.eggs).toBeGreaterThan(17);
});

it("are asked for when they are the ones to have", () => {
  const g = newGame(0);
  const asked = new Map<string, FlockId[]>();
  for (g.round = 0; g.round < 30; g.round++) for (const w of warnings(g, [], new Set())) asked.set(w.kind, w.bring.map((b) => b.kind));
  expect(asked.get("hawk")).toContain("owl");
  expect(asked.get("stoat")).toContain("goose");
  expect(asked.get("magpie")).toEqual(["dot"]);
});

/** How far along a path the nearest place on it is to a bird. */
function nearest(map: number, lane: number, b: Bird): { d: number } {
  const path = pathOf(map, lane);
  let best = 0;
  for (let i = 0; i < path.n; i++) if (Math.hypot(path.xs[i] - b.x, path.ys[i] - b.y) < Math.hypot(path.xs[best] - b.x, path.ys[best] - b.y)) best = i;
  return { d: best * 4 };
}
