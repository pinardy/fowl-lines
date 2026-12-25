import { describe, expect, it } from "vitest";
import { isRecord, readStore, record } from "../ui/store";
import type { Game, GameEvent } from "./types";
import { place, sell, spotFor, upgrade } from "./birds";
import { playOn, sendEarly, sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { GOLD_PAYS } from "./golden";
import { FEW, HURRIED, MEDALS, RULES, bestBird, medalsFor } from "./honours";
import { loseEggs } from "./mischief";
import { EARLY_SHARE, MOST_OUT, earlyCorn, latestRound, roundsOut, shareLeft, whyNotEarly } from "./overlap";
import { RAIDERS } from "./raiders";
import { revive } from "./revive";
import { queueFor, roundPay } from "./rounds";
import { warnings } from "./scout";
import { ROUNDS, YARDS } from "./yards";
import { bare, put, rich, saved } from "./testing";

/** Takes every raider of a round out of the game, wherever it has got to, without paying for any of them. */
function clear(g: Game, round: number) {
  g.queue = g.queue.filter((c) => c.round !== round);
  g.raiders = g.raiders.filter((r) => r.round !== round);
}
/** Moves on a tick, and says which rounds were held in it. */
function tick(g: Game): number[] {
  g.events.length = 0;
  step(g);
  return g.events.flatMap((e) => (e.t === "held" ? [e.n] : []));
}
/** A yard with a round out, and as many more on top of it. */
function out(more: number, from: number = 0, rules: Game["rules"] = []): Game {
  const g = { ...newGame(0, rules), golden: false };
  g.round = from;
  sendRound(g);
  for (let i = 0; i < more; i++) expect(sendEarly(g)).toBe(true);
  return g;
}
const RICH = 100000;

describe("sending a round early", () => {
  it("puts it on top of the one before, each raider keeping its own round", () => {
    const g = out(1);
    expect(g).toMatchObject({ phase: "wave", round: 0, sent: 2 });
    expect(g.queue).toHaveLength(queueFor(0, 1, 0).length + queueFor(0, 2, 0).length);
    expect(g.queue.map((c) => c.at)).toEqual(g.queue.map((c) => c.at).sort((a, b) => a - b));
    expect(roundsOut(g)).toEqual([1, 2]);
  });

  it("is refused between rounds, past three at once, and past the last round until the yard is won", () => {
    expect(sendEarly(newGame(0))).toBe(false);
    const g = out(MOST_OUT - 1);
    const corn = g.corn;
    expect(whyNotEarly(g)).not.toBe("");
    expect(sendEarly(g)).toBe(false);
    expect(g).toMatchObject({ corn, sent: MOST_OUT });
    const last = out(1, ROUNDS - 2);
    expect(latestRound(last)).toBe(ROUNDS);
    expect(sendEarly(last)).toBe(false);
    last.onward = true;
    expect(sendEarly(last)).toBe(true);
  });

  it("does not let the ordinary button, or auto, send one on top of another", () => {
    const g = out(0);
    expect(sendRound(g)).toBe(false);
    expect(g.sent).toBe(1);
  });

  it("pays for what is still about, and less as it is dealt with", () => {
    const g = out(0, 9);
    const full = earlyCorn(g);
    expect(shareLeft(g, 10)).toBe(1);
    expect(Math.abs(full - roundPay(11) * EARLY_SHARE)).toBeLessThanOrEqual(2.5);
    g.queue.length = Math.floor(g.queue.length / 3);
    expect(earlyCorn(g)).toBeLessThan(full);
    g.queue = g.queue.slice(0, 1);
    expect(earlyCorn(g)).toBe(5);
    const corn = g.corn;
    sendEarly(g);
    expect(g.corn).toBe(corn + 5);
    expect(g.events).toContainEqual(expect.objectContaining({ t: "round", n: 11, early: 5 }));
  });

  it("counts a hurt raider as partly dealt with, and never more than the whole round", () => {
    const g = out(0, 19);
    for (let i = 0; i < 120; i++) step(g);
    const boss = g.raiders.find((r) => r.kind === "reynard")!;
    const before = shareLeft(g, 20);
    boss.hp = 1;
    expect(shareLeft(g, 20)).toBeLessThan(before - 0.2);
    for (let i = 0; i < 9; i++) g.raiders.push({ ...boss, hp: boss.max, id: 9000 + i });
    expect(shareLeft(g, 20)).toBe(1);
  });

  it("tells the scout what is really next", () => {
    const g = newGame(0);
    g.round = 6;
    sendRound(g);
    expect(warnings(g, [], new Set()).find((w) => w.kind === "mole")).toMatchObject({ round: 8, next: true, wait: true });
    sendEarly(g);
    expect(warnings(g, [], new Set()).find((w) => w.kind === "mole")).toBeUndefined();
    expect(warnings(g, [], new Set()).find((w) => w.kind === "hawk")).toMatchObject({ round: 9, next: true });
  });
});

describe("which rounds are held", () => {
  it("pays for them one at a time when they are cleared in order", () => {
    const g = out(2);
    const corn = g.corn;
    clear(g, 1);
    expect(tick(g)).toEqual([1]);
    expect(g).toMatchObject({ phase: "wave", round: 1, corn: corn + roundPay(1) });
    expect(tick(g)).toEqual([]);
    clear(g, 2);
    expect(tick(g)).toEqual([2]);
    clear(g, 3);
    expect(tick(g)).toEqual([3]);
    expect(g).toMatchObject({ phase: "build", round: 3, corn: corn + roundPay(1) + roundPay(2) + roundPay(3) });
    expect(tick(g)).toEqual([]);
  });

  it("makes a later one wait for an earlier one, and then pays once for each", () => {
    const g = out(2);
    const corn = g.corn;
    clear(g, 3);
    expect(tick(g)).toEqual([]);
    clear(g, 2);
    expect(tick(g)).toEqual([]);
    expect(g).toMatchObject({ phase: "wave", round: 0, corn });
    // Three are still out, as far as sending more goes.
    expect(sendEarly(g)).toBe(false);
    clear(g, 1);
    expect(tick(g)).toEqual([1, 2, 3]);
    expect(g).toMatchObject({ phase: "build", round: 3, corn: corn + roundPay(1) + roundPay(2) + roundPay(3) });
  });

  it("goes by who is there, so a raider that turns up late still holds its round up", () => {
    const g = out(1);
    for (let i = 0; i < 60; i++) step(g);
    const late = { ...g.raiders.find((r) => r.round === 1)!, id: 9999 };
    clear(g, 1);
    g.raiders.push(late);
    expect(tick(g)).toEqual([]);
    clear(g, 2);
    expect(tick(g)).toEqual([]);
    clear(g, 1);
    expect(tick(g)).toEqual([1, 2]);
  });

  it("room is made for another as soon as the oldest is held", () => {
    const g = out(2);
    clear(g, 1);
    step(g);
    expect(sendEarly(g)).toBe(true);
    expect(roundsOut(g)).toEqual([2, 4]);
  });

  it("wins only when the round before the last is over too", () => {
    const g = out(1, ROUNDS - 2);
    clear(g, ROUNDS);
    expect(tick(g)).toEqual([]);
    expect(g.phase).toBe("wave");
    clear(g, ROUNDS - 1);
    expect(tick(g)).toEqual([ROUNDS - 1, ROUNDS]);
    expect(g).toMatchObject({ phase: "won", round: ROUNDS });
    expect(g.events.filter((e: GameEvent) => e.t === "won")).toHaveLength(1);
  });

  it("wins properly when they go in order, and again overlaps once playing on", () => {
    const g = out(1, ROUNDS - 2);
    clear(g, ROUNDS - 1);
    tick(g);
    expect(g).toMatchObject({ phase: "wave", round: ROUNDS - 1 });
    clear(g, ROUNDS);
    tick(g);
    expect(g.phase).toBe("won");
    playOn(g);
    sendRound(g);
    expect(sendEarly(g)).toBe(true);
    clear(g, ROUNDS + 1);
    clear(g, ROUNDS + 2);
    expect(tick(g)).toEqual([ROUNDS + 1, ROUNDS + 2]);
    expect(g.phase).toBe("build");
  });

  it("can be lost with two out, without paying for either", () => {
    const g = out(1);
    const corn = g.corn;
    g.eggs = 1;
    for (let i = 0; i < 60 * 200 && g.phase === "wave"; i++) step(g);
    expect(g).toMatchObject({ phase: "lost", round: 0, eggs: 0, corn });
    expect(sendEarly(g)).toBe(false);
  });

  it("plays out the same after being saved in the middle", () => {
    const g = out(2);
    g.corn = RICH;
    for (const [x, y] of [[800, 300], [880, 300], [800, 345], [880, 345], [600, 350], [680, 350]]) place(g, "pip", x, y);
    for (let i = 0; i < 400; i++) step(g);
    const other = saved(g);
    expect(other).toEqual({ ...g, events: [] });
    for (const game of [g, other]) for (let i = 0; i < 60 * 300 && game.phase === "wave"; i++) step(game);
    expect(g).toMatchObject({ phase: "build", round: 3 });
    expect({ ...other, events: [] }).toEqual({ ...g, events: [] });
  });

  it("knows which round an old save was in the middle of", () => {
    const old = JSON.parse(JSON.stringify(out(0, 4)));
    delete old.sent;
    const g = revive(old);
    expect(roundsOut(g)).toEqual([5, 5]);
    clear(g, 5);
    expect(tick(g)).toEqual([5]);
    expect(g.phase).toBe("build");
  });
});

describe("birds who go by the round", () => {
  const with_ = (kind: "goldie" | "tom", path: number, steps: number) => {
    const g = newGame(0);
    g.corn = RICH;
    const b = kind === "tom" ? place(g, kind, 840, 400)! : place(g, kind, 300, 400)!;
    for (let i = 0; i < steps; i++) expect(upgrade(g, b.id, path)).toBe(true);
    return { g, b };
  };

  it("gives Goldie four scratches a round, however close together they come", () => {
    const { g, b } = with_("goldie", 0, 0);
    sendRound(g);
    sendEarly(g);
    sendEarly(g);
    // Somebody who will never get there, to keep the round going.
    clear(g, 2);
    clear(g, 3);
    g.queue = [{ ...g.queue[0], at: g.tick + 60 * 200 }];
    const corn = g.corn;
    for (let i = 0; i < 60 * 100; i++) step(g);
    expect(g.corn - corn).toBe(3 * 4 * 9);
    expect(b.left).toBe(0);
  });

  it("pays the early bird once for each round, and Broody once for each round held", () => {
    const early = with_("goldie", 1, 1).g;
    const before = early.corn;
    sendRound(early);
    const bonus = earlyCorn(early);
    sendEarly(early);
    expect(early.corn).toBe(before + 50 + bonus);
    const { g } = with_("goldie", 1, 2);
    sendRound(g);
    sendEarly(g);
    g.eggs = 10;
    clear(g, 2);
    step(g);
    expect(g.eggs).toBe(10);
    clear(g, 1);
    step(g);
    expect(g.eggs).toBe(12);
  });

  it("heals Tom when a round starts in the quiet, not when one is called over his head", () => {
    const { g, b } = with_("tom", 1, 1);
    b.hp = 5;
    sendRound(g);
    expect(b.hp).toBe(b.s.hp);
    b.hp = 5;
    sendEarly(g);
    expect(b.hp).toBe(5);
  });
});

describe("medals", () => {
  /** Holds the last round. */
  const finish = (g: Game): Game => {
    g.round = ROUNDS - 1;
    if (g.phase === "build") sendRound(g);
    g.sent = ROUNDS;
    g.queue = [];
    g.raiders = [];
    step(g);
    expect(g.phase).toBe("won");
    return g;
  };

  it("are all there for a game that did everything", () => {
    const g = newGame(0);
    g.hurried = HURRIED;
    expect(finish(g).medals).toEqual(MEDALS.map((m) => m.id));
  });

  it("are not given before the last round, or for losing", () => {
    const g = out(0);
    clear(g, 1);
    step(g);
    expect(g.medals).toEqual([]);
    expect(record(readStore({}), g).medals![0]).toEqual([]);
  });

  it("want every egg, and laying another does not bring one back", () => {
    const g = newGame(0);
    sendRound(g);
    g.queue.length = 1;
    for (let i = 0; i < 60 * 200 && g.phase === "wave"; i++) step(g);
    expect(g).toMatchObject({ eggs: YARDS[0].eggs - 1, eggsLost: 1 });
    g.eggs = YARDS[0].eggs;
    expect(finish(g).medals).not.toContain("eggs");
  });

  it("only count an egg once it is gone for good", () => {
    const g = newGame(0);
    // Picked up, and dropped again.
    g.eggs--;
    g.eggs++;
    expect(g.eggsLost).toBe(0);
    // Picked up, and carried off.
    g.eggs--;
    loseEggs(g, 1, true);
    expect(g).toMatchObject({ eggs: YARDS[0].eggs - 1, eggsLost: 1 });
    loseEggs(g, 99);
    expect(g).toMatchObject({ eggs: 0, eggsLost: YARDS[0].eggs });
  });

  it("remember Goldie, and the most birds there have been, after they are sold", () => {
    const g = newGame(0);
    g.corn = RICH;
    const goldie = place(g, "goldie", 300, 400)!;
    sell(g, goldie.id);
    const crowd = [];
    for (let i = 0; i <= FEW; i++) crowd.push(place(g, "pip", 100 + i * 45, 690)!.id);
    crowd.forEach((id) => sell(g, id));
    expect(g.towers).toHaveLength(0);
    expect(finish(saved(g)).medals).toEqual(["held", "eggs", "golden"]);
    const few = newGame(0);
    few.corn = RICH;
    for (let i = 0; i < FEW; i++) place(few, "pip", 100 + i * 45, 690);
    expect(finish(few).medals).toContain("few");
  });

  it("only count a round as hurried with half of the last one still about", () => {
    const g = out(0);
    g.queue.length = 3;
    sendEarly(g);
    expect(g.hurried).toBe(0);
    sendEarly(g);
    expect(g.hurried).toBe(1);
  });

  it("are settled when the yard is won, whatever happens after", () => {
    const g = newGame(0);
    g.goldie = true;
    finish(g);
    const won = [...g.medals];
    playOn(g);
    g.hurried = 99;
    g.goldie = false;
    sendRound(g);
    g.queue = [];
    step(g);
    expect(g).toMatchObject({ round: ROUNDS + 1, phase: "build", medals: won });
  });

  it("are not handed to a game that was going before anybody was counting", () => {
    const old = JSON.parse(JSON.stringify(newGame(0)));
    for (const key of ["sent", "rules", "eggsLost", "goldie", "peak", "hurried", "watched", "medals"]) delete old[key];
    old.round = 12;
    const g = saved(revive(old));
    expect(g).toMatchObject({ watched: false, rules: [], medals: [] });
    g.hurried = 99;
    expect(finish(g).medals).toEqual(["held"]);
    expect(medalsFor(newGame(0)).length).toBeGreaterThan(1);
  });
});

describe("handicaps", () => {
  it("are none unless asked for, and are kept with the game", () => {
    expect(newGame(0).rules).toEqual([]);
    const all = RULES.map((r) => r.id);
    expect(saved(newGame(0, all)).rules).toEqual(all);
  });

  it("lean: raiders, rounds and early sending pay half, Goldie does not", () => {
    const run = (rules: Game["rules"]) => {
      const g = newGame(0, rules);
      g.corn = RICH;
      for (const [x, y] of [[800, 300], [880, 300], [800, 345]]) place(g, "henrietta", x, y);
      const corn = g.corn;
      sendRound(g);
      while (g.phase === "wave") step(g);
      return g.corn - corn;
    };
    expect(run([])).toBe(8 * RAIDERS.fox.corn + roundPay(1) + GOLD_PAYS);
    expect(run(["lean"])).toBe(8 * 2 + roundPay(1) / 2 + GOLD_PAYS / 2);
    expect(earlyCorn(out(0, 9, ["lean"]))).toBe(Math.floor(earlyCorn(out(0, 9)) / 2));
  });

  it("swift: raiders get a quarter further", () => {
    const far = (rules: Game["rules"]) => {
      const g = out(0, 0, rules);
      g.scarecrow = null;
      while (!g.raiders.length) step(g);
      for (let i = 0; i < 99; i++) step(g);
      return g.raiders[0].d;
    };
    expect(far(["swift"])).toBeCloseTo(far([]) * 1.25);
  });

  it("keeps: nobody is sold", () => {
    const g = newGame(0, ["keeps"]);
    const b = place(g, "henrietta", 800, 300)!;
    const corn = g.corn;
    expect(sell(g, b.id)).toBe(false);
    expect(g).toMatchObject({ corn });
    expect(g.towers).toHaveLength(1);
  });

  it("pairs: two of a bird and no more, until one is gone", () => {
    const g = bare(0, ["pairs"]);
    g.corn = RICH;
    const first = place(g, "pip", 800, 300)!;
    expect(place(g, "pip", 880, 300)).not.toBeNull();
    expect(spotFor(g, "pip", 880, 400)).toMatchObject({ ok: false, why: "Two of Pip is the most" });
    expect(place(g, "pip", 880, 400)).toBeNull();
    expect(place(g, "duke", 880, 400)).not.toBeNull();
    sell(g, first.id);
    expect(place(g, "pip", 800, 300)).not.toBeNull();
  });
});

describe("what is kept about a yard", () => {
  it("reads a store from before there were medals, or with fewer yards in it", () => {
    const s = readStore({ best: [30, 4], won: [true] });
    expect(s.medals).toEqual(YARDS.map((_, i) => (i ? [] : ["held"])));
    expect(s.ruled).toEqual(YARDS.map(() => []));
    expect(s.rules).toEqual([]);
    const odd = readStore({ medals: [["eggs", "eggs", "nonsense", 4]], ruled: ["what"], rules: ["swift", null] });
    expect(odd.medals[0]).toEqual(["eggs"]);
    expect(odd.ruled[0]).toEqual([]);
    expect(odd.rules).toEqual(["swift"]);
  });

  it("adds to the medals and handicaps of the yard that was won, and only that one", () => {
    const g = newGame(1, ["swift"]);
    let s = { ...readStore({}), ...record(readStore({}), g) };
    expect(s.ruled[1]).toEqual([]);
    g.round = ROUNDS;
    g.medals = ["held", "few"];
    for (let i = 0; i < 2; i++) s = { ...s, ...record(s, g) };
    expect(s.medals).toEqual(YARDS.map((_, i) => (i === 1 ? ["held", "few"] : [])));
    expect(s.ruled[1]).toEqual(["swift"]);
    expect(s.best[1]).toBe(ROUNDS);
    expect(s.won).toEqual(YARDS.map((_, i) => i === 1));
  });
});

describe("the best bird", () => {
  /** Three hens in a row, who have seen off this many each. */
  const flock = (...tallies: number[]): Game => {
    const g = rich();
    tallies.forEach((tally, i) => (put(g, "henrietta", 300 + i * 50, 340).tally = tally));
    return g;
  };

  it("is whoever has seen off the most", () => {
    const g = flock(3, 9, 4);
    expect(bestBird(g)).toBe(g.towers[1]);
  });

  it("is the first to be put down of two as good as each other, whatever order they are in now", () => {
    const g = flock(2, 7, 7);
    const second = g.towers[1];
    expect(bestBird(g)).toBe(second);
    g.towers.reverse();
    expect(bestBird(g)).toBe(second);
  });

  it("is nobody if nobody has seen anybody off, or there is nobody", () => {
    expect(bestBird(flock(0, 0))).toBeUndefined();
    expect(bestBird(newGame(0))).toBeUndefined();
  });

  it("is not one who has been sold", () => {
    const g = flock(3, 9);
    sell(g, g.towers[1].id);
    expect(bestBird(g)).toBe(g.towers[0]);
  });
});

describe("a new best", () => {
  /** What the store has by the time a game has held this many rounds, having begun with `best`. */
  const after = (best: number, round: number) => {
    const g = Object.assign(newGame(0), { round });
    return { g, store: { ...readStore({}), ...record(readStore({ best: [best] }), g) } };
  };

  it("is measured against how things stood before, as the store has this game in it by the end", () => {
    const { g, store } = after(8, 12);
    expect(store.best[0]).toBe(12);
    expect(isRecord(8, g)).toBe(true);
    expect(isRecord(12, g)).toBe(false);
    expect(isRecord(20, g)).toBe(false);
    expect(isRecord(0, newGame(0))).toBe(false);
  });

  it("is only claimed by a game that was carried on with if it has held another round since", () => {
    const { g, store } = after(8, 12);
    const back = saved(g);
    expect(isRecord(store.best[0], back)).toBe(false);
    back.round++;
    expect(isRecord(store.best[0], back)).toBe(true);
    // Somebody had got further already.
    const { g: worse, store: other } = after(20, 12);
    worse.round++;
    expect(isRecord(other.best[0], worse)).toBe(false);
  });
});
