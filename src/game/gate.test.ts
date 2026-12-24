import { describe, expect, it } from "vitest";
import type { Game, Raider, RaiderId } from "./types";
import { spotFor } from "./birds";
import { PAWS_AT, isCharging } from "./billhook";
import { sendEarly, sendRound, step } from "./engine";
import { LONG, SHORT, between, forkOf, isAlong, waysIn } from "./fork";
import { newGame } from "./fresh";
import { HOLDS, JAMMED, MENDS, RESTS, butt, freshGate, swing, whyNotSwing } from "./gate";
import { mudShare } from "./ground";
import { RAIDERS } from "./raiders";
import { HZ, kindsIn } from "./rounds";
import { firstRound } from "./scout";
import { progress } from "./state";
import { useAbility } from "./tricks";
import { PATH_HALF, ROUNDS, YARDS, nearestOn, pathOf, pathsOf, pointAt } from "./yards";
import { bring, copy, put, rich, round, run, saved, until } from "./testing";

const MAP = YARDS.findIndex((yard) => yard.gate);
const { at, meets } = forkOf(MAP)!;
const [short, long] = pathsOf(MAP);
/** A round of nobody, with the gate one way or the other. */
const yard = (way: number = SHORT): Game => {
  const g = round(rich(MAP));
  g.gate!.way = way;
  return g;
};
const goes = (g: Game, kind: RaiderId, d: number = at - 20): Raider => {
  const r = bring(g, kind, d, { hp: 1e6 });
  until(g, () => r.d > at + 30);
  return r;
};

/** Somebody who is past the fork already, on one way or the other. */
const past = (g: Game, kind: RaiderId, d: number, lane: number, hp = 1e6): Raider => Object.assign(bring(g, kind, d, { hp }), { lane });

describe("a path that forks", () => {
  it("is one path up to the fork, and again at the henhouse, with one of the ways a good deal longer", () => {
    expect(waysIn(MAP)).toBe(1);
    for (let d = 0; d <= at; d += 3) {
      const [a, b] = [pointAt(short, d), pointAt(long, d)];
      expect([b.x, b.y]).toEqual([a.x, a.y]);
    }
    for (let left = 8; left <= meets; left += 4) {
      const [a, b] = [pointAt(short, short.length - left), pointAt(long, long.length - left)];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(4.1);
    }
    expect(long.length - short.length).toBeGreaterThan(400);
    // Time enough to see who is coming.
    expect(at).toBeGreaterThan(300);
  });

  it("is two paths in between, that do not touch", () => {
    for (let d = at + 90; d < long.length - meets - 90; d += 4) {
      const { x, y } = pointAt(long, d);
      expect(nearestOn(short, x, y).gap).toBeGreaterThan(PATH_HALF * 2);
    }
  });

  it("says who is in front of whom wherever they are on the same bit of path, and only there", () => {
    const on = (lane: number, d: number) => ({ lane, d });
    expect(between(MAP, on(SHORT, 100), on(LONG, 130))).toBe(30);
    expect(between(MAP, on(LONG, 900), on(LONG, 950))).toBe(50);
    expect(between(MAP, on(LONG, 900), on(SHORT, 900))).toBeNaN();
    expect(between(MAP, on(LONG, at - 5), on(SHORT, at + 5))).toBeNaN();
    expect(between(MAP, on(SHORT, short.length - 40), on(LONG, long.length - 10))).toBe(30);
    expect(isAlong(MAP, LONG, on(SHORT, 100))).toBe(true);
    expect(isAlong(MAP, LONG, on(SHORT, 700))).toBe(false);
    expect(isAlong(MAP, LONG, on(SHORT, short.length - 10))).toBe(true);
    // Two paths that only end together are two paths.
    const gaps = YARDS.findIndex((y) => y.name === "Two Gaps");
    expect(forkOf(gaps)).toBeNull();
    expect(waysIn(gaps)).toBe(2);
    expect(between(gaps, on(0, 1400), on(1, 1410))).toBeNaN();
  });

  it("keeps everybody clear of the gate, on the path and off it", () => {
    const g = rich(MAP);
    const { x, y, post } = YARDS[MAP].gate!;
    expect(spotFor(g, "henrietta", x, y).why).toBe("Too near the gate");
    expect(spotFor(g, "tom", x + post, y).why).toBe("Too near the gate");
    // There is room for a Tom before the fork, and on either way after it.
    expect(spotFor(g, "tom", pointAt(short, 240).x, pointAt(short, 240).y).ok).toBe(true);
    for (const [lane, path] of [short, long].entries()) {
      const { x, y } = pointAt(path, 700);
      expect(spotFor(g, "tom", x, y)).toMatchObject({ ok: true, lane });
    }
  });
});

describe("the gate", () => {
  it("is only where there is a fork, and begins open to the short way", () => {
    YARDS.forEach((y, map) => expect(newGame(map).gate).toEqual(y.gate ? { way: SHORT, left: HOLDS, worn: false, stuck: 0 } : null));
    expect(swing(newGame(0))).toBe(false);
  });

  it("sends whoever comes to it the way that is open: on foot, on the wing and underground", () => {
    for (const kind of ["fox", "magpie", "mole", "wolf"] as RaiderId[])
      for (const way of [SHORT, LONG]) {
        const r = goes(yard(way), kind);
        expect(r.lane).toBe(way);
        expect(nearestOn(pathOf(MAP, way), r.x, r.y).gap).toBeLessThan(4);
      }
  });

  it("does nothing to whoever is past it, and splits a crowd in two", () => {
    const g = yard(LONG);
    const first = goes(g, "fox");
    const second = bring(g, "fox", at - 60, { hp: 1e6 });
    const before = { x: second.x, y: second.y };
    expect(swing(g)).toBe(true);
    step(g);
    expect(Math.hypot(second.x - before.x, second.y - before.y)).toBeLessThan(2);
    until(g, () => second.d > at + 60);
    expect([first.lane, second.lane]).toEqual([LONG, SHORT]);
  });

  it("is worn out by those it turns and not by those it lets by, falls open, and wants a whole rest", () => {
    const g = yard(SHORT);
    goes(g, "fox");
    expect(g.gate!.left).toBe(HOLDS);
    swing(g);
    for (let i = 0; i < HOLDS; i++) bring(g, "weasel", at - 12 - i * 3, { hp: 1e6 });
    const all = until(g, () => g.gate!.worn);
    expect(all.filter((e) => e.t === "worn")).toHaveLength(1);
    expect(g.gate!.way).toBe(SHORT);
    expect(g.raiders.filter((r) => r.lane === LONG)).toHaveLength(HOLDS);
    expect(whyNotSwing(g.gate!)).toBe("worn");
    expect(swing(g)).toBe(false);
    run(g, (MENDS - 1) * HZ);
    expect(swing(g)).toBe(false);
    expect(run(g, HZ + 5).some((e) => e.t === "rested")).toBe(true);
    expect(g.gate!.left).toBe(HOLDS);
    expect(swing(g)).toBe(true);
  });

  it("gets back what it has lost while it is open, if it is let off in time", () => {
    const g = yard(LONG);
    for (let i = 0; i < 4; i++) goes(g, "fox");
    expect(g.gate!.left).toBe(HOLDS - 4);
    run(g, 60);
    expect(g.gate!.left).toBe(HOLDS - 4);
    swing(g);
    run(g, (RESTS * HZ * 2) / HOLDS);
    expect(g.gate!.left).toBeCloseTo(HOLDS - 2, 1);
    expect(swing(g)).toBe(true);
  });

  it("is fresh again for each round, but not for one sent on top of another", () => {
    const g = yard(LONG);
    Object.assign(g.gate!, { left: 2, worn: true, way: SHORT });
    sendEarly(g);
    step(g);
    expect(g.gate!.worn).toBe(true);
    g.queue = [];
    g.raiders = [];
    step(g);
    step(g);
    expect(g.phase).toBe("build");
    expect(g.gate).toMatchObject({ left: HOLDS, worn: false });
  });

  it("can be swung with no time going by, and nobody goes by it until some does", () => {
    const g = yard();
    const r = bring(g, "fox", at - 40);
    const was = copy({ ...r });
    expect(swing(g)).toBe(true);
    expect(copy(r)).toEqual(was);
    step(g);
    expect(r.lane).toBe(LONG);
    g.phase = "lost";
    expect(swing(g)).toBe(false);
  });

  it("asks again of whoever is pushed back past it", () => {
    const g = yard(LONG);
    const r = goes(g, "fox");
    swing(g);
    r.d = at - 30;
    until(g, () => r.d > at + 30);
    expect(r.lane).toBe(SHORT);
  });

  it("lets a thief go home the way it came, whichever way it is by then", () => {
    const g = yard(LONG);
    const r = bring(g, "stoat", at - 10, { hp: 1e6 });
    until(g, () => r.loot > 0);
    swing(g);
    const seen = new Set<number>();
    const left = g.gate!.left;
    until(g, () => (seen.add(r.lane), r.d < 100));
    expect([...seen]).toEqual([LONG]);
    expect(g.gate!.left).toBeGreaterThanOrEqual(left);
  });

  it("is swung for the corn cart too, which does it no harm", () => {
    const n = Array.from({ length: ROUNDS }, (_, i) => i + 1).find((r) => sent(r).cart)!;
    for (const way of [SHORT, LONG]) {
      const g = sent(n);
      g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
      g.gate!.way = way;
      until(g, () => g.cart!.d > at + 50);
      expect(g.cart!.lane).toBe(way);
      expect(g.gate!.left).toBe(HOLDS);
      // Somebody on the other way never gets at it.
      const near = past(g, "badger", g.cart!.d + 27, way);
      const far = past(g, "badger", g.cart!.d + 27, 1 - way);
      near.bite = far.bite = -1;
      run(g, HZ);
      expect(near.bite).toBeGreaterThanOrEqual(0);
      expect(far.bite).toBe(-1);
    }
  });

  it("is written down with the rest, and is not missed in a game from before there was one", () => {
    const g = yard(LONG);
    goes(g, "fox");
    const other = saved(g);
    expect(other.gate).toEqual(g.gate);
    run(g, 200);
    run(other, 200);
    expect({ ...other, events: [] }).toEqual({ ...g, events: [] });
    for (const map of [0, MAP]) {
      const old = copy(rich(map)) as Partial<Game>;
      delete old.gate;
      expect(saved(old as Game).gate).toEqual(freshGate(map));
    }
  });
});

/** A round of this yard, just sent. */
function sent(n: number): Game {
  const g = rich(MAP);
  g.round = n - 1;
  sendRound(g);
  return g;
}

describe("everybody at a fork", () => {
  it("has Tom stop them on the shared stretch whichever way they are bound, and on one way only after it", () => {
    const { x, y } = pointAt(short, 240);
    for (const way of [SHORT, LONG]) {
      const g = yard(way);
      const tom = put(g, "tom", x, y);
      const r = bring(g, "fox", 180, { hp: 1e6 });
      run(g, HZ * 3);
      expect(r.d).toBeLessThan(tom.d);
      expect(tom.hp).toBeLessThan(tom.s.hp);
    }
    const g = yard(SHORT);
    const mid = pointAt(long, 900);
    const tom = put(g, "tom", mid.x, mid.y);
    expect(tom.lane).toBe(LONG);
    const r = past(g, "fox", 800, SHORT);
    run(g, HZ * 5);
    expect(r.d).toBeGreaterThan(950);
    expect(tom.hp).toBe(tom.s.hp);
  });

  it("has Shelly go off under them on the shared stretch, whichever way they are bound", () => {
    for (const way of [SHORT, LONG]) {
      const g = yard(way);
      const { x, y } = pointAt(short, 240);
      put(g, "shelly", x, y);
      run(g, HZ * 30);
      const r = bring(g, "badger", 200, { hp: 500 });
      run(g, HZ * 2);
      expect(r.hp).toBeLessThan(500);
    }
  });

  it("aims at whoever has least far to go, and not at whoever has come furthest", () => {
    const g = yard();
    const [a, b] = [SHORT, LONG].map((lane) => past(g, "badger", 900, lane));
    expect(progress(g, a)).toBeGreaterThan(progress(g, b));
  });

  it("sends the owl down whichever way has most of them on it, with those who are still to come counted in", () => {
    const g = yard(SHORT);
    const b = put(g, "owl", 560, 280, [2, 0]);
    for (const d of [100, 120]) bring(g, "fox", d, { hp: 1e6 });
    for (const d of [700, 800, 900]) past(g, "fox", d, LONG);
    for (const d of [700, 800]) past(g, "fox", d, SHORT);
    expect(useAbility(g, b.id)).toBe(true);
    expect(b.out!.lane).toBe(LONG);
  });

  it("has the mud on the short way only", () => {
    const [mud] = YARDS[MAP].mud;
    const d = (mud.from + mud.to) / 2;
    expect(mudShare(MAP, { kind: "fox", lane: SHORT, d })).toBeLessThan(1);
    expect(mudShare(MAP, { kind: "fox", lane: LONG, d })).toBe(1);
  });
});

describe("Billhook", () => {
  const boss = (g: Game, d: number) => {
    const r = bring(g, "billhook", d);
    r.wait = 0;
    return r;
  };

  it("comes last where there is a gate, and nowhere else", () => {
    expect(firstRound("billhook", MAP)).toBe(ROUNDS);
    expect(kindsIn(MAP, ROUNDS + 5)).toContain("billhook");
    YARDS.forEach((_, map) => expect(kindsIn(map, ROUNDS).includes("billhook")).toBe(map === MAP));
  });

  it("paws the ground, runs at the gate, knocks it the other way, and goes that way himself", () => {
    for (const way of [SHORT, LONG]) {
      const g = yard(way);
      const r = boss(g, at - PAWS_AT - 5);
      until(g, () => isCharging(r));
      expect(r.windup).toBeGreaterThan(HZ);
      expect(at - r.d).toBeGreaterThan(PAWS_AT - 10);
      const all = until(g, () => g.gate!.stuck > 0, HZ * 6);
      expect(all.map((e) => e.t)).toContain("butt");
      expect(g.gate!.way).toBe(1 - way);
      expect(swing(g)).toBe(false);
      until(g, () => r.d > at + 20);
      expect(r.lane).toBe(1 - way);
      run(g, JAMMED);
      expect(whyNotSwing(g.gate!)).toBe("");
    }
  });

  it("can be sent the other way by whoever swings it before he gets there", () => {
    const g = yard(LONG);
    const r = boss(g, at - PAWS_AT - 5);
    until(g, () => r.dash > 0);
    expect(swing(g)).toBe(true);
    until(g, () => r.d > at + 20);
    expect(r.lane).toBe(LONG);
  });

  it("holds the gate where he put it, however many go by and however worn it was", () => {
    const g = yard(SHORT);
    Object.assign(g.gate!, { worn: true, left: 1 });
    butt(g);
    goes(g, "fox");
    expect(g.gate).toMatchObject({ way: LONG, worn: true, left: 1 });
    until(g, () => g.gate!.way === SHORT);
    expect(whyNotSwing(g.gate!)).toBe("worn");
  });

  it("starts again if he is put off, and does not get by without butting it", () => {
    const g = yard(SHORT);
    const r = boss(g, at - PAWS_AT - 5);
    until(g, () => r.dash > 20);
    Object.assign(r, { dash: 0, windup: 0, stunUntil: g.tick + 60 });
    until(g, () => r.d > at + 5);
    expect(r.lane).toBe(LONG);
  });

  it("is not kept from it for good by a Tom, nor moved by one digging in", () => {
    const g = yard(SHORT);
    const { x, y } = pointAt(short, 260);
    const tom = put(g, "tom", x, y);
    const r = boss(g, at - PAWS_AT - 5);
    until(g, () => !g.towers.includes(tom) && r.d > at + 5, HZ * 120);
    expect(r.lane).toBe(LONG);
  });

  it("does no more than walk where there is no gate", () => {
    const g = round(rich(0));
    const r = bring(g, "billhook", 200);
    run(g, HZ * 10);
    expect(r.d).toBeCloseTo(200 + (RAIDERS.billhook.speed * (HZ * 10 + 1)) / HZ, 0);
  });
});
