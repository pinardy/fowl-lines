import { describe, expect, it } from "vitest";
import type { Game } from "./types";
import { sendRound, step } from "./engine";
import { BOOKS, PUZZLES, TURNS_AT, findPuzzle, isBookOpen, isOpen, solvedOf } from "./puzzles";
import { BOOK_TWO } from "./puzzles2";
import { newPuzzle } from "./puzzling";
import { HZ } from "./rounds";
import { solves, tryBook, type Move } from "./solving";
import { readStore } from "../ui/store";

// The second book, its answers, and what there is in it that there was not in the first.

const ANSWERS: Record<string, Move[]> = {
  paddle: [[0, "put", "puddles", 272, 310]],
  dinner: [[0, "put", "shelly", 760, 230]],
  breeze: [[0, "put", "henrietta", 772, 500]],
  crossing: [[0, "put", "tom", 640, 205]],
  biggest: [[0, "aim", 0, "strong"]],
  greens: [
    [0, "him", 897, 295],
    [0, "put", "duke", 542, 145],
  ],
  ice: [[0, "fire", 812, 260]],
  boats: [[1500, "put", "pepper", 230, 440]],
  abreast: [[0, "put", "shelly", 230, 480]],
  corn: [
    [0, "step", 1, 0],
    [0, "step", 1, 0],
  ],
  flare: [[840, "trick", "dot"]],
  late: [[0, "wait", 645]],
  blown: [
    [0, "put", "pip", 800, 470],
    [0, "put", "tom", 880, 379],
  ],
  meet: [
    [60, "gate"],
    [500, "gate"],
  ],
  slip: [[540, "trick", "henrietta"]],
};

describe("the second book", () => {
  tryBook(BOOK_TWO, ANSWERS);

  it("is mostly about the newest yards", () => {
    const newest = ["Kitchen Garden", "Windmill Hill", "The Railway", "The Island"];
    for (const yard of newest) expect(BOOK_TWO.some((p) => p.yard === yard)).toBe(true);
    expect(BOOK_TWO.filter((p) => newest.includes(p.yard)).length).toBeGreaterThan(BOOK_TWO.length * 0.75);
  });

  it("has no id or name that is in the first as well", () => {
    const all = BOOKS.flat();
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    expect(new Set(all.map((p) => p.name)).size).toBe(all.length);
  });
});

describe("what is new in it", () => {
  const until = (g: Game, over: () => boolean) => {
    for (let t = 0; g.phase === "wave" && !over() && t < 120 * HZ; t++) {
      step(g);
      if (g.phase === "wave") g.events.length = 0;
    }
  };

  it("is over with one bite of the vegetables, where they are to be saved", () => {
    const g = newPuzzle(findPuzzle("greens")!);
    sendRound(g);
    until(g, () => false);
    expect(g).toMatchObject({ phase: "lost", eggsLost: 0 });
    expect(g.events.some((e) => e.t === "munch")).toBe(true);
  });

  it("does not mind a bite anywhere else", () => {
    const g = newPuzzle(findPuzzle("dinner")!);
    const full = [...g.beds];
    sendRound(g);
    until(g, () => g.beds.some((n, i) => n < full[i]));
    expect(g.phase).toBe("wave");
  });

  it("runs the trains before anybody is sent, but only where that is the point of it", () => {
    const [late, crossing] = ["late", "crossing"].map((id) => newPuzzle(findPuzzle(id)!));
    for (const g of [late, crossing]) for (let i = 0; i < 100; i++) step(g);
    expect(late).toMatchObject({ phase: "build", train: 100 });
    expect(crossing).toMatchObject({ phase: "build", train: 0 });
  });

  it("does not matter which train it is", () => {
    const p = findPuzzle("late")!;
    expect(solves(p, [[0, "wait", 645 + 15 * HZ]])).toBe(true);
    expect(solves(p, [[0, "wait", 645 + 8 * HZ]])).toBe(false);
  });
});

describe("when it opens", () => {
  const some = (n: number) => PUZZLES.slice(0, n).map((p) => p.id);

  it("is with enough of the first solved", () => {
    expect(isBookOpen(0, [])).toBe(true);
    expect(isBookOpen(1, some(TURNS_AT - 1))).toBe(false);
    expect(isBookOpen(1, some(TURNS_AT))).toBe(true);
  });

  it("stays open once something in it has been solved", () => expect(isBookOpen(1, [BOOK_TWO[0].id])).toBe(true));

  it("opens three at a time, by what is solved in it and not in the first", () => {
    const open = (solved: string[]) => BOOK_TWO.flatMap((_, i) => (isOpen(i, solved, BOOK_TWO) ? [i] : []));
    expect(open(some(20))).toEqual([0, 1, 2]);
    expect(open([BOOK_TWO[1].id])).toEqual([0, 1, 2, 3, 4]);
  });

  it("counts each book by itself, and an old save has what it had", () => {
    const { solved } = readStore({ solved: [...some(5), "gone", BOOK_TWO[0].id] });
    expect(solvedOf(solved)).toBe(5);
    expect(solvedOf(solved, BOOK_TWO)).toBe(1);
    expect(solvedOf(solved, BOOKS.flat())).toBe(6);
  });
});
