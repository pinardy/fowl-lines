import { describe, expect, it } from "vitest";
import type { Game, GameEvent, LostChick, Raider, RaiderId, Way } from "./types";
import { CHEERS, JOINS } from "./chick";
import { sendEarly, sendRound, step } from "./engine";
import { newField, setFences } from "./fencing";
import { FLOCK } from "./flock";
import { newGame } from "./fresh";
import { LONG, SHORT } from "./fork";
import { underfoot } from "./frost";
import { swing } from "./gate";
import { sit } from "./hatch";
import { putThing, takeUp } from "./kit";
import { fenceBetween, postAt } from "./openfield";
import { LAMPS, crossingsOf, dueAt } from "./railway";
import { revive } from "./revive";
import { fordsOf, isWading } from "./river";
import { HZ, queueFor } from "./rounds";
import { nextLeg, routeOf } from "./season";
import { HEAD_START, cartLane, setPieceOf } from "./setpieces";
import { OPEN_WAY, SHUT_WAY } from "./twoways";
import { swingWicket } from "./wicket";
import { YARDS, nearestLane, pathOf, pointAt } from "./yards";
import { copy, names, put, run, saved, until, upTo, yardOf } from "./testing";

// The lost chick, and seeing her home.

/** The first round of a yard that she comes in, or 0. */
const when = (map: number): number => upTo(30).find((round) => setPieceOf(map, round) === "chick") ?? 0;
/** Every yard she comes to, by name. */
const HERS = YARDS.map((yard, map) => [yard.name, map] as const).filter(([, map]) => when(map));
/** A yard about to have her in it. */
const before = (map = 0, change: Partial<Game> = {}): Game => Object.assign(newGame(map, change.rules), { round: when(map) - 1, sent: when(map) - 1, corn: 1e6, scarecrow: null }, change);
/** The same with her in it, and nobody else until the end of time. */
function alone(map = 0, d = 700, change: Partial<Game> = {}): { g: Game; c: LostChick } {
  const g = before(map, change);
  sendRound(g);
  g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
  g.chick!.next = 1e9;
  stand(g, d);
  return { g, c: g.chick! };
}
/** Puts her somewhere else along the path. */
function stand(g: Game, d: number) {
  const { x, y } = pointAt(pathOf(g.map, g.chick!.lane), d);
  Object.assign(g.chick!, { d, x, y });
}
/** Somebody so far ahead of her, or behind. */
function meet(g: Game, kind: RaiderId, ahead: number, change: Partial<Raider> = {}): Raider {
  const c = g.chick!;
  g.queue.unshift({ kind, at: g.tick, round: g.sent, lane: c.lane });
  const { d, lane } = c;
  step(g);
  const r = g.raiders[g.raiders.length - 1];
  Object.assign(c, { d, lane });
  Object.assign(r, { d: d + ahead, lane, hp: 1e6, max: 1e6 }, change);
  return r;
}
const count = (all: readonly GameEvent[], t: GameEvent["t"]) => names(all).filter((name) => name === t).length;

describe("a round with a lost chick in it", () => {
  it.each(HERS)("has her set out by herself in %s, and home if nobody has her", (_, map) => {
    const round = when(map);
    expect(queueFor(map, round, 0)[0].at).toBeGreaterThan(HEAD_START * HZ);
    const g = before(map);
    sendRound(g);
    expect(g.chick).toMatchObject({ lane: cartLane(map, round), d: 0, doing: "walk", by: 0 });
    g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
    const { corn } = g;
    const did = new Set<string>();
    const all = until(g, () => {
      if (g.chick) did.add(g.chick.doing);
      return !g.chick;
    });
    expect(did).toEqual(new Set(["walk", "look", "home"]));
    expect(count(all, "chickHome")).toBe(1);
    expect(g).toMatchObject({ gift: JOINS, corn, eggsLost: 0 });
  });

  it("comes in the open field, and in no puzzle, night as the fox, rush or duel", () => {
    const g: Game = { ...newField(), round: 15, sent: 15 };
    sendRound(g);
    expect(g.chick).not.toBeNull();
    for (const way of ["puzzle", "fox", "rush", "duel"] satisfies Way[]) {
      const other = before(0, { way });
      sendRound(other);
      expect(other.chick).toBeNull();
    }
  });

  it("is the one the yard has for it, in a long season", () => {
    // Any leg at all will do, as long as she is in it.
    let g = nextLeg({ ...newGame(0), season: { route: routeOf(1), leg: 0 } }, 0, 1);
    let met = 0;
    for (let leg = 1; leg < g.season!.route.length; leg++) {
      for (const n of upTo(10)) {
        const at: Game = { ...copy(g), round: n - 1, sent: n - 1 };
        sendRound(at);
        if (at.chick) met++;
      }
      if (leg + 1 < g.season!.route.length) g = nextLeg(g, 0, 1);
    }
    expect(met).toBeGreaterThan(0);
  });

  it("plays out the same after a save, with the next round sent on top of it", () => {
    for (const [, map] of HERS) {
      const g = before(map);
      g.eggs = 1e6;
      sendRound(g);
      sendEarly(g);
      for (const secs of [9, 14, 14]) {
        for (let i = 0; i < HZ * secs; i++) step(g);
        const other = saved(g);
        expect(other).toEqual({ ...g, events: [] });
        run(other, HZ * 14);
        const same = copy({ ...g, events: [] });
        run(same, HZ * 14);
        expect({ ...other, events: [] }).toEqual({ ...same, events: [] });
      }
    }
  });
});

describe("on her way", () => {
  it("stops to look at things, and at the scarecrow as she goes by", () => {
    const { g, c } = alone(0, 300);
    const at = pointAt(pathOf(0, c.lane), 700);
    const g2 = before(0, { scarecrow: { ...newGame(0).scarecrow!, x: at.x + 60, y: at.y } });
    sendRound(g2);
    g2.queue = [...g.queue];
    const stops: number[] = [];
    until(g2, () => {
      if (g2.chick?.doing === "look" && g2.chick.t === 0) stops.push(g2.chick.d);
      return g2.chick!.d > 900;
    });
    expect(stops.length).toBeGreaterThan(2);
    expect(stops.some((d) => Math.hypot(pointAt(pathOf(0, c.lane), d).x - at.x - 60, pointAt(pathOf(0, c.lane), d).y - at.y) < 85)).toBe(true);
  });

  it("runs from somebody close behind, and not from anybody in the air", () => {
    for (const [kind, doing] of [["badger", "run"], ["magpie", "walk"]] as const) {
      const { g, c } = alone();
      const r = meet(g, kind, -50);
      step(g);
      expect(c.doing).toBe(doing);
      if (doing === "walk") continue;
      // And goes back to dawdling once he is a long way off.
      r.d = c.d - 300;
      step(g);
      expect(c.doing).toBe("walk");
    }
  });

  it("keeps behind whoever has got ahead of her", () => {
    const { g, c } = alone();
    const r = meet(g, "sow", 60, { stunUntil: 1e9 });
    run(g, HZ * 20);
    expect(r.d - c.d).toBeGreaterThan(30);
    expect(c.by).toBe(0);
  });

  it("skips the rest of the way when they have all been seen off, though the round is over", () => {
    const { g, c } = alone();
    g.queue = [];
    step(g);
    expect(g.phase).toBe("build");
    expect(c.doing).toBe("skip");
    const from = g.tick;
    // The clock is not going between rounds, but she is.
    let ticks = 0;
    for (; g.chick && ticks < HZ * 60; ticks++) step(g);
    expect(ticks).toBeLessThan(HZ * 25);
    expect(g.tick).toBeGreaterThanOrEqual(from);
    expect(g.gift).toBe(JOINS);
  });

  it("goes the way the gate points", () => {
    const map = yardOf("Crossroads");
    for (const way of [SHORT, LONG]) {
      const { g, c } = alone(map, 20);
      if (g.gate!.way !== way) expect(swing(g)).toBe(true);
      step(g);
      expect(c.lane).toBe(way);
    }
  });

  it("waits for a train, wades through a flood and slides on the ice", () => {
    const rails = yardOf("The Railway");
    const line = crossingsOf(rails)[0];
    const { g, c } = alone(rails, line.d - 60);
    let waited = 0;
    until(g, () => {
      const coming = dueAt(g, line.s) < LAMPS;
      if (coming && c.v === 0 && c.d < line.d) waited++;
      if (c.d > line.d + 40) stand(g, line.d - 60);
      return waited > 60;
    });
    expect(waited).toBeGreaterThan(60);

    const ford = yardOf("The Ford");
    const wet = fordsOf(ford)[cartLane(ford, when(ford))].indexOf(1);
    const speed = (map: number, d: number, change: (g: Game) => void = () => {}) => {
      const { g, c } = alone(map, d);
      change(g);
      step(g);
      return c.v;
    };
    let deep = 0;
    for (let d = 0; d < 1600 && !deep; d += 10) if (isWading(ford, { lane: 0, d } as Raider) && isWading(ford, { lane: 0, d: d + 20 } as Raider)) deep = d + 10;
    expect(wet).toBeGreaterThan(-1);
    expect(speed(ford, deep, (g) => (g.dam = 1e9))).toBeCloseTo(speed(ford, deep) / 2);

    const winter = yardOf("Winter Yard");
    let icy = 0;
    const ice = newGame(winter);
    for (let d = 0; d < 1700 && !icy; d += 10) if (underfoot(ice, 0, d) === "ice" && underfoot(ice, 0, d + 20) === "ice") icy = d + 10;
    expect(speed(winter, icy)).toBeGreaterThan(speed(0, 700) * 1.3);
  });

  it("finds the path again if the fences are moved between rounds", () => {
    const g: Game = { ...newField(), round: 15, sent: 15 };
    sendRound(g);
    g.queue = [];
    stand(g, 300);
    run(g, 5);
    expect(g.phase).toBe("build");
    const { x, y } = g.chick!;
    expect(setFences(g, [0, 1, 2, 3].map((row) => fenceBetween([4, row], [4, row + 1])), true)).toBe(true);
    step(g);
    const c = g.chick!;
    expect(Math.hypot(c.x - x, c.y - y)).toBeLessThan(nearestLane(g.map, x, y).gap + 5);
    expect(nearestLane(g.map, c.x, c.y).gap).toBeLessThan(2);
    until(g, () => !g.chick);
    expect(g.gift).toBe(JOINS);
  });
});

describe("a gate in the open field", () => {
  it("turns her round like anybody else, and can be taken away with her still on the path", () => {
    const g: Game = { ...newField(), round: 15, sent: 15, scarecrow: null };
    expect(setFences(g, [0, 1, 2, 3].map((row) => fenceBetween([5, row], [5, row + 1])), true)).toBe(true);
    const [a, b] = [postAt([5, 1]), postAt([5, 2])];
    expect(putThing(g, "gate", { x: a.x, y: (a.y + b.y) / 2 })).toBe(true);
    if (!g.wicket.open) expect(swingWicket(g)).toBe(true);
    sendRound(g);
    step(g);
    expect(g.chick!.lane).toBe(OPEN_WAY);
    expect(swingWicket(g)).toBe(true);
    step(g);
    expect(g.chick!.lane).toBe(SHUT_WAY);
    g.queue = [];
    step(g);
    expect(swingWicket(g)).toBe(true);
    run(g, 5);
    expect(g.chick!.lane).toBe(OPEN_WAY);
    expect(takeUp(g, g.kit[0])).toBe(true);
    until(g, () => !g.chick);
    expect(g.gift).toBe(JOINS);
  });
});

describe("somebody who catches her", () => {
  it("turns round with her, goes slower, and puts her down when he is seen off", () => {
    const { g, c } = alone();
    const r = meet(g, "wolf", -12);
    const all = run(g, 30);
    expect(count(all, "caught")).toBe(1);
    expect(r.chick).toBe(true);
    expect(c).toMatchObject({ by: r.id, doing: "held" });
    const { d, v } = r;
    run(g, 60);
    expect(r.d).toBeLessThan(d);
    expect(v).toBeLessThan(0);
    expect(Math.abs(c.d - r.d)).toBeLessThan(1);
    r.hp = 0;
    const after = run(g, 3);
    expect(count(after, "letGo")).toBe(1);
    expect(c).toMatchObject({ by: 0, doing: "run" });
    expect(g.chick).toBe(c);
    // Nobody picks her straight up again.
    const next = meet(g, "wolf", -5, { v: 0 });
    run(g, 20);
    expect(next.chick).toBe(false);
  });

  it("is gone with her if he gets to the hedge, and nothing else is lost", () => {
    const { g } = alone();
    const { eggs, corn } = g;
    meet(g, "wolf", -12);
    const all = until(g, () => !g.chick);
    expect(count(all, "lostAgain")).toBe(1);
    expect(g.raiders).toHaveLength(0);
    expect(g).toMatchObject({ eggs, corn, eggsLost: 0, gift: null });
  });

  it("is never a boss, a flier, a digger, one who is seeing stars, or anybody by the hedge", () => {
    const meetings: [RaiderId, Partial<Raider>, number][] = [
      ["reynard", {}, 700],
      ["magpie", {}, 700],
      ["mole", {}, 700],
      ["ratking", {}, 700],
      ["wolf", { stunUntil: 1e9 }, 700],
      ["wolf", { loot: 1 }, 700],
      ["wolf", {}, 300],
    ];
    for (const [kind, change, d] of meetings) {
      const { g, c } = alone(0, d);
      meet(g, kind, -10, change);
      const all = run(g, 30);
      expect([kind, d, count(all, "caught"), c.by]).toEqual([kind, d, 0, 0]);
    }
  });

  it("has only the one hand for her, so two do not have her at once", () => {
    const { g } = alone();
    meet(g, "wolf", -12);
    meet(g, "wolf", -8);
    run(g, 40);
    expect(g.raiders.filter((r) => r.chick)).toHaveLength(1);
  });
});

describe("home safely", () => {
  /** On the doorstep. */
  const nearly = (change: Partial<Game> = {}) => {
    const set = alone(0, 1, change);
    stand(set.g, pathOf(0, set.c.lane).length - 40);
    step(set.g);
    return set;
  };
  const home = (g: Game) => until(g, () => g.chick?.doing === "home");

  it("she joins the flock, and is there to be put down for nothing", () => {
    const { g } = nearly();
    const { corn } = g;
    home(g);
    expect(g).toMatchObject({ gift: "pip", corn });
    put(g, "pip", 790, 330);
    expect(g).toMatchObject({ gift: null, corn });
    let ticks = 0;
    for (; g.chick; ticks++) step(g);
    expect(ticks).toBeLessThanOrEqual(CHEERS);
  });

  it("she brings what a Pip costs instead, if there is an egg on the go or no room for another Pip", () => {
    const egg = nearly();
    egg.g.round = egg.g.sent - 1;
    const hen = put(egg.g, "henrietta", 790, 330);
    hen.sits = 1;
    const was = egg.g.corn;
    home(egg.g);
    expect(egg.g).toMatchObject({ gift: null, corn: was + FLOCK.pip.cost });
    expect(sit(egg.g, hen.id)).toBe(false);

    const hatched = nearly({ gift: "dot" });
    home(hatched.g);
    expect(hatched.g).toMatchObject({ gift: "dot", corn: 1e6 + FLOCK.pip.cost });

    const pairs = nearly({ rules: ["pairs"] });
    put(pairs.g, "pip", 790, 330);
    put(pairs.g, "pip", 790, 400);
    const { corn } = pairs.g;
    home(pairs.g);
    expect(pairs.g).toMatchObject({ gift: null, corn: corn + FLOCK.pip.cost });

    const lean = nearly({ rules: ["lean"], gift: "dot" });
    home(lean.g);
    expect(lean.g.corn).toBe(1e6 + FLOCK.pip.cost / 2);
  });

  it("she is home at once if there is another behind her, whoever has her", () => {
    const { g, c } = alone();
    const r = meet(g, "wolf", -12);
    run(g, 20);
    expect(c.by).toBe(r.id);
    Object.assign(g, { phase: "build", round: when(0) - 1, sent: when(0) - 1 });
    sendRound(g);
    expect(g.gift).toBe(JOINS);
    expect(r.chick).toBe(false);
    expect(g.chick).toMatchObject({ d: 0, by: 0 });
    // The first has the free place, so the second has corn.
    const { corn } = g;
    g.raiders = [];
    g.queue = [];
    until(g, () => !g.chick);
    expect(g.corn).toBeGreaterThanOrEqual(corn + FLOCK.pip.cost);
  });
});

describe("a saved game", () => {
  it("from before she was thought of has no chick, and nobody with one", () => {
    const old = copy(before(0)) as unknown as Record<string, unknown>;
    delete old.chick;
    expect(revive(old as unknown as Game).chick).toBeNull();
  });

  it("that makes no sense loses her, and leaves nobody holding nothing", () => {
    const { g } = alone();
    meet(g, "wolf", -12);
    run(g, 30);
    expect(saved(g).raiders[0].chick).toBe(true);
    for (const change of [{ d: null }, { lane: 9 }, { doing: "fly" }, { x: "5" }] as unknown as Partial<LostChick>[]) {
      const other = saved({ ...g, chick: { ...g.chick!, ...change } });
      expect(other.chick).toBeNull();
      expect(other.raiders[0].chick).toBe(false);
      run(other, 60);
    }
  });
});
