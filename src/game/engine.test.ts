import { describe, expect, it } from "vitest";
import type { Game } from "./types";
import { place, sell, sellPrice, spotFor, upgrade } from "./birds";
import { playOn, sendRound, step } from "./engine";
import { FLOCK, FLOCK_ORDER, canUpgrade, statsOf } from "./flock";
import { newGame } from "./fresh";
import { GOLD_PAYS } from "./golden";
import { RAIDERS, RAIDER_ORDER } from "./raiders";
import { revive } from "./revive";
import { kindsIn, queueFor, roundPay } from "./rounds";
import { firstRound, warnings } from "./scout";
import { ROUNDS, YARDS, pathOf } from "./yards";

/** Runs a round to its end. */
function play(g: Game) {
  sendRound(g);
  for (let i = 0; i < 60 * 600 && g.phase === "wave"; i++) step(g);
}

describe("putting birds down", () => {
  it("takes the corn, and refuses the path, the pond and an occupied place", () => {
    const g = newGame(0);
    expect(place(g, "henrietta", 840, 300)).toBeNull();
    expect(spotFor(g, "henrietta", 540, 150).why).toBe("Only Puddles goes on water");
    expect(place(g, "henrietta", 800, 300)).not.toBeNull();
    expect(g.corn).toBe(YARDS[0].corn - FLOCK.henrietta.cost);
    expect(place(g, "henrietta", 805, 300)).toBeNull();
  });

  it("puts Tom on the middle of the path and Puddles on the pond", () => {
    const g = newGame(0);
    expect(place(g, "tom", 852, 400)!.x).toBeCloseTo(840);
    expect(spotFor(g, "puddles", 540, 150).ok).toBe(true);
    expect(spotFor(g, "puddles", 740, 300).ok).toBe(false);
  });

  it("pays back 70% of what was spent, rounded down", () => {
    const g = newGame(0);
    const b = place(g, "henrietta", 800, 300)!;
    upgrade(g, b.id, 0);
    expect(sellPrice(b)).toBe(Math.floor(170 * 0.7));
    sell(g, b.id);
    expect(g.towers).toHaveLength(0);
  });
});

describe("upgrades", () => {
  it("lets a bird finish only one path", () => {
    expect(canUpgrade([1, 1], 0)).toBe(true);
    expect(canUpgrade([2, 1], 1)).toBe(false);
    expect(canUpgrade([2, 0], 1)).toBe(true);
  });

  it("applies the steps in order", () => {
    expect(statsOf("henrietta", [2, 0])).toMatchObject({ range: 168.75, dmg: 4, pierce: 2, bucket: 2 });
  });
});

describe("rounds", () => {
  it("brings in every kind of raider, the bear last", () => {
    for (const kind of RAIDER_ORDER) expect(firstRound(kind)).toBeGreaterThan(0);
    expect(firstRound("bruin")).toBe(ROUNDS);
    expect(queueFor(0, 1, 0)).toHaveLength(8);
    expect(kindsIn(0, ROUNDS + 5)).toContain("bruin");
  });

  it("is lost when nobody is there to stop them", () => {
    const g = newGame(2);
    for (let i = 0; i < 5 && g.phase !== "lost"; i++) play(g);
    expect(g.phase).toBe("lost");
  });

  it("is held, and paid for, with a few birds by the path", () => {
    const g = newGame(0);
    for (const [x, y] of [[800, 300], [880, 300], [800, 345]]) expect(place(g, "henrietta", x, y)).not.toBeNull();
    const before = g.corn;
    play(g);
    expect(g).toMatchObject({ phase: "build", round: 1, eggs: YARDS[0].eggs, seenOff: 8 });
    expect(g.corn).toBe(before + 8 * RAIDERS.fox.corn + roundPay(1) + GOLD_PAYS);
  });

  it("is won after the last round, and can be played on", () => {
    const g = newGame(0);
    g.round = ROUNDS - 1;
    sendRound(g);
    g.queue = [];
    step(g);
    expect(g.phase).toBe("won");
    playOn(g);
    expect(g.phase).toBe("build");
  });
});

describe("the scout", () => {
  it("warns about moles, and holds the round until there is somebody for them", () => {
    const g = newGame(0);
    g.round = 7;
    expect(warnings(g, [], new Set()).find((w) => w.kind === "mole")).toMatchObject({ next: true, ready: false, wait: true });
    g.corn = 500;
    place(g, "dot", 800, 300);
    expect(warnings(g, [], new Set()).find((w) => w.kind === "mole")).toMatchObject({ ready: true, wait: false });
  });
});

it("has a path across every yard and a card for every bird", () => {
  YARDS.forEach((_, map) => expect(pathOf(map).length).toBeGreaterThan(1000));
  expect([...FLOCK_ORDER].sort()).toEqual(Object.keys(FLOCK).sort());
});

it("carries on with a game written down before games had lanes and rounds in them", () => {
  const g = newGame(0);
  place(g, "henrietta", 800, 300);
  sendRound(g);
  for (let i = 0; i < 200; i++) step(g);
  const old = JSON.parse(JSON.stringify(g));
  for (const thing of [...old.towers, ...old.raiders, ...old.queue]) {
    delete thing.lane;
    delete thing.round;
  }
  expect(revive(old)).toEqual({ ...g, events: [] });
});
