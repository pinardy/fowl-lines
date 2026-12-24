import { describe, expect, it } from "vitest";
import type { FlockId, Game, Mud, Raider, RaiderId } from "./types";
import { place, sell, spotFor } from "./birds";
import { EMBERS, brazierSpot, putBrazier, takeUp } from "./braziers";
import { sendEarly, sendRound, step } from "./engine";
import { FLOCK, SELL_BACK, SHELLY_DIG } from "./flock";
import { newGame } from "./fresh";
import { BOSS_SLIDE, BOSS_SLUSH, BRAZIER, SLIDE, SLUSH, isBuried, isWinter, meltedFrom, underfoot } from "./frost";
import { medalsFor } from "./honours";
import { RAIDERS } from "./raiders";
import { revive } from "./revive";
import { HZ } from "./rounds";
import { BIRD_ROOM, BOUNDS, YARDS, pathOf, pathsOf, pointAt } from "./yards";
import { rich } from "./testing";

const WINTER = YARDS.findIndex((yard) => yard.name === "Winter Yard");
const { ice, snow } = YARDS[WINTER].frost!;
const [ICY] = [...ice].sort((a, b) => b.to - b.from - (a.to - a.from));
const [DRIFT] = [...snow].sort((a, b) => b.to - b.from - (a.to - a.from));
const mid = (m: Mud) => (m.from + m.to) / 2;

/** The first place a brazier can go that melts the path at `d`. */
function hearthFor(g: Game, lane: number, d: number) {
  const at = pointAt(pathOf(g.map, lane), d);
  const { x, y } = at;
  for (let far = 42; far < BRAZIER.reach; far += 6)
    for (let a = 0; a < Math.PI * 2; a += 0.2) {
      const spot = brazierSpot(g, x + Math.cos(a) * far, y + Math.sin(a) * far);
      if (spot.ok) return spot;
    }
  throw new Error(`Nowhere to melt ${d} from`);
}
function light(g: Game, lane: number, d: number) {
  const { x, y } = hearthFor(g, lane, d);
  return putBrazier(g, x, y)!;
}

/** A round with one raider in it, already some way along the path. */
function lone(g: Game, kind: RaiderId, d: number, change: Partial<Raider> = {}): Raider {
  sendRound(g);
  g.queue = [{ kind, at: g.tick + 1, round: g.round + 1, lane: 0 }];
  step(g);
  return Object.assign(g.raiders[0], { d }, change);
}
/** How far a raider gets in a tick, as a share of its usual speed. */
function pace(g: Game, kind: RaiderId, d: number, change?: Partial<Raider>) {
  const r = lone(g, kind, d, change);
  step(g);
  return r.v / (RAIDERS[kind].speed / HZ);
}

describe("ice", () => {
  const on = (kind: RaiderId, change?: Partial<Raider>) => pace(newGame(WINTER), kind, mid(ICY), change);

  it("hurries on whoever is on foot, and a boss less, and only while they are on it", () => {
    expect(on("fox")).toBeCloseTo(1 + SLIDE);
    expect(on("bruin")).toBeCloseTo(1 + BOSS_SLIDE);
    expect(BOSS_SLIDE).toBeLessThan(SLIDE);
    expect(pace(newGame(WINTER), "fox", ICY.from - 10)).toBeCloseTo(1);
    expect(pace(newGame(WINTER), "fox", ICY.to + 10)).toBeCloseTo(1);
  });

  it("is nothing to what flies, tunnels or runs", () => {
    expect(on("magpie")).toBeCloseTo(1);
    expect(on("mole")).toBeCloseTo(1);
    expect(on("mole", { shownUntil: 99999 })).toBeCloseTo(1 + SLIDE);
    expect(on("magpie", { shownUntil: 99999 })).toBeCloseTo(0.6 * (1 + SLIDE));
    expect(on("reynard", { dash: 50 })).toBeCloseTo(4);
  });

  it("gives honey nothing to hold on to, until they are off it", () => {
    const stuck = { slow: 0.5, slowUntil: 99999, sting: 0 };
    expect(on("fox", stuck)).toBeCloseTo(1 + SLIDE);
    expect(pace(newGame(WINTER), "fox", ICY.to + 10, stuck)).toBeCloseTo(0.5);
    const g = rich(WINTER);
    light(g, ICY.lane, mid(ICY));
    expect(pace(g, "fox", mid(ICY), stuck)).toBeCloseTo(0.5 * (1 - SLUSH));
  });

  it("still lets a raider be stunned, or stopped by Tom", () => {
    expect(on("fox", { stunUntil: 99999 })).toBeCloseTo(0);
    const g = rich(WINTER);
    const at = pointAt(pathOf(WINTER), mid(ICY));
    const tom = place(g, "tom", at.x, at.y)!;
    const r = lone(g, "fox", tom.d - 60);
    for (let i = 0; i < 3 * HZ; i++) step(g);
    expect(r.d).toBeLessThan(tom.d);
    expect(r.v).toBeCloseTo(0);
  });
});

describe("a brazier", () => {
  it("melts the ice within its reach, for as long as it stands", () => {
    const g = rich(WINTER);
    const z = light(g, ICY.lane, mid(ICY));
    expect(underfoot(g, ICY.lane, mid(ICY))).toBe("slush");
    const path = pathOf(WINTER, ICY.lane);
    for (let d = ICY.from; d <= ICY.to; d += 4) {
      const at = pointAt(path, d);
      expect(underfoot(g, ICY.lane, d)).toBe(Math.hypot(at.x - z.x, at.y - z.y) <= BRAZIER.reach ? "slush" : "ice");
    }
    expect(pace({ ...structuredClone(g) }, "fox", mid(ICY))).toBeCloseTo(1 - SLUSH);
    expect(pace({ ...structuredClone(g) }, "bruin", mid(ICY))).toBeCloseTo(1 - BOSS_SLUSH);
    takeUp(g, z.id);
    expect(pace(g, "fox", mid(ICY))).toBeCloseTo(1 + SLIDE);
  });

  it("does nothing to path that was never frozen, and says so", () => {
    const g = rich(WINTER);
    light(g, ICY.lane, mid(ICY));
    expect(underfoot(g, 0, 0)).toBe(null);
    const bare = brazierSpot(g, BOUNDS.x0 + 5, BOUNDS.y1 - 5);
    expect(bare).toMatchObject({ ok: false, why: "Nothing to melt here" });
    expect(meltedFrom(WINTER, bare)).toEqual([]);
  });

  it("tells beforehand exactly what it will melt", () => {
    const g = rich(WINTER);
    const spot = hearthFor(g, ICY.lane, ICY.from + 20);
    const told = meltedFrom(WINTER, spot);
    putBrazier(g, spot.x, spot.y);
    for (const m of [...ice, ...snow])
      for (let d = m.from; d <= m.to; d += 4) expect(underfoot(g, m.lane, d) === "slush").toBe(told.some((t) => t.lane === m.lane && d >= t.from && d <= t.to));
  });

  it("is only to be had in winter, and only three of them", () => {
    YARDS.forEach((yard, map) => {
      expect(isWinter(map)).toBe(!!yard.frost);
      if (!yard.frost) expect(putBrazier(rich(map), 500, 400)).toBeNull();
    });
    const g = rich(WINTER);
    const all = [...ice, ...snow];
    for (let i = 0; i < BRAZIER.most; i++) expect(light(g, 0, mid(all[i]))).toBeTruthy();
    const spot = hearthFor(rich(WINTER), 0, all[3] ? mid(all[3]) : ICY.from);
    expect(brazierSpot(g, spot.x, spot.y).ok).toBe(false);
    expect(putBrazier(g, spot.x, spot.y)).toBeNull();
    expect(g.braziers).toHaveLength(BRAZIER.most);
    takeUp(g, g.braziers[0].id);
    expect(putBrazier(g, spot.x, spot.y)).not.toBeNull();
  });

  it("costs corn, and gives part of it back", () => {
    const g = newGame(WINTER);
    const { x, y } = hearthFor(g, ICY.lane, mid(ICY));
    g.corn = BRAZIER.cost - 1;
    expect(putBrazier(g, x, y)).toBeNull();
    g.corn = BRAZIER.cost + 5;
    const z = putBrazier(g, x, y)!;
    expect(g.corn).toBe(5);
    expect(takeUp(g, 12345)).toBe(false);
    expect(takeUp(g, z.id)).toBe(true);
    expect(g.corn).toBe(5 + EMBERS);
    expect(EMBERS).toBe(Math.floor(BRAZIER.cost * SELL_BACK));
    expect(g.braziers).toEqual([]);
    expect(takeUp(g, z.id)).toBe(false);
  });

  it("stays put under For keeps, and is not one of a pair of anything", () => {
    const g: Game = { ...newGame(WINTER, ["keeps", "pairs"]), corn: 99999 };
    place(g, "henrietta", 120, 120);
    place(g, "henrietta", 180, 120);
    expect(spotFor(g, "henrietta", 240, 120).ok).toBe(false);
    const z = light(g, ICY.lane, mid(ICY));
    expect(takeUp(g, z.id)).toBe(false);
    expect(g.braziers).toHaveLength(1);
  });

  it("is nobody's bird: it is not sold as one, and does not count towards the size of a flock", () => {
    const g = rich(WINTER);
    const z = light(g, ICY.lane, mid(ICY));
    expect(sell(g, z.id)).toBe(false);
    expect(g.towers).toEqual([]);
    expect(g.peak).toBe(0);
    expect(medalsFor(g)).toContain("few");
  });

  it("takes up as much room as a bird, both ways about", () => {
    const g = rich(WINTER);
    const { x, y } = light(g, ICY.lane, mid(ICY));
    for (const kind of ["henrietta", "ziggy", "goldie"] as FlockId[]) expect(spotFor(g, kind, x + 8, y - 8)).toMatchObject({ ok: false, why: "Too near the brazier" });
    const [other] = [0.3, 0.8, 1.3, 1.8, 2.3, 2.8, 3.3, 3.8, 4.3, 4.8, 5.3, 5.8]
      .map((a) => ({ x: x + Math.cos(a) * (BIRD_ROOM * 2 + 1), y: y + Math.sin(a) * (BIRD_ROOM * 2 + 1) }))
      .filter((p) => spotFor(g, "henrietta", p.x, p.y).ok);
    expect(place(g, "henrietta", other.x, other.y)).not.toBeNull();
    // Another brazier can go neither on her nor on the first one.
    expect(brazierSpot(g, other.x, other.y)).toMatchObject({ ok: false, why: "Somebody is there already" });
    expect(brazierSpot(g, x, y).ok).toBe(false);
  });

  it("goes only on the grass, and never where it would keep a bird off a bale", () => {
    const g = rich(WINTER);
    const [pond] = YARDS[WINTER].ponds;
    expect(brazierSpot(g, pond.x, pond.y).ok).toBe(false);
    const at = pointAt(pathOf(WINTER), mid(ICY));
    expect(brazierSpot(g, at.x, at.y)).toMatchObject({ ok: false, why: "Not on the path" });
    expect(brazierSpot(g, 20, 300).ok).toBe(false);
    for (let x = BOUNDS.x0; x < BOUNDS.x1; x += 9)
      for (let y = BOUNDS.y0; y < BOUNDS.y1; y += 9) {
        if (!brazierSpot(g, x, y).ok) continue;
        const h: Game = { ...g, braziers: [{ id: 1, x, y }] };
        for (const bale of YARDS[WINTER].bales) expect(spotFor(h, "henrietta", bale.x, bale.y).ok).toBe(true);
      }
  });
});

describe("Shelly in the snow", () => {
  function dig(g: Game, d: number) {
    const at = pointAt(pathOf(WINTER, DRIFT.lane), d);
    const b = place(g, "shelly", at.x, at.y)!;
    b.age = SHELLY_DIG * HZ;
    return b;
  }
  /** Sends a badger over her, and says whether she went off. */
  function walkOver(g: Game, d: number): boolean {
    lone(g, "badger", d - 30);
    for (let i = 0; i < 4 * HZ && g.towers.length; i++) step(g);
    return g.towers.length === 0;
  }

  it("does not go off while she is under a drift, and is still there afterwards", () => {
    const g = rich(WINTER);
    const b = dig(g, mid(DRIFT));
    expect(isBuried(g, b)).toBe(true);
    expect(walkOver(g, b.d)).toBe(false);
    expect(g.raiders[0].d).toBeGreaterThan(b.d + 20);
  });

  it("goes off beside a brazier, and on ice, and where there is neither", () => {
    const g = rich(WINTER);
    const b = dig(g, mid(DRIFT));
    light(g, DRIFT.lane, b.d);
    expect(isBuried(g, b)).toBe(false);
    expect(walkOver(g, b.d)).toBe(true);
    for (const d of [mid(ICY), ICY.from - 20]) {
      const h = rich(WINTER);
      expect(walkOver(h, dig(h, d).d)).toBe(true);
    }
  });

  it("is snowed under again when the brazier is taken up", () => {
    const g = rich(WINTER);
    const b = dig(g, mid(DRIFT));
    const z = light(g, DRIFT.lane, b.d);
    takeUp(g, z.id);
    expect(isBuried(g, b)).toBe(true);
    expect(walkOver(g, b.d)).toBe(false);
  });
});

describe("a yard in winter", () => {
  it("has its ice and snow on the straights, clear of both ends and of each other", () => {
    YARDS.forEach((yard, map) => {
      if (!yard.frost) return;
      const all = [...yard.frost.ice, ...yard.frost.snow];
      expect(yard.frost.ice.length).toBeGreaterThan(0);
      expect(yard.frost.snow.length).toBeGreaterThan(0);
      for (const m of all) {
        const path = pathsOf(map)[m.lane];
        expect(m.from).toBeGreaterThan(150);
        expect(m.to).toBeGreaterThan(m.from + 40);
        expect(m.to).toBeLessThan(path.length - 110);
        const at = pointAt(path, m.from);
        const { dx, dy } = at;
        for (let d = m.from; d <= m.to; d += 4) {
          const at = pointAt(path, d);
          expect(at.dx * dx + at.dy * dy).toBeGreaterThan(0.99);
        }
        for (const other of [...all, ...yard.mud]) if (other !== m && other.lane === m.lane) expect(other.to < m.from || other.from > m.to).toBe(true);
      }
    });
  });

  it("can have any of it melted by somebody", () => {
    for (const m of [...ice, ...snow]) for (let d = m.from; d <= m.to; d += 20) expect(hearthFor(rich(WINTER), m.lane, d).ok).toBe(true);
  });

  /** Puts these down as the corn comes in, and holds rounds up to `last`. */
  function play(g: Game, plan: [FlockId, number, number][], last: number) {
    while (g.round < last && g.phase !== "lost") {
      while (plan.length && g.corn >= FLOCK[plan[0][0]].cost) {
        const [kind, x, y] = plan.shift()!;
        if (!place(g, kind, x, y)) throw new Error(`${kind} cannot go at ${x}, ${y}: ${spotFor(g, kind, x, y).why}`);
      }
      sendRound(g);
      while (g.phase === "wave") step(g);
    }
  }
  const HENS: [FlockId, number, number][] = [["henrietta", 470, 290], ["henrietta", 560, 370], ["henrietta", 740, 270], ["henrietta", 420, 360], ["henrietta", 510, 440]];

  it("lets the first rounds be held with what there is to start with, brazier and all", () => {
    for (const fire of [false, true]) {
      const g = newGame(WINTER);
      if (fire) expect(putBrazier(g, 600, 310)).not.toBeNull();
      play(g, [...HENS], 4);
      expect(g.eggs).toBe(YARDS[WINTER].eggs);
    }
  });

  it("goes better for a flock beside the ice with a brazier than without", () => {
    // Against rounds that are written here, so that it does not matter what the real ones are.
    const lost = (fire: boolean) => {
      const g = rich(WINTER);
      g.eggs = 9999;
      place(g, "clover", 470, 290);
      for (const [x, y] of [[560, 370], [420, 360]]) place(g, "henrietta", x, y);
      if (fire) expect(putBrazier(g, 600, 310)).not.toBeNull();
      sendRound(g);
      g.queue = Array.from({ length: 40 }, (_, i) => ({ kind: i % 4 ? "fox" : "badger", at: g.tick + 1 + i * 40, round: 1, lane: 0 }));
      while (g.phase === "wave") step(g);
      return g.eggsLost;
    };
    const without = lost(false);
    expect(without).toBeGreaterThan(0);
    expect(lost(true)).toBeLessThan(without);
  });
});

describe("a game with a brazier in it", () => {
  function begun(): Game {
    const g = rich(WINTER);
    place(g, "henrietta", 470, 290);
    place(g, "clover", 500, 430);
    putBrazier(g, 600, 310);
    return g;
  }

  it("can be written down and picked up again in the middle of a round", () => {
    const g = begun();
    sendRound(g);
    for (let i = 0; i < 12 * HZ; i++) step(g);
    const again = revive(JSON.parse(JSON.stringify(g)));
    expect(again.braziers).toEqual(g.braziers);
    for (let i = 0; i < 12 * HZ; i++) {
      step(g);
      step(again);
    }
    expect({ ...again, events: [] }).toEqual({ ...g, events: [] });
  });

  it("can be carried on from before there were any, in this yard or another", () => {
    for (const map of [0, WINTER]) {
      const old: Partial<Game> = JSON.parse(JSON.stringify(rich(map)));
      delete old.braziers;
      const g = revive(old as Game);
      expect(g.braziers).toEqual([]);
      sendRound(g);
      for (let i = 0; i < 20 * HZ; i++) step(g);
      expect(g.raiders.length).toBeGreaterThan(0);
    }
  });

  it("does not share its braziers with any other", () => {
    begun();
    expect(newGame(WINTER).braziers).toEqual([]);
  });

  it("goes the same way every time, rounds sent early and all, and the ice stays melted throughout", () => {
    const run = () => {
      const g = begun();
      sendRound(g);
      for (let i = 0; i < 40 * HZ; i++) {
        if (i === 3 * HZ || i === 6 * HZ) expect(sendEarly(g)).toBe(true);
        step(g);
      }
      expect(underfoot(g, 0, mid(ICY) - 100)).toBe("slush");
      // Whoever is on the ice or in the slush is going at the pace of it.
      for (const r of g.raiders) {
        if (r.hp <= 0 || r.stunUntil > g.tick || r.slowUntil > g.tick || RAIDERS[r.kind].flies || RAIDERS[r.kind].digs) continue;
        const was = underfoot(g, r.lane, r.d - r.v);
        expect(r.v / (RAIDERS[r.kind].speed / HZ)).toBeCloseTo(was === "ice" ? 1 + SLIDE : was === "slush" ? 1 - SLUSH : 1);
      }
      g.events = [];
      return JSON.stringify(g);
    };
    expect(run()).toBe(run());
  });
});
