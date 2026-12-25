import { describe, expect, it, vi } from "vitest";
import { FLOCK_ORDER } from "../game/flock";
import { ROUNDS, YARDS } from "../game/yards";
import { headsIn } from "../game/rounds";
import { setPieceOf } from "../game/setpieces";
import { windIn } from "../game/wind";
import { put, rich } from "../game/testing";
import { fitting } from "./PieceMark";

// These draw pictures, and want to know if they may move.
vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
const { tapped } = await import("./Pair");
const { CARD_KEYS, TRICK_KEYS } = await import("./Tricks");
const { birdAt } = await import("./useHand");
const { seatOn } = await import("../render/rider");

// Room for sixteen birds, and for telling two of them apart when one is on the other.

describe("the keys", () => {
  it("are one for each card and one for each trick, and none of them does two things", () => {
    const [cards, tricks] = [CARD_KEYS.slice(0, FLOCK_ORDER.length), TRICK_KEYS.slice(0, FLOCK_ORDER.length)];
    expect(cards).toHaveLength(FLOCK_ORDER.length);
    // The rest of them, from useKeys.ts.
    const all = [...cards, ...tricks, ..."nfbg "];
    expect(new Set(all).size).toBe(all.length);
  });
});

it("somebody who is next is always shown on a small phone, with how many more there are", () => {
  YARDS.forEach((_, map) => {
    for (let n = 1; n <= ROUNDS; n++) {
      const heads = headsIn(map, n);
      const fit = fitting(heads, (windIn(map, n) ? 1 : 0) + (setPieceOf(map, n) ? 1 : 0));
      expect(fit).toBeGreaterThan(0);
      expect(fit).toBeLessThanOrEqual(heads.length);
    }
  });
});

describe("a tap on a pair", () => {
  it("turns to the other the second time", () => {
    const g = rich();
    const host = put(g, "henrietta", 790, 330);
    const alone = put(g, "pip", 540, 400);
    const her = put(g, "wren", 790, 330);
    const seat = seatOn(g, host);
    expect(birdAt(g, { x: seat.x, y: seat.y - 10 })).toBe(her.id);
    expect(birdAt(g, { x: host.x + 6, y: host.y - 8 })).toBe(host.id);
    expect(birdAt(g, { x: 300, y: 300 })).toBe(0);
    expect(tapped(g, host.id, 0)).toBe(host.id);
    expect(tapped(g, host.id, host.id)).toBe(her.id);
    expect(tapped(g, her.id, her.id)).toBe(host.id);
    expect(tapped(g, alone.id, alone.id)).toBe(alone.id);
    expect(tapped(g, 0, host.id)).toBe(0);
  });
});
