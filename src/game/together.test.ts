import { describe, expect, it } from "vitest";
import { newGame, place, sendRound, step, statsAt } from "./engine";
import { RAIDERS } from "./raiders";
import { pathOf } from "./yards";
import type { Game } from "./types";

// Where one set of rules leans on another.

/** A round with one raider in it, who is about to reach the henhouse. */
function alone(kind: "stoat" | "fox", map = 0): Game {
  const g = newGame(map);
  sendRound(g);
  g.queue = [{ kind, at: g.tick + 1, round: 1, lane: 0 }];
  step(g);
  g.raiders[0].d = pathOf(map).length - 1;
  return g;
}

describe("a stolen egg and the medal for keeping them all", () => {
  it("counts as lost only when the thief is away with it", () => {
    const g = alone("stoat");
    for (let i = 0; i < 10; i++) step(g);
    expect(g).toMatchObject({ eggs: 19, eggsLost: 0 });
    for (let i = 0; i < 60 * 60 && g.phase === "wave"; i++) step(g);
    expect(g).toMatchObject({ phase: "build", eggs: 19, eggsLost: 1 });
  });

  it("does not count if it is got back", () => {
    const g = alone("stoat");
    for (let i = 0; i < 10; i++) step(g);
    g.corn = 999;
    const { x, y } = g.raiders[0];
    place(g, "pepper", x + 60, y + 60);
    for (let i = 0; i < 90; i++) step(g);
    expect(g).toMatchObject({ eggs: 20, eggsLost: 0, seenOff: 1 });
  });

  it("counts at once for anybody else", () => {
    const g = alone("fox");
    for (let i = 0; i < 10; i++) step(g);
    expect(g).toMatchObject({ eggs: 20 - RAIDERS.fox.eggs, eggsLost: 1 });
  });
});

it("does not count the bird in hand towards the flock", () => {
  const g = newGame(2);
  statsAt(g, "goldie", { x: 300, y: 300 });
  expect(g).toMatchObject({ peak: 0, goldie: false });
});
