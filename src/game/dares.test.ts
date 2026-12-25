import { describe, expect, it } from "vitest";
import type { Dare, DareId, Game } from "./types";
import { heldBack, tricksIn } from "./abilities";
import { letGo, takeBack } from "./birds";
import { TOUGHER, isAsleep, lineOn } from "./dared";
import { DARES, isDareRound, secondsLeft, takeDare } from "./dares";
import { playOn, sendEarly, sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { forkOf } from "./fork";
import { lastRound, ownRound } from "./legs";
import { marketAfter } from "./market";
import { isOn } from "./overlap";
import { RAIDERS } from "./raiders";
import { HZ, kindsIn, queueFor } from "./rounds";
import { newSeason, nextLeg } from "./season";
import { bare, bring, copy, put, rich, round, run, saved, until } from "./testing";
import { useKind } from "./tricks";
import { YARDS, pathsOf } from "./yards";

const IDS = Object.keys(DARES) as DareId[];
const SEEDS = [1, 2, 3, 5, 77, 12345, 0x7ffffffe];

/** Offers a dare of this sort before the next round. */
function dare(g: Game, id: DareId, change: Partial<Dare> = {}): Game {
  const next = g.round + 1;
  g.dare = { id, round: next, last: next + (id === "both" ? 1 : 0), pay: 50, state: "open", kind: null, line: 0, secs: 0, by: 0, ...change };
  return g;
}
/** The same, taken, with its round out and nobody there yet to end it. */
function trying(g: Game, id: DareId, change?: Partial<Dare>): Game {
  dare(g, id, change);
  expect(takeDare(g)).toBe(true);
  return round(g);
}
/** Sees everybody off. */
function clear(g: Game) {
  g.queue = [];
  g.raiders = [];
}

describe("when there is a dare", () => {
  it("never comes before the first two rounds, a boss, the last round, or just after a market", () => {
    for (const map of YARDS.keys())
      for (const seed of SEEDS) {
        const g = newGame(map, [], seed);
        const all = Array.from({ length: lastRound(g) }, (_, i) => i + 1).filter((n) => isDareRound(g, n));
        expect(all.length).toBeGreaterThanOrEqual(4);
        expect(all.length).toBeLessThanOrEqual(10);
        for (const n of all) {
          expect(n).toBeGreaterThan(2);
          expect(n).toBeLessThan(lastRound(g));
          expect(marketAfter(g, n - 1)).toBe(false);
          expect(kindsIn(map, n).some((kind) => RAIDERS[kind].boss)).toBe(false);
        }
      }
  });

  it("comes once or twice in a leg of a season, going by the yard's own rounds", () => {
    let legs = 0;
    let sum = 0;
    for (const seed of SEEDS) {
      let g = newSeason([], seed);
      for (let leg = 0; leg < g.season!.route.length; leg++) {
        if (leg) {
          g.phase = "won";
          g = nextLeg(g, 0, seed + leg);
        }
        const all = Array.from({ length: 10 }, (_, i) => i + 1).filter((n) => isDareRound(g, n));
        for (const n of all) expect(kindsIn(g.map, ownRound(g, n)).some((kind) => RAIDERS[kind].boss)).toBe(false);
        expect(all.length).toBeLessThanOrEqual(3);
        legs++;
        sum += all.length;
      }
    }
    expect(sum / legs).toBeGreaterThan(0.8);
    expect(sum / legs).toBeLessThan(2.2);
  });

  it("is the same one for the same seed, and not another after reloading", () => {
    const play = (reload: boolean) => {
      let g = newGame(0, [], 5);
      const seen: string[] = [];
      while (g.round < 20) {
        if (g.dare) seen.push(JSON.stringify(g.dare));
        sendRound(g);
        clear(g);
        step(g);
        g.offer = [];
        g.owed = 0;
        if (reload) g = saved(g);
      }
      return seen;
    };
    const seen = play(false);
    expect(seen.length).toBeGreaterThan(2);
    expect(play(true)).toEqual(seen);
  });

  it("is only for a yard, and not for the other things there are to play", () => {
    for (const way of ["yard", "puzzle", "fox", "field"] as const) {
      const g = { ...newGame(0, [], 5), way };
      let any = 0;
      while (g.round < 20) {
        if (g.dare) any++;
        sendRound(g);
        clear(g);
        step(g);
      }
      expect(any > 0).toBe(way === "yard");
    }
  });

  it("makes sense in its yard, in every round of every one", () => {
    for (const map of YARDS.keys()) {
      const g = rich(map);
      g.lately = { left: 900, out: 0, took: 1200 };
      for (let n = 3; n < 30; n++) {
        const able = IDS.filter((id) => DARES[id].fits(g, n));
        expect(able.length).toBeGreaterThan(1);
        expect(able).not.toContain("tricks");
        expect(able).not.toContain("sleep");
        if (YARDS[map].time === "night") expect(able).not.toContain("murk");
      }
    }
  });

  it("does not ask for no tricks of somebody who may do none", () => {
    const g = rich(0);
    put(g, "henrietta", 800, 300, [2, 0]);
    put(g, "duke", 760, 380, [2, 0]);
    expect(DARES.tricks.fits(g, 8)).toBe(true);
    g.rules = ["notricks"];
    expect(DARES.tricks.fits(g, 8)).toBe(false);
  });

  it("goes away with the round if nobody takes it, and changes nothing", () => {
    for (const id of IDS) {
      const g = dare(bare(0), id, { kind: "henrietta" });
      const plain = bare(0);
      sendRound(g);
      sendRound(plain);
      expect(g.dare).toBeNull();
      expect(copy(g.queue)).toEqual(copy(plain.queue));
    }
  });

  it("can be put back, and only between rounds", () => {
    const g = dare(bare(0), "tough");
    takeDare(g);
    expect(g.dare!.state).toBe("taken");
    takeDare(g);
    expect(g.dare!.state).toBe("open");
    takeDare(g);
    sendRound(g);
    expect(takeDare(g)).toBe(false);
    expect(g.dare!.state).toBe("taken");
  });
});

describe("holding one", () => {
  it("pays once, with its round, and counts it", () => {
    const g = trying(bare(0), "tough");
    clear(g);
    const corn = g.corn;
    g.events = [];
    step(g);
    const held = g.events.find((e) => e.t === "held")!;
    expect(g.corn - corn).toBe(50 + (held.t === "held" ? held.bonus : 0));
    expect(g.events).toContainEqual({ t: "dared", won: true, n: 50 });
    expect(g.dares).toBe(1);
    expect(g.dare).toBeNull();
  });

  it("pays when its own round is held, with another out on top of it", () => {
    const g = trying(bare(0), "tough");
    expect(sendEarly(g)).toBe(true);
    g.queue = g.queue.filter((c) => c.round > g.round + 1);
    step(g);
    expect(g.phase).toBe("wave");
    expect(g.dares).toBe(1);
    expect(g.dare).toBeNull();
  });

  it("costs nothing but the reward to lose", () => {
    const g = trying(bare(0), "clock", { secs: 1 });
    const { corn, eggs } = g;
    run(g, HZ + 5);
    expect(g.dare!.state).toBe("lost");
    expect(g).toMatchObject({ corn, eggs, phase: "wave" });
    clear(g);
    g.events = [];
    step(g);
    expect(g.events.some((e) => e.t === "dared")).toBe(false);
    expect(g.dares).toBe(0);
    expect(g.dare).toBeNull();
  });

  it("pays half under a lean harvest, near enough", () => {
    const offered = (rules: Game["rules"]) => {
      const g = newGame(0, rules, 5);
      while (!g.dare) {
        sendRound(g);
        clear(g);
        step(g);
      }
      return g.dare;
    };
    const [full, lean] = [offered([]), offered(["lean"])];
    expect(lean.id).toBe(full.id);
    expect(lean.pay).toBeGreaterThanOrEqual(full.pay * 0.4);
    expect(lean.pay).toBeLessThanOrEqual(full.pay * 0.6);
  });

  it("is kept in a saved game, in the middle of its round", () => {
    const g = trying(rich(0), "clock", { secs: 30 });
    run(g, 5 * HZ);
    const back = saved(g);
    expect(back.dare).toEqual(g.dare);
    expect(secondsLeft(back)).toBe(25);
    until(back, (g) => g.dare?.state === "lost");
  });

  it("is carried along through a season as a count", () => {
    const g = newSeason([], 3);
    Object.assign(g, { phase: "won", dares: 2 });
    expect(nextLeg(g, 0, 9)).toMatchObject({ dares: 2, dare: null });
  });

  it("does not come up again for playing on", () => {
    const g = bare(0);
    Object.assign(g, { phase: "won", round: 30, sent: 30 });
    playOn(g);
    expect(g.dare).toBeNull();
  });
});

describe("a saved game", () => {
  it("from before there were any has none, and goes on as it did", () => {
    const g = round();
    const old = copy(g) as Partial<Game>;
    delete old.dare;
    delete old.dared;
    delete old.dares;
    delete old.lately;
    const back = saved(old as Game);
    expect(back).toMatchObject({ dare: null, dared: [], dares: 0, lately: { left: 0, out: 0, took: 0 } });
    clear(back);
    step(back);
    expect(back.phase).toBe("build");
  });

  it("with nonsense in it has none", () => {
    for (const change of [{ id: "juggle" as DareId }, { round: 9, last: 9 }, { pay: NaN }, { id: "sleep" as const, kind: null }]) expect(saved(dare(bare(0), "tough", change)).dare).toBeNull();
    expect(saved(dare(bare(0), "tough")).dare).not.toBeNull();
  });
});

describe("each of them", () => {
  it("no tricks: lost by the first that is done, frozen or not", () => {
    const g = rich(0);
    put(g, "ziggy", 800, 300, [2, 0]);
    trying(g, "tricks");
    bring(g, "fox", 300, { hp: 1e4 });
    expect(useKind(g, "ziggy")).toBe(true);
    expect(g.dare!.state).toBe("lost");
  });

  it("the line: lost by whoever gets past it, on any path", () => {
    for (const map of YARDS.keys())
      for (const lane of pathsOf(map).keys()) {
        const g = trying(bare(map), "line", { line: 500 });
        const at = lineOn(map, lane, 500);
        // A gate may have put him on the other one.
        const r = bring(g, "weasel", 100, { lane });
        Object.assign(r, { lane, d: at - 20 });
        step(g);
        expect(g.dare!.state).toBe("taken");
        r.d = at + 1;
        step(g);
        expect(g.dare!.state).toBe("lost");
      }
  });

  it("the line: is past the fork, where there is one, so that it is across one way or the other", () => {
    for (const map of YARDS.keys()) for (const lane of pathsOf(map).keys()) expect(lineOn(map, lane, 5000)).toBeGreaterThan(forkOf(map)?.at ?? -1);
  });

  it("a rush: everybody is out in half the time", () => {
    const g = dare(bare(0), "rush");
    takeDare(g);
    sendRound(g);
    const last = Math.max(...queueFor(0, 1, 0).map((c) => c.at));
    expect(Math.max(...g.queue.map((c) => c.at - g.tick))).toBe(Math.ceil(last / 2));
  });

  it("tougher: a third more health, and only for its own round", () => {
    const g = trying(bare(0), "tough");
    expect(bring(g, "wolf", 100).max).toBe(Math.round(RAIDERS.wolf.hp * TOUGHER));
    g.queue.unshift({ kind: "badger", at: g.tick, round: 2, lane: 0 });
    step(g);
    expect(g.raiders.find((r) => r.kind === "badger")!.max).toBe(RAIDERS.badger.hp);
  });

  it("two at once: the second goes out with the first, and it pays for holding both", () => {
    const g = dare(bare(0), "both");
    takeDare(g);
    const { corn } = g;
    sendRound(g);
    expect(g.sent).toBe(2);
    expect(g.corn).toBeGreaterThan(corn);
    g.queue = g.queue.filter((c) => c.round === 2);
    step(g);
    expect(g).toMatchObject({ round: 1, dares: 0 });
    clear(g);
    step(g);
    expect(g).toMatchObject({ round: 2, dares: 1 });
  });

  it("sleep: every one of a kind, bought late or sold and had back, and nobody else", () => {
    const g = rich(0);
    const hen = put(g, "henrietta", 800, 300, [2, 0]);
    const ziggy = put(g, "ziggy", 760, 380, [2, 0]);
    trying(g, "sleep", { kind: "henrietta" });
    const late = put(g, "henrietta", 700, 300);
    expect([hen, late, ziggy].map((b) => isAsleep(g, b))).toEqual([true, true, false]);
    expect(heldBack(g, hen)).toBe("asleep");
    expect(tricksIn(g).map((t) => t.kind)).toEqual(["ziggy"]);
    const sold = letGo(g, hen.id)!;
    expect(takeBack(g, sold)).toBe(true);
    expect(isAsleep(g, hen)).toBe(true);
    bring(g, "wolf", 400, { hp: 1e5 });
    for (let i = 0; i < 300; i++) {
      step(g);
      expect(g.shots.every((s) => s.from === ziggy.id)).toBe(true);
    }
    clear(g);
    step(g);
    expect(isAsleep(g, hen)).toBe(false);
  });

  it("fog: everybody sees less far until it lifts, and indoors the lanterns go out", () => {
    for (const [name, piece] of [["Long Meadow", "fog"], ["The Barn", "lamps"]] as const) {
      const g = rich(YARDS.findIndex((y) => y.name === name));
      g.towers.push(copy(put(rich(0), "henrietta", 800, 300)));
      const b = g.towers[0];
      const { range } = b.s;
      trying(g, "murk");
      expect(isOn(g, piece)).toBe(true);
      expect(b.s.range).toBeLessThan(range);
      clear(g);
      step(g);
      expect(isOn(g, piece)).toBe(false);
      expect(b.s.range).toBe(range);
    }
  });
});
