import { describe, expect, it } from "vitest";
import type { Bird, Game, Raider, RaiderId } from "./types";
import { spotFor } from "./birds";
import { sendEarly, sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { revive } from "./revive";
import { RAIDERS } from "./raiders";
import { DUE, EVERY, GATES, LAMPS, WAITING, besideCrossing, crossingsOf, dueAt, frontOf, fromLine, lineOf, onRails } from "./railway";
import { HZ } from "./rounds";
import { nextLeg, routeOf } from "./season";
import { FLOCK_ORDER } from "./flock";
import { isRiding, stopOf } from "./stoker";
import { bare, bring, copy, put, rich, round, run, saved, until } from "./testing";
import { BOSS_DENT, DENT, THROW } from "./train";
import { useKind } from "./tricks";
import { BOUNDS, YARDS, pathOf, pointAt } from "./yards";

const MAP = YARDS.findIndex((yard) => yard.rails);
const LINE = lineOf(MAP)!;
const [TOP, MIDDLE, BOTTOM] = crossingsOf(MAP);
/** A round there with nobody in it, and the train `secs` from the middle crossing. */
function due(secs: number, g: Game = rich(MAP)): Game {
  round(g);
  g.train = Math.round(DUE + (MIDDLE.s / 290) * HZ - secs * HZ);
  return g;
}
/** Brings somebody to stand on the middle crossing, and lets the train come. Gives back how it was with it just before, and after. */
function struck(kind: RaiderId, change: Partial<Raider> = {}, g = due(1)): { was: Raider; now: Raider; hits: number } {
  const r = bring(g, kind, MIDDLE.d, { hp: 1000 });
  Object.assign(r, change);
  let was = copy(r);
  let hits = 0;
  for (let i = 0; i < 2 * HZ && !hits; i++) {
    r.d = MIDDLE.d;
    was = copy(r);
    g.events = [];
    step(g);
    hits = g.events.filter((e) => e.t === "struck").length;
  }
  return { was, now: r, hits };
}
const ticksOf = (g: Game, ticks: number, t: string): number[] => {
  const at: number[] = [];
  run(g, ticks, () => {
    if (g.events.some((e) => e.t === t)) at.push(g.tick);
    g.events = [];
  });
  return at;
};

describe("the railway", () => {
  it("is in one yard, and crosses the path there more than once", () => {
    expect(YARDS.filter((yard) => yard.rails).map((yard) => yard.name)).toEqual(["The Railway"]);
    expect(crossingsOf(MAP)).toHaveLength(3);
    for (const c of crossingsOf(MAP)) {
      const at = pointAt(pathOf(MAP, c.lane), c.d);
      expect(Math.hypot(at.x - c.x, at.y - c.y)).toBeLessThan(3);
      expect(Math.abs(fromLine(LINE, at).off)).toBeLessThan(3);
    }
    expect(crossingsOf(0)).toEqual([]);
    expect(lineOf(0)).toBeNull();
  });

  it("has nobody standing on it, wherever the player taps", () => {
    const g = rich(MAP);
    for (const kind of FLOCK_ORDER)
      for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 13)
        for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 13) {
          const s = spotFor(g, kind, x, y);
          if (s.ok) expect(onRails(MAP, s.x, s.y)).toBe(false);
        }
    expect(spotFor(g, "henrietta", LINE.x + LINE.dx * 200, LINE.y + LINE.dy * 200)).toMatchObject({ ok: false, why: "Not on the railway" });
  });

  it("has Tom and Shelly stand just beside a crossing, on whichever side they were put", () => {
    for (const kind of ["tom", "shelly"] as const)
      for (const c of crossingsOf(MAP))
        for (const off of [-30, 0, 30]) {
          const p = pointAt(pathOf(MAP), c.d + off);
          const b = put(rich(MAP), kind, p.x, p.y);
          expect(Math.abs(b.d - c.d)).toBeCloseTo(50, 0);
          expect(b.d > c.d).toBe(off >= 0);
        }
    expect(besideCrossing(MAP, 0, MIDDLE.d + 200)).toBe(MIDDLE.d + 200);
    expect(besideCrossing(0, 0, 500)).toBe(500);
  });
});

describe("the timetable", () => {
  it("has a train every fifteen seconds, and a whistle at the same time before each", () => {
    const g = round(bare(MAP));
    const at = ticksOf(g, 61 * HZ, "whistle");
    expect(at).toHaveLength(4);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBe(EVERY);
  });

  it("whistles, lights the lamps and shuts the gates before a train is at a crossing", () => {
    const g = round(bare(MAP));
    until(g, () => g.events.some((e) => e.t === "whistle"));
    expect(frontOf(g)).toBeNull();
    expect(Math.abs(dueAt(g, TOP.s) - LAMPS)).toBeLessThan(2);
    expect(GATES).toBeLessThan(LAMPS);
    for (const c of crossingsOf(MAP)) {
      until(g, () => (frontOf(g) ?? 0) >= c.s);
      expect(Math.abs(dueAt(g, c.s))).toBeLessThan(2);
    }
  });

  it("takes no notice of rounds sent early", () => {
    const alone = newGame(MAP);
    const early = newGame(MAP);
    for (const g of [alone, early]) sendRound(g);
    for (let i = 0; i < 50 * HZ; i++) {
      if (i && i % (7 * HZ) === 0) sendEarly(early);
      for (const g of [alone, early]) {
        g.eggs = 1e6;
        g.queue.push({ kind: "fox", at: 1e9, round: g.sent, lane: 0 });
        step(g);
      }
      expect(early.train).toBe(alone.train);
    }
    expect(early.sent).toBeGreaterThan(alone.sent);
  });

  it("starts again with each round, and sends nothing between them, but lets a train that is out go through", () => {
    const g = bare(MAP);
    expect(ticksOf(g, 40 * HZ, "whistle")).toEqual([]);
    expect(g.train).toBe(0);
    round(g);
    run(g, DUE + 30);
    const front = frontOf(g)!;
    expect(front).toBeGreaterThan(0);
    g.phase = "build";
    run(g, 30);
    expect(frontOf(g)).toBeGreaterThan(front);
    run(g, 5 * HZ);
    expect(g.train).toBe(0);
    // And one that had not whistled yet is not sent.
    g.phase = "wave";
    run(g, 60);
    g.phase = "build";
    run(g, 2);
    expect(g.train).toBe(0);
  });

  it("goes on from where it was when a game is put away with a train half way through", () => {
    const g = due(0.5);
    const r = bring(g, "badger", MIDDLE.d - 10, { hp: 500 });
    g.events = [];
    const again = saved(g);
    expect(again.train).toBe(g.train);
    for (const one of [g, again]) run(one, 4 * HZ);
    expect(copy(again)).toEqual(copy(g));
    expect(r.struck).toBeGreaterThan(0);
  });

  it("does with a game from before there was a railway", () => {
    for (const map of [0, MAP]) {
      const g = round(bare(map));
      bring(g, "fox", 300, { hp: 50 });
      const old = copy(g) as Partial<Game>;
      delete old.train;
      for (const r of old.raiders as Partial<Raider>[]) delete r.struck;
      const again = revive(old as Game);
      expect(again.train).toBe(0);
      expect(again.raiders[0].struck).toBe(0);
      run(again, 30 * HZ);
      expect(Number.isFinite(again.train)).toBe(true);
    }
  });

  it("is only kept where there are rails", () => {
    const g = round(bare(0));
    expect(ticksOf(g, 40 * HZ, "whistle")).toEqual([]);
    expect(g.train).toBe(0);
  });

  it("begins from nothing in a leg of a season", () => {
    let seed = 1;
    while (routeOf(seed).indexOf(MAP) < 1) seed++;
    const route = routeOf(seed);
    const leg = route.indexOf(MAP);
    const last = { ...rich(route[leg - 1]), season: { route, leg: leg - 1 }, phase: "won" as const, train: 400 };
    const b = put(last, "henrietta", ...spare(last));
    const g = nextLeg(last, b.id, 5);
    expect(g).toMatchObject({ map: MAP, train: 0 });
    g.guest = null;
    g.scarecrow = null;
    expect(ticksOf(round(g), 40 * HZ, "whistle").length).toBeGreaterThan(1);
  });
});

/** Somewhere on the grass there is room for a hen. */
function spare(g: Game): [number, number] {
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 20) for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 20) if (spotFor(g, "henrietta", x, y).ok) return [x, y];
  throw new Error("no room");
}

describe("the train", () => {
  it("throws whoever is on a crossing back up the path, and takes the same share of anybody's health", () => {
    for (const kind of ["fox", "badger", "sow"] as const) {
      const { was, now, hits } = struck(kind);
      expect(hits).toBe(1);
      expect(was.d - now.d).toBeCloseTo(THROW, 0);
      expect(was.hp - now.hp).toBeCloseTo(was.max * DENT, 0);
    }
  });

  it("does less to a boss", () => {
    const { was, now } = struck("bruin");
    expect(was.hp - now.hp).toBeCloseTo(was.max * BOSS_DENT, 0);
    expect(was.d - now.d).toBeGreaterThan(20);
    expect(was.d - now.d).toBeLessThan(THROW / 3);
  });

  it("knocks buckets off, and hits what is in them as well", () => {
    const { now } = struck("bucket", { bucket: 8 });
    expect(now.bucket).toBe(0);
    expect(now.hp).toBeLessThan(now.max);
  });

  it("hits nobody twice in one go, and lets them on their way afterwards", () => {
    const g = due(0.6);
    const r = bring(g, "badger", MIDDLE.d - 8, { hp: 1000 });
    const all = run(g, 5 * HZ).filter((e) => e.t === "struck");
    expect(all).toHaveLength(1);
    const at = r.d;
    run(g, 2 * HZ);
    expect(r.d).toBeGreaterThan(at);
  });

  it("goes under what flies and over what digs", () => {
    for (const kind of ["magpie", "hawk", "mole"] as const) {
      const { now, hits } = struck(kind);
      expect(hits).toBe(0);
      expect(now.hp).toBe(now.max);
    }
  });

  it("does nothing to anybody beside the line, or on a crossing with no train there", () => {
    const g = due(1);
    const near = bring(g, "fox", MIDDLE.d - 70, { hp: 1000 });
    for (let i = 0; i < 3 * HZ; i++) {
      near.d = MIDDLE.d - 70;
      step(g);
    }
    expect(near.hp).toBe(1000);
    const calm = due(9);
    const on = bring(calm, "fox", MIDDLE.d, { hp: 1000 });
    run(calm, 30);
    expect(on.hp).toBe(1000);
  });

  it("puts a thief back towards the henhouse, eggs and all", () => {
    const { was, now, hits } = struck("fox", { loot: 1 });
    expect(hits).toBe(1);
    expect(now.d).toBeGreaterThan(was.d);
    expect(now.hp).toBeLessThan(was.hp);
  });

  it("hits whoever Tom is holding up beside a crossing", () => {
    const g = due(2.5);
    const p = pointAt(pathOf(MAP), MIDDLE.d + 10);
    const tom: Bird = put(g, "tom", p.x, p.y);
    expect(tom.d).toBeGreaterThan(MIDDLE.d);
    const r = bring(g, "badger", MIDDLE.d - 30, { hp: 1000 });
    const all = run(g, 3 * HZ);
    expect(all.some((e) => e.t === "struck")).toBe(true);
    expect(r.hp).toBeLessThan(1000);
    expect(g.towers).toHaveLength(1);
  });

  it("is waited for by the corn cart", () => {
    const g = newGame(MAP);
    g.round = 8;
    sendRound(g);
    g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
    expect(g.cart).not.toBeNull();
    let still = 0;
    let on = 0;
    until(g, () => {
      if (!g.cart) return true;
      if (!g.cart.v) still++;
      const front = frontOf(g);
      const { s, off } = fromLine(LINE, g.cart);
      if (front !== null && Math.abs(off) < 30 && s < front && s > front - 292) on++;
      return false;
    });
    expect(still).toBeGreaterThan(HZ);
    expect(on).toBe(0);
  });
});

describe("Stoker", () => {
  const begin = (secs = 14): { g: Game; r: Raider } => {
    const g = due(secs);
    g.queue.unshift({ kind: "stoker", at: g.tick, round: g.sent, lane: 0 });
    step(g);
    return { g, r: g.raiders.find((r) => r.kind === "stoker")! };
  };

  it("rides down the line, and gets off at the middle crossing", () => {
    const { g, r } = begin();
    until(g, () => isRiding(r));
    until(g, () => r.off === 0 && !r.leap);
    expect(stopOf(MAP)).toBe(MIDDLE);
    expect(r.d).toBeGreaterThan(MIDDLE.d + 40);
    expect(r.d).toBeLessThan(MIDDLE.d + 90);
    expect(r.hp).toBe(r.max);
    const at = r.d;
    run(g, HZ);
    expect(r.d).toBeGreaterThan(at);
  });

  it("stays in his tunnel, where nobody can get at him, until there is no train to mind", () => {
    const { g, r } = begin(3);
    expect(r.off).toBe(WAITING);
    // Not even Ziggy, who can pin somebody anywhere in the yard.
    g.scarecrow = null;
    put(g, "ziggy", ...spare(g), [2, 0]);
    expect(useKind(g, "ziggy")).toBe(false);
    g.towers = [];
    let met = 0;
    until(g, () => {
      if (isRiding(r) && frontOf(g) !== null) met++;
      return r.off === 0;
    });
    expect(met).toBe(0);
  });

  it("is off his handcar if a train does catch him on it, and back at a crossing he has passed", () => {
    const { g, r } = begin();
    until(g, () => isRiding(r) && fromLine(LINE, r).s > TOP.s + 60);
    g.train = DUE;
    until(g, () => r.off === 0);
    expect(r.d).toBeCloseTo(TOP.d, -1);
    expect(r.hp).toBeLessThan(r.max);
  });

  it("is the same after a game is put away with him on the line", () => {
    const { g, r } = begin();
    until(g, () => isRiding(r) && fromLine(LINE, r).s > 100);
    g.events = [];
    const again = saved(g);
    for (const one of [g, again]) run(one, 6 * HZ);
    expect(copy(again)).toEqual(copy(g));
  });

  it("walks in like anybody else where there is no line", () => {
    const g = round(bare(0));
    const r = bring(g, "stoker", 100);
    run(g, HZ);
    expect(r.off).toBe(0);
    expect(r.d).toBeGreaterThan(100);
  });

  it("is the last boss of his yard, and nobody else's", () => {
    expect(RAIDERS.stoker.boss).toBeTruthy();
    expect(BOTTOM.d).toBeGreaterThan(MIDDLE.d);
  });
});
