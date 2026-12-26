import { describe, expect, it } from "vitest";
import type { Game } from "../game/types";
import { turnTo } from "../game/purse";
import { newTeam } from "../game/team";
import { copy } from "../game/testing";
import { PLAYS, copyGame, playOf, readStore, record, slotOf } from "./store";

// What is kept of two players on the same side.

describe("a game for two on the same side", () => {
  it("has a place of its own to be kept, whichever hand is up", () => {
    const g = newTeam([], 5, 1);
    g.corn = 123;
    turnTo(g, 1);
    expect(slotOf(g)).toBe("pair");
    const store = readStore({ pair: copyGame(g) });
    expect(store.pair).toEqual(g);
    expect(store.game).toBeNull();
    // Nowhere else will have it, nor will this have anything else.
    expect(readStore({ game: copyGame(g) }).game).toBeNull();
    expect(readStore({ pair: PLAYS.yard.begin([], 3, 0) }).pair).toBeNull();
  });

  it("only ever adds to the one small record", () => {
    const g = Object.assign(newTeam([], 5, 1), { round: 12 });
    const store = readStore({ team: { best: 17, won: false } });
    expect(record(store, g)).toEqual({ team: { best: 17, won: false } });
    Object.assign(g, { round: 30, phase: "won", medals: [] } satisfies Partial<Game>);
    expect(record(store, g)).toEqual({ team: { best: 30, won: true } });
    expect(PLAYS.team.begin(["lean"], 1, 2)).toMatchObject({ map: 2, rules: [], way: "team" });
  });

  it("is not there in what was kept before there was one, or is nonsense", () => {
    for (const raw of [{ best: [3] }, { team: 7, pair: "x" }, { team: { best: "no" }, pair: { way: "team", map: 99, towers: [], raiders: [] } }]) {
      const store = readStore(raw);
      expect(store.pair).toBeNull();
      expect(store.team).toEqual({ best: 0, won: false });
    }
    const odd = copy(newTeam([], 2, 0)) as Partial<Game>;
    delete odd.team;
    const { pair } = readStore({ pair: odd });
    expect(playOf(pair!)).toBe(PLAYS.team);
    expect(pair!.team!.other + pair!.corn).toBe(200);
  });
});
