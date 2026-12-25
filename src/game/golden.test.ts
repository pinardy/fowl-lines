import { describe, expect, it } from "vitest";
import type { Game, Raider, RaiderId } from "./types";
import { playOn, sendRound, step } from "./engine";
import { newField } from "./fencing";
import { newNight } from "./fox";
import { newGame } from "./fresh";
import { GOLD_PAYS, goldIs, goldThief } from "./golden";
import { medalsFor } from "./honours";
import { eggsOut } from "./mischief";
import { PUZZLES } from "./puzzles";
import { newPuzzle } from "./puzzling";
import { RAIDERS, RAIDER_ORDER } from "./raiders";
import { revive } from "./revive";
import { roundPay } from "./rounds";
import { newSeason, nextLeg } from "./season";
import { isUnder } from "./state";
import { bare, bring, copy, put, rich, round, run, saved, until } from "./testing";
import { YARDS, pathOf, pathsOf } from "./yards";

/** An empty yard with a golden egg in it, and a round out that does not end. */
const gilt = (map: number = 0, change: Partial<Game> = {}): Game => round(rich(map, { golden: true, ...change }));
/** Brings somebody to the henhouse door, and sees them in. */
function letIn(g: Game, kind: RaiderId, lane = 0): Raider {
  const r = bring(g, kind, pathOf(g.map, lane).length - 1, { lane });
  until(g, () => r.d >= pathOf(g.map, r.lane).length || r.hp <= 0 || !!r.gold);
  return r;
}
const said = (all: { t: string }[]) => all.map((e) => e.t).filter((t) => t.startsWith("gold"));
/** Nobody comes, and the round is held. */
function hold(g: Game) {
  sendRound(g);
  g.queue = [];
  step(g);
}

describe("the golden egg", () => {
  it("goes with the first raider to get in, who runs for it once it has had what it came for", () => {
    const g = gilt();
    const r = letIn(g, "badger");
    expect(g).toMatchObject({ golden: false, eggs: YARDS[0].eggs - RAIDERS.badger.eggs, eggsLost: RAIDERS.badger.eggs });
    expect(goldThief(g)).toBe(r);
    expect(goldIs(g)).toBe("out");
    const { d } = r;
    run(g, 30);
    expect(r.d).toBeLessThan(d);
    // There is only the one.
    const other = letIn(g, "fox");
    expect(other.hp).toBe(0);
    expect(goldThief(g)).toBe(r);
  });

  it("is put back when the thief is seen off, and the other eggs it had are not", () => {
    const g = gilt();
    const r = letIn(g, "badger");
    run(g, 60);
    r.hp = 0.1;
    put(g, "henrietta", 180, 330);
    r.d = pathOf(0).length - 40;
    expect(said(until(g, () => !g.raiders.includes(r)))).toEqual(["goldBack"]);
    expect(goldIs(g)).toBe("home");
    expect(g.eggs).toBe(YARDS[0].eggs - RAIDERS.badger.eggs);
  });

  it("is gone for good once the thief is through the hedge", () => {
    const g = gilt();
    const r = letIn(g, "fox");
    expect(said(until(g, () => !g.raiders.includes(r)))).toEqual(["goldGone"]);
    expect(goldIs(g)).toBe("gone");
    expect(g).toMatchObject({ eggs: YARDS[0].eggs - 1, eggsLost: 1 });
  });

  it("can be run off with by anybody but a boss, down every path of every yard", () => {
    for (const [map, { air, loft }] of YARDS.entries())
      for (const lane of pathsOf(map).keys()) {
        if (lane === air) continue;
        const g = gilt(map);
        const r = letIn(g, lane === loft ? "weasel" : "fox", lane);
        expect(r.gold).toBe(true);
        expect(said(until(g, () => !g.raiders.includes(r)))).toEqual(["goldGone"]);
      }
    for (const kind of RAIDER_ORDER) {
      const { boss, eggs } = RAIDERS[kind];
      if (boss || !eggs) continue;
      const g = gilt();
      const r = letIn(g, kind);
      expect(goldThief(g)).toBe(r);
      expect(r.hp).toBe(r.max);
      expect(isUnder(g, r)).toBe(false);
      until(g, () => goldIs(g) === "gone");
    }
  }, 60_000);

  it("does not come back from a boss", () => {
    const g = gilt();
    const r = letIn(g, "reynard");
    expect(r.gold).toBe(false);
    expect(goldIs(g)).toBe("gone");
    expect(g.eggs).toBe(YARDS[0].eggs - RAIDERS.reynard.eggs);
  });

  it("goes with a stoat as well as the egg she came for, and both come back", () => {
    const g = gilt();
    const r = letIn(g, "stoat");
    expect(r).toMatchObject({ gold: true, loot: 1 });
    expect(eggsOut(g)).toBe(1);
    r.hp = 0.1;
    put(g, "henrietta", 180, 330);
    r.d = pathOf(0).length - 40;
    until(g, () => !g.raiders.includes(r));
    expect(g).toMatchObject({ golden: true, eggs: YARDS[0].eggs, eggsLost: 0 });
  });

  it("is safe for as long as Goldie has eggs of her own to give up", () => {
    const g = gilt();
    const goldie = put(g, "goldie", 300, 400, [0, 3]);
    expect(goldie.s.guard).toBe(4);
    letIn(g, "badger");
    letIn(g, "stoat");
    expect(goldIs(g)).toBe("home");
    letIn(g, "badger");
    expect(goldIs(g)).toBe("out");
  });

  it("is let alone by a rook, and by a raccoon with a chicken, and whoever has it takes nobody else", () => {
    const g = gilt();
    letIn(g, "rook");
    expect(goldIs(g)).toBe("home");
    const r = letIn(g, "raccoon");
    expect(r.gold).toBe(true);
    put(g, "henrietta", 180, 330);
    r.stunUntil = 0;
    for (let i = 0; i < 600 && r.hp > 0; i++) {
      step(g);
      expect(r.bird).toBeNull();
    }
  });

  it("does not let the piglets out if it is the sow who has it", () => {
    const g = gilt();
    const r = letIn(g, "sow");
    r.hp = 0.1;
    put(g, "henrietta", 180, 330);
    r.d = pathOf(0).length - 40;
    until(g, () => !g.raiders.includes(r));
    expect(g.raiders).toEqual([]);
    expect(goldIs(g)).toBe("home");
  });

  it("does not keep a game going that has no other eggs left", () => {
    const g = gilt(0, { eggs: 1 });
    letIn(g, "fox");
    expect(g.phase).toBe("lost");
  });
});

describe("what it is worth", () => {
  it("pays a little after each round it is still there, and half of that for a lean harvest", () => {
    for (const [rules, share] of [[[], 1], [["lean"], 0.5]] as const) {
      const g = bare(0, [...rules]);
      const without = copy(g);
      g.golden = true;
      hold(g);
      hold(without);
      expect(g.corn - without.corn).toBe(GOLD_PAYS * share);
    }
    // It is a little.
    expect(GOLD_PAYS).toBeLessThan(roundPay(1) / 2);
  });

  it("is a medal, if it is there at the end, and it goes on paying after that", () => {
    const g = newGame(0);
    g.phase = "won";
    expect(medalsFor(g)).toContain("golden");
    playOn(g);
    const { corn } = g;
    g.offer = [];
    hold(g);
    expect(g.corn).toBeGreaterThanOrEqual(corn + GOLD_PAYS);
    g.golden = false;
    expect(medalsFor(g)).not.toContain("golden");
  });
});

describe("where there is one", () => {
  it("is in a yard, an open field and a boss rush, and not in a puzzle, a duel or a night as the fox", () => {
    expect(goldIs(newGame(0))).toBe("home");
    expect(goldIs(newField())).toBe("home");
    expect(goldIs({ ...newGame(0), way: "rush" })).toBe("home");
    expect(goldIs({ ...newGame(0), way: "duel" })).toBeNull();
    expect(goldIs(newNight(0).g)).toBeNull();
    for (const p of PUZZLES) expect(goldIs(newPuzzle(p))).toBeNull();
    const { g } = newNight(0);
    round(g);
    expect(letIn(g, "fox").hp).toBe(0);
  });

  it("comes along through a season, until it is lost", () => {
    for (const golden of [true, false]) {
      const g = newSeason();
      Object.assign(g, { golden, phase: "won" });
      expect(goldIs(nextLeg(g, 0, 1))).toBe(golden ? "home" : "gone");
    }
  });

  it("can be written down in the henhouse, on somebody's back, and gone", () => {
    const g = gilt();
    expect(goldIs(saved(g))).toBe("home");
    const r = letIn(g, "fox");
    const again = saved(g);
    expect(goldThief(again)?.id).toBe(r.id);
    until(again, () => goldIs(again) === "gone");
    expect(goldIs(saved(again))).toBe("gone");
  });

  it("is there in a game from before it, if nobody has ever got in", () => {
    const old = (change: Partial<Game>): Game => {
      const kept = copy({ ...round(newGame(0)), ...change }) as Partial<Game> & Game;
      bring(kept, "fox", 100);
      delete (kept as Partial<Game>).golden;
      for (const r of kept.raiders) delete (r as Partial<Raider>).gold;
      return revive(copy(kept));
    };
    expect(goldIs(old({}))).toBe("home");
    expect(old({}).raiders[0].gold).toBe(false);
    expect(goldIs(old({ eggsLost: 1, eggs: 19 }))).toBe("gone");
    expect(goldIs(old({ watched: false }))).toBe("gone");
  });
});
