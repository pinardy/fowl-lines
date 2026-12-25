import { describe, expect, it } from "vitest";
import type { Bird, Game, Raider, RaiderId } from "./types";
import { place, setAim } from "./birds";
import { sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { eggsOut, reekOn, toGo } from "./mischief";
import { RAIDERS, RAIDER_ORDER } from "./raiders";
import { revive } from "./revive";
import { kindsIn, queueFor, roundPay, toughness } from "./rounds";
import { firstRound, warnings } from "./scout";
import { ROUNDS, YARDS, pathOf } from "./yards";
import { put, until } from "./testing";

const END = pathOf(0).length;

/** A round under way in the Long Meadow with nobody in it but these, each so far along the path. */
function yard(...raiders: [kind: RaiderId, d: number][]): Game {
  const g = { ...newGame(0), golden: false };
  g.corn = 100000;
  sendRound(g);
  g.queue = raiders.map(([kind]) => ({ kind, at: 0, round: 1, lane: 0 }));
  step(g);
  raiders.forEach(([, d], i) => (g.raiders[i].d = d));
  g.events = [];
  return g;
}

const carrying = (g: Game) => eggsOut(g) > 0;
/** Leaves a raider with one knock in it, and on the end of a sting that gives it that. */
function finish(g: Game, r: Raider) {
  Object.assign(r, { hp: 1, slow: 0, sting: 5, slowUntil: g.tick + 100 });
}

describe("the stoat", () => {
  it("takes an egg, turns round, and is gone with it through the hedge", () => {
    const g = yard(["stoat", END - 5]);
    until(g, carrying);
    expect(g.eggs).toBe(19);
    const [r] = g.raiders;
    step(g);
    expect(r.v).toBeLessThan(0);
    expect(r.face).toBe(1);
    expect(toGo(g)).toBe(1);
    const happened = until(g, () => g.phase !== "wave");
    expect(happened.map((e) => e.t)).toEqual(["fled", "held"]);
    expect(g).toMatchObject({ phase: "build", eggs: 19, seenOff: 0 });
  });

  it("gives the egg back when it is seen off, but never more than the henhouse holds", () => {
    for (const [had, after] of [[20, 20], [30, 30]]) {
      const g = yard(["stoat", END - 1]);
      g.eggs = had;
      until(g, carrying);
      expect(g.eggs).toBe(had - 1);
      finish(g, g.raiders[0]);
      expect(until(g, () => !g.raiders.length).map((e) => e.t)).toContain("saved");
      expect(g).toMatchObject({ eggs: after, seenOff: 1 });
    }
    const full = yard(["stoat", END - 1]);
    until(full, carrying);
    full.eggs = 30;
    finish(full, full.raiders[0]);
    until(full, () => !full.raiders.length);
    expect(full.eggs).toBe(30);
  });

  it("takes nothing if it is seen off on the way in", () => {
    const g = yard(["stoat", 300]);
    finish(g, g.raiders[0]);
    expect(until(g, () => !g.raiders.length).map((e) => e.t)).not.toContain("saved");
    expect(g.eggs).toBe(20);
  });

  it("does not end the game with the last egg until it is away", () => {
    const caught = yard(["stoat", END - 1], ["fox", END - 60]);
    caught.eggs = 1;
    until(caught, carrying);
    // A fox who gets in meanwhile finds nothing there.
    const [thief] = caught.raiders;
    expect(until(caught, () => caught.raiders.length === 1)).toContainEqual({ t: "in", kind: "fox", eggs: 0 });
    expect(caught).toMatchObject({ phase: "wave", eggs: 0 });
    finish(caught, thief);
    until(caught, () => caught.phase !== "wave");
    expect(caught).toMatchObject({ phase: "build", eggs: 1 });

    const lost = yard(["stoat", END - 1]);
    lost.eggs = 1;
    expect(until(lost, () => lost.phase === "lost").map((e) => e.t)).toEqual(["grab", "fled", "lost"]);
  });

  it("says how many eggs were lost by it getting away, which is none if Goldie gives one of hers", () => {
    const away = (g: Game) => until(g, () => g.phase !== "wave").filter((e) => e.t === "fled" || e.t === "spared");
    const g = yard(["stoat", END - 1]);
    until(g, carrying);
    expect(away(g)).toMatchObject([{ t: "fled", eggs: 1 }]);
    const kept = yard(["stoat", END - 1]);
    until(kept, carrying);
    put(kept, "goldie", 130, 420, [0, 3]);
    expect(away(kept)).toMatchObject([{ t: "spared", n: 1 }, { t: "fled", eggs: 0 }]);
  });

  it("goes in and stays in when there is nothing left to take", () => {
    const g = yard(["stoat", END - 1], ["stoat", END - 60]);
    g.eggs = 1;
    until(g, () => g.raiders.length === 1);
    expect(g.phase).toBe("wave");
    expect(eggsOut(g)).toBe(1);
  });

  it("is stopped by a Tom on its way out, and pushed back towards the henhouse by a crow", () => {
    const g = yard(["stoat", END - 1]);
    until(g, carrying);
    const [r] = g.raiders;
    r.hp = 500;
    const tom = place(g, "tom", 840, 400)!;
    r.d = tom.d + 200;
    until(g, () => r.bite >= 0);
    expect(r.d).toBeGreaterThan(tom.d);
    for (let i = 0; i < 100; i++) step(g);
    expect(r.d).toBeGreaterThan(tom.d);
    expect(tom.hp).toBeLessThan(120);
    // One who has got past him is not held.
    r.d = tom.d - 30;
    step(g);
    expect(r.bite).toBe(-1);

    const crowed = yard(["stoat", END - 1]);
    until(crowed, carrying);
    const [s] = crowed.raiders;
    const rusty = place(crowed, "rusty", 800, 400)!;
    s.d = tom.d;
    until(crowed, () => rusty.act === 0);
    expect(s.d).toBeGreaterThan(tom.d);
    s.d = END - 3;
    Object.assign(rusty, { x: s.x, y: s.y, cd: 1 });
    step(crowed);
    Object.assign(rusty, { x: s.x, y: s.y, cd: 1 });
    step(crowed);
    expect(s.d).toBeLessThanOrEqual(END);
    expect(crowed.eggs).toBe(19);
  });

  it("is the first to be aimed at near the hedge, and is led the way it is going", () => {
    const g = yard(["stoat", END - 1], ["fox", 330]);
    g.scarecrow = null;
    until(g, carrying);
    const [thief, fox] = g.raiders;
    Object.assign(thief, { hp: 500, d: 420 });
    fox.d = 400;
    Object.assign(fox, { hp: 500 });
    const b = place(g, "henrietta", 890, 380)!;
    const aimedAt = (aim: Bird["aim"]) => {
      setAim(g, b.id, aim);
      thief.d = 420;
      fox.d = 400;
      g.shots = [];
      b.cd = 5;
      until(g, () => g.shots.length > 0, 10);
      const [shot] = g.shots;
      const [near, far] = [thief, fox].map((r) => {
        // Where the shot will be when it is as far across the yard as the raider is.
        const t = (r.x - shot.x) / shot.vx;
        return Math.abs(shot.y + shot.vy * t - (r.y + r.v * t - RAIDERS[r.kind].girth * 0.6));
      });
      return near < far ? "stoat" : "fox";
    };
    expect(aimedAt("first")).toBe("stoat");
    expect(aimedAt("last")).toBe("fox");
  });
});

describe("the skunk", () => {
  /** Ticks between two throws at a raider who stands still and does not mind. */
  function gap(kind: "henrietta" | "rusty", ...skunks: number[]): number {
    const g = yard(["badger", 300], ...skunks.map((d): [RaiderId, number] => ["skunk", d]));
    for (const r of g.raiders) Object.assign(r, { hp: 1e6, stunUntil: 1e9 });
    const at = g.raiders.map((r) => r.d);
    const b = place(g, kind, 800, 300)!;
    const acts: number[] = [];
    for (let i = 0; i < 1500; i++) {
      g.raiders.forEach((r, n) => (r.d = at[n]));
      step(g);
      if (b.act === 0) acts.push(g.tick);
    }
    return (acts[acts.length - 1] - acts[1]) / (acts.length - 2);
  }

  it("slows the throwing and the crowing of whoever is near, and two are no worse than one", () => {
    const near = 330;
    for (const kind of ["henrietta", "rusty"] as const) {
      const usual = gap(kind);
      expect(gap(kind, 2000)).toBe(usual);
      expect(gap(kind, near) / usual).toBeCloseTo(1 / 0.6, 1);
      expect(gap(kind, near, near + 10, near + 20)).toBe(gap(kind, near));
    }
  });

  it("leaves her stats alone, and Goldie and Tom too", () => {
    const g = yard(["skunk", 330]);
    const h = place(g, "henrietta", 800, 300)!;
    const goldie = place(g, "goldie", 800, 350)!;
    const tom = place(g, "tom", 840, 400)!;
    const { rate } = h.s;
    step(g);
    expect(reekOn(g, h)).toBeCloseTo(0.4);
    expect([goldie, tom].map((b) => reekOn(g, b))).toEqual([0, 0]);
    expect(h.s.rate).toBe(rate);
    g.raiders[0].hp = 0;
    expect(reekOn(g, h)).toBe(0);
  });
});

describe("the sow", () => {
  it("bursts into five piglets of her own round, behind where she stood, and the round goes on", () => {
    const g = yard(["sow", 500]);
    const [sow] = g.raiders;
    sow.round = 16;
    expect(toGo(g)).toBe(6);
    finish(g, sow);
    let most = toGo(g);
    const happened = until(g, () => {
      expect(toGo(g)).toBeLessThanOrEqual(most);
      most = toGo(g);
      return !g.raiders.includes(sow);
    });
    expect(happened.map((e) => e.t)).toEqual(["off", "burst"]);
    expect(g.phase).toBe("wave");
    expect(toGo(g)).toBe(5);
    expect(g.raiders).toHaveLength(5);
    expect(new Set(g.raiders.map((r) => r.id)).size).toBe(5);
    expect(new Set(g.raiders.map((r) => r.d)).size).toBe(5);
    for (const r of g.raiders) {
      // None of them has moved, or been hit, in the tick they came out.
      expect(r).toMatchObject({ kind: "piglet", round: 16, lane: sow.lane, hp: Math.round(RAIDERS.piglet.hp * toughness(16)), v: 0 });
      expect(r.d).toBeLessThanOrEqual(sow.d);
      expect(r.d).toBeGreaterThan(sow.d - 80);
    }
    const before = g.corn;
    until(g, () => g.phase !== "wave");
    expect(g.eggs).toBe(20 - 5 * RAIDERS.piglet.eggs);
    expect(g.corn).toBe(before + roundPay(1));
  });

  it("keeps them to herself if she gets in", () => {
    const g = yard(["sow", END - 1]);
    until(g, () => g.phase !== "wave");
    expect(g).toMatchObject({ phase: "build", eggs: 20 - RAIDERS.sow.eggs });
  });

  it("does not put them past a Tom, or off the start of the path", () => {
    const g = yard(["sow", 20], ["sow", 400]);
    const tom = place(g, "tom", 840, 400)!;
    g.raiders[1].d = tom.d - 5;
    g.raiders.forEach((r) => finish(g, r));
    until(g, () => g.raiders.every((r) => r.kind === "piglet"));
    expect(g.raiders).toHaveLength(10);
    for (const r of g.raiders) {
      expect(r.d).toBeGreaterThanOrEqual(0);
      expect(r.d).toBeLessThan(tom.d);
    }
  });
});

describe("the rounds they come in", () => {
  it("brings them in one new kind at a time, and never a piglet by itself", () => {
    expect([firstRound("stoat", 0), firstRound("skunk", 0), firstRound("sow", 0)]).toEqual([7, 12, 16]);
    expect(firstRound("piglet", 0)).toBe(firstRound("sow", 0));
    const fresh = RAIDER_ORDER.filter((kind) => kind !== "piglet").flatMap((kind) => firstRound(kind, 0) ?? []);
    expect(new Set(fresh).size).toBe(fresh.length);
    // The last three to come to the farm took their turns among the others, and are not in the order they are met in.
    const older = RAIDER_ORDER.filter((kind) => !["piglet", "ferret", "goat", "cuckoo"].includes(kind)).flatMap((kind) => firstRound(kind, 0) ?? []);
    expect(older).toEqual([...older].sort((a, b) => a - b));
    for (let round = 1; round <= ROUNDS + 40; round++) {
      expect(kindsIn(0, round)).not.toContain("piglet");
      expect(queueFor(0, round, 0).some((r) => r.kind === "piglet")).toBe(false);
    }
    for (const kind of ["stoat", "skunk", "sow"] as const) expect([1, 2, 3].some((past) => kindsIn(0, ROUNDS + past).includes(kind))).toBe(true);
    expect([...RAIDER_ORDER].sort()).toEqual(Object.keys(RAIDERS).sort());
  });

  it("is warned of by the scout", () => {
    for (const kind of ["stoat", "skunk", "sow"] as const) {
      const g = newGame(0);
      g.round = firstRound(kind, 0)! - 1;
      expect(warnings(g, [], new Set()).find((w) => w.kind === kind)).toMatchObject({ next: true, wait: false });
      expect(warnings(g, [], new Set()).find((w) => w.kind === "piglet")).toBeUndefined();
    }
  });
});

it("carries on with a chase that was written down, and with raiders from before there were thieves", () => {
  const g = yard(["stoat", END - 1], ["fox", 300], ["skunk", 100]);
  g.eggs = 1;
  place(g, "henrietta", 800, 300);
  until(g, carrying);
  const copy = revive(JSON.parse(JSON.stringify(g)));
  for (let i = 0; i < 600; i++) {
    step(g);
    step(copy);
  }
  expect({ ...copy, events: [] }).toEqual({ ...g, events: [] });

  const old = JSON.parse(JSON.stringify(yard(["fox", 300])));
  delete old.raiders[0].loot;
  const back = revive(old);
  expect(back.raiders[0].loot).toBe(0);
  until(back, () => back.phase !== "wave");
  expect(back.eggs).toBe(YARDS[0].eggs - 1);
});
