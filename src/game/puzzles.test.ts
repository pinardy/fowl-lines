import { describe, expect, it } from "vitest";
import type { Bird, Game } from "./types";
import { place } from "./birds";
import { sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { PUZZLES, findPuzzle, isOpen, solvedOf } from "./puzzles";
import { canPickUp, newPuzzle, pickUp } from "./puzzling";
import { revive } from "./revive";
import { act, tryBook, type Move } from "./solving";
import { readStore, record, slotOf } from "../ui/store";

// Whether the puzzles are puzzles: each has an answer, which is written down here, and neither doing nothing, nor spending
// it all in the obvious places, nor putting things down anyhow will do instead.

const ANSWERS: Record<string, Move[]> = {
  bend: [[0, "put", "pip", 332, 268]],
  hay: [[0, "put", "henrietta", 740, 316]],
  wall: [[0, "put", "tom", 786, 190]],
  pals: [[0, "put", "dot", 716, 364]],
  flood: [[0, "put", "puddles", 534, 236]],
  straw: [[0, "him", 572, 124]],
  mud: [
    [0, "put", "shelly", 440, 400],
    [0, "put", "shelly", 440, 460],
  ],
  rosette: [
    [0, "step", 2, 0],
    [0, "step", 2, 0],
  ],
  drift: [[0, "fire", 92, 474]],
  beam: [[0, "put", "dot", 476, 316]],
  tip: [[0, "put", "rusty", 364, 338]],
  lamp: [[0, "put", "dot", 364, 420]],
  bait: [[0, "put", "pip", 380, 340]],
  swerve: [[0, "him", 548, 244]],
  flight: [[2700, "trick", "owl"]],
  dig: [[990, "trick", "tom"]],
  thief: [[1650, "put", "pepper", 140, 570]],
  litter: [[1896, "trick", "duke"]],
  gate: [
    [300, "gate"],
    [1080, "gate"],
    [1740, "gate"],
  ],
  lunch: [
    [0, "put", "goldie", 860, 412],
    [720, "trick", "tom"],
  ],
};

describe("the first book", () => {
  tryBook(PUZZLES, ANSWERS);

  it("is as it always was, and in every yard there was when it was made", () => {
    expect(PUZZLES).toHaveLength(20);
    expect(new Set(PUZZLES.map((p) => p.yard)).size).toBeGreaterThanOrEqual(9);
  });
});

describe("a puzzle being played", () => {
  const hay = findPuzzle("hay")!;

  it("is over as soon as one egg has gone", () => {
    const g = newPuzzle(hay);
    sendRound(g);
    while (g.phase === "wave") step(g);
    expect(g.phase).toBe("lost");
    expect(g.eggsLost).toBeGreaterThan(0);
    expect(g.eggs).toBeGreaterThan(0);
    expect(g.raiders.length + g.queue.length).toBeGreaterThan(0);
  });

  it("pays nothing", () => {
    const g = newPuzzle(hay);
    act(g, ANSWERS.hay[0]);
    sendRound(g);
    while (g.phase === "wave") step(g);
    expect(g).toMatchObject({ phase: "won", corn: 0, offer: [] });
  });

  it("gives back whoever is taken up, and all she cost", () => {
    const g = newPuzzle(findPuzzle("lunch")!);
    const bird = place(g, "goldie", 860, 412) as Bird;
    expect(g.corn).toBeLessThan(220);
    expect(pickUp(g, bird.id)).toBe(true);
    expect(g.corn).toBe(220);
    expect(g.puzzle!.hand).toEqual([]);

    const h = newPuzzle(hay);
    const hen = place(h, "henrietta", 740, 316) as Bird;
    expect(h.puzzle!.hand).toEqual([]);
    expect(place(h, "henrietta", 300, 330)).toBeFalsy();
    pickUp(h, hen.id);
    expect(h).toMatchObject({ corn: 0, towers: [], puzzle: { hand: ["henrietta"] } });
  });

  it("leaves those who were there, and everybody once a round is on", () => {
    const g = newPuzzle(findPuzzle("wall")!);
    expect(canPickUp(g, g.towers[0].id)).toBe(false);
    const tom = place(g, "tom", 786, 190) as Bird;
    expect(canPickUp(g, tom.id)).toBe(true);
    sendRound(g);
    expect(pickUp(g, tom.id)).toBe(false);
  });

  it("goes the same from a copy, which is what another try is", () => {
    const p = findPuzzle("pals")!;
    const g = newPuzzle(p);
    act(g, ANSWERS.pals[0]);
    const copy = JSON.parse(JSON.stringify(g)) as Game;
    for (const h of [g, copy]) {
      sendRound(h);
      while (h.phase === "wave") step(h);
    }
    expect(copy).toEqual(JSON.parse(JSON.stringify(g)));
  });

  it("is not written down anywhere, as a game or as a record", () => {
    const g = newPuzzle(hay);
    expect(slotOf(g)).toBeNull();
    expect(record(readStore({}), { ...g, phase: "won", round: 1 })).toEqual({});
  });

  it("is nothing to a yard, or to a game from before there were any", () => {
    const old = JSON.parse(JSON.stringify(newGame(0))) as Partial<Game>;
    delete old.puzzle;
    expect(revive(old as Game).puzzle).toBeNull();
  });
});

describe("which are open", () => {
  const open = (solved: string[]) => PUZZLES.flatMap((_, i) => (isOpen(i, solved) ? [i] : []));

  it("is the first three, and three more after any that is solved", () => {
    expect(open([])).toEqual([0, 1, 2]);
    expect(open([PUZZLES[0].id])).toEqual([0, 1, 2, 3]);
    expect(open([PUZZLES[2].id])).toEqual([0, 1, 2, 3, 4, 5]);
    expect(open([PUZZLES[10].id])).toEqual([0, 1, 2, 10, 11, 12, 13]);
    expect(open(PUZZLES.map((p) => p.id))).toHaveLength(PUZZLES.length);
  });

  it("does not mind an id there is no puzzle for", () => {
    expect(open(["gone"])).toEqual([0, 1, 2]);
    expect(solvedOf(["gone", PUZZLES[0].id, PUZZLES[0].id])).toBe(1);
    expect(findPuzzle("gone")).toBeUndefined();
  });
});
