import { describe, expect, it } from "vitest";
import type { Game } from "./types";
import { place, upgrade } from "./birds";
import { hurt } from "./blows";
import { sendEarly, sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { DARK } from "./ground";
import { RAIDERS } from "./raiders";
import { statsAt } from "./restat";
import { useAbility } from "./tricks";
import { pathOf, pointAt } from "./yards";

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

describe("tricks and third steps among the rest", () => {
  const rich = (map: number) => Object.assign(newGame(map), { corn: 1e6 });
  const top = (g: Game, id: number, path: number) => [0, 1, 2].forEach(() => expect(upgrade(g, id, path)).toBe(true));

  it("lets Goldie's own eggs make up for one a stoat gets away with", () => {
    const g = rich(0);
    const goldie = place(g, "goldie", 300, 400)!;
    top(g, goldie.id, 1);
    sendRound(g);
    g.queue = [{ kind: "stoat", at: 0, round: 1, lane: 0 }];
    step(g);
    g.eggs = 1;
    Object.assign(g.raiders[0], { d: 20, loot: 1 });
    g.eggs = 0;
    for (let i = 0; i < 60; i++) step(g);
    // The last egg went through the hedge, and one of hers is in its place; then the round is held, and she lays another.
    expect(g).toMatchObject({ phase: "build", eggsLost: 0 });
    expect(g.eggs).toBeGreaterThanOrEqual(1);
  });

  it("never lets a push help a thief on its way", () => {
    const g = rich(0);
    const rusty = place(g, "rusty", 800, 300)!;
    upgrade(g, rusty.id, 0);
    upgrade(g, rusty.id, 0);
    sendRound(g);
    g.queue = [{ kind: "stoat", at: 0, round: 1, lane: 0 }];
    step(g);
    Object.assign(g.raiders[0], { d: 400, loot: 1, hp: 1000, max: 1000, x: 840, y: 330 });
    expect(useAbility(g, rusty.id)).toBe(true);
    expect(g.raiders[0].d).toBeGreaterThan(400);
  });

  it("lifts the dark while a flare is up, and no longer", () => {
    const g = rich(2);
    const dot = place(g, "dot", 200, 200)!;
    const far = place(g, "henrietta", 850, 600)!;
    upgrade(g, dot.id, 0);
    upgrade(g, dot.id, 0);
    const dim = far.s.range;
    sendRound(g);
    for (let i = 0; i < 60; i++) step(g);
    expect(useAbility(g, dot.id)).toBe(true);
    expect(far.s.range).toBeCloseTo(dim / (1 - DARK));
    for (let i = 0; i < 60 * 9; i++) step(g);
    expect(far.s.range).toBeCloseTo(dim);
  });

  it("pays half of double in a lean harvest", () => {
    const g = Object.assign(newGame(0, ["lean"]), { corn: 1e6 });
    const goldie = place(g, "goldie", 300, 400)!;
    upgrade(g, goldie.id, 0);
    upgrade(g, goldie.id, 0);
    sendRound(g);
    g.queue = [{ kind: "fox", at: 0, round: 1, lane: 0 }];
    step(g);
    useAbility(g, goldie.id);
    const before = g.corn;
    hurt(g, g.raiders[0], 99);
    expect(g.corn - before).toBe(RAIDERS.fox.corn);
  });

  it("does not give Tom another life for a round sent early", () => {
    const g = rich(0);
    const tom = place(g, "tom", 840, 400)!;
    sendRound(g);
    tom.used = 1;
    expect(sendEarly(g)).toBe(true);
    expect(tom.used).toBe(1);
  });
});

describe("a goose and a raccoon", () => {
  /** A goose with her nest right by the path, and a raccoon on his way past. */
  const meeting = (d: number) => {
    const g = newGame(0);
    g.corn = 1e6;
    sendRound(g);
    g.queue = [{ kind: "raccoon", at: 0, round: 1, lane: 0 }];
    step(g);
    const at = pointAt(pathOf(0), 560);
    const b = place(g, "goose", at.x + 48, at.y)!;
    expect(b).not.toBeNull();
    g.raiders[0].d = d;
    return { g, b, r: g.raiders[0] };
  };

  it("gets no goose who has seen him coming", () => {
    const { g, b, r } = meeting(420);
    for (let i = 0; i < 60 * 60 && g.phase === "wave"; i++) {
      step(g);
      expect(r.bird).toBeNull();
    }
    expect(b.tally).toBe(1);
  });

  it("takes one who is sitting on her nest, and puts her back there", () => {
    const { g, b, r } = meeting(560);
    step(g);
    expect(r.bird).toBe(b);
    hurt(g, r, 1e6);
    step(g);
    expect(g.towers).toEqual([b]);
    expect(b.out).toBeNull();
  });
});

it("cannot keep anybody in the yard for ever by crowing at them", () => {
  const g = newGame(0);
  g.corn = 1e6;
  sendRound(g);
  g.queue = [{ kind: "sow", at: 0, round: 1, lane: 0 }];
  step(g);
  const at = pointAt(pathOf(0), 560);
  for (let x = -90; x <= 90; x += 10)
    for (let y = -90; y <= 90; y += 10) {
      const b = Math.hypot(x, y) < 95 && place(g, "rusty", at.x + x, at.y + y);
      if (!b) continue;
      upgrade(g, b.id, 0);
      upgrade(g, b.id, 0);
    }
  // All noise, or they would see it off in the end.
  for (const b of g.towers) b.s.dmg = 0;
  expect(g.towers.length).toBeGreaterThan(5);
  let ticks = 0;
  while (g.phase === "wave" && ticks++ < 60 * 400) step(g);
  expect(g.phase).toBe("build");
});
